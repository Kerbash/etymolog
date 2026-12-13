/**
 * @fileoverview Type definitions for the CanvasFlowChart component.
 *
 * This module defines all TypeScript interfaces, types, and default values
 * used throughout the CanvasFlowChart component system. It serves as the
 * single source of truth for the component's type system.
 *
 * @module canvasFlowChart/types
 *
 * @example
 * ```tsx
 * import type { FlowChartNode, CanvasFlowChartProps } from './types';
 * import { DEFAULT_LAYOUT } from './types';
 * ```
 */

import type { ReactNode, CSSProperties, MouseEvent } from 'react';

/**
 * Represents a single node in the flow chart tree structure.
 *
 * Each node can contain any React element as its display content and
 * optionally have child nodes, forming a hierarchical tree structure.
 *
 * @example
 * ```tsx
 * const node: FlowChartNode = {
 *   id: 'unique-id',
 *   displayElement: <span>My Node</span>,
 *   children: [{ displayElement: <span>Child</span> }],
 *   data: { customField: 'value' }
 * };
 * ```
 */
export interface FlowChartNode {
    /** Unique identifier for the node. Auto-generated if not provided */
    id?: string;
    /** React element to display inside the node */
    displayElement: ReactNode;
    /** Child nodes */
    children?: FlowChartNode[];
    /** Custom data payload */
    data?: Record<string, unknown>;
}

/**
 * Internal representation of a node after layout calculation.
 *
 * This interface extends the original FlowChartNode with computed
 * position (x, y), dimensions (width, height), and tree metadata.
 * Used internally by the layout algorithm and rendering components.
 *
 * @internal
 */
export interface PositionedNode {
    id: string;
    originalNode: FlowChartNode;
    x: number;
    y: number;
    width: number;
    height: number;
    depth: number;
    parentId: string | null;
    childIds: string[];
    isCollapsed: boolean;
}

/**
 * Configuration options for tree layout calculations.
 *
 * Controls how nodes are positioned relative to each other,
 * including spacing between levels and siblings, and the
 * overall direction of the tree.
 *
 * @example
 * ```tsx
 * const layout: LayoutConfig = {
 *   direction: 'horizontal',
 *   levelSpacing: 100,
 *   siblingSpacing: 50,
 * };
 * ```
 */
export interface LayoutConfig {
    /** Tree direction */
    direction?: 'vertical' | 'horizontal';
    /** Spacing between levels */
    levelSpacing?: number;
    /** Spacing between siblings */
    siblingSpacing?: number;
    /** Padding inside nodes */
    nodePadding?: number;
    /** Minimum width for nodes */
    minNodeWidth?: number;
    /** Minimum height for nodes */
    minNodeHeight?: number;
}

/**
 * Styling options for connector lines between nodes.
 *
 * Connectors are SVG paths that visually link parent nodes
 * to their children. This interface controls their appearance.
 *
 * @example
 * ```tsx
 * const style: ConnectorStyle = {
 *   curveType: 'bezier',
 *   stroke: '#3b82f6',
 *   strokeWidth: 3,
 *   showArrow: true,
 * };
 * ```
 */
export interface ConnectorStyle {
    /** Stroke color */
    stroke?: string;
    /** Stroke width */
    strokeWidth?: number;
    /** Type of curve */
    curveType?: 'bezier' | 'step' | 'straight';
    /** Show arrowhead at end */
    showArrow?: boolean;
}

/**
 * Configuration for entrance and transition animations.
 *
 * Controls how nodes and connectors animate into view when
 * the component first renders or when the tree structure changes.
 * Uses the Motion library for smooth, performant animations.
 *
 * @example
 * ```tsx
 * const animation: AnimationConfig = {
 *   enabled: true,
 *   staggerDelay: 150,
 *   animateConnectors: true,
 * };
 * ```
 */
export interface AnimationConfig {
    /** Enable animations */
    enabled?: boolean;
    /** Delay between node appearances in ms */
    staggerDelay?: number;
    /** Animate connector drawing */
    animateConnectors?: boolean;
}

/**
 * Props for the main CanvasFlowChart component.
 *
 * This interface defines all configuration options available
 * when using the CanvasFlowChart component. Only `data` is required;
 * all other props have sensible defaults.
 *
 * @example
 * ```tsx
 * <CanvasFlowChart
 *   data={treeData}
 *   layout={{ direction: 'vertical' }}
 *   onNodeClick={(node) => console.log(node.id)}
 *   showControls
 * />
 * ```
 */
