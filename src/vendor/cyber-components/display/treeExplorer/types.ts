import type { CSSProperties, ReactNode } from "react";

// ============================================================================
// Core Types
// ============================================================================

/** Identifier type accepted for a tree node and everywhere ids flow. */
export type TreeNodeId = string | number;

/**
 * Minimum input contract for a node.
 *
 * The component consumes a FLAT list of nodes and builds the forest itself
 * from `parentId`. A node whose `parentId` is `null`, points at a missing
 * node, points at itself, or participates in a cycle is rendered at ROOT —
 * never dropped, never an infinite loop (mirrors etymolog's corrupt-import
 * stance: render what you have, tame the cycle with visited guards).
 */
export interface TreeExplorerNode {
    /** Unique id. Duplicate ids collapse to a single node (last one wins). */
    id: TreeNodeId;
    /** Parent id, or `null` for a root node. */
    parentId: TreeNodeId | null;
}

/**
 * Context handed to every render prop for a node.
 */
export interface TreeNodeContext {
    /** 0-based depth of this node (uncapped; the visual indent caps separately). */
    level: number;
    /** Whether this node's content region is currently open. */
    isExpanded: boolean;
    /** Toggle this node's expansion (no-op for a non-expandable leaf). */
    toggle: () => void;
    /** Number of direct CHILD TREE nodes (not caller items). */
    childCount: number;
}

/** A label that is either a static string or derived per node. */
export type TreeNodeLabel<T> = string | ((node: T, ctx: TreeNodeContext) => string);

// ============================================================================
// Styling Props (parts API — mirrors DataGalleryStylingProps at small scale)
// ============================================================================

/**
 * Class/style hooks for each sub-part. All optional — supply only what you
 * need. Applied as `classNames(defaultClass, parts.<x>?.className)` +
 * `style={parts.<x>?.style}`, so a consumer can restyle any part without the
 * component leaking internal refs.
 */
export interface TreeExplorerStylingProps {
    /** Root region wrapper (`<div role="tree"...>` — actually a disclosure region). */
    root?: { className?: string; style?: CSSProperties };
    /** Any `<ul role="list">` (top level and every nested child list). */
    list?: { className?: string; style?: CSSProperties };
    /** Each `<li>` node wrapper. */
    item?: { className?: string; style?: CSSProperties };
    /** The header ROW flex container ([toggle-button][endSlot]). */
    row?: { className?: string; style?: CSSProperties };
    /** The disclosure toggle `<button>`. */
    toggleButton?: { className?: string; style?: CSSProperties };
    /** The chevron glyph (decorative, aria-hidden). */
    chevron?: { className?: string; style?: CSSProperties };
    /** Wrapper around the caller's `renderNodeHeader` output inside the button. */
    headerContent?: { className?: string; style?: CSSProperties };
    /** Wrapper around the caller's `endSlot` output (OUTSIDE the button). */
    endSlot?: { className?: string; style?: CSSProperties };
    /** The expandable content region shown when a node is open. */
    content?: { className?: string; style?: CSSProperties };
}

// ============================================================================
// Component Props
// ============================================================================

/**
 * TreeExplorer props.
 * @template T - node type, must extend {@link TreeExplorerNode}.
 */
export interface TreeExplorerProps<T extends TreeExplorerNode> {
    // ========== Data ==========
    /** FLAT list of nodes. The forest is built internally from `parentId`. */
    nodes: readonly T[];
    /**
     * Total order used to sort siblings (roots and each node's children).
     * Omit to keep the input order. Should be a TOTAL order (position → name →
     * id is the etymolog convention) so sorting is stable/deterministic.
     */
    compareNodes?: (a: T, b: T) => number;

    // ========== Expansion (controlled OR uncontrolled) ==========
    /**
     * Controlled expanded set. When provided the component does not own the
     * state — pair it with {@link onExpandedChange}. Mirrors DataGallery's
     * `collapsedCategories`/`onCategoryToggle` dual-mode precedent.
     */
    expandedIds?: ReadonlySet<TreeNodeId>;
    /** Called with the NEXT expanded set whenever expansion changes. */
    onExpandedChange?: (next: ReadonlySet<TreeNodeId>) => void;
    /** Initial expanded set for uncontrolled mode. Ignored when controlled. */
    defaultExpandedIds?: Iterable<TreeNodeId>;

    // ========== Renderers ==========
    /** Header content for a node, rendered INSIDE the toggle button. Required. */
    renderNodeHeader: (node: T, ctx: TreeNodeContext) => ReactNode;
    /**
     * Caller payload shown in the content region below the child subtree when
     * a node is expanded (etymolog's capped card grid). When present the node
     * is always expandable.
     */
    renderNodeContent?: (node: T, ctx: TreeNodeContext) => ReactNode;
    /**
     * Fallback rendered inside the content region for an expanded node that has
     * neither child tree nodes nor `renderNodeContent` output. When present the
     * node is always expandable.
     */
    renderEmptyNode?: (node: T, ctx: TreeNodeContext) => ReactNode;
    /**
     * Per-row actions (CRUD menu) rendered OUTSIDE the toggle button — a button
     * inside a button is invalid HTML, so the row is a flex div holding
     * [toggle-button][endSlot].
     */
    endSlot?: (node: T, ctx: TreeNodeContext) => ReactNode;

    // ========== Accessibility labels (overridable) ==========
    /**
     * Accessible name of a COLLAPSED node's toggle (the action expands it).
     * Default `"Expand"`. String or per-node function.
     */
    expandLabel?: TreeNodeLabel<T>;
    /**
     * Accessible name of an EXPANDED node's toggle (the action collapses it).
     * Default `"Collapse"`. String or per-node function.
     */
    collapseLabel?: TreeNodeLabel<T>;

    // ========== Layout ==========
    /**
     * Depth (0-based) at which the horizontal indent stops growing. Deeper
     * nodes keep the continuous guide line but no extra offset. Default `4`.
     */
    indentCap?: number;

    // ========== Styling ==========
    /** Class/style hooks for sub-parts. */
    styling?: TreeExplorerStylingProps;

    // ========== Region a11y ==========
    /** Accessible label for the tree region. */
    ariaLabel?: string;
    /** Id of an element that labels the tree region. */
    ariaLabelledBy?: string;
}
