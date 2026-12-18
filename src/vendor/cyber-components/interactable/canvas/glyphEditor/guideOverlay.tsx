/**
 * GuideOverlay — every non-ink mark, drawn as an SVG layer above the Paper
 * canvas and transformed by the SAME view matrix as the ink.
 *
 * ## Why an SVG overlay rather than a Paper guide layer
 *
 * The ink lives in a Paper `<canvas>`; the guides could too. But keeping them in
 * a transformed SVG layer wins three ways and costs nothing:
 *
 *  1. The exported glyph is the Paper project, which now contains ONLY ink — it
 *     is structurally impossible for a guide to leak into stored SVG.
 *  2. Guides are real DOM, so they inherit the page's CSS variables and react to
 *     a `[data-theme]` switch for free.
 *  3. The consumer's `guideOverlay` is authored as SVG in 300-space; it drops in.
 *
 * The `<g>` carries `matrix(...)` from Paper's `view.matrix` (project → CSS px),
 * so a mark at document (x, y) renders over the ink at (x, y). Lines use
 * `vector-effect: non-scaling-stroke` to stay hairline; interaction handles
 * (anchors, resize/rotate handles, snap marker) are sized in document units
 * divided by the view scale so they keep a constant SCREEN size at any zoom.
 */

import type { ReactNode } from 'react';

import { DOC_SIZE } from './core/constants';
import type { GuideLine } from './types';
import type { ToolOverlay } from './core/overlayTypes';
import styles from './glyphEditor.module.scss';

/** The active snap, drawn while a drawing tool is snapping (document coords). */
export interface SnapIndicator {
    x: number;
    y: number;
    guideX: number | null;
    guideY: number | null;
    point: boolean;
}

export interface GuideOverlayProps {
    /** Paper view matrix [a, b, c, d, tx, ty] mapping document space → CSS px. */
    matrix: [number, number, number, number, number, number];
    guideInset: number;
    gridSize: number;
    guideLines: GuideLine[];
    guideOverlay?: ReactNode;
    /** Extra geometry from the active tool (anchors, handles, marquee, bbox). */
    toolOverlay?: ToolOverlay | null;
    snapIndicator?: SnapIndicator | null;
}

