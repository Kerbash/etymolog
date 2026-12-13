/**
 * @fileoverview CanvasFlowChart module exports.
 *
 * This module provides React components for rendering hierarchical data
 * as interactive flow charts with pan, zoom, and collapse functionality.
 *
 * - **CanvasDAGChart**: For DAG structures (multiple parents allowed)
 * - **PannableCanvas**: Re-exported for convenience
 *
 * @module canvasFlowChart
 *
 * @example
 * ```tsx
 * // DAG component
 * import { CanvasDAGChart } from '@vendor/cyber-components/interactable/canvas/canvasFlowChart';
 *
 * // Type imports (must use 'import type')
 * import type {
 *   FlowChartNode,
 *   CanvasFlowChartProps,
 *   DAGNode,
 *   DAGEdge,
 *   DAGInput,
 *   CanvasDAGChartProps,
 * } from '@vendor/cyber-components/interactable/canvas/canvasFlowChart';
 * ```
 */

// DAG component
export { default as CanvasDAGChart } from './canvasDAGChart';

// Tree types
export type {
    FlowChartNode,
    CanvasFlowChartProps,
    CanvasFlowChartRef,
    PositionedNode,
    LayoutConfig,
    ConnectorStyle,
    AnimationConfig,
    NodeConnection,
    TreeBounds,
} from './types';

// DAG types
export type {
    DAGNode,
    DAGNodeData,
    DAGEdge,
    DAGInput,
    PositionedDAGNode,
    DAGConnection,
    CycleError,
    CanvasDAGChartProps,
    CanvasDAGChartRef,
} from './types';

// Shared constants
export {
    DEFAULT_LAYOUT,
    DEFAULT_CONNECTOR_STYLE,
    DEFAULT_ANIMATION,
} from './types';

// Re-export PannableCanvas for convenience
export { PannableCanvas, PannableCanvasControls } from '../pannableCanvas';
export type {
    PannableCanvasProps,
    PannableCanvasRef,
    Transform,
    ControlsPosition,
} from '../pannableCanvas';
