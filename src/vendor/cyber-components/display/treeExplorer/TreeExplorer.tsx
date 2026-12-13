"use client";

/**
 * TreeExplorer — a generic, framework-agnostic collapsible directory tree.
 *
 * ── A11y model: DISCLOSURE, not `role="tree"` ──────────────────────────────
 * A strict WAI-ARIA `tree` owns ALL arrow-key focus (roving tabindex over its
 * items). This component exists to show arbitrary interactive payload inside an
 * expanded node (etymolog embeds a card GRID with its own links/buttons), and a
 * roving-focus tree would fight that payload for the Arrow keys. So instead this
 * is a set of nested DISCLOSURE widgets: each node header is a real `<button>`
 * with `aria-expanded` + `aria-controls`, wrapped in `<ul role="list">`/`<li>`.
 * Focus follows normal tab order (every button and every embedded control is a
 * natural tab stop). ArrowLeft/ArrowRight on a header button are PROGRESSIVE
 * ENHANCEMENT (collapse/→parent, expand/→first child) — never the only way to
 * operate the tree.
 *
 * ── Framework-agnostic ─────────────────────────────────────────────────────
 * No `next`, no `react-router-dom`, no app imports. Links and actions arrive
 * from the caller via render props (`renderNodeHeader`, `endSlot`, …).
 *
 * ── Row shape ──────────────────────────────────────────────────────────────
 * Each row is a flex div holding [toggle `<button>`][`endSlot`]. `endSlot`
 * lives OUTSIDE the button because a button inside a button is invalid HTML
 * (and double-fires clicks).
 */

import { useCallback, useId, useMemo } from "react";
import type { KeyboardEvent, ReactNode } from "react";
import classNames from "classnames";

import styles from "./treeExplorer.module.scss";
import { buildForest, type TreeForestNode } from "./buildForest";
import { useTreeState } from "./useTreeState";
import type {
    TreeExplorerNode,
    TreeExplorerProps,
    TreeNodeContext,
    TreeNodeId,
    TreeNodeLabel,
} from "./types";

// Data attributes used only for keyboard traversal between header buttons.
const ROW_ATTR = "data-tree-row";
const CONTENT_ATTR = "data-tree-content";

function resolveLabel<T extends TreeExplorerNode>(
    label: TreeNodeLabel<T> | undefined,
    fallback: string,
    node: T,
    ctx: TreeNodeContext,
): string {
    if (typeof label === "function") return label(node, ctx);
    return label ?? fallback;
}

/** Find the header button belonging to a row/li element (direct child of its row div). */
function headerButtonOf(li: Element | null): HTMLButtonElement | null {
    if (!li) return null;
    for (const child of Array.from(li.children)) {
        if (child.hasAttribute(ROW_ATTR)) {
            const btn = child.querySelector("button");
            return (btn as HTMLButtonElement) ?? null;
        }
    }
    return null;
}

