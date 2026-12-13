/**
 * @fileoverview DAG (Directed Acyclic Graph) utility functions.
 *
 * This module provides core graph utilities for working with DAG structures,
 * including:
 * - Building adjacency lists from edges
 * - Cycle detection
 * - Topological sorting
 * - Layer assignment for Sugiyama layout
 * - Ancestor/descendant traversal
 * - DAG-aware visibility filtering for collapse/expand
 *
 * @module canvasFlowChart/utils/dagHelpers
 */

import type {
    DAGNodeData,
    DAGEdge,
    DAGInput,
    PositionedDAGNode,
    DAGConnection,
    CycleError,
} from '../types';

/**
 * Adjacency lists for both directions of the graph.
 */
export interface AdjacencyLists {
    /** Map from node ID to its children (outgoing edges) */
    children: Map<string, string[]>;
    /** Map from node ID to its parents (incoming edges) */
    parents: Map<string, string[]>;
}

/**
 * Builds adjacency lists from record-based nodes and edges.
 *
 * Creates two maps: one for children (outgoing edges) and one for
 * parents (incoming edges) of each node.
 *
 * @param nodes - All nodes in the graph (record with ID as key)
 * @param edges - All edges in the graph
 * @returns Adjacency lists for both directions
 *
 * @example
 * ```ts
 * const { children, parents } = buildAdjacencyLists(nodes, edges);
 * const nodeChildren = children.get('nodeId') || [];
 * const nodeParents = parents.get('nodeId') || [];
 * ```
 */
export function buildAdjacencyLists(
    nodes: Record<string, DAGNodeData>,
    edges: DAGEdge[]
): AdjacencyLists {
    const children = new Map<string, string[]>();
    const parents = new Map<string, string[]>();

    // Initialize all nodes with empty lists
    for (const nodeId of Object.keys(nodes)) {
        children.set(nodeId, []);
        parents.set(nodeId, []);
    }

    // Populate from edges
    for (const edge of edges) {
        const childList = children.get(edge.sourceId);
        if (childList) {
            childList.push(edge.targetId);
        }

        const parentList = parents.get(edge.targetId);
        if (parentList) {
            parentList.push(edge.sourceId);
        }
    }

    return { children, parents };
}

/**
 * Detects cycles in a DAG using DFS with three-color marking.
 *
 * Uses the standard algorithm:
 * - White (0): unvisited
 * - Gray (1): in current DFS path (visiting)
 * - Black (2): fully processed
 *
 * If we encounter a gray node, we've found a back edge (cycle).
 *
 * @param nodes - All nodes in the graph (record with ID as key)
 * @param edges - All edges in the graph
 * @returns Either { isAcyclic: true } or a CycleError with the cycle path
 *
 * @example
 * ```ts
 * const result = detectCycles(nodes, edges);
 * if ('hasCycle' in result) {
 *   console.error('Cycle found:', result.cycleNodes);
 * }
 * ```
 */
export function detectCycles(
    nodes: Record<string, DAGNodeData>,
    edges: DAGEdge[]
): { isAcyclic: true } | CycleError {
    const { children } = buildAdjacencyLists(nodes, edges);

    const WHITE = 0;
    const GRAY = 1;
    const BLACK = 2;

    const color = new Map<string, number>();
    const parent = new Map<string, string | null>();

    const nodeIds = Object.keys(nodes);

    // Initialize all nodes as white
    for (const nodeId of nodeIds) {
        color.set(nodeId, WHITE);
        parent.set(nodeId, null);
    }

    /**
     * DFS that returns the cycle path if found, or null if no cycle.
     */
    function dfs(nodeId: string, path: string[]): string[] | null {
        color.set(nodeId, GRAY);
        path.push(nodeId);

        const nodeChildren = children.get(nodeId) || [];
        for (const childId of nodeChildren) {
            const childColor = color.get(childId);

            if (childColor === GRAY) {
                // Found a back edge - extract cycle
                const cycleStart = path.indexOf(childId);
                return path.slice(cycleStart).concat(childId);
            }

            if (childColor === WHITE) {
                parent.set(childId, nodeId);
                const cycle = dfs(childId, path);
                if (cycle) return cycle;
            }
        }

        color.set(nodeId, BLACK);
        path.pop();
        return null;
    }

    // Run DFS from each unvisited node
    for (const nodeId of nodeIds) {
        if (color.get(nodeId) === WHITE) {
            const cycle = dfs(nodeId, []);
            if (cycle) {
                return { hasCycle: true, cycleNodes: cycle };
            }
        }
    }

    return { isAcyclic: true };
}

/**
 * Removes cycles from the graph by reversing back-edges found during DFS.
 * This makes the graph a DAG, allowing layout algorithms to proceed without crashing.
 *
 * It preserves the original edges array and returns a new array with modifications.
 *
 * @param nodes - All nodes in the graph
 * @param edges - All edges in the graph
 * @returns Array of edges that form a valid DAG (back-edges reversed)
 */
