/**
 * GlyphEditor constants — the numbers every module agrees on.
 *
 * `DOC_SIZE` is the ONLY coordinate space that ever reaches storage: the
 * exported SVG is always `viewBox="0 0 300 300"` regardless of how the user has
 * zoomed or panned the view (see `core/svgIo.ts`). Zoom lives in the Paper
 * `view.matrix` and never touches item geometry.
 */

/** The document's edge length, in document units. Stored SVG is always this. */
export const DOC_SIZE = 300;

/** Default grid spacing, in document units. Overridable via the `gridSize` prop. */
export const DEFAULT_GRID_SIZE = 20;

/**
 * Default guide-square inset from each edge, as a fraction of the canvas. The
 * inset square is the glyph CELL; the band outside is margin. (Consumers like
 * etymolog pass their own `guideInset`, e.g. `GLYPH_GUIDE_INSET`.)
 */
export const DEFAULT_GUIDE_INSET = 0.2;

/** Decimal places path data and coordinates are rounded to on export. */
export const EXPORT_PRECISION = 2;

/** Pencil / line / shape stroke width bounds, in document units. */
export const MIN_STROKE_WIDTH = 1;
export const MAX_STROKE_WIDTH = 20;
export const DEFAULT_STROKE_WIDTH = 4;

/**
 * Tolerance (document units) for `Path.simplify()` on a finished pencil stroke.
 * Tuned so a straight flick collapses to ~2 anchors and a gentle curve to a
 * handful — few enough to node-edit cleanly, dense enough to keep the shape.
 */
export const PENCIL_SIMPLIFY_TOLERANCE = 2.5;

/** Eraser brush diameter bounds + default, in document units. */
export const MIN_BRUSH_SIZE = 2;
export const MAX_BRUSH_SIZE = 60;
export const DEFAULT_BRUSH_SIZE = 8;

/** Step (document units) the eraser samples a stroked centerline at. */
export const ERASER_SAMPLE_STEP = 1;
/** Surviving stroke pieces shorter than this (document units) are dropped. */
export const ERASER_MIN_PIECE = 1;
/**
 * Flatten tolerance (document units) for a centerline the eraser tests against
 * the brush. Finer than the survivor simplify tolerance below, so flattening
 * never shows in the result.
 */
export const ERASER_FLATTEN_TOLERANCE = 0.25;
/**
 * The pointer path is simplified before an erase to this fraction of the brush
 * radius (never below `ERASER_BRUSH_MIN_TOLERANCE`): a deviation that small is
 * invisible inside the brush, and it collapses the hundreds of near-identical
 * points a pen delivers — or a scrub piles up in one spot — into a few.
 */
export const ERASER_BRUSH_SIMPLIFY_FRACTION = 0.15;
export const ERASER_BRUSH_MIN_TOLERANCE = 0.25;

/**
 * Flatten tolerance (document units) for turning a bezier centerline into a
 * polyline before building its stroke outline (outline-stroke + boolean inputs).
 */
export const OUTLINE_FLATTEN_TOLERANCE = 0.75;
/** Simplify tolerance applied to a survivor stroke piece after an erase. */
export const ERASER_PIECE_SIMPLIFY_TOLERANCE = 0.8;

/**
 * A palette piece with no `defaultBox` is centred in the cell scaled so its
 * larger dimension fills this fraction of the cell (leaving the user room to
 * resize). Also used when a piece is dropped with no box.
 */
export const PIECE_FIT_FRACTION = 0.6;

/** Regular-polygon side count bounds and default. */
export const MIN_POLYGON_SIDES = 3;
export const MAX_POLYGON_SIDES = 12;
export const DEFAULT_POLYGON_SIDES = 5;

/** Angle-constraint step (Shift) for lines and polygon rotation, in degrees. */
export const ANGLE_STEP_DEG = 15;

/** Snap radius in SCREEN pixels; converted to document units through the zoom. */
export const SNAP_RADIUS_PX = 8;

/**
 * Minimum hit radius, in SCREEN pixels, for a FINGER. The select/node tools'
 * mouse radii (6–10 px) are far smaller than a fingertip's contact point, so on
 * a tablet a tap on a thin stroke missed and the tools looked dead.
 */
export const TOUCH_HIT_PX = 22;

/**
 * Smallest line/shape kept, in document units. A click-without-drag (or a
 * sub-unit shape) adds nothing rather than a degenerate dot.
 */
export const MIN_SHAPE_SIZE = 1;

/** How close (document units) a polyline's final click must land to its first
 * vertex to CLOSE the path instead of adding a vertex. Scaled by caller if needed. */
export const CLOSE_VERTEX_RADIUS = 8;

/** View zoom bounds (1 = the whole document fits the canvas). */
export const MIN_ZOOM = 0.25;
export const MAX_ZOOM = 8;
/** Multiplicative step for the +/− buttons and a wheel notch. */
export const ZOOM_STEP = 1.2;

/** Nudge distances for the arrow keys (document units). */
export const NUDGE_SMALL = 1;
export const NUDGE_LARGE = 10;

/** Upper bound on retained undo snapshots. */
export const HISTORY_LIMIT = 100;

/**
 * SVG element tags the importer accepts. Anything else (notably `<script>` and
 * `<image>`) is dropped by the sanitizer — raster-import glyphs are handled by
 * the consumer BEFORE the editor ever sees them.
 */
export const ALLOWED_TAGS = new Set([
    'path',
    'rect',
    'circle',
    'ellipse',
    'line',
    'polyline',
    'polygon',
    'g',
]);
