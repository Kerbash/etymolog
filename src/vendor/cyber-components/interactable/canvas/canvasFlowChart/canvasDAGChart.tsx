/**
 * @fileoverview Main CanvasDAGChart component.
 *
 * A React component for rendering Directed Acyclic Graphs (DAGs) with
 * pan, zoom, and collapse functionality. Unlike CanvasFlowChart which
 * handles tree structures, this component supports nodes with multiple
 * parents.
 *
 * Features:
 * - Renders DAG data as connected nodes
 * - Supports any React element as node content
 * - Pan and zoom via react-zoom-pan-pinch
 * - Collapsible nodes with DAG-aware visibility
 * - Configurable layout (vertical/horizontal)
 * - Multiple connector line styles
 * - Cycle detection with error callback
 *
 * @module canvasFlowChart/canvasDAGChart
 *
 * @example
 * ```tsx
 * import { CanvasDAGChart } from '@vendor/cyber-components/interactable/canvas/canvasFlowChart';
 *
 * const data = {
 *   nodes: [
 *     { id: 'a', displayElement: <span>A</span> },
 *     { id: 'b', displayElement: <span>B</span> },
 *     { id: 'c', displayElement: <span>C</span> },
 *     { id: 'd', displayElement: <span>D</span> },
 *   ],
 *   edges: [
 *     { sourceId: 'a', targetId: 'b' },
 *     { sourceId: 'a', targetId: 'c' },
 *     { sourceId: 'b', targetId: 'd' },
 *     { sourceId: 'c', targetId: 'd' }, // Diamond pattern
 *   ],
 * };
 *
 * <CanvasDAGChart
 *   data={data}
 *   layout={{ direction: 'vertical' }}
 *   onNodeClick={(node) => console.log(node.id)}
 *   onCycleDetected={(error) => console.error('Cycle:', error.cycleNodes)}
 * />
 * ```
 */

import { forwardRef, useImperativeHandle, useRef, useMemo, useCallback, useEffect } from 'react';
import type { MouseEvent } from 'react';
import { TransformWrapper, TransformComponent } from 'react-zoom-pan-pinch';
import type { ReactZoomPanPinchRef, ReactZoomPanPinchContentRef } from 'react-zoom-pan-pinch';
import classNames from 'classnames';
import type {
    CanvasDAGChartProps,
    CanvasDAGChartRef,
    PositionedDAGNode,
    DAGNodeData,
} from './types';
import { DEFAULT_LAYOUT, DEFAULT_CONNECTOR_STYLE, DEFAULT_ANIMATION } from './types';
import { useDAGNodeMeasurement } from './hooks/useDAGNodeMeasurement';
import { useGraphLayout } from './hooks/useGraphLayout';
import { useFlowChartState } from './hooks/useFlowChartState';
import DAGNodeComponent from './components/DAGNode';
import DAGConnector from './components/DAGConnector';
import FlowChartControls from './components/FlowChartControls';
import styles from './canvasFlowChart.module.scss';

