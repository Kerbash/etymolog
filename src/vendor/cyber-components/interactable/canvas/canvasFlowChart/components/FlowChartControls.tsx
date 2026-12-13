/**
 * @fileoverview Zoom control buttons for CanvasFlowChart.
 *
 * Renders floating action buttons for zoom in, zoom out, and
 * reset view operations. Positioned in the bottom-right corner
 * of the canvas container.
 *
 * @module canvasFlowChart/components/FlowChartControls
 */

import { memo } from 'react';
import styles from '../canvasFlowChart.module.scss';

interface FlowChartControlsProps {
    onZoomIn: () => void;
    onZoomOut: () => void;
    onReset: () => void;
}

const FlowChartControls = memo(function FlowChartControls({
    onZoomIn,
    onZoomOut,
    onReset,
}: FlowChartControlsProps) {
    return (
        <div className={styles.controls}>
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
                -
            </button>
            <button
                type="button"
                className={styles.controlButton}
                onClick={onReset}
                aria-label="Reset view"
                title="Reset view"
            >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                    <path d="M3 3v5h5" />
                </svg>
            </button>
        </div>
    );
});

export default FlowChartControls;
