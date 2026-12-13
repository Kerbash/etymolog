/**
 * @fileoverview Individual node renderer for DAG charts.
 *
 * Renders a single node in the DAG using SVG `<foreignObject>`
 * to embed arbitrary React content. Handles click, hover, and
 * collapse toggle interactions.
 *
 * @module canvasFlowChart/components/DAGNode
 */

import { memo, useCallback } from 'react';
import type { MouseEvent } from 'react';
import { motion } from 'motion/react';
import classNames from 'classnames';
import type { PositionedDAGNode, DAGNodeData } from '../types';
import styles from '../canvasFlowChart.module.scss';

interface DAGNodeProps {
    node: PositionedDAGNode;
    nodeClassName?: string;
    nodePadding: number;
    animationEnabled: boolean;
    animationDelay: number;
    onClick?: (nodeId: string, nodeData: DAGNodeData, event: MouseEvent) => void;
    onHover?: (nodeId: string | null, nodeData: DAGNodeData | null) => void;
    onToggle?: (nodeId: string) => void;
    hasChildren: boolean;
}

const DAGNodeComponent = memo(function DAGNodeComponent({
    node,
    nodeClassName,
    nodePadding,
    animationEnabled,
    animationDelay,
    onClick,
    onHover,
    onToggle,
    hasChildren,
}: DAGNodeProps) {
    const handleClick = useCallback((e: MouseEvent) => {
        e.stopPropagation();
        onClick?.(node.id, node.originalNode, e);
    }, [onClick, node.id, node.originalNode]);

    const handleMouseEnter = useCallback(() => {
        onHover?.(node.id, node.originalNode);
    }, [onHover, node.id, node.originalNode]);

    const handleMouseLeave = useCallback(() => {
        onHover?.(null, null);
    }, [onHover]);

    const handleToggleClick = useCallback((e: MouseEvent) => {
        e.stopPropagation();
        onToggle?.(node.id);
    }, [onToggle, node.id]);

    const content = (
        <g
            className={classNames(styles.nodeGroup, nodeClassName)}
            transform={`translate(${node.x}, ${node.y})`}
            onClick={handleClick}
            onMouseEnter={handleMouseEnter}
            onMouseLeave={handleMouseLeave}
            role="treeitem"
            aria-expanded={hasChildren ? !node.isCollapsed : undefined}
            tabIndex={0}
        >
            {/* Node background */}
            <rect
                className={styles.nodeBackground}
                width={node.width}
                height={node.height}
                rx={6}
                ry={6}
            />

            {/* Content via foreignObject */}
            <foreignObject
                width={node.width}
                height={node.height}
                className={styles.nodeForeignObject}
            >
                <div
                    className={styles.nodeContent}
                    style={{ padding: nodePadding }}
                >
                    {node.originalNode.displayElement}
                </div>
            </foreignObject>

            {/* Collapse/expand button for nodes with children */}
            {hasChildren && (
                <g
                    className={styles.toggleButton}
                    transform={`translate(${node.width / 2 - 8}, ${node.height - 4})`}
                    onClick={handleToggleClick}
                >
                    <circle
                        cx={8}
                        cy={8}
                        r={8}
                        className={styles.toggleButtonBg}
                    />
                    <text
                        x={8}
                        y={12}
                        textAnchor="middle"
                        className={styles.toggleButtonText}
                    >
                        {node.isCollapsed ? '+' : '-'}
                    </text>
                </g>
            )}
        </g>
    );

    if (animationEnabled) {
        return (
            <motion.g
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{
                    duration: 0.3,
                    delay: animationDelay / 1000,
                    ease: 'easeOut',
                }}
            >
                {content}
            </motion.g>
        );
    }

    return content;
});

export default DAGNodeComponent;
