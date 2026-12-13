/**
 * @fileoverview PannableCanvas module exports.
 *
 * A reusable component that provides pan and zoom functionality
 * for any content using react-zoom-pan-pinch.
 *
 * @module pannableCanvas
 *
 * @example
 * ```tsx
 * import PannableCanvas from '@vendor/cyber-components/interactable/canvas/pannableCanvas';
 * import { PannableCanvas, PannableCanvasControls } from '@vendor/cyber-components/interactable/canvas/pannableCanvas';
 *
 * // Type imports
 * import type {
 *   PannableCanvasProps,
 *   PannableCanvasRef,
 *   Transform,
 * } from '@vendor/cyber-components/interactable/canvas/pannableCanvas';
 * ```
 */

// Main component
export { default } from './pannableCanvas';
export { default as PannableCanvas, calculateFitScale } from './pannableCanvas';

// Controls component
export { default as PannableCanvasControls } from './pannableCanvasControls';

// Types
export type {
    PannableCanvasProps,
    PannableCanvasRef,
    PannableCanvasControlsProps,
    Transform,
    ControlsPosition,
    DoubleClickMode,
    AutoFitConfig,
    AutoFitAxis,
} from './types';