export interface CanvasFlowChartProps {
    /** Tree data to render */
    data: FlowChartNode[];

    /** Layout configuration */
    layout?: LayoutConfig;

    /** Connector styling */
    connectorStyle?: ConnectorStyle;

    /** Animation settings */
    animation?: AnimationConfig;

    /** Called when a node is clicked */
    onNodeClick?: (node: FlowChartNode, event: MouseEvent) => void;

    /** Called when hovering over a node */
    onNodeHover?: (node: FlowChartNode | null) => void;

    /** Called when a node is expanded/collapsed */
    onNodeToggle?: (nodeId: string, isExpanded: boolean) => void;

    /** Initial zoom scale */
    initialScale?: number;

    /** Minimum zoom scale */
    minScale?: number;

    /** Maximum zoom scale */
    maxScale?: number;

    /** Show zoom controls */
    showControls?: boolean;

    /** Show direction arrows on connector lines (default: true) */
    showDirectionArrow?: boolean;

    /** Initially collapsed node IDs (uncontrolled) */
    defaultCollapsedNodes?: string[];

    /** Collapsed node IDs (controlled) */
    collapsedNodes?: Set<string>;

    /** Called when collapsed nodes change */
    onCollapsedNodesChange?: (collapsed: Set<string>) => void;

    /** Container class name */
    className?: string;

    /** Container inline styles */
    style?: CSSProperties;

    /** Class name applied to each node */
    nodeClassName?: string;

    /** ARIA label for accessibility */
    ariaLabel?: string;
}

/**
 * Imperative handle exposed via React ref.
 *
 * Provides programmatic control over the flow chart, including
 * view manipulation, SVG export, and node state management.
 * Access via `useRef<CanvasFlowChartRef>()`.
 *
 * @example
 * ```tsx
 * const chartRef = useRef<CanvasFlowChartRef>(null);
 *
 * // Later...
 * chartRef.current?.resetView();
 * chartRef.current?.focusNode('node-id');
 * const svg = chartRef.current?.exportSvg();
 * ```
 */
export interface CanvasFlowChartRef {
    /** Reset zoom and pan to initial state */
    resetView: () => void;
    /** Fit all content in view */
    fitToView: () => void;
    /** Center view on a specific node */
    focusNode: (nodeId: string) => void;
    /** Export SVG as string */
    exportSvg: () => string;
    /** Toggle a node's collapsed state */
    toggleNode: (nodeId: string) => void;
}

/**
 * Represents a visual connection between a parent and child node.
 *
 * Used internally to track which nodes need connector lines drawn
 * between them. Each connection stores references to both the parent
 * and child PositionedNode objects for efficient path calculation.
 *
 * @internal
 */
export interface NodeConnection {
    parentId: string;
    childId: string;
    parentNode: PositionedNode;
    childNode: PositionedNode;
    /** Optional label to display on the connector line */
    label?: string;
    /** Optional custom styling for the label */
    labelStyle?: {
        /** Font size (default: '0.75rem') */
        fontSize?: string;
        /** Fill color (default: 'var(--text-secondary)') */
        fill?: string;
        /** Background color for label (default: 'var(--surface-base)') */
        background?: string;
    };
}

/**
 * Bounding box of the entire positioned tree.
 *
 * Calculated after layout to determine the total canvas size
 * needed to display all nodes. Used for SVG viewBox sizing
 * and fit-to-view calculations.
 *
 * @internal
 */
export interface TreeBounds {
    minX: number;
    minY: number;
    maxX: number;
    maxY: number;
    width: number;
    height: number;
}

/**
 * Result of measuring a node's content dimensions.
 *
 * Since nodes contain arbitrary React elements, their sizes must
 * be measured at runtime before layout calculation can occur.
 * This interface stores the measured dimensions for each node.
 *
 * @internal
 */
export interface NodeMeasurement {
    id: string;
    width: number;
    height: number;
}

/**
 * Default values for layout configuration.
 *
 * These defaults provide a balanced vertical tree layout suitable
 * for most use cases. Override individual properties as needed.
 *
 * @constant
 */
export const DEFAULT_LAYOUT: Required<LayoutConfig> = {
    direction: 'vertical',
    levelSpacing: 80,
    siblingSpacing: 40,
    nodePadding: 12,
    minNodeWidth: 80,
    minNodeHeight: 32,
};

/**
 * Default values for connector line styling.
 *
 * Uses CSS custom properties for theming compatibility.
 * Bezier curves provide smooth, visually pleasing connections.
 *
 * @constant
 */
