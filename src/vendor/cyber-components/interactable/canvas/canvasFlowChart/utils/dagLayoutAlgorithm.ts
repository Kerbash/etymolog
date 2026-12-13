/**
 * @fileoverview Sugiyama-based DAG layout algorithm.
 *
 * This module implements a layered DAG layout algorithm based on the
 * Sugiyama method. The algorithm consists of four main phases:
 *
 * 1. **Layer Assignment**: Assign nodes to horizontal layers using
 *    topological sort + longest path.
 *
 * 2. **Dummy Node Insertion**: Insert dummy nodes for edges that span
 *    multiple layers to enable proper edge routing.
 *
 * 3. **Crossing Minimization**: Reorder nodes within layers to minimize
 *    edge crossings using barycentric heuristic.
 *
 * 4. **Node Positioning**: Assign x,y coordinates to nodes within layers.
 *
 * @module canvasFlowChart/utils/dagLayoutAlgorithm
 *
 * @see https://blog.disy.net/sugiyama-method/
 */

import type {
    DAGNodeData,
    DAGEdge,
    DAGInput,
    PositionedDAGNode,
    LayoutConfig,
    NodeMeasurement,
} from '../types';
import { DEFAULT_LAYOUT } from '../types';
import { assignLayers, removeCycles } from './dagHelpers';

/**
 * Represents a dummy node inserted for long edge routing.
 */
interface DummyNode extends DAGNodeData {
    isDummy: true;
    /** Original edge this dummy is part of */
    originalEdge: { sourceId: string; targetId: string };
}

/**
 * Main entry point for DAG layout calculation.
 *
 * Implements the Sugiyama algorithm to position nodes in a layered structure.
 *
 * @param data - The DAG input (nodes as record, edges as array)
 * @param measurements - Map of node ID to measured dimensions
 * @param config - Layout configuration options
 * @param collapsedNodes - Set of node IDs that are collapsed
 * @returns Array of positioned DAG nodes
 *
 * @example
 * ```ts
 * const positioned = calculateDAGLayout(
 *   dagData,
 *   measurements,
 *   { direction: 'vertical' },
 *   new Set()
 * );
 * ```
 */
export function calculateDAGLayout(
    data: DAGInput,
    measurements: Map<string, NodeMeasurement>,
    config: LayoutConfig = {},
    collapsedNodes: Set<string> = new Set()
): PositionedDAGNode[] {
    const layout = { ...DEFAULT_LAYOUT, ...config };

    const nodeIds = Object.keys(data.nodes);
    if (nodeIds.length === 0) {
        return [];
    }

    // Ensure acyclic graph by removing cycles
    // This allows Sugiyama algorithm to run even if input is malformed cyclically.
    // We modify edges but keep nodes as is.
    const cleanEdges = removeCycles(data.nodes, data.edges);

    // Phase 1: Assign layers based on topological sort of the acyclic subgraph
    const nodeLayers = assignLayers(data.nodes, cleanEdges);

    // Phase 2: Insert dummy nodes for long edges using cleanEdges
    const { allNodes, allEdges, dummyIds } = insertDummyNodes(
        data.nodes,
        cleanEdges,
        nodeLayers,
        measurements,
        layout
    );

    // Rebuild adjacency with dummies
    const { children, parents } = buildAdjacencyListsFromEdges(allEdges);

    // Update layers to include dummy nodes
    const allNodeLayers = new Map(nodeLayers);
    for (const [nodeId, nodeData] of Object.entries(allNodes)) {
        if ((nodeData as DummyNode).isDummy) {
            // Layer was set during insertion
            // We need to get it from the node itself
            const existingLayer = allNodeLayers.get(nodeId);
            if (existingLayer === undefined) {
                // This shouldn't happen if insertion is correct
                console.warn(`Dummy node ${nodeId} missing layer assignment`);
            }
        }
    }

    // Group nodes by layer
    const nodesPerLayer = groupNodesByLayer(allNodes, allNodeLayers);

    // Phase 3: Minimize edge crossings
    const orderedLayers = minimizeCrossings(nodesPerLayer, allEdges, 4);

    // Phase 4: Position nodes within layers
    const positioned = positionNodes(
        orderedLayers,
        allNodes,
        measurements,
        layout,
        dummyIds,
        children,
        parents
    );

    // Filter out dummy nodes from final result
    const realNodes = positioned.filter(node => !node.isDummy);

    // Apply collapse state
    for (const node of realNodes) {
        node.isCollapsed = collapsedNodes.has(node.id);
    }

    return realNodes;
}

