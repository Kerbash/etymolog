/**
 * @fileoverview Zoom control buttons for PannableCanvas.
 *
 * Renders floating action buttons for zoom in, zoom out, and
 * reset view operations. Position can be configured.
 *
 * @module pannableCanvas/PannableCanvasControls
 */

import { memo } from 'react';
import classNames from 'classnames';
import type { PannableCanvasControlsProps } from './types';
import styles from './pannableCanvas.module.scss';

/**
 * PannableCanvasControls - Zoom control buttons for pan/zoom canvas.
 *
 * @example
 * <PannableCanvasControls
 *   onZoomIn={() => zoomIn()}
 *   onZoomOut={() => zoomOut()}
 *   onReset={() => resetTransform()}
 *   position="bottom-right"
 * />
 */
const PannableCanvasControls = memo(function PannableCanvasControls({
    onZoomIn,
    onZoomOut,
    onReset,
    onFitToView,
    position = 'bottom-right',
    className,
}: PannableCanvasControlsProps) {
    return (
        <div
            className={classNames(
                styles.controls,
                styles[`controls--${position}`],
                className
            )}
        >
            <button
                type="button"
                className={styles.controlButton}
                onClick={onZoomIn}
                aria-label="Zoom in"
                title="Zoom in"
            >
                +
            </button>
            <button
                type="button"
                className={styles.controlButton}
                onClick={onZoomOut}
                aria-label="Zoom out"
                title="Zoom out"
            >
                −
            </button>
            <button
                type="button"
                className={styles.controlButton}
                onClick={onReset}
                aria-label="Reset view"
                title="Reset view"
            >
                <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                >
                    <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                    <path d="M3 3v5h5" />
                </svg>
            </button>
            {onFitToView && (
                <button
                    type="button"
                    className={styles.controlButton}
                    onClick={onFitToView}
                    aria-label="Fit to view"
                    title="Fit to view"
                >
                    <svg
                        width="14"
                        height="14"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                    >
                        <path d="M8 3H5a2 2 0 0 0-2 2v3" />
                        <path d="M21 8V5a2 2 0 0 0-2-2h-3" />
                        <path d="M3 16v3a2 2 0 0 0 2 2h3" />
                        <path d="M16 21h3a2 2 0 0 0 2-2v-3" />
                    </svg>
                </button>
            )}
        </div>
    );
});

export default PannableCanvasControls;
