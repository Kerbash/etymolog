"use client";

/**
 * @fileoverview ReorderableList — a generic, headless-ish drag-to-reorder
 * vertical list built on dnd-kit.
 *
 * The library-grade replacement for a bespoke pointer-events reorder. Generic over the item type:
 * the consumer supplies `items`, an id accessor, a `renderItem` render-prop
 * (DataGallery-style), and an `onReorder` callback — the component owns the
 * drag interaction, keyboard reordering, drag overlay, auto-scroll, and the
 * accessibility announcements.
 *
 * ## Why dnd-kit
 *
 * Pointer + touch via `PointerSensor`, AND full keyboard reordering via
 * `KeyboardSensor` + `sortableKeyboardCoordinates` (pick up with Space/Enter,
 * arrow keys to move, Space/Enter to drop, Escape to cancel) — for free.
 * dnd-kit's built-in auto-scroll handles long vertical lists that scroll with
 * the page or a scroll container, so there is no hand-rolled scroller here.
 *
 * ## Separation of concerns
 *
 *   - **This component** owns interaction + visual drag chrome (overlay,
 *     in-place ghost) and emits `onReorder(newOrderIds, meta)`.
 *   - **The consumer** owns *persistence* (local state, or optimistic update +
 *     server request + rollback) and *row rendering* (via `renderItem`). It
 *     spreads `dragHandleProps` onto whatever element should start the drag —
 *     crucially a small grip handle, so the rest of the row can stay a link
 *     or button.
 *
 * ## Locked / pinned items
 *
 * `lockedIds` (or an `isItemLocked` predicate) marks items that cannot be
 * dragged and cannot be displaced — they are rendered statically OUTSIDE the
 * sortable set and keep their index. Unlocked items reorder among the
 * remaining slots, in order. This models "the first row is pinned to the
 * top" without index-clamping hacks.
 *
 * Follows the library conventions: `defaultTranslationMap` + `translationMap`,
 * Parts API (`root` / `item`) merged via `mergeProps`, semantic CSS tokens
 * only, ARIA + keyboard support.
 */

import {
    useCallback,
    useMemo,
    useState,
    type CSSProperties,
    type HTMLAttributes,
    type ReactNode,
} from "react";
import classNames from "classnames";
import { mergeProps } from "@vendor/utils-func/graphic";