/**
 * Build adjacency lists from edges (used after dummy insertion).
 */
function buildAdjacencyListsFromEdges(
    edges: DAGEdge[]
): { children: Map<string, string[]>; parents: Map<string, string[]> } {
    const children = new Map<string, string[]>();
    const parents = new Map<string, string[]>();

    for (const edge of edges) {
        if (!children.has(edge.sourceId)) {
            children.set(edge.sourceId, []);
        }
        children.get(edge.sourceId)!.push(edge.targetId);

        if (!parents.has(edge.targetId)) {
            parents.set(edge.targetId, []);
        }
        parents.get(edge.targetId)!.push(edge.sourceId);
    }

    return { children, parents };
}

/**
 * Groups nodes by their assigned layer.
 */
function groupNodesByLayer(
    nodes: Record<string, DAGNodeData>,
    layers: Map<string, number>
): Map<number, string[]> {
    const nodesPerLayer = new Map<number, string[]>();

    for (const nodeId of Object.keys(nodes)) {
        const layer = layers.get(nodeId) ?? 0;
        if (!nodesPerLayer.has(layer)) {
            nodesPerLayer.set(layer, []);
        }
        nodesPerLayer.get(layer)!.push(nodeId);
    }

    return nodesPerLayer;
}

/**
 * Inserts dummy nodes for edges that span multiple layers.
 *
 * This ensures edges only connect adjacent layers, enabling
 * proper orthogonal edge routing.
 *
 * @param nodes - Original nodes (record with ID as key)
 * @param edges - Original edges
 * @param layers - Layer assignments
 * @param measurements - Node measurements
 * @param layout - Layout configuration
 * @returns Object with all nodes (including dummies), all edges, and dummy IDs
 */
function insertDummyNodes(
    nodes: Record<string, DAGNodeData>,
    edges: DAGEdge[],
    layers: Map<string, number>,
    _measurements: Map<string, NodeMeasurement>,
    _layout: Required<LayoutConfig>
): {
    allNodes: Record<string, DAGNodeData>;
    allEdges: DAGEdge[];
    dummyIds: Set<string>;
} {
    const allNodes: Record<string, DAGNodeData> = { ...nodes };
    const allEdges: DAGEdge[] = [];
    const dummyIds = new Set<string>();
    let dummyCounter = 0;

    for (const edge of edges) {
        const sourceLayer = layers.get(edge.sourceId) ?? 0;
        const targetLayer = layers.get(edge.targetId) ?? 0;
        const layerSpan = targetLayer - sourceLayer;

        if (layerSpan <= 1) {
            // Adjacent layers - no dummy needed
            allEdges.push(edge);
        } else {
            // Insert dummy nodes for each intermediate layer
            let currentSourceId = edge.sourceId;

            for (let layer = sourceLayer + 1; layer < targetLayer; layer++) {
                const dummyId = `__dummy_${dummyCounter++}`;
                dummyIds.add(dummyId);

                // Create dummy node
                const dummyNode: DummyNode = {
                    displayElement: null, // Dummy nodes aren't rendered
                    isDummy: true,
                    originalEdge: { sourceId: edge.sourceId, targetId: edge.targetId },
                };
                allNodes[dummyId] = dummyNode;

                // Set layer for dummy
                layers.set(dummyId, layer);

                // Add edge from current source to dummy
                allEdges.push({
                    sourceId: currentSourceId,
                    targetId: dummyId,
                });

                currentSourceId = dummyId;
            }

            // Add final edge from last dummy to target
            allEdges.push({
                sourceId: currentSourceId,
                targetId: edge.targetId,
                label: edge.label,
                labelStyle: edge.labelStyle,
            });
        }
    }

    return { allNodes, allEdges, dummyIds };
}

/**
 * Minimizes edge crossings using the barycentric heuristic.
 *
 * Performs multiple sweeps (up and down) through the layers,
 * reordering nodes in each layer based on the average position
 * of their connected nodes in the adjacent fixed layer.
 *
 * @param nodesPerLayer - Nodes grouped by layer
 * @param edges - All edges (including to/from dummies)
 * @param iterations - Number of sweeps (default: 4)
 * @returns Reordered nodes per layer
 */