const CanvasDAGChart = forwardRef<CanvasDAGChartRef, CanvasDAGChartProps>(
    function CanvasDAGChart(props, ref) {
        const {
            data,
            layout: layoutConfig = {},
            connectorStyle: connectorStyleConfig = {},
            animation: animationConfig = {},
            onNodeClick,
            onNodeHover,
            onNodeToggle,
            onCycleDetected,
            initialScale = 1,
            minScale = 0.1,
            maxScale = 3,
            showControls = true,
            showDirectionArrow = true,
            defaultCollapsedNodes,
            collapsedNodes: controlledCollapsedNodes,
            onCollapsedNodesChange,
            className,
            style,
            nodeClassName,
            ariaLabel = 'DAG diagram',
        } = props;

        const transformRef = useRef<ReactZoomPanPinchRef>(null);
        const svgRef = useRef<SVGSVGElement>(null);

        // Merge configs with defaults
        const layout = useMemo(
            () => ({ ...DEFAULT_LAYOUT, ...layoutConfig }),
            [layoutConfig]
        );

        const connectorStyle = useMemo(
            () => ({ ...DEFAULT_CONNECTOR_STYLE, ...connectorStyleConfig }),
            [connectorStyleConfig]
        );

        const animation = useMemo(
            () => ({ ...DEFAULT_ANIMATION, ...animationConfig }),
            [animationConfig]
        );

        // Collapse state management
        const {
            collapsedNodes,
            toggleNode,
        } = useFlowChartState({
            defaultCollapsedNodes,
            collapsedNodes: controlledCollapsedNodes,
            onCollapsedNodesChange,
            onNodeToggle,
        });

        // Measure node content sizes
        const { measurements, isMeasuring, measurementContainer } = useDAGNodeMeasurement(
            data,
            layout
        );

        // Calculate DAG layout
        const { nodes, connections, bounds, error } = useGraphLayout(
            data,
            measurements,
            layout,
            collapsedNodes
        );

        // Notify parent of cycle detection
        useEffect(() => {
            if (error && onCycleDetected) {
                onCycleDetected(error);
            }
        }, [error, onCycleDetected]);

        // Node lookup for quick access
        const nodeMap = useMemo(() => {
            const map = new Map<string, PositionedDAGNode>();
            for (const node of nodes) {
                map.set(node.id, node);
            }
            return map;
        }, [nodes]);

        // Expose imperative methods
        useImperativeHandle(
            ref,
            () => ({
                resetView: () => {
                    transformRef.current?.resetTransform();
                },
                fitToView: () => {
                    transformRef.current?.centerView();
                },
                focusNode: (nodeId: string) => {
                    const node = nodeMap.get(nodeId);
                    if (node && transformRef.current) {
                        const centerX = node.x + node.width / 2;
                        const centerY = node.y + node.height / 2;
                        transformRef.current.setTransform(
                            -centerX + window.innerWidth / 2,
                            -centerY + window.innerHeight / 2,
                            1
                        );
                    }
                },
                exportSvg: () => {
                    if (!svgRef.current) return '';
                    const serializer = new XMLSerializer();
                    return serializer.serializeToString(svgRef.current);
                },
                toggleNode,
            }),
            [nodeMap, toggleNode]
        );

        // Animation settings
        const {
            enabled: animationEnabled = DEFAULT_ANIMATION.enabled,
            staggerDelay = DEFAULT_ANIMATION.staggerDelay,
            animateConnectors = DEFAULT_ANIMATION.animateConnectors,
        } = animation;

        // Calculate animation delays
        const getNodeAnimationDelay = useCallback((index: number) => {
            return animationEnabled ? index * staggerDelay : 0;
        }, [animationEnabled, staggerDelay]);

        const getConnectorAnimationDelay = useCallback((index: number) => {
            if (!animationEnabled || !animateConnectors) return 0;
            const nodeAnimationDuration = nodes.length * staggerDelay;
            return nodeAnimationDuration + index * (staggerDelay / 2);
        }, [animationEnabled, animateConnectors, nodes.length, staggerDelay]);

        // Handle node click - pass node ID and data to callback
        const handleNodeClick = useCallback((nodeId: string, nodeData: DAGNodeData, event: MouseEvent) => {
            onNodeClick?.({ id: nodeId, ...nodeData }, event);
        }, [onNodeClick]);

        const handleNodeHover = useCallback((nodeId: string | null, nodeData: DAGNodeData | null) => {
            if (nodeId && nodeData) {
                onNodeHover?.({ id: nodeId, ...nodeData });
            } else {
                onNodeHover?.(null);
            }
        }, [onNodeHover]);

        // Handle empty data
        const nodeIds = Object.keys(data.nodes);
        if (nodeIds.length === 0) {
            return (
                <div className={classNames(styles.canvasContainer, className)} style={style}>
                    <div className={styles.empty}>No data to display</div>
                </div>
            );
        }

        // Handle cycle error
        if (error) {
            return (
                <div className={classNames(styles.canvasContainer, className)} style={style}>
                    <div className={styles.error}>
                        <strong>Cycle detected in graph</strong>
                        <p>Path: {error.cycleNodes.join(' → ')}</p>
                    </div>
                </div>
            );
        }

        // Show loading while measuring
        if (isMeasuring) {
            return (
                <div className={classNames(styles.canvasContainer, className)} style={style}>
                    {measurementContainer}
                    <div className={styles.loading}>Preparing layout...</div>
                </div>
            );
        }

        // SVG dimensions with padding
        const padding = 40;
        const svgWidth = bounds.width + padding * 2;
        const svgHeight = bounds.height + padding * 2;

        return (
            <div className={classNames(styles.canvasContainer, className)} style={style}>
                <TransformWrapper
                    ref={transformRef}
                    initialScale={initialScale}
                    minScale={minScale}
                    maxScale={maxScale}
                    centerOnInit
                    doubleClick={{ disabled: false, mode: 'reset' }}
                    wheel={{ disabled: false, step: 0.1 }}
                    panning={{ velocityDisabled: false }}
                    pinch={{ disabled: false }}
                >
                    {({ zoomIn, zoomOut, resetTransform }: ReactZoomPanPinchContentRef) => (
                        <>
                            <TransformComponent
                                wrapperStyle={{ width: '100%', height: '100%' }}
                                contentStyle={{ width: svgWidth, height: svgHeight }}
                            >
                                <svg
                                    ref={svgRef}
                                    width={svgWidth}
                                    height={svgHeight}
                                    viewBox={`${-padding} ${-padding} ${svgWidth} ${svgHeight}`}
                                    className={styles.svg}
                                    role="img"
                                    aria-label={ariaLabel}
                                >
                                    {/* Connector layer (behind nodes) */}
                                    <g className={styles.connectorsLayer}>
                                        {connections.map((connection, index) => (
                                            <DAGConnector
                                                key={`${connection.sourceId}-${connection.targetId}`}
                                                connection={connection}
                                                style={connectorStyle}
                                                direction={layout.direction}
                                                animationEnabled={animationEnabled && animateConnectors}
                                                animationDelay={getConnectorAnimationDelay(index)}
                                                showArrow={showDirectionArrow}
                                            />
                                        ))}
                                    </g>

                                    {/* Nodes layer */}
                                    <g className={styles.nodesLayer}>
                                        {nodes.map((node, index) => (
                                            <DAGNodeComponent
                                                key={node.id}
                                                node={node}
                                                nodeClassName={nodeClassName}
                                                nodePadding={layout.nodePadding}
                                                animationEnabled={animationEnabled}
                                                animationDelay={getNodeAnimationDelay(index)}
                                                onClick={handleNodeClick}
                                                onHover={handleNodeHover}
                                                onToggle={toggleNode}
                                                hasChildren={node.childIds.length > 0 || node.isCollapsed}
                                            />
                                        ))}
                                    </g>
                                </svg>
                            </TransformComponent>

                            {showControls && (
                                <FlowChartControls
                                    onZoomIn={() => zoomIn()}
                                    onZoomOut={() => zoomOut()}
                                    onReset={() => resetTransform()}
                                />
                            )}
                        </>
                    )}
                </TransformWrapper>
            </div>
        );
    }
);

export default CanvasDAGChart;