import {
    DndContext,
    DragOverlay,
    KeyboardSensor,
    PointerSensor,
    closestCenter,
    useSensor,
    useSensors,
    type Announcements,
    type DragEndEvent,
    type DragStartEvent,
    type ScreenReaderInstructions,
} from "@dnd-kit/core";
import {
    SortableContext,
    arrayMove,
    sortableKeyboardCoordinates,
    useSortable,
    verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

import styles from "./reorderableList.module.scss";

// ============================================================================
// TRANSLATION MAP
// ============================================================================
//
// Drives dnd-kit's accessibility layer (screen-reader instructions +
// live-region announcements). `%POS%` / `%TOTAL%` are substituted with the
// 1-based position and the item count, matching the token style used across
// the library.

export const defaultReorderableListTranslationMap = {
    /** Read once when a draggable handle receives focus. */
    instructions:
        "To reorder, press Space or Enter to pick up the item, use the arrow keys to move it, then press Space or Enter to drop, or Escape to cancel.",
    /** Announced when an item is picked up. */
    announcePickedUp: "Picked up the item at position %POS% of %TOTAL%.",
    /** Announced as the item is moved over a new position. */
    announceMovedOver: "Item moved to position %POS% of %TOTAL%.",
    /** Announced when the item is dropped. */
    announceDropped: "Item dropped at position %POS% of %TOTAL%.",
    /** Announced when reordering is cancelled (Escape / dropped nowhere). */
    announceCancelled: "Reordering cancelled. The item returned to its original position.",
};

export type ReorderableListTranslationMap = Partial<
    typeof defaultReorderableListTranslationMap
>;
export const reorderableListTranslationMapKeys = Object.keys(
    defaultReorderableListTranslationMap,
) as (keyof typeof defaultReorderableListTranslationMap)[];

// ============================================================================
// PARTS
// ============================================================================

/** Permissive prop bag for one visual part — merged with the component's
 *  internal defaults via `mergeProps` (className concat-deduped, style
 *  shallow-merged, on* handlers chained). */
type PartProps = Record<string, unknown>;

export interface ReorderableListParts {
    /** The list container (`<ul>`). */
    root?: PartProps;
    /** Each row wrapper (`<li>`) — applied to both sortable and locked rows. */
    item?: PartProps;
}

// ============================================================================
// RENDER-PROP TYPES
// ============================================================================

/** Props the consumer spreads onto the element that should start a drag
 *  (a grip handle). Carries dnd-kit's activator listeners, the ARIA
 *  attributes, the activator ref, and `touch-action: none` so touch drags
 *  don't scroll the page. For locked rows this is an inert empty bag. */
export type DragHandleProps = HTMLAttributes<HTMLElement> & {
    ref?: (element: HTMLElement | null) => void;
};

export interface ReorderableItemRenderArgs<T> {
    /** The item being rendered. */
    item: T;
    /** Its index within `items` (display order). */
    index: number;
    /** True while THIS row is the one being dragged. */
    isDragging: boolean;
    /** True for pinned / non-draggable rows (see `lockedIds`). */
    isLocked: boolean;
    /** Spread onto the drag-handle element. Inert (`{}`) for locked rows. */
    dragHandleProps: DragHandleProps;
}

/** Detail passed alongside the new order on every committed reorder. */
export interface ReorderMeta {
    /** Id of the moved item. */
    id: string;
    /** Its index in `items` before the move. */
    fromIndex: number;
    /** Its index in `items` after the move. */
    toIndex: number;
}

// ============================================================================
// COMPONENT PROPS
// ============================================================================

export interface ReorderableListProps<T> {
    /** Items in their current display order (controlled). */
    items: T[];
    /** Stable, unique id accessor for an item. */
    getId: (item: T) => string;
    /** Render one row. MUST spread `dragHandleProps` onto the drag handle. */
    renderItem: (args: ReorderableItemRenderArgs<T>) => ReactNode;
    /**
     * Fired after a committed reorder (pointer drop or keyboard drop) with
     * the FULL new id order (locked items keep their slots) and a `meta`
     * describing the move. Persistence-agnostic: the consumer updates local
     * state and/or fires a request + rollback.
     */
    onReorder: (newOrderIds: string[], meta: ReorderMeta) => void;
    /**
     * Pinned / non-draggable items — either an explicit id list or a
     * predicate. Locked rows render statically and keep their index; the
     * unlocked rows reorder among the remaining slots.
     */
    lockedIds?: string[];
    /** Predicate alternative to `lockedIds` (takes precedence when both set). */
    isItemLocked?: (item: T) => boolean;
    /** Disable all dragging (e.g. while a reorder request is in flight). */
    disabled?: boolean;
    /**
     * Optional custom drag-overlay preview (the copy that follows the
     * cursor). Defaults to the row itself rendered via `renderItem`.
     */
    renderOverlay?: (item: T) => ReactNode;
    translationMap?: ReorderableListTranslationMap;
    parts?: ReorderableListParts;
    /** Shorthand for `parts.root.className`. */
    className?: string;
    /** Accessible name for the list (`aria-label` on the `<ul>`). */
    "aria-label"?: string;
}

// Inert handle props for locked rows / the overlay copy.
const INERT_HANDLE: DragHandleProps = {};

// ============================================================================
// PURE REORDER MATH
// ============================================================================

/**
 * Move the `activeId` row to the `overId` row's slot among the UNLOCKED rows,
 * keeping locked rows pinned to their absolute indices. Returns the full new
 * id order + move meta, or `null` when the move is a no-op or either id is not
 * an unlocked (sortable) row.
 *
 * Pure — no dnd-kit, no DOM — so the locked-preservation logic is unit-testable
 * in isolation.
 */
export function computeReorder<T>(
    items: T[],
    getId: (item: T) => string,
    isLocked: (item: T) => boolean,
    activeId: string,
    overId: string,
): { newOrderIds: string[]; meta: ReorderMeta } | null {
    if (activeId === overId) return null;
    const sortableIds = items.filter((it) => !isLocked(it)).map(getId);
    const from = sortableIds.indexOf(activeId);
    const to = sortableIds.indexOf(overId);
    if (from === -1 || to === -1) return null;

    // Reorder the unlocked subsequence, then splice it back into the full
    // order so locked rows keep their absolute slots.
    const newSortable = arrayMove(sortableIds, from, to);
    let s = 0;
    const newOrderIds = items.map((it) =>
        isLocked(it) ? getId(it) : newSortable[s++],
    );

    const fullIndex = (id: string) =>
        items.findIndex((it) => getId(it) === id);
    return {
        newOrderIds,
        meta: {
            id: activeId,
            fromIndex: fullIndex(activeId),
            toIndex: fullIndex(overId),
        },
    };
}

// ============================================================================
// SORTABLE ROW — one draggable row
// ============================================================================
//
// Scoped as its own component so `useSortable` is called once per row (a
// hook inside `items.map(...)` would only register the first iteration).

interface SortableRowProps {
    id: string;
    disabled: boolean;
    itemPart?: PartProps;
    children: (args: {
        isDragging: boolean;
        dragHandleProps: DragHandleProps;
    }) => ReactNode;
}

function SortableRow({ id, disabled, itemPart, children }: SortableRowProps): ReactNode {
    const {
        attributes,
        listeners,
        setNodeRef,
        setActivatorNodeRef,
        transform,
        transition,
        isDragging,
    } = useSortable({ id, disabled });

    const style: CSSProperties = {
        transform: CSS.Transform.toString(transform),
        transition,
        // Lift the dragged row above its siblings; fade it as the in-place
        // "ghost" while the DragOverlay copy follows the cursor.
        zIndex: isDragging ? 1 : undefined,
        opacity: isDragging ? 0.4 : undefined,
    };

    const dragHandleProps: DragHandleProps = {
        ...attributes,
        ...listeners,
        ref: setActivatorNodeRef,
        // Pointer drags on touch devices must not scroll the page.
        style: { touchAction: "none" },
    };

    return (
        <li
            ref={setNodeRef}
            style={style}
            {...mergeProps({ className: styles.item }, itemPart)}
        >
            {children({ isDragging, dragHandleProps })}
        </li>
    );
}

// ============================================================================
// COMPONENT
// ============================================================================

export default function ReorderableList<T>({
    items,
    getId,
    renderItem,
    onReorder,
    lockedIds,
    isItemLocked,
    disabled = false,
    renderOverlay,
    translationMap,
    parts,
    className,
    "aria-label": ariaLabel,
}: ReorderableListProps<T>): ReactNode {
    // Lightweight token-substituting translator (no next-intl dependency in
    // the library; the consumer passes resolved strings via translationMap).
    const t = useCallback(
        (
            key: keyof typeof defaultReorderableListTranslationMap,
            pos?: number,
            total?: number,
        ): string => {
            let s = (translationMap?.[key] ??
                defaultReorderableListTranslationMap[key]) as string;
            if (pos !== undefined) s = s.replace("%POS%", String(pos));
            if (total !== undefined) s = s.replace("%TOTAL%", String(total));
            return s;
        },
        [translationMap],
    );

    const isLocked = useCallback(
        (item: T): boolean => {
            if (isItemLocked) return isItemLocked(item);
            if (lockedIds) return lockedIds.includes(getId(item));
            return false;
        },
        [isItemLocked, lockedIds, getId],
    );

    // Sortable (unlocked) ids in display order — the set dnd-kit manages.
    const sortableIds = useMemo(
        () => items.filter((it) => !isLocked(it)).map(getId),
        [items, isLocked, getId],
    );

    // O(1) id → display index lookup, used by the a11y announcements and the
    // reorder meta.
    const indexById = useMemo(() => {
        const m = new Map<string, number>();
        items.forEach((it, i) => m.set(getId(it), i));
        return m;
    }, [items, getId]);

    const sensors = useSensors(
        useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
        useSensor(KeyboardSensor, {
            coordinateGetter: sortableKeyboardCoordinates,
        }),
    );

    const [activeId, setActiveId] = useState<string | null>(null);
    const activeItem = useMemo(
        () =>
            activeId === null
                ? null
                : items.find((it) => getId(it) === activeId) ?? null,
        [activeId, items, getId],
    );

    const handleDragStart = (event: DragStartEvent) => {
        setActiveId(String(event.active.id));
    };

    const handleDragCancel = () => {
        setActiveId(null);
    };

    const handleDragEnd = (event: DragEndEvent) => {
        setActiveId(null);
        const { active, over } = event;
        if (!over) return;
        const result = computeReorder(
            items,
            getId,
            isLocked,
            String(active.id),
            String(over.id),
        );
        if (result) onReorder(result.newOrderIds, result.meta);
    };

    // ─── Accessibility: live-region announcements ─────────────────────────
    const total = items.length;
    const pos1 = (id: string) => (indexById.get(id) ?? 0) + 1;
    const announcements: Announcements = {
        onDragStart: ({ active }) =>
            t("announcePickedUp", pos1(String(active.id)), total),
        onDragOver: ({ over }) =>
            over ? t("announceMovedOver", pos1(String(over.id)), total) : undefined,
        onDragEnd: ({ over }) =>
            over ? t("announceDropped", pos1(String(over.id)), total) : undefined,
        onDragCancel: () => t("announceCancelled"),
    };
    const screenReaderInstructions: ScreenReaderInstructions = {
        draggable: t("instructions"),
    };

    const rootProps = mergeProps(
        {
            className: classNames(styles.list, className),
            role: "list",
            "aria-label": ariaLabel,
        },
        parts?.root,
    );

    return (
        <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragStart={handleDragStart}
            onDragEnd={handleDragEnd}
            onDragCancel={handleDragCancel}
            accessibility={{ announcements, screenReaderInstructions }}
        >
            <SortableContext
                items={sortableIds}
                strategy={verticalListSortingStrategy}
            >
                <ul {...rootProps}>
                    {items.map((item, index) => {
                        const id = getId(item);
                        if (isLocked(item)) {
                            return (
                                <li
                                    key={id}
                                    {...mergeProps(
                                        { className: styles.item },
                                        parts?.item,
                                    )}
                                >
                                    {renderItem({
                                        item,
                                        index,
                                        isDragging: false,
                                        isLocked: true,
                                        dragHandleProps: INERT_HANDLE,
                                    })}
                                </li>
                            );
                        }
                        return (
                            <SortableRow
                                key={id}
                                id={id}
                                disabled={disabled}
                                itemPart={parts?.item}
                            >
                                {({ isDragging, dragHandleProps }) =>
                                    renderItem({
                                        item,
                                        index,
                                        isDragging,
                                        isLocked: false,
                                        dragHandleProps,
                                    })
                                }
                            </SortableRow>
                        );
                    })}
                </ul>
            </SortableContext>

            {/* Floating copy that follows the cursor. Rendered in a portal
                layer so its transform never feeds back into the list's
                scroll math. Defaults to the row itself (inert handle). */}
            <DragOverlay>
                {activeItem !== null
                    ? renderOverlay
                        ? renderOverlay(activeItem)
                        : renderItem({
                              item: activeItem,
                              index: indexById.get(getId(activeItem)) ?? 0,
                              isDragging: true,
                              isLocked: false,
                              dragHandleProps: INERT_HANDLE,
                          })
                    : null}
            </DragOverlay>
        </DndContext>
    );
}