export function removeCycles(
    nodes: Record<string, DAGNodeData>,
    edges: DAGEdge[]
): DAGEdge[] {
    const { children } = buildAdjacencyLists(nodes, edges);
    // Clone edges to avoid mutating input
    const newEdges = [...edges];

    // Map to quickly find edge objects by connection
    // Note: This only handles one edge per direction between two nodes
    const edgeMap = new Map<string, number>();
    newEdges.forEach((e, i) => edgeMap.set(`${e.sourceId}->${e.targetId}`, i));

    const WHITE = 0;
    const GRAY = 1;
    const BLACK = 2;
    const color = new Map<string, number>();
    const nodeIds = Object.keys(nodes);

    nodeIds.forEach(id => color.set(id, WHITE));

    function dfs(u: string) {
        color.set(u, GRAY);
        const neighbors = children.get(u) || [];

        for (const v of neighbors) {
            if (color.get(v) === GRAY) {
                // Back edge detected: u -> v is creating a cycle
                // Reverse it to v -> u to break cycle
                const key = `${u}->${v}`;
                const edgeIndex = edgeMap.get(key);

                if (edgeIndex !== undefined) {
                    const edge = newEdges[edgeIndex];

                    // Modify the edge in the new list to be reversed
                    newEdges[edgeIndex] = {
                        ...edge,
                        sourceId: v,
                        targetId: u,
                        // We might want to flag this edge as reversed for rendering
                        // but currently DAGEdge doesn't support custom flags unless we add them
                    };
                }
            } else if (color.get(v) === WHITE) {
                dfs(v);
            }
        }
        color.set(u, BLACK);
    }

    nodeIds.forEach(id => {
        if (color.get(id) === WHITE) {
            dfs(id);
        }
    });

    return newEdges;
}

/**
 * Performs topological sort using Kahn's algorithm.
 *
 * Returns nodes in an order where all parents come before their children.
 * Throws if the graph contains a cycle.
 *
 * @param nodes - All nodes in the graph (record with ID as key)
 * @param edges - All edges in the graph
 * @returns Array of node IDs in topological order
 *
 * @example
 * ```ts
 * const order = topologicalSort(nodes, edges);
 * // ['root', 'child1', 'child2', 'grandchild']
 * ```
 */
export function topologicalSort(
    nodes: Record<string, DAGNodeData>,
    edges: DAGEdge[]
): string[] {
    const { children, parents } = buildAdjacencyLists(nodes, edges);

    const nodeIds = Object.keys(nodes);

    // Calculate in-degrees
    const inDegree = new Map<string, number>();
    for (const nodeId of nodeIds) {
        inDegree.set(nodeId, (parents.get(nodeId) || []).length);
    }

    // Initialize queue with source nodes (in-degree 0)
    const queue: string[] = [];
    for (const nodeId of nodeIds) {
        if (inDegree.get(nodeId) === 0) {
            queue.push(nodeId);
        }
    }

    const result: string[] = [];

    while (queue.length > 0) {
        const nodeId = queue.shift()!;
        result.push(nodeId);

        // Reduce in-degree of children
        const nodeChildren = children.get(nodeId) || [];
        for (const childId of nodeChildren) {
            const newDegree = (inDegree.get(childId) || 0) - 1;
            inDegree.set(childId, newDegree);

            if (newDegree === 0) {
                queue.push(childId);
            }
        }
    }

    // If not all nodes processed, there's a cycle
    if (result.length !== nodeIds.length) {
        throw new Error('Graph contains a cycle');
    }

    return result;
}

/**
 * Assigns layers to nodes based on the longest path from sources.
 *
 * Each node's layer = max(parent layers) + 1, ensuring proper
 * spacing in the Sugiyama layout.
 *
 * @param nodes - All nodes in the graph (record with ID as key)
 * @param edges - All edges in the graph
 * @returns Map from node ID to layer number
 *
 * @example
 * ```ts
 * const layers = assignLayers(nodes, edges);
 * // Map { 'root' => 0, 'child' => 1, 'grandchild' => 2 }
 * ```
 */
export function assignLayers(
    nodes: Record<string, DAGNodeData>,
    edges: DAGEdge[]
): Map<string, number> {
    const { parents } = buildAdjacencyLists(nodes, edges);
    const layers = new Map<string, number>();

    // Get topological order
    const order = topologicalSort(nodes, edges);

    // Assign layers in topological order
    for (const nodeId of order) {
        const nodeParents = parents.get(nodeId) || [];

        if (nodeParents.length === 0) {
            // Source node
            layers.set(nodeId, 0);
        } else {
            // Layer = max(parent layers) + 1
            let maxParentLayer = 0;
            for (const parentId of nodeParents) {
                const parentLayer = layers.get(parentId) || 0;
                maxParentLayer = Math.max(maxParentLayer, parentLayer);
            }
            layers.set(nodeId, maxParentLayer + 1);
        }
    }

    return layers;
}

