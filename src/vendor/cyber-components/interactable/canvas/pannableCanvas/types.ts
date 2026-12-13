/**
 * @fileoverview Type definitions for PannableCanvas component.
 *
 * @module pannableCanvas/types
 */

import type { CSSProperties, ReactNode } from 'react';

/**
 * Transform state representing the current pan and zoom values.
 */
export interface Transform {
    /** X position offset in pixels */
    positionX: number;
    /** Y position offset in pixels */
    positionY: number;
    /** Current zoom scale */
    scale: number;
}

/**
 * Position options for the zoom controls.
 */
export type ControlsPosition = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';

/**
 * Double-click behavior options.
 */
export type DoubleClickMode = 'reset' | 'zoomIn' | 'zoomOut' | 'disabled';

/**
 * Auto-fit axis configuration.
 * - 'width': Scale to fit content width in viewport
 * - 'height': Scale to fit content height in viewport
 * - 'both': Scale to fit entire content (default, most restrictive)
 */
export type AutoFitAxis = 'width' | 'height' | 'both';

/**
 * Configuration for automatic content fitting.
 */
export interface AutoFitConfig {
    /**
     * Whether auto-fit is enabled.
     * When true, the component will measure content and calculate optimal zoom.
     */
    enabled: boolean;
    /**
     * Which axis to fit to viewport.
     * - 'width': Fit content width (may overflow vertically)
     * - 'height': Fit content height (may overflow horizontally)
     * - 'both': Fit entire content with letterboxing (default)
     * @default 'both'
     */
    axis?: AutoFitAxis;
    /**
     * Padding around content when fitting (in pixels).
     * Ensures content doesn't touch viewport edges.
     * @default 0
     */
    padding?: number;
    /**
     * Whether to re-fit content when viewport resizes.
     * @default false
     */
    refitOnResize?: boolean;
}

/**
 * Props for the PannableCanvas component.
 */
export interface PannableCanvasProps {
    /**
     * Content dimensions configuration.
     * Contains width and height of the content to be panned/zoomed.
     */
    contentDimensions?: {
        /** Width in pixels or CSS value (e.g. 'fit-content'). Defaults to 'fit-content'. */
        width?: number | string;
        /** Height in pixels or CSS value (e.g. 'fit-content'). Defaults to 'fit-content'. */
        height?: number | string;
        /**
         * Initial position of the viewport.
         * Can be a specific coordinate [x, y] to center on,
         * or a string alignment relative to the content.
         */
        initialPosition?:
            | [number, number]
            | 'center'
            | 'top' | 'bottom' | 'left' | 'right'
            | 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
        /**
         * Auto-fit configuration.
         * When enabled, content is measured and zoom is calculated to fit viewport.
         * Use this when you don't know content dimensions ahead of time.
         *
         * @example
         * // Fit content to viewport with 20px padding
         * contentDimensions={{ autoFit: { enabled: true, padding: 20 } }}
         *
         * // Fit only width (allow vertical scrolling)
         * contentDimensions={{ autoFit: { enabled: true, axis: 'width' } }}
         */
        autoFit?: AutoFitConfig;
    };

    /** Canvas content to render inside the pannable area */
    children: ReactNode;

    /** Initial zoom scale (default: 1) */
    initialScale?: number;
    /** Minimum zoom scale (default: 0.1) */
    minScale?: number;
    /** Maximum zoom scale (default: 3) */
    maxScale?: number;

    /** Whether to show zoom control buttons (default: true) */
    showControls?: boolean;
    /** Whether to center content on initial render (default: true) */
    centerOnInit?: boolean;
    /** Whether to enable mouse wheel zooming (default: true) */
    enableWheel?: boolean;
    /** Whether to enable pinch-to-zoom on touch devices (default: true) */
    enablePinch?: boolean;
    /** Whether to enable pan/drag (default: true) */
    enablePan?: boolean;
    /** Double-click behavior (default: 'reset') */
    doubleClickMode?: DoubleClickMode;
    /** Whether to enable velocity/momentum panning (default: false) */
    enableVelocity?: boolean;

    /** Callback when transform (pan/zoom) changes */
    onTransformChange?: (transform: Transform) => void;

    /** Additional CSS class name for the container */
    className?: string;
    /** Inline styles for the container */
    style?: CSSProperties;
    /** Position of the zoom controls (default: 'bottom-right') */
    controlsPosition?: ControlsPosition;

    /** Accessible label for the canvas */
    ariaLabel?: string;
}

/**
 * Imperative methods exposed via ref.
 */
export interface PannableCanvasRef {
    /** Reset the view to initial state */
    resetView: () => void;
    /** Fit content to the available viewport */
    fitToView: () => void;
    /**
     * Fit content to viewport by calculating optimal zoom scale.
     * This measures actual content dimensions and sets zoom accordingly.
     * @param axis - Which axis to fit: 'width', 'height', or 'both' (default)
     * @param padding - Padding around content in pixels (default: 0)
     */
    fitToContent: (axis?: AutoFitAxis, padding?: number) => void;
    /**
     * Re-measure content and apply auto-fit.
     * Call this when content changes dynamically after initial render.
     * Only effective when auto-fit is enabled.
     */
    remeasure: () => void;
    /** Zoom in by one step */
    zoomIn: () => void;
    /** Zoom out by one step */
    zoomOut: () => void;
    /** Set zoom to a specific scale */
    setZoom: (scale: number) => void;
    /** Pan to specific coordinates */
    panTo: (x: number, y: number) => void;
    /** Get the current transform state */
    getTransform: () => Transform;
}

/**
 * Props for the PannableCanvasControls component.
 */
export interface PannableCanvasControlsProps {
    /** Handler for zoom in action */
    onZoomIn: () => void;
    /** Handler for zoom out action */
    onZoomOut: () => void;
    /** Handler for reset view action */
    onReset: () => void;
    /** Optional handler for fit to view action */
    onFitToView?: () => void;
    /** Position of the controls (default: 'bottom-right') */
    position?: ControlsPosition;
    /** Additional CSS class name */
    className?: string;
}
