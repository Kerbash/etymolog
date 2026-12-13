/**
 * @fileoverview Connector line renderer for DAG charts.
 *
 * Renders SVG path elements connecting source nodes to their targets.
 * Works with DAGConnection which uses PositionedDAGNode.
 * Supports bezier curves, step lines, and straight lines with optional
 * arrowheads, labels, and animated drawing effects.
 *
 * @module canvasFlowChart/components/DAGConnector
 */

import { memo, useMemo } from 'react';
import { motion } from 'motion/react';
import type { DAGConnection, ConnectorStyle } from '../types';
import { DEFAULT_CONNECTOR_STYLE } from '../types';
import styles from '../canvasFlowChart.module.scss';

/**
 * Minimal node shape for path generation.
 */
interface NodeShape {
    x: number;
    y: number;
    width: number;
    height: number;
}

/**
 * Calculates connection points between two nodes.
 */
function getConnectionPoints(
    source: NodeShape,
    target: NodeShape,
    direction: 'vertical' | 'horizontal'
): { startX: number; startY: number; endX: number; endY: number } {
    if (direction === 'vertical') {
        return {
            startX: source.x + source.width / 2,
            startY: source.y + source.height,
            endX: target.x + target.width / 2,
            endY: target.y,
        };
    } else {
        return {
            startX: source.x + source.width,
            startY: source.y + source.height / 2,
            endX: target.x,
            endY: target.y + target.height / 2,
        };
    }
}

/**
 * Shortens endpoint by given amount along its direction.
 */
function shortenEndpoint(
    startX: number,
    startY: number,
    endX: number,
    endY: number,
    amount: number
): { x: number; y: number } {
    const dx = endX - startX;
    const dy = endY - startY;
    const length = Math.sqrt(dx * dx + dy * dy);

    if (length === 0) return { x: endX, y: endY };

    const ux = dx / length;
    const uy = dy / length;

    return {
        x: endX - ux * amount,
        y: endY - uy * amount,
    };
}

/**
 * Generates bezier path.
 */
function generateBezierPath(
    source: NodeShape,
    target: NodeShape,
    direction: 'vertical' | 'horizontal',
    shortenEnd: number = 0
): string {
    const { startX, startY, endX, endY } = getConnectionPoints(source, target, direction);

    const finalEndX = direction === 'horizontal' ? endX - shortenEnd : endX;
    const finalEndY = direction === 'vertical' ? endY - shortenEnd : endY;

    if (direction === 'vertical') {
        const midY = (startY + finalEndY) / 2;
        return `M ${startX} ${startY} C ${startX} ${midY}, ${finalEndX} ${midY}, ${finalEndX} ${finalEndY}`;
    } else {
        const midX = (startX + finalEndX) / 2;
        return `M ${startX} ${startY} C ${midX} ${startY}, ${midX} ${finalEndY}, ${finalEndX} ${finalEndY}`;
    }
}

/**
 * Generates step path.
 */
function generateStepPath(
    source: NodeShape,
    target: NodeShape,
    direction: 'vertical' | 'horizontal',
    shortenEnd: number = 0
): string {
    const { startX, startY, endX, endY } = getConnectionPoints(source, target, direction);

    const finalEndX = direction === 'horizontal' ? endX - shortenEnd : endX;
    const finalEndY = direction === 'vertical' ? endY - shortenEnd : endY;

    if (direction === 'vertical') {
        const midY = (startY + finalEndY) / 2;
        return `M ${startX} ${startY} L ${startX} ${midY} L ${finalEndX} ${midY} L ${finalEndX} ${finalEndY}`;
    } else {
        const midX = (startX + finalEndX) / 2;
        return `M ${startX} ${startY} L ${midX} ${startY} L ${midX} ${finalEndY} L ${finalEndX} ${finalEndY}`;
    }
}

/**
 * Generates straight path.
 */
function generateStraightPath(
    source: NodeShape,
    target: NodeShape,
    direction: 'vertical' | 'horizontal',
    shortenEnd: number = 0
): string {
    const { startX, startY, endX, endY } = getConnectionPoints(source, target, direction);

    if (shortenEnd > 0) {
        const shortened = shortenEndpoint(startX, startY, endX, endY, shortenEnd);
        return `M ${startX} ${startY} L ${shortened.x} ${shortened.y}`;
    }

    return `M ${startX} ${startY} L ${endX} ${endY}`;
}

/**
 * Generates path based on curve type.
 */
function generatePath(
    source: NodeShape,
    target: NodeShape,
    curveType: ConnectorStyle['curveType'],
    direction: 'vertical' | 'horizontal',
    shortenEnd: number = 0
): string {
    switch (curveType) {
        case 'step':
            return generateStepPath(source, target, direction, shortenEnd);
        case 'straight':
            return generateStraightPath(source, target, direction, shortenEnd);
        case 'bezier':
        default:
            return generateBezierPath(source, target, direction, shortenEnd);
    }
}

/**
 * Calculates arrow angle.
 */
function getArrowAngle(
    source: NodeShape,
    target: NodeShape,
    curveType: ConnectorStyle['curveType'],
    direction: 'vertical' | 'horizontal'
): number {
    if (curveType === 'bezier' || curveType === 'step') {
        return direction === 'vertical' ? 90 : 0;
    }

    const { startX, startY, endX, endY } = getConnectionPoints(source, target, direction);
    return Math.atan2(endY - startY, endX - startX) * (180 / Math.PI);
}