export default function TreeExplorer<T extends TreeExplorerNode>({
    nodes,
    compareNodes,
    expandedIds,
    onExpandedChange,
    defaultExpandedIds,
    renderNodeHeader,
    renderNodeContent,
    renderEmptyNode,
    endSlot,
    expandLabel,
    collapseLabel,
    indentCap = 4,
    styling = {},
    ariaLabel,
    ariaLabelledBy,
}: TreeExplorerProps<T>) {
    const tree = useTreeState({ expandedIds, onExpandedChange, defaultExpandedIds });
    const baseId = useId();

    const forest = useMemo(() => buildForest(nodes, compareNodes), [nodes, compareNodes]);

    const contentIdFor = useCallback(
        (id: TreeNodeId) => `${baseId}-content-${String(id)}`,
        [baseId],
    );

    // Keyboard progressive enhancement on a header button.
    const handleKeyDown = useCallback(
        (e: KeyboardEvent<HTMLButtonElement>, id: TreeNodeId, expandable: boolean, isOpen: boolean) => {
            if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;

            const button = e.currentTarget;
            const li = button.closest("li");

            if (e.key === "ArrowRight") {
                if (expandable && !isOpen) {
                    e.preventDefault();
                    tree.expand(id);
                    return;
                }
                if (expandable && isOpen && li) {
                    // Move focus to the first child header button.
                    const content = Array.from(li.children).find((c) => c.hasAttribute(CONTENT_ATTR));
                    const firstList = content?.querySelector("ul");
                    const firstItem = firstList?.querySelector("li");
                    const target = headerButtonOf(firstItem ?? null);
                    if (target) {
                        e.preventDefault();
                        target.focus();
                    }
                }
                return;
            }

            // ArrowLeft
            if (expandable && isOpen) {
                e.preventDefault();
                tree.collapse(id);
                return;
            }
            // Collapsed (or leaf): move focus to the parent header button.
            if (li) {
                const parentList = li.parentElement; // <ul>
                const container = parentList?.parentElement; // content div or root region
                if (container?.hasAttribute(CONTENT_ATTR)) {
                    const parentLi = container.closest("li");
                    const target = headerButtonOf(parentLi);
                    if (target) {
                        e.preventDefault();
                        target.focus();
                    }
                }
            }
        },
        [tree],
    );

    const renderNode = (entry: TreeForestNode<T>, level: number): ReactNode => {
        const { node, children } = entry;
        const childCount = children.length;
        const isOpen = tree.isExpanded(node.id);

        const ctx: TreeNodeContext = {
            level,
            isExpanded: isOpen,
            toggle: () => tree.toggle(node.id),
            childCount,
        };

        // A node is expandable if it has child tree nodes OR the caller can put
        // payload in its content region.
        const expandable = childCount > 0 || renderNodeContent != null || renderEmptyNode != null;
        const contentId = contentIdFor(node.id);

        const headerInner = (
            <span
                className={classNames(styles.headerContent, styling.headerContent?.className)}
                style={styling.headerContent?.style}
            >
                {renderNodeHeader(node, ctx)}
            </span>
        );

        // Indentation is a per-level STEP applied to the content region, so it
        // compounds through nesting and caps cleanly: a node's content indents
        // its children by one step only while `level < indentCap`; past the cap
        // the step is 0, so deeper rows stop moving right but the guide line
        // (drawn on every content region) keeps signalling the nesting.
        const contentStep = level < Math.max(0, indentCap) ? "1" : "0";

        return (
            <li
                key={String(node.id)}
                className={classNames(styles.item, styling.item?.className)}
                style={styling.item?.style}
            >
                <div
                    {...{ [ROW_ATTR]: "" }}
                    className={classNames(styles.row, styling.row?.className)}
                    style={styling.row?.style}
                >
                    {expandable ? (
                        <button
                            type="button"
                            className={classNames(styles.toggleButton, styling.toggleButton?.className)}
                            style={styling.toggleButton?.style}
                            aria-expanded={isOpen}
                            // Only reference the content region while it EXISTS: the
                            // region is unmounted when collapsed, so pointing
                            // aria-controls at its id when closed would be a dangling
                            // IDREF. WAI-ARIA allows aria-controls to be absent until
                            // the controlled element is present.
                            aria-controls={isOpen ? contentId : undefined}
                            aria-label={resolveLabel(
                                isOpen ? collapseLabel : expandLabel,
                                isOpen ? "Collapse" : "Expand",
                                node,
                                ctx,
                            )}
                            onClick={() => tree.toggle(node.id)}
                            onKeyDown={(e) => handleKeyDown(e, node.id, expandable, isOpen)}
                        >
                            <svg
                                className={classNames(
                                    styles.chevron,
                                    isOpen && styles.chevronOpen,
                                    styling.chevron?.className,
                                )}
                                style={styling.chevron?.style}
                                width="16"
                                height="16"
                                viewBox="0 0 16 16"
                                fill="none"
                                aria-hidden="true"
                            >
                                <path
                                    d="M6 4L10 8L6 12"
                                    stroke="currentColor"
                                    strokeWidth="2"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                />
                            </svg>
                            {headerInner}
                        </button>
                    ) : (
                        <div
                            className={classNames(styles.toggleButton, styles.leaf, styling.toggleButton?.className)}
                            style={styling.toggleButton?.style}
                        >
                            <span className={styles.chevronSpacer} aria-hidden="true" />
                            {headerInner}
                        </div>
                    )}
                    {endSlot && (
                        <div
                            className={classNames(styles.endSlot, styling.endSlot?.className)}
                            style={styling.endSlot?.style}
                        >
                            {endSlot(node, ctx)}
                        </div>
                    )}
                </div>

                {expandable && isOpen && (
                    <div
                        id={contentId}
                        {...{ [CONTENT_ATTR]: "" }}
                        className={classNames(styles.content, styling.content?.className)}
                        style={{
                            ...styling.content?.style,
                            ["--tree-explorer-step" as string]: contentStep,
                        }}
                    >
                        {childCount > 0 && (
                            <ul
                                role="list"
                                className={classNames(styles.list, styles.childList, styling.list?.className)}
                                style={styling.list?.style}
                            >
                                {children.map((child) => renderNode(child, level + 1))}
                            </ul>
                        )}
                        {renderNodeContent?.(node, ctx)}
                        {childCount === 0 && renderNodeContent == null && renderEmptyNode?.(node, ctx)}
                    </div>
                )}
            </li>
        );
    };

    return (
        <div
            className={classNames(styles.root, styling.root?.className)}
            style={styling.root?.style}
            aria-label={ariaLabel}
            aria-labelledby={ariaLabelledBy}
        >
            <ul
                role="list"
                className={classNames(styles.list, styling.list?.className)}
                style={styling.list?.style}
            >
                {forest.map((entry) => renderNode(entry, 0))}
            </ul>
        </div>
    );
}
