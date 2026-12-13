/**
 * @fileoverview Hook for calculating DAG layout from measurements.
 *
 * This hook orchestrates the DAG layout calculation process, taking
 * measured node dimensions and producing positioned nodes with
 * x,y coordinates ready for rendering.
 *
 * It handles:
 * - Cycle detection (returns error if graph has cycles)
 * - DAG layout calculation using Sugiyama algorithm
 * - Filtering visible nodes based on collapse state
 * - Extracting connections between visible nodes
 * - Calculating graph bounds for viewport sizing
 *
 * @module canvasFlowChart/hooks/useGraphLayout
 *
 * @example
 * ```tsx
 * const { nodes, connections, bounds, isLoading, error } = useGraphLayout(
 *   dagData,
 *   measurements,
 *   layoutConfig,
 *   collapsedNodes
 * );
 *
 * if (error) {
 *   return <CycleError cycleNodes={error.cycleNodes} />;
 * }
 * ```
 */

import { useMemo } from 'react';
import type {
    DAGInput,
    PositionedDAGNode,
    DAGConnection,
    TreeBounds,
    LayoutConfig,
    NodeMeasurement,
    CycleError,
} from '../types';
import { detectCycles, buildAdjacencyLists, getVisibleDAGNodes, getDAGConnections } from '../utils/dagHelpers';
import { calculateDAGLayout, calculateDAGBounds } from '../utils/dagLayoutAlgorithm';

/**
 * Return type for the useGraphLayout hook.
 */
export interface UseGraphLayoutResult {
    /** All positioned nodes (after visibility filtering) */
    nodes: PositionedDAGNode[];
    /** Connections between visible nodes */
    connections: DAGConnection[];
    /** Bounding box of visible graph */
    bounds: TreeBounds;
    /** True while measurements are pending */
    isLoading: boolean;
    /** Cycle error if graph contains cycles, null otherwise */
    error: CycleError | null;
}

/**
 * Hook to calculate positioned DAG layout from node measurements.
 *
 * This hook is the bridge between raw DAG data and rendered output.
 * It uses memoization to avoid recalculating layout unless inputs change.
 *
 * The layout process:
 * 1. Detect cycles (fail early if graph is not a DAG)
 * 2. Calculate positions using Sugiyama algorithm
 * 3. Filter to visible nodes (respecting DAG collapse semantics)
 * 4. Extract connections between visible nodes
 * 5. Calculate bounds for SVG viewport sizing
 *
 * @param data - DAG input (nodes and edges)
 * @param measurements - Map of node ID to measured dimensions
 * @param layout - Layout configuration (direction, spacing, etc.)
 * @param collapsedNodes - Set of node IDs that are collapsed
 * @returns Object with positioned nodes, connections, bounds, loading state, and error
 *
 * @example
 * ```tsx
 * function DAGChart({ data, config }) {
 *   const { measurements, isMeasuring } = useDAGNodeMeasurement(data, config);
 *   const [collapsed, setCollapsed] = useState(new Set<string>());
 *
 *   const { nodes, connections, bounds, error } = useGraphLayout(
 *     data,
 *     measurements,
 *     config,
 *     collapsed
 *   );
 *
 *   if (error) {
 *     return <div>Cycle detected: {error.cycleNodes.join(' → ')}</div>;
 *   }
 *
 *   return (
 *     <svg viewBox={`0 0 ${bounds.width} ${bounds.height}`}>
 *       {connections.map(conn => <Connector key={...} {...conn} />)}
 *       {nodes.map(node => <Node key={node.id} {...node} />)}
 *     </svg>
 *   );
 * }
 * ```
 */
export function useGraphLayout(
    data: DAGInput,
    measurements: Map<string, NodeMeasurement>,
    layout: LayoutConfig,
    collapsedNodes: Set<string>
): UseGraphLayoutResult {
    // Check for cycles first (memoized)
    const cycleResult = useMemo(() => {
        const nodeIds = Object.keys(data.nodes);
        if (nodeIds.length === 0) {
            return { isAcyclic: true as const };
        }
        return detectCycles(data.nodes, data.edges);
    }, [data.nodes, data.edges]);

    // Build adjacency lists for visibility calculations
    const adjacencyLists = useMemo(() => {
        return buildAdjacencyLists(data.nodes, data.edges);
    }, [data.nodes, data.edges]);

    // Calculate all node positions (memoized)
    const positionedNodes = useMemo(() => {
        // Don't calculate if there's a cycle
        if ('hasCycle' in cycleResult) {
            return [];
        }

        const nodeIds = Object.keys(data.nodes);
        // Don't calculate until measurements are ready
        if (measurements.size === 0 && nodeIds.length > 0) {
            return [];
        }

        return calculateDAGLayout(data, measurements, layout, collapsedNodes);
    }, [data, measurements, layout, collapsedNodes, cycleResult]);

    // Filter to visible nodes based on DAG collapse rules
    const visibleNodes = useMemo(() => {
        if ('hasCycle' in cycleResult) {
            return [];
        }
        return getVisibleDAGNodes(positionedNodes, collapsedNodes, adjacencyLists.parents);
    }, [positionedNodes, collapsedNodes, adjacencyLists.parents, cycleResult]);

    // Extract connections between visible nodes
    const connections = useMemo(() => {
        if ('hasCycle' in cycleResult) {
            return [];
        }
        return getDAGConnections(visibleNodes, data.edges, collapsedNodes);
    }, [visibleNodes, data.edges, collapsedNodes, cycleResult]);

    // Calculate bounding box of visible graph
    const bounds = useMemo((): TreeBounds => {
        const calculated = calculateDAGBounds(visibleNodes);
        return {
            minX: calculated.minX,
            minY: calculated.minY,
            maxX: calculated.maxX,
            maxY: calculated.maxY,
            width: calculated.width,
            height: calculated.height,
        };
    }, [visibleNodes]);

    // Determine loading state
    const nodeIds = Object.keys(data.nodes);
    const isLoading = measurements.size === 0 && nodeIds.length > 0;

    // Determine error state
    const error: CycleError | null = 'hasCycle' in cycleResult ? cycleResult : null;

    return {
        nodes: visibleNodes,
        connections,
        bounds,
        isLoading,
        error,
    };
}

export default useGraphLayout;
