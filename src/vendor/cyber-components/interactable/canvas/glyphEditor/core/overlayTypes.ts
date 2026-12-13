/**
 * Overlay geometry a tool contributes for the SVG overlay to draw — node anchors
 * and handles (node tool), the marquee rectangle and the transform bounding box
 * with its resize/rotate handles (select tool). All coordinates are in the
 * 300-space document; the overlay applies the view matrix. Kept dependency-free
 * so both the tool registry and the overlay component can import it.
 */

export interface Rect {
    x: number;
    y: number;
    width: number;
    height: number;
}

/** A path anchor shown by the node tool. */
export interface NodeAnchor {
    x: number;
    y: number;
    selected: boolean;
    /** Smooth (has colinear handles) vs corner — drawn differently. */
    smooth: boolean;
}

/** A bezier handle line from its anchor to the handle tip. */
export interface NodeHandle {
    ax: number;
    ay: number;
    hx: number;
    hy: number;
}

/** A labelled transform handle position (document coords). */
export interface TransformHandle {
    /** nw|n|ne|e|se|s|sw|w|rotate */
    id: string;
    x: number;
    y: number;
}

/** The selection's transform box: a rect plus its resize + rotate handle points. */
export interface TransformBox {
    rect: Rect;
    handles: TransformHandle[];
    rotate: { x: number; y: number };
}

/** The eraser's circular brush cursor, drawn at true document size. */
export interface BrushCursor {
    x: number;
    y: number;
    radius: number;
}

/** Everything a tool wants the overlay to draw this frame. */
export interface ToolOverlay {
    anchors?: NodeAnchor[];
    handles?: NodeHandle[];
    marquee?: Rect | null;
    transformBox?: TransformBox | null;
    brushCursor?: BrushCursor | null;
}