/**
 * Gets all ancestors of a node (parents, grandparents, etc.).
 *
 * @param nodeId - ID of the node to find ancestors for
 * @param parents - Parent adjacency list
 * @returns Set of all ancestor node IDs
 *
 * @example
 * ```ts
 * const ancestors = getAncestors('grandchild', parents);
 * // Set { 'root', 'parent' }
 * ```
 */
export function getAncestors(
    nodeId: string,
    parents: Map<string, string[]>
): Set<string> {
    const ancestors = new Set<string>();
    const stack = [...(parents.get(nodeId) || [])];

    while (stack.length > 0) {
        const ancestorId = stack.pop()!;
        if (!ancestors.has(ancestorId)) {
            ancestors.add(ancestorId);
            stack.push(...(parents.get(ancestorId) || []));
        }
    }

    return ancestors;
}

/**
 * Gets all descendants of a node (children, grandchildren, etc.).
 *
 * @param nodeId - ID of the node to find descendants for
 * @param children - Children adjacency list
 * @returns Set of all descendant node IDs
 *
 * @example
 * ```ts
 * const descendants = getDescendants('root', children);
 * // Set { 'child1', 'child2', 'grandchild' }
 * ```
 */
export function getDescendants(
    nodeId: string,
    children: Map<string, string[]>
): Set<string> {
    const descendants = new Set<string>();
    const stack = [...(children.get(nodeId) || [])];

    while (stack.length > 0) {
        const descendantId = stack.pop()!;
        if (!descendants.has(descendantId)) {
            descendants.add(descendantId);
            stack.push(...(children.get(descendantId) || []));
        }
    }

    return descendants;
}

/**
 * Finds connected components in the graph.
 *
 * Useful for handling disconnected subgraphs, which should be
 * laid out separately then combined.
 *
 * @param nodes - All nodes in the graph (record with ID as key)
 * @param edges - All edges in the graph
 * @returns Array of components, each containing node IDs
 *
 * @example
 * ```ts
 * const components = findConnectedComponents(nodes, edges);
 * // [['a', 'b', 'c'], ['x', 'y']] - two disconnected components
 * ```
 */
export function findConnectedComponents(
    nodes: Record<string, DAGNodeData>,
    edges: DAGEdge[]
): string[][] {
    const { children, parents } = buildAdjacencyLists(nodes, edges);
    const visited = new Set<string>();
    const components: string[][] = [];

    const nodeIds = Object.keys(nodes);

    /**
     * BFS to find all nodes connected to the starting node.
     * Treats edges as undirected for connectivity.
     */
    function bfs(startId: string): string[] {
        const component: string[] = [];
        const queue = [startId];

        while (queue.length > 0) {
            const nodeId = queue.shift()!;
            if (visited.has(nodeId)) continue;

            visited.add(nodeId);
            component.push(nodeId);

            // Add all connected nodes (both directions)
            const nodeChildren = children.get(nodeId) || [];
            const nodeParents = parents.get(nodeId) || [];

            for (const id of [...nodeChildren, ...nodeParents]) {
                if (!visited.has(id)) {
                    queue.push(id);
                }
            }
        }

        return component;
    }

    // Find all components
    for (const nodeId of nodeIds) {
        if (!visited.has(nodeId)) {
            const component = bfs(nodeId);
            if (component.length > 0) {
                components.push(component);
            }
        }
    }

    return components;
}

/**
 * Gets source nodes (nodes with no parents).
 *
 * @param nodes - All nodes in the graph (record with ID as key)
 * @param parents - Parent adjacency list
 * @returns Set of source node IDs
 */
export function getSourceNodes(
    nodes: Record<string, DAGNodeData>,
    parents: Map<string, string[]>
): Set<string> {
    const sources = new Set<string>();

    for (const nodeId of Object.keys(nodes)) {
        const nodeParents = parents.get(nodeId) || [];
        if (nodeParents.length === 0) {
            sources.add(nodeId);
        }
    }

    return sources;
}

/**
 * Determines if a node should be visible based on DAG collapse rules.
 *
 * DAG collapse differs from tree collapse:
 * - In a tree: collapsing a node hides all descendants
 * - In a DAG: a node is hidden only if ALL paths to it go through collapsed nodes
 *
 * A node is visible if:
 * 1. It's a source node (no parents), OR
 * 2. At least one of its parents is both visible AND not collapsed
 *
 * @param nodeId - ID of the node to check
 * @param collapsedNodes - Set of collapsed node IDs
 * @param parents - Parent adjacency list
 * @param sourceNodes - Set of source node IDs
 * @param visibilityCache - Cache for memoization
 * @returns Whether the node should be visible
 */