export default function GuideOverlay({
    matrix,
    guideInset,
    gridSize,
    guideLines,
    guideOverlay,
    toolOverlay,
    snapIndicator,
}: GuideOverlayProps) {
    const transform = `matrix(${matrix.join(' ')})`;
    const inset = DOC_SIZE * guideInset;
    const cell = DOC_SIZE - inset * 2;
    const hasCell = guideInset > 0 && guideInset < 0.5;
    // Document units per `px` of constant screen size, for interaction handles.
    const scale = Math.hypot(matrix[0], matrix[1]) || 1;
    const u = (px: number) => px / scale;

    const gridLines: ReactNode[] = [];
    if (gridSize > 0) {
        for (let p = gridSize; p < DOC_SIZE; p += gridSize) {
            gridLines.push(
                <line key={`gv-${p}`} x1={p} y1={0} x2={p} y2={DOC_SIZE} className={styles.gridLine} />,
            );
            gridLines.push(
                <line key={`gh-${p}`} x1={0} y1={p} x2={DOC_SIZE} y2={p} className={styles.gridLine} />,
            );
        }
    }

    const box = toolOverlay?.transformBox;
    const brush = toolOverlay?.brushCursor;
    const marquee = toolOverlay?.marquee;
    const anchors = toolOverlay?.anchors ?? [];
    const handles = toolOverlay?.handles ?? [];
    const nHandle = box?.handles.find((h) => h.id === 'n');

    return (
        <svg className={styles.overlay} aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
            <g transform={transform}>
                {/* The page edge: the canvas can be wider or taller than the
                    square document (phone / full screen), so show where it ends. */}
                <rect x={0} y={0} width={DOC_SIZE} height={DOC_SIZE} className={styles.page} data-page="" />
                {hasCell && (
                    <g className={styles.marginGroup}>
                        <rect x={0} y={0} width={DOC_SIZE} height={inset} className={styles.margin} />
                        <rect x={0} y={DOC_SIZE - inset} width={DOC_SIZE} height={inset} className={styles.margin} />
                        <rect x={0} y={inset} width={inset} height={cell} className={styles.margin} />
                        <rect x={DOC_SIZE - inset} y={inset} width={inset} height={cell} className={styles.margin} />
                    </g>
                )}

                <g className={styles.gridGroup}>{gridLines}</g>

                {hasCell && (
                    <rect x={inset} y={inset} width={cell} height={cell} className={styles.cellBorder} />
                )}

                {guideLines.map((g, i) =>
                    g.axis === 'y' ? (
                        <g key={`line-${i}`}>
                            <line x1={0} y1={g.at} x2={DOC_SIZE} y2={g.at} className={styles.guideLine} />
                            {g.label && (
                                <text x={inset + 4} y={g.at - 3} className={styles.guideLabel}>
                                    {g.label}
                                </text>
                            )}
                        </g>
                    ) : (
                        <g key={`line-${i}`}>
                            <line x1={g.at} y1={0} x2={g.at} y2={DOC_SIZE} className={styles.guideLine} />
                            {g.label && (
                                <text
                                    x={g.at - 3}
                                    y={inset + 4}
                                    className={styles.guideLabel}
                                    transform={`rotate(-90 ${g.at - 3} ${inset + 4})`}
                                >
                                    {g.label}
                                </text>
                            )}
                        </g>
                    ),
                )}

                {guideOverlay}

                {/* Marquee rubber-band. */}
                {marquee && (
                    <rect
                        x={marquee.x}
                        y={marquee.y}
                        width={marquee.width}
                        height={marquee.height}
                        className={styles.marquee}
                    />
                )}

                {/* Transform bounding box + resize/rotate handles (select tool). */}
                {box && (
                    <g className={styles.transformGroup}>
                        <rect
                            x={box.rect.x}
                            y={box.rect.y}
                            width={box.rect.width}
                            height={box.rect.height}
                            className={styles.selectionBox}
                        />
                        {nHandle && (
                            <line x1={nHandle.x} y1={nHandle.y} x2={box.rotate.x} y2={box.rotate.y} className={styles.selectionBox} />
                        )}
                        {box.handles.map((h) => (
                            <rect
                                key={h.id}
                                x={h.x - u(4)}
                                y={h.y - u(4)}
                                width={u(8)}
                                height={u(8)}
                                className={styles.resizeHandle}
                            />
                        ))}
                        <circle cx={box.rotate.x} cy={box.rotate.y} r={u(4.5)} className={styles.rotateHandle} />
                    </g>
                )}

                {/* Node-edit handles (lines + dots), then anchors on top. */}
                {handles.map((h, i) => (
                    <g key={`h-${i}`}>
                        <line x1={h.ax} y1={h.ay} x2={h.hx} y2={h.hy} className={styles.nodeHandleLine} />
                        <circle cx={h.hx} cy={h.hy} r={u(3)} className={styles.nodeHandleDot} />
                    </g>
                ))}
                {anchors.map((a, i) =>
                    a.smooth ? (
                        <circle
                            key={`a-${i}`}
                            cx={a.x}
                            cy={a.y}
                            r={u(4)}
                            className={a.selected ? styles.nodeAnchorSelected : styles.nodeAnchor}
                        />
                    ) : (
                        <rect
                            key={`a-${i}`}
                            x={a.x - u(3.5)}
                            y={a.y - u(3.5)}
                            width={u(7)}
                            height={u(7)}
                            className={a.selected ? styles.nodeAnchorSelected : styles.nodeAnchor}
                        />
                    ),
                )}

                {/* Snap indicator: highlighted guide line(s) + a marker. */}
                {/* Eraser brush cursor at true document size. */}
                {brush && (
                    <circle cx={brush.x} cy={brush.y} r={brush.radius} className={styles.brushCursor} />
                )}

                {snapIndicator && (
                    <g className={styles.snapGroup}>
                        {snapIndicator.guideX != null && (
                            <line x1={snapIndicator.guideX} y1={0} x2={snapIndicator.guideX} y2={DOC_SIZE} className={styles.snapGuide} />
                        )}
                        {snapIndicator.guideY != null && (
                            <line x1={0} y1={snapIndicator.guideY} x2={DOC_SIZE} y2={snapIndicator.guideY} className={styles.snapGuide} />
                        )}
                        <circle
                            cx={snapIndicator.x}
                            cy={snapIndicator.y}
                            r={u(4)}
                            className={snapIndicator.point ? styles.snapPoint : styles.snapMarker}
                        />
                    </g>
                )}
            </g>
        </svg>
    );
}
