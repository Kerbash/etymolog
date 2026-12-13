/**
 * @fileoverview Hook for managing flow chart collapse/expand state.
 *
 * This hook manages which nodes are collapsed (hiding their descendants)
 * in the flow chart. It supports both controlled and uncontrolled modes:
 *
 * - **Uncontrolled**: State managed internally, use `defaultCollapsedNodes`
 * - **Controlled**: State managed externally, use `collapsedNodes` + `onCollapsedNodesChange`
 *
 * @module canvasFlowChart/hooks/useFlowChartState
 *
 * @example
 * ```tsx
 * // Uncontrolled mode
 * const { collapsedNodes, toggleNode } = useFlowChartState({
 *   defaultCollapsedNodes: ['node-2']
 * });
 *
 * // Controlled mode
 * const [collapsed, setCollapsed] = useState(new Set(['node-2']));
 * const { toggleNode } = useFlowChartState({
 *   collapsedNodes: collapsed,
 *   onCollapsedNodesChange: setCollapsed
 * });
 * ```
 */

import { useState, useCallback } from 'react';

/**
 * Options for the useFlowChartState hook.
 */
interface UseFlowChartStateOptions {
    /** Initially collapsed node IDs (uncontrolled mode) */
    defaultCollapsedNodes?: string[];
    /** Current collapsed node IDs (controlled mode) */
    collapsedNodes?: Set<string>;
    /** Called when collapsed state changes (controlled mode) */
    onCollapsedNodesChange?: (collapsed: Set<string>) => void;
    /** Called when a node is toggled */
    onNodeToggle?: (nodeId: string, isExpanded: boolean) => void;
}

/**
 * Return type for the useFlowChartState hook.
 */
interface UseFlowChartStateResult {
    /** Current set of collapsed node IDs */
    collapsedNodes: Set<string>;
    /** Toggle a node's collapsed state */
    toggleNode: (nodeId: string) => void;
    /** Expand a specific node */
    expandNode: (nodeId: string) => void;
    /** Collapse a specific node */
    collapseNode: (nodeId: string) => void;
    /** Expand all nodes */
    expandAll: () => void;
    /** Collapse multiple nodes at once */
    collapseAll: (nodeIds: string[]) => void;
    /** Check if a node is collapsed */
    isCollapsed: (nodeId: string) => boolean;
}

/**
 * Hook to manage node collapse/expand state.
 *
 * Provides methods for toggling, expanding, and collapsing nodes
 * in the flow chart. Supports both controlled and uncontrolled patterns.
 *
 * **Uncontrolled mode**: Pass `defaultCollapsedNodes` for initial state.
 * The hook manages state internally.
 *
 * **Controlled mode**: Pass `collapsedNodes` (Set) and `onCollapsedNodesChange`.
 * You manage the state externally.
 *
 * @param options - Configuration options
 * @returns Object with collapsed state and manipulation methods
 *
 * @example
 * ```tsx
 * function FlowChart({ data }) {
 *   const {
 *     collapsedNodes,
 *     toggleNode,
 *     expandAll,
 *   } = useFlowChartState({
 *     defaultCollapsedNodes: [],
 *     onNodeToggle: (id, expanded) => {
 *       console.log(`Node ${id} is now ${expanded ? 'expanded' : 'collapsed'}`);
 *     }
 *   });
 *
 *   return (
 *     <>
 *       <button onClick={expandAll}>Expand All</button>
 *       <FlowChartCanvas
 *         collapsedNodes={collapsedNodes}
 *         onNodeToggle={toggleNode}
 *       />
 *     </>
 *   );
 * }
 * ```
 */
export function useFlowChartState({
    defaultCollapsedNodes = [],
    collapsedNodes: controlledCollapsed,
    onCollapsedNodesChange,
    onNodeToggle,
}: UseFlowChartStateOptions): UseFlowChartStateResult {
    // Internal state for uncontrolled mode
    const [internalCollapsed, setInternalCollapsed] = useState<Set<string>>(
        () => new Set(defaultCollapsedNodes)
    );

    // Determine if we're in controlled mode
    const isControlled = controlledCollapsed !== undefined;

    // Use controlled or internal state
    const collapsedNodes = isControlled ? controlledCollapsed : internalCollapsed;

    /**
     * Updates the collapsed state, handling both controlled and uncontrolled modes.
     */
    const updateCollapsed = useCallback(
        (newCollapsed: Set<string>) => {
            if (!isControlled) {
                setInternalCollapsed(newCollapsed);
            }
            onCollapsedNodesChange?.(newCollapsed);
        },
        [isControlled, onCollapsedNodesChange]
    );

    /**
     * Toggles a node between collapsed and expanded states.
     */
    const toggleNode = useCallback(
        (nodeId: string) => {
            const newCollapsed = new Set(collapsedNodes);
            const wasCollapsed = newCollapsed.has(nodeId);

            if (wasCollapsed) {
                newCollapsed.delete(nodeId);
            } else {
                newCollapsed.add(nodeId);
            }

            updateCollapsed(newCollapsed);
            // wasCollapsed means it's now expanded
            onNodeToggle?.(nodeId, wasCollapsed);
        },
        [collapsedNodes, updateCollapsed, onNodeToggle]
    );

    /**
     * Expands a specific node (no-op if already expanded).
     */
    const expandNode = useCallback(
        (nodeId: string) => {
            if (!collapsedNodes.has(nodeId)) return;

            const newCollapsed = new Set(collapsedNodes);
            newCollapsed.delete(nodeId);
            updateCollapsed(newCollapsed);
            onNodeToggle?.(nodeId, true);
        },
        [collapsedNodes, updateCollapsed, onNodeToggle]
    );

    /**
     * Collapses a specific node (no-op if already collapsed).
     */
    const collapseNode = useCallback(
        (nodeId: string) => {
            if (collapsedNodes.has(nodeId)) return;

            const newCollapsed = new Set(collapsedNodes);
            newCollapsed.add(nodeId);
            updateCollapsed(newCollapsed);
            onNodeToggle?.(nodeId, false);
        },
        [collapsedNodes, updateCollapsed, onNodeToggle]
    );

    /**
     * Expands all nodes (clears collapsed set).
     */
    const expandAll = useCallback(() => {
        updateCollapsed(new Set());
    }, [updateCollapsed]);

    /**
     * Collapses multiple nodes at once.
     */
    const collapseAll = useCallback(
        (nodeIds: string[]) => {
            updateCollapsed(new Set(nodeIds));
        },
        [updateCollapsed]
    );

    /**
     * Checks if a specific node is collapsed.
     */
    const isCollapsed = useCallback(
        (nodeId: string) => collapsedNodes.has(nodeId),
        [collapsedNodes]
    );

    return {
        collapsedNodes,
        toggleNode,
        expandNode,
        collapseNode,
        expandAll,
        collapseAll,
        isCollapsed,
    };
}

export default useFlowChartState;