function isNodeVisible(
    nodeId: string,
    collapsedNodes: Set<string>,
    parents: Map<string, string[]>,
    sourceNodes: Set<string>,
    visibilityCache: Map<string, boolean>
): boolean {
    // Check cache
    if (visibilityCache.has(nodeId)) {
        return visibilityCache.get(nodeId)!;
    }

    // Source nodes are always visible
    if (sourceNodes.has(nodeId)) {
        visibilityCache.set(nodeId, true);
        return true;
    }

    const nodeParents = parents.get(nodeId) || [];

    // Node is visible if at least one parent is visible AND not collapsed
    const visible = nodeParents.some(parentId => {
        const parentVisible = isNodeVisible(
            parentId,
            collapsedNodes,
            parents,
            sourceNodes,
            visibilityCache
        );
        return parentVisible && !collapsedNodes.has(parentId);
    });

    visibilityCache.set(nodeId, visible);
    return visible;
}

/**
 * Filters positioned DAG nodes to only those that should be visible.
 *
 * Uses DAG collapse semantics: a node is hidden only if ALL paths
 * from roots go through collapsed nodes.
 *
 * @param nodes - All positioned nodes
 * @param collapsedNodes - Set of collapsed node IDs
 * @param parents - Parent adjacency list
 * @returns Array of visible nodes
 *
 * @example
 * ```ts
 * const visible = getVisibleDAGNodes(allNodes, collapsed, parents);
 * // Returns only nodes that have at least one uncollapsed path to a root
 * ```
 */
export function getVisibleDAGNodes(
    nodes: PositionedDAGNode[],
    collapsedNodes: Set<string>,
    parents: Map<string, string[]>
): PositionedDAGNode[] {
    // Find source nodes
    const sourceNodes = new Set<string>();
    for (const node of nodes) {
        if (node.parentIds.length === 0) {
            sourceNodes.add(node.id);
        }
    }

    const visibilityCache = new Map<string, boolean>();

    return nodes.filter(node =>
        isNodeVisible(node.id, collapsedNodes, parents, sourceNodes, visibilityCache)
    );
}

/**
 * Extracts DAG connections from positioned nodes and edges.
 *
 * Creates connection objects for visible edges, filtering out
 * connections where either endpoint is not visible.
 *
 * @param nodes - All positioned nodes
 * @param edges - All edges in the graph
 * @param collapsedNodes - Set of collapsed node IDs
 * @returns Array of visible connections
 *
 * @example
 * ```ts
 * const connections = getDAGConnections(nodes, edges, collapsed);
 * connections.forEach(conn => {
 *   drawLine(conn.sourceNode, conn.targetNode);
 * });
 * ```
 */
export function getDAGConnections(
    nodes: PositionedDAGNode[],
    edges: DAGEdge[],
    collapsedNodes: Set<string>
): DAGConnection[] {
    // Build node lookup
    const nodeMap = new Map<string, PositionedDAGNode>();
    for (const node of nodes) {
        nodeMap.set(node.id, node);
    }

    const connections: DAGConnection[] = [];

    for (const edge of edges) {
        const sourceNode = nodeMap.get(edge.sourceId);
        const targetNode = nodeMap.get(edge.targetId);

        // Skip if either endpoint is not in the visible nodes
        if (!sourceNode || !targetNode) continue;

        // Skip if source is collapsed (its children are hidden)
        if (collapsedNodes.has(edge.sourceId)) continue;

        connections.push({
            sourceId: edge.sourceId,
            targetId: edge.targetId,
            sourceNode,
            targetNode,
            label: edge.label,
            labelStyle: edge.labelStyle,
            isDummyEdge: sourceNode.isDummy || targetNode.isDummy,
        });
    }

    return connections;
}

/**
 * Validates DAG input for common issues.
 *
 * Checks for:
 * - Edges referencing non-existent nodes
 * - Self-loops
 *
 * @param data - The DAG input to validate
 * @returns Array of error messages (empty if valid)
 */
export function validateDAGInput(data: DAGInput): string[] {
    const errors: string[] = [];
    const nodeIds = new Set<string>(Object.keys(data.nodes));

    // Check edges
    for (const edge of data.edges) {
        // Check for references to non-existent nodes
        if (!nodeIds.has(edge.sourceId)) {
            errors.push(`Edge references non-existent source node: "${edge.sourceId}"`);
        }
        if (!nodeIds.has(edge.targetId)) {
            errors.push(`Edge references non-existent target node: "${edge.targetId}"`);
        }

        // Check for self-loops
        if (edge.sourceId === edge.targetId) {
            errors.push(`Self-loop detected on node: "${edge.sourceId}"`);
        }
    }

    return errors;
}