/**
 * Gets arrow position.
 */
function getArrowPosition(
    source: NodeShape,
    target: NodeShape,
    direction: 'vertical' | 'horizontal'
): { x: number; y: number } {
    const { endX, endY } = getConnectionPoints(source, target, direction);
    return { x: endX, y: endY };
}

interface DAGConnectorProps {
    connection: DAGConnection;
    style: ConnectorStyle;
    direction: 'vertical' | 'horizontal';
    animationEnabled: boolean;
    animationDelay: number;
    showArrow?: boolean;
}

const DAGConnector = memo(function DAGConnector({
    connection,
    style,
    direction,
    animationEnabled,
    animationDelay,
    showArrow = false,
}: DAGConnectorProps) {
    const {
        stroke = DEFAULT_CONNECTOR_STYLE.stroke,
        strokeWidth = DEFAULT_CONNECTOR_STYLE.strokeWidth,
        curveType = DEFAULT_CONNECTOR_STYLE.curveType,
    } = style;

    const arrowSize = 12;

    const pathData = generatePath(
        connection.sourceNode,
        connection.targetNode,
        curveType,
        direction,
        showArrow ? arrowSize : 0
    );

    const arrowTransform = useMemo(() => {
        if (!showArrow) return null;
        const position = getArrowPosition(connection.sourceNode, connection.targetNode, direction);
        const angle = getArrowAngle(connection.sourceNode, connection.targetNode, curveType, direction);
        return { ...position, angle };
    }, [showArrow, connection.sourceNode, connection.targetNode, direction, curveType]);

    const labelPosition = useMemo(() => {
        if (!connection.label) return null;
        const source = connection.sourceNode;
        const target = connection.targetNode;

        const sourceX = direction === 'horizontal'
            ? source.x + source.width
            : source.x + source.width / 2;
        const sourceY = direction === 'horizontal'
            ? source.y + source.height / 2
            : source.y + source.height;
        const targetX = direction === 'horizontal'
            ? target.x
            : target.x + target.width / 2;
        const targetY = direction === 'horizontal'
            ? target.y + target.height / 2
            : target.y;

        return {
            x: (sourceX + targetX) / 2,
            y: (sourceY + targetY) / 2,
        };
    }, [connection.label, connection.sourceNode, connection.targetNode, direction]);

    const lineDuration = 0.5;
    const delaySeconds = animationDelay / 1000;
    const arrowPoints = `${-arrowSize},-${arrowSize / 2} 0,0 ${-arrowSize},${arrowSize / 2}`;

    const labelFontSize = connection.labelStyle?.fontSize || '0.65rem';
    const labelFill = connection.labelStyle?.fill || 'var(--text-secondary)';
    const labelBackground = connection.labelStyle?.background || 'var(--surface-base)';

    if (animationEnabled) {
        return (
            <g>
                <motion.path
                    d={pathData}
                    stroke={stroke}
                    strokeWidth={strokeWidth}
                    fill="none"
                    className={styles.connector}
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{
                        pathLength: {
                            duration: lineDuration,
                            delay: delaySeconds,
                            ease: 'easeInOut',
                        },
                    }}
                />
                {showArrow && arrowTransform && (
                    <g transform={`translate(${arrowTransform.x}, ${arrowTransform.y}) rotate(${arrowTransform.angle})`}>
                        <motion.polygon
                            points={arrowPoints}
                            fill={stroke}
                            initial={{ opacity: 0, scale: 0 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{
                                duration: 0.15,
                                delay: delaySeconds + lineDuration,
                                ease: 'easeOut',
                            }}
                        />
                    </g>
                )}
                {connection.label && labelPosition && (
                    <motion.g
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{
                            duration: 0.2,
                            delay: delaySeconds + lineDuration * 0.5,
                        }}
                    >
                        <rect
                            x={labelPosition.x - 2}
                            y={labelPosition.y - 8}
                            width={connection.label.length * 5 + 4}
                            height={14}
                            fill={labelBackground}
                            rx={2}
                        />
                        <text
                            x={labelPosition.x}
                            y={labelPosition.y}
                            fontSize={labelFontSize}
                            fill={labelFill}
                            textAnchor="start"
                            dominantBaseline="middle"
                            className={styles.connectorLabel}
                        >
                            {connection.label}
                        </text>
                    </motion.g>
                )}
            </g>
        );
    }

    return (
        <g>
            <path
                d={pathData}
                stroke={stroke}
                strokeWidth={strokeWidth}
                fill="none"
                className={styles.connector}
            />
            {showArrow && arrowTransform && (
                <polygon
                    points={arrowPoints}
                    fill={stroke}
                    transform={`translate(${arrowTransform.x}, ${arrowTransform.y}) rotate(${arrowTransform.angle})`}
                />
            )}
            {connection.label && labelPosition && (
                <g>
                    <rect
                        x={labelPosition.x - 2}
                        y={labelPosition.y - 8}
                        width={connection.label.length * 5 + 4}
                        height={14}
                        fill={labelBackground}
                        rx={2}
                    />
                    <text
                        x={labelPosition.x}
                        y={labelPosition.y}
                        fontSize={labelFontSize}
                        fill={labelFill}
                        textAnchor="start"
                        dominantBaseline="middle"
                        className={styles.connectorLabel}
                    >
                        {connection.label}
                    </text>
                </g>
            )}
        </g>
    );
});

export default DAGConnector;
