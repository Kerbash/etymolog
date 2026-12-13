import { useCallback, useState } from "react";
import type { TreeNodeId } from "./types";

/**
 * Options for {@link useTreeState}. Dual-mode, mirroring DataGallery's
 * `collapsedCategories`/`onCategoryToggle` precedent:
 *
 * - **Controlled**: pass `expandedIds` (and usually `onExpandedChange`). The
 *   hook never mutates internal state; the parent owns the set.
 * - **Uncontrolled**: omit `expandedIds`; seed with `defaultExpandedIds`. The
 *   hook owns the set and still calls `onExpandedChange` on every change.
 */
export interface UseTreeStateOptions {
    /** Controlled expanded set. Presence switches the hook to controlled mode. */
    expandedIds?: ReadonlySet<TreeNodeId>;
    /** Called with the NEXT set whenever expansion changes (both modes). */
    onExpandedChange?: (next: ReadonlySet<TreeNodeId>) => void;
    /** Initial expanded set for uncontrolled mode. */
    defaultExpandedIds?: Iterable<TreeNodeId>;
}

/** Headless expansion state for a tree. */
export interface TreeState {
    /** The current expanded set (controlled set or internal). */
    expandedIds: ReadonlySet<TreeNodeId>;
    /** Whether `id` is expanded. */
    isExpanded: (id: TreeNodeId) => boolean;
    /** Flip `id`'s expansion. */
    toggle: (id: TreeNodeId) => void;
    /** Expand `id` (no-op if already expanded). */
    expand: (id: TreeNodeId) => void;
    /** Collapse `id` (no-op if already collapsed). */
    collapse: (id: TreeNodeId) => void;
    /** Collapse everything (no-op if nothing is expanded). */
    collapseAll: () => void;
}

/**
 * Headless hook driving a tree's expanded set. Exported so callers can own
 * expansion (e.g. persist it to localStorage) and hand `expandedIds` +
 * `onExpandedChange` back to `<TreeExplorer>`, or just read the returned API.
 */
export function useTreeState(options: UseTreeStateOptions = {}): TreeState {
    const { expandedIds: controlled, onExpandedChange, defaultExpandedIds } = options;

    const isControlled = controlled !== undefined;

    // Internal state seeded once for uncontrolled mode. `defaultExpandedIds`
    // changing later is intentionally ignored (initial-value semantics), the
    // same convention DataGallery uses for `defaultCollapsedCategories`.
    const [internal, setInternal] = useState<ReadonlySet<TreeNodeId>>(
        () => new Set(defaultExpandedIds ?? []),
    );

    const expandedIds = isControlled ? controlled : internal;

    const commit = useCallback(
        (next: ReadonlySet<TreeNodeId>) => {
            if (!isControlled) setInternal(next);
            onExpandedChange?.(next);
        },
        [isControlled, onExpandedChange],
    );

    const isExpanded = useCallback((id: TreeNodeId) => expandedIds.has(id), [expandedIds]);

    const setExpanded = useCallback(
        (id: TreeNodeId, willExpand: boolean) => {
            if (expandedIds.has(id) === willExpand) return; // no-op, avoid a needless commit
            const next = new Set(expandedIds);
            if (willExpand) next.add(id);
            else next.delete(id);
            commit(next);
        },
        [expandedIds, commit],
    );

    const toggle = useCallback((id: TreeNodeId) => setExpanded(id, !expandedIds.has(id)), [setExpanded, expandedIds]);
    const expand = useCallback((id: TreeNodeId) => setExpanded(id, true), [setExpanded]);
    const collapse = useCallback((id: TreeNodeId) => setExpanded(id, false), [setExpanded]);

    const collapseAll = useCallback(() => {
        if (expandedIds.size === 0) return;
        commit(new Set<TreeNodeId>());
    }, [expandedIds, commit]);

    return { expandedIds, isExpanded, toggle, expand, collapse, collapseAll };
}