export const DEFAULT_CONNECTOR_STYLE: Required<ConnectorStyle> = {
    stroke: 'var(--border-primary)',
    strokeWidth: 2,
    curveType: 'bezier',
    showArrow: false,
};

/**
 * Default values for animation configuration.
 *
 * Enables smooth staggered entrance animations by default,
 * creating a "drawing" effect as the tree renders.
 *
 * @constant
 */
export const DEFAULT_ANIMATION: Required<AnimationConfig> = {
    enabled: true,
    staggerDelay: 100,
    animateConnectors: true,
};

// ============================================================================
// DAG (Directed Acyclic Graph) Types
// ============================================================================

/**
 * Represents a single node in a DAG (Directed Acyclic Graph) structure.
 *
 * Unlike FlowChartNode (tree), DAG nodes have required IDs and relationships
 * are defined separately via edges rather than nested children.
 *
 * @example
 * ```tsx
 * const node: DAGNode = {
 *   id: 'etymology-latin',
 *   displayElement: <span>Latin</span>,
 *   data: { language: 'Latin', period: 'Classical' }
 * };
 * ```
 *
 * @deprecated Use DAGNodeData with record-based DAGInput instead
 */
export interface DAGNode {
    /** Unique identifier for the node (required for DAG) */
    id: string;
    /** React element to display inside the node */
    displayElement: ReactNode;
    /** Custom data payload */
    data?: Record<string, unknown>;
}

/**
 * Node data without ID (ID is the record key).
 *
 * Used with the record-based DAGInput format where node IDs are
 * specified as keys in the nodes object.
 *
 * @example
 * ```tsx
 * const nodes: Record<string, DAGNodeData> = {
 *   'latin-root': {
 *     displayElement: <span>Latin Root</span>,
 *     data: { language: 'Latin' }
 *   },
 *   'english-word': {
 *     displayElement: <span>English</span>,
 *     data: { language: 'English' }
 *   },
 * };
 * ```
 */
export interface DAGNodeData {
    /** React element to display inside the node */
    displayElement: ReactNode;
    /** Custom data payload */
    data?: Record<string, unknown>;
}

/**
 * Represents a directed edge between two nodes in a DAG.
 *
 * The edge direction is from source to target, where source is the
 * parent/ancestor and target is the child/descendant.
 *
 * @example
 * ```tsx
 * const edge: DAGEdge = {
 *   sourceId: 'latin-root',
 *   targetId: 'english-word',
 *   label: 'derived from',
 * };
 * ```
 */
export interface DAGEdge {
    /** ID of the source (parent) node */
    sourceId: string;
    /** ID of the target (child) node */
    targetId: string;
    /** Optional label to display on the edge */
    label?: string;
    /** Optional custom styling for the label */
    labelStyle?: {
        /** Font size (default: '0.75rem') */
        fontSize?: string;
        /** Fill color (default: 'var(--text-secondary)') */
        fill?: string;
        /** Background color for label (default: 'var(--surface-base)') */
        background?: string;
    };
}

/**
 * Complete input data for a DAG chart using record-based nodes.
 *
 * Nodes are specified as a record where keys are node IDs, providing
 * O(1) lookup and a more natural key-value structure. Edges remain
 * as an array since order can matter for rendering.
 *
 * @example
 * ```tsx
 * const data: DAGInput = {
 *   nodes: {
 *     'a': { displayElement: <span>A</span> },
 *     'b': { displayElement: <span>B</span> },
 *     'c': { displayElement: <span>C</span> },
 *     'd': { displayElement: <span>D</span> },
 *   },
 *   edges: [
 *     { sourceId: 'a', targetId: 'b' },
 *     { sourceId: 'a', targetId: 'c' },
 *     { sourceId: 'b', targetId: 'd' },
 *     { sourceId: 'c', targetId: 'd' },  // Diamond: D has two parents
 *   ],
 * };
 * ```
 */
export interface DAGInput {
    /** All nodes in the graph (keyed by node ID) */
    nodes: Record<string, DAGNodeData>;
    /** All directed edges in the graph */
    edges: DAGEdge[];
}

/**
 * Internal representation of a DAG node after layout calculation.
 *
 * Extends the original DAGNodeData with computed position (x, y),
 * dimensions (width, height), and graph metadata including layer
 * assignment for the Sugiyama algorithm.
 *
 * @internal
 */