function minimizeCrossings(
    nodesPerLayer: Map<number, string[]>,
    edges: DAGEdge[],
    iterations: number = 4
): Map<number, string[]> {
    const { children, parents } = buildAdjacencyListsFromEdges(edges);

    // Get sorted layer numbers
    const layerNumbers = Array.from(nodesPerLayer.keys()).sort((a, b) => a - b);
    if (layerNumbers.length <= 1) {
        return nodesPerLayer;
    }

    // Create a mutable copy
    const result = new Map<number, string[]>();
    for (const [layer, nodeIds] of nodesPerLayer) {
        result.set(layer, [...nodeIds]);
    }

    /**
     * Calculates barycenter for a node based on connected nodes in fixed layer.
     */
    function barycenter(
        _nodeId: string,
        connectedIds: string[],
        fixedLayerPositions: Map<string, number>
    ): number {
        if (connectedIds.length === 0) return 0;

        let sum = 0;
        let count = 0;

        for (const connectedId of connectedIds) {
            const pos = fixedLayerPositions.get(connectedId);
            if (pos !== undefined) {
                sum += pos;
                count++;
            }
        }

        return count > 0 ? sum / count : 0;
    }

    // Perform sweeps
    for (let iter = 0; iter < iterations; iter++) {
        // Downward sweep (fix layer i, reorder layer i+1)
        for (let i = 0; i < layerNumbers.length - 1; i++) {
            const fixedLayer = layerNumbers[i];
            const freeLayer = layerNumbers[i + 1];

            const fixedNodes = result.get(fixedLayer) || [];
            const freeNodes = result.get(freeLayer) || [];

            // Build position map for fixed layer
            const fixedPositions = new Map<string, number>();
            fixedNodes.forEach((id, pos) => fixedPositions.set(id, pos));

            // Calculate barycenters for free layer
            const barycenters = new Map<string, number>();
            for (const nodeId of freeNodes) {
                const nodeParents = parents.get(nodeId) || [];
                barycenters.set(nodeId, barycenter(nodeId, nodeParents, fixedPositions));
            }

            // Sort free layer by barycenter
            freeNodes.sort((a, b) => (barycenters.get(a) || 0) - (barycenters.get(b) || 0));
            result.set(freeLayer, freeNodes);
        }

        // Upward sweep (fix layer i, reorder layer i-1)
        for (let i = layerNumbers.length - 1; i > 0; i--) {
            const fixedLayer = layerNumbers[i];
            const freeLayer = layerNumbers[i - 1];

            const fixedNodes = result.get(fixedLayer) || [];
            const freeNodes = result.get(freeLayer) || [];

            // Build position map for fixed layer
            const fixedPositions = new Map<string, number>();
            fixedNodes.forEach((id, pos) => fixedPositions.set(id, pos));

            // Calculate barycenters for free layer
            const barycenters = new Map<string, number>();
            for (const nodeId of freeNodes) {
                const nodeChildren = children.get(nodeId) || [];
                barycenters.set(nodeId, barycenter(nodeId, nodeChildren, fixedPositions));
            }

            // Sort free layer by barycenter
            freeNodes.sort((a, b) => (barycenters.get(a) || 0) - (barycenters.get(b) || 0));
            result.set(freeLayer, freeNodes);
        }
    }

    return result;
}

/**
 * Assigns x,y coordinates to all nodes.
 *
 * Positions nodes within their layers, centering each layer
 * and spacing nodes according to configuration.
 *
 * @param orderedLayers - Nodes per layer (after crossing minimization)
 * @param allNodes - All nodes including dummies (record with ID as key)
 * @param measurements - Node measurements
 * @param layout - Layout configuration
 * @param dummyIds - Set of dummy node IDs
 * @param children - Children adjacency list
 * @param parents - Parents adjacency list
 * @returns Array of positioned nodes
 */
