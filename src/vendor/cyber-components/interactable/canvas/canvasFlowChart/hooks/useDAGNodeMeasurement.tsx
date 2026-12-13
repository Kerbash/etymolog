/**
 * @fileoverview Hook for measuring DAG node content dimensions.
 *
 * Works with the DAG input format (a flat list of nodes with IDs).
 *
 * @module canvasFlowChart/hooks/useDAGNodeMeasurement
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import type { DAGInput, NodeMeasurement, LayoutConfig } from '../types';
import { DEFAULT_LAYOUT } from '../types';

/**
 * Return type for the useDAGNodeMeasurement hook.
 */
interface UseDAGMeasurementResult {
    /** Map of node ID to measured dimensions */
    measurements: Map<string, NodeMeasurement>;
    /** True while measurement is in progress */
    isMeasuring: boolean;
    /** Hidden container element that must be rendered for measurement */
    measurementContainer: React.ReactNode | null;
}

/**
 * Hook to measure the rendered dimensions of DAG node content.
 *
 * Works with DAGInput format where nodes are a record with ID as key,
 * rather than nested tree structure.
 *
 * @param data - DAG input containing nodes to measure
 * @param layout - Layout configuration (for padding and minimum sizes)
 * @returns Object containing measurements map, loading state, and container element
 *
 * @example
 * ```tsx
 * function DAGChart({ data }) {
 *   const { measurements, isMeasuring, measurementContainer } = useDAGNodeMeasurement(data);
 *
 *   if (isMeasuring) {
 *     return (
 *       <div>
 *         {measurementContainer}
 *         <span>Measuring nodes...</span>
 *       </div>
 *     );
 *   }
 *
 *   // measurements is now populated
 *   const layout = calculateDAGLayout(data, measurements, config);
 * }
 * ```
 */
export function useDAGNodeMeasurement(
    data: DAGInput,
    layout: LayoutConfig = {}
): UseDAGMeasurementResult {
    const [measurements, setMeasurements] = useState<Map<string, NodeMeasurement>>(new Map());
    const [isMeasuring, setIsMeasuring] = useState(true);
    const containerRef = useRef<HTMLDivElement | null>(null);
    const measuredRef = useRef(false);

    // Extract layout values with defaults
    const {
        nodePadding = DEFAULT_LAYOUT.nodePadding,
        minNodeWidth = DEFAULT_LAYOUT.minNodeWidth,
        minNodeHeight = DEFAULT_LAYOUT.minNodeHeight,
    } = layout;

    /**
     * Collects all nodes that need to be measured.
     */
    const nodesToMeasure = useCallback(() => {
        return Object.entries(data.nodes).map(([id, nodeData]) => ({
            id,
            element: nodeData.displayElement,
        }));
    }, [data.nodes]);

    // Reset measurement state when data changes
    useEffect(() => {
        measuredRef.current = false;
        setIsMeasuring(true);
    }, [data]);

    // Perform measurement after container renders
    useEffect(() => {
        if (measuredRef.current || !containerRef.current) return;

        const container = containerRef.current;
        const nodes = nodesToMeasure();

        // Safety timeout to prevent getting stuck in "measuring" forever
        // if for some reason render doesn't match expectation
        const safetyTimeout = setTimeout(() => {
            if (isMeasuring && !measuredRef.current) {
                console.warn('[CanvasDAGChart] Measurement timed out. Using available measures or defaults.');
                const newMeasurements = new Map<string, NodeMeasurement>();

                // Try to measure what we have
                const nodeElements = container.querySelectorAll('[data-node-id]');
                const foundIds = new Set<string>();

                nodeElements.forEach((element) => {
                    const nodeId = element.getAttribute('data-node-id');
                    if (!nodeId) return;
                    foundIds.add(nodeId);

                    const rect = element.getBoundingClientRect();
                    newMeasurements.set(nodeId, {
                        id: nodeId,
                        width: Math.max(rect.width + nodePadding * 2, minNodeWidth),
                        height: Math.max(rect.height + nodePadding * 2, minNodeHeight),
                    });
                });

                // Fill missing with defaults
                nodes.forEach(({ id }) => {
                    if (!foundIds.has(id)) {
                        newMeasurements.set(id, {
                            id,
                            width: minNodeWidth,
                            height: minNodeHeight,
                        });
                    }
                });

                setMeasurements(newMeasurements);
                setIsMeasuring(false);
                measuredRef.current = true;
            }
        }, 500); // 500ms timeout

        const newMeasurements = new Map<string, NodeMeasurement>();

        // Query all elements with data-node-id attribute
        const nodeElements = container.querySelectorAll('[data-node-id]');
        nodeElements.forEach((element) => {
            const nodeId = element.getAttribute('data-node-id');
            if (!nodeId) return;

            const rect = element.getBoundingClientRect();
            newMeasurements.set(nodeId, {
                id: nodeId,
                // Add padding and enforce minimums
                width: Math.max(rect.width + nodePadding * 2, minNodeWidth),
                height: Math.max(rect.height + nodePadding * 2, minNodeHeight),
            });
        });

        // Only complete if we measured all expected nodes
        // Or if we have 0 nodes to measure
        if (newMeasurements.size === nodes.length || nodes.length === 0) {
            clearTimeout(safetyTimeout);
            setMeasurements(newMeasurements);
            setIsMeasuring(false);
            measuredRef.current = true;
        }

        return () => clearTimeout(safetyTimeout);
    }, [nodesToMeasure, nodePadding, minNodeWidth, minNodeHeight, isMeasuring]);

    // Hidden measurement container
    const measurementContainer = isMeasuring ? (
        <div
            ref={containerRef}
            style={{
                position: 'absolute',
                left: -9999,
                top: -9999,
                visibility: 'hidden',
                pointerEvents: 'none',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
            }}
            aria-hidden="true"
        >
            {nodesToMeasure().map(({ id, element }) => (
                <div
                    key={id}
                    data-node-id={id}
                    style={{
                        display: 'inline-block',
                        whiteSpace: 'nowrap',
                    }}
                >
                    {element}
                </div>
            ))}
        </div>
    ) : null;

    return {
        measurements,
        isMeasuring,
        measurementContainer,
    };
}

export default useDAGNodeMeasurement;