export interface PositionedDAGNode {
    /** Unique identifier */
    id: string;
    /** Reference to original DAGNodeData */
    originalNode: DAGNodeData;
    /** X coordinate */
    x: number;
    /** Y coordinate */
    y: number;
    /** Node width (from measurement) */
    width: number;
    /** Node height (from measurement) */
    height: number;
    /** Layer in the DAG (assigned via topological sort) */
    layer: number;
    /** Position within the layer (for ordering) */
    layerPosition: number;
    /** IDs of all parent nodes */
    parentIds: string[];
    /** IDs of all child nodes */
    childIds: string[];
    /** Whether this node is collapsed */
    isCollapsed: boolean;
    /** Whether this is a dummy node for long edge routing */
    isDummy?: boolean;
}

/**
 * Represents a connection between nodes in a DAG.
 *
 * Uses source/target semantics (rather than parent/child) to be
 * more consistent with graph terminology.
 *
 * @internal
 */
export interface DAGConnection {
    /** ID of the source (parent) node */
    sourceId: string;
    /** ID of the target (child) node */
    targetId: string;
    /** Positioned source node */
    sourceNode: PositionedDAGNode;
    /** Positioned target node */
    targetNode: PositionedDAGNode;
    /** Optional label for the edge */
    label?: string;
    /** Optional label styling */
    labelStyle?: NodeConnection['labelStyle'];
    /** Whether this edge routes through dummy nodes */
    isDummyEdge?: boolean;
}

/**
 * Error result when a cycle is detected in the graph.
 *
 * DAGs must be acyclic. This error is returned when the input
 * contains a cycle, with the nodes involved in the cycle listed.
 */
export interface CycleError {
    /** Indicates a cycle was detected */
    hasCycle: true;
    /** IDs of nodes that form the cycle */
    cycleNodes: string[];
}

/**
 * Props for the CanvasDAGChart component.
 *
 * Similar to CanvasFlowChartProps but accepts DAGInput instead
 * of tree data, and includes a cycle detection callback.
 *
 * @example
 * ```tsx
 * <CanvasDAGChart
 *   data={dagData}
 *   layout={{ direction: 'vertical' }}
 *   onNodeClick={(node) => console.log(node.id)}
 *   onCycleDetected={(error) => console.error('Cycle:', error.cycleNodes)}
 * />
 * ```
 */
export interface CanvasDAGChartProps {
    /** DAG data to render (nodes and edges) */
    data: DAGInput;

    /** Layout configuration */
    layout?: LayoutConfig;

    /** Connector styling */
    connectorStyle?: ConnectorStyle;

    /** Animation settings */
    animation?: AnimationConfig;

    /** Called when a node is clicked */
    onNodeClick?: (node: DAGNode, event: MouseEvent) => void;

    /** Called when hovering over a node */
    onNodeHover?: (node: DAGNode | null) => void;

    /** Called when a node is expanded/collapsed */
    onNodeToggle?: (nodeId: string, isExpanded: boolean) => void;

    /** Called when a cycle is detected in the input */
    onCycleDetected?: (error: CycleError) => void;

    /** Initial zoom scale */
    initialScale?: number;

    /** Minimum zoom scale */
    minScale?: number;

    /** Maximum zoom scale */
    maxScale?: number;

    /** Show zoom controls */
    showControls?: boolean;

    /** Show direction arrows on connector lines (default: true) */
    showDirectionArrow?: boolean;

    /** Initially collapsed node IDs (uncontrolled) */
    defaultCollapsedNodes?: string[];

    /** Collapsed node IDs (controlled) */
    collapsedNodes?: Set<string>;

    /** Called when collapsed nodes change */
    onCollapsedNodesChange?: (collapsed: Set<string>) => void;

    /** Container class name */
    className?: string;

    /** Container inline styles */
    style?: CSSProperties;

    /** Class name applied to each node */
    nodeClassName?: string;

    /** ARIA label for accessibility */
    ariaLabel?: string;
}

/**
 * Imperative handle for CanvasDAGChart, exposed via React ref.
 *
 * Same as CanvasFlowChartRef - provides programmatic control.
 */
export interface CanvasDAGChartRef {
    /** Reset zoom and pan to initial state */
    resetView: () => void;
    /** Fit all content in view */
    fitToView: () => void;
    /** Center view on a specific node */
    focusNode: (nodeId: string) => void;
    /** Export SVG as string */
    exportSvg: () => string;
    /** Toggle a node's collapsed state */
    toggleNode: (nodeId: string) => void;
}