function positionNodes(
    orderedLayers: Map<number, string[]>,
    allNodes: Record<string, DAGNodeData>,
    measurements: Map<string, NodeMeasurement>,
    layout: Required<LayoutConfig>,
    dummyIds: Set<string>,
    children: Map<string, string[]>,
    parents: Map<string, string[]>
): PositionedDAGNode[] {
    const isVertical = layout.direction === 'vertical';

    // Get dimensions for each node
    function getNodeDimensions(nodeId: string): { width: number; height: number } {
        if (dummyIds.has(nodeId)) {
            // Dummy nodes are small points
            return { width: 4, height: 4 };
        }

        const measurement = measurements.get(nodeId);
        return {
            width: Math.max(measurement?.width ?? layout.minNodeWidth, layout.minNodeWidth),
            height: Math.max(measurement?.height ?? layout.minNodeHeight, layout.minNodeHeight),
        };
    }

    // Calculate layer dimensions (max node size in primary direction)
    const layerSizes = new Map<number, number>();
    const layerNumbers = Array.from(orderedLayers.keys()).sort((a, b) => a - b);

    for (const layer of layerNumbers) {
        const nodeIds = orderedLayers.get(layer) || [];
        let maxSize = 0;

        for (const nodeId of nodeIds) {
            const dims = getNodeDimensions(nodeId);
            const size = isVertical ? dims.height : dims.width;
            maxSize = Math.max(maxSize, size);
        }

        layerSizes.set(layer, maxSize);
    }

    // Calculate layer positions (cumulative)
    const layerPositions = new Map<number, number>();
    let cumulativePosition = 0;

    for (const layer of layerNumbers) {
        layerPositions.set(layer, cumulativePosition);
        const layerSize = layerSizes.get(layer) || 0;
        cumulativePosition += layerSize + layout.levelSpacing;
    }

    // Position nodes within each layer
    const positioned: PositionedDAGNode[] = [];

    for (const layer of layerNumbers) {
        const nodeIds = orderedLayers.get(layer) || [];
        const layerPosition = layerPositions.get(layer) || 0;

        // Calculate total width of nodes in this layer
        let totalWidth = 0;
        for (let i = 0; i < nodeIds.length; i++) {
            const dims = getNodeDimensions(nodeIds[i]);
            totalWidth += isVertical ? dims.width : dims.height;
            if (i < nodeIds.length - 1) {
                totalWidth += layout.siblingSpacing;
            }
        }

        // Start position (center the layer)
        let currentOffset = -totalWidth / 2;

        for (let i = 0; i < nodeIds.length; i++) {
            const nodeId = nodeIds[i];
            const dims = getNodeDimensions(nodeId);
            const node = allNodes[nodeId];
            const isDummy = dummyIds.has(nodeId);

            let x: number;
            let y: number;

            if (isVertical) {
                x = currentOffset;
                y = layerPosition;
                currentOffset += dims.width + layout.siblingSpacing;
            } else {
                x = layerPosition;
                y = currentOffset;
                currentOffset += dims.height + layout.siblingSpacing;
            }

            positioned.push({
                id: nodeId,
                originalNode: node,
                x,
                y,
                width: dims.width,
                height: dims.height,
                layer,
                layerPosition: i,
                parentIds: parents.get(nodeId) || [],
                childIds: children.get(nodeId) || [],
                isCollapsed: false,
                isDummy,
            });
        }
    }

    // Normalize coordinates to ensure positive values
    let minX = Infinity;
    let minY = Infinity;

    for (const node of positioned) {
        minX = Math.min(minX, node.x);
        minY = Math.min(minY, node.y);
    }

    // Add padding and shift to positive
    const padding = 20;
    const offsetX = -minX + padding;
    const offsetY = -minY + padding;

    for (const node of positioned) {
        node.x += offsetX;
        node.y += offsetY;
    }

    return positioned;
}

/**
 * Calculates the bounding box for positioned DAG nodes.
 *
 * @param nodes - Array of positioned nodes
 * @returns TreeBounds object with min/max coordinates and dimensions
 */
export function calculateDAGBounds(nodes: PositionedDAGNode[]): {
    minX: number;
    minY: number;
    maxX: number;
    maxY: number;
    width: number;
    height: number;
} {
    if (nodes.length === 0) {
        return { minX: 0, minY: 0, maxX: 0, maxY: 0, width: 0, height: 0 };
    }

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    for (const node of nodes) {
        if (node.isDummy) continue; // Skip dummy nodes for bounds

        minX = Math.min(minX, node.x);
        minY = Math.min(minY, node.y);
        maxX = Math.max(maxX, node.x + node.width);
        maxY = Math.max(maxY, node.y + node.height);
    }

    // Handle case where all nodes are dummies
    if (minX === Infinity) {
        return { minX: 0, minY: 0, maxX: 0, maxY: 0, width: 0, height: 0 };
    }

    return {
        minX,
        minY,
        maxX,
        maxY,
        width: maxX - minX,
        height: maxY - minY,
    };
}
