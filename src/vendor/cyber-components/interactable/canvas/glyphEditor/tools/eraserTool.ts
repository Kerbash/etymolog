/**
 * Eraser tool (E) — two modes, picked in the options bar (`eraserMode`):
 *
 * PARTIAL (default): drag paints a translucent brush trail; the erase is applied
 * once, on release, as a single undoable step. Per item kind:
 *   - STROKED paths (pencil/line/pen/shapes): the centerline is split where the
 *     brush passes over it (`eraseStrokePath`), keeping the surviving pieces as
 *     separate stroked items with the same width/caps. A closed outline opens
 *     into an arc. The brush radius is grown by the item's strokeWidth/2 so a
 *     survivor's round cap reaches exactly to the brush edge, not into the gap.
 *   - FILLED items (legacy outlines, filled shapes): boolean `subtract` of the
 *     brush region (may leave a CompoundPath with holes/parts).
 *   Items the brush never touches are untouched (no history step if nothing
 *   changed). Holding Alt on release erases whole marks for that gesture.
 *
 * STROKE: the quick whole-mark eraser. Every mark the brush touches is removed
 * LIVE, as the pointer moves — a cheap hit test per drag step, no geometry
 * rebuilt — and the gesture commits once on release (one undo step). A cancelled
 * gesture puts the removed marks back where they were.
 *
 * Cost control, both modes: the pointer path is simplified to a fraction of the
 * brush radius before any erase (`simplifyPolyline`), so a pen's hundreds of
 * points — or a scrub that piles them up in one spot — never reach the geometry;
 * every distance check goes through a {@link BrushPath} (box-rejected); the
 * brush region for filled items is resolved ONCE and reused; and the brush
 * cursor redraw is coalesced to one overlay update per animation frame.
 *
 * The brush cursor (true size) and, in partial mode, the trail show what will
 * go. Transient state lives on `ctx.scratch.eraser`.
 */

import type { GlyphTool, ToolContext } from './toolRegistry';
import type { ToolOverlay } from '../core/overlayTypes';
import type { InkItemData } from '../core/glyphDocument';
import {
    BrushPath,
    brushTouchesItem,
    eraseStrokePath,
    itemPolylines,
    leafPaths,
    outlineOfPolyline,
    simplifyPolyline,
    type EraseStrokeResult,
} from '../core/geometry';
import {
    ERASER_BRUSH_MIN_TOLERANCE,
    ERASER_BRUSH_SIMPLIFY_FRACTION,
    ERASER_MIN_PIECE,
    ERASER_PIECE_SIMPLIFY_TOLERANCE,
    MAX_STROKE_WIDTH,
} from '../core/constants';

type Pt = { x: number; y: number };

interface EraserState {
    points: Pt[];
    trail: paper.Path | null;
    cursor: Pt | null;
    drawing: boolean;
    /** True while a STROKE-mode gesture removes marks live. */
    live: boolean;
    /** Marks removed so far by a live gesture (for the commit / cancel decision). */
    removed: paper.Item[];
    /**
     * The ink layer's order when a live gesture started. A removal shifts every
     * later item's index, so indices recorded at removal time cannot restore the
     * z-order on cancel — the snapshot can.
     */
    order: paper.Item[];
    /** Flattened polylines per item, for the live hit test (cleared per gesture). */
    polylines: Map<paper.Item, Pt[][]>;
    /** Pending animation frame for the coalesced cursor redraw. */
    frame: number | null;
}

function state(ctx: ToolContext): EraserState {
    const s = ctx.scratch as { eraser?: EraserState };
    if (!s.eraser) {
        s.eraser = {
            points: [],
            trail: null,
            cursor: null,
            drawing: false,
            live: false,
            removed: [],
            order: [],
            polylines: new Map(),
            frame: null,
        };
    }
    return s.eraser;
}

function reset(st: EraserState): void {
    st.trail?.remove();
    st.trail = null;
    st.points = [];
    st.drawing = false;
    st.live = false;
    st.removed = [];
    st.order = [];
    st.polylines.clear();
}

/**
 * Redraw the brush cursor at most once per animation frame. A pen delivers
 * several pointer events per frame; one React overlay render per event is what
 * made hovering with the eraser stutter on a tablet.
 */
function requestCursorRedraw(ctx: ToolContext, st: EraserState): void {
    if (st.frame != null) return;
    if (typeof requestAnimationFrame !== 'function') {
        ctx.requestOverlayUpdate();
        return;
    }
    st.frame = requestAnimationFrame(() => {
        st.frame = null;
        ctx.requestOverlayUpdate();
    });
}

function cancelCursorRedraw(st: EraserState): void {
    if (st.frame != null && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(st.frame);
    st.frame = null;
}

/** Brush-path simplify tolerance for this brush: a fraction of its radius. */
function brushTolerance(brushRadius: number): number {
    return Math.max(ERASER_BRUSH_MIN_TOLERANCE, brushRadius * ERASER_BRUSH_SIMPLIFY_FRACTION);
}

export const eraserTool: GlyphTool = {
    id: 'eraser',
    icon: 'eraser',
    label: 'Eraser (E) — rub out part of a mark, or whole strokes; Alt = whole mark',
    shortcut: 'e',
    cursor: 'none',
    options: ['brush'],

    deactivate(ctx) {
        const st = state(ctx);
        // A live gesture interrupted by a tool switch keeps what it erased so
        // far — the marks are already gone from the screen — as one step.
        if (st.live && st.removed.length > 0) ctx.commit('erase');
        reset(st);
        cancelCursorRedraw(st);
        st.cursor = null;
        ctx.requestOverlayUpdate();
    },

    onPointerHover(ctx, e) {
        const st = state(ctx);
        st.cursor = { x: e.point.x, y: e.point.y };
        requestCursorRedraw(ctx, st);
    },

    onPointerDown(ctx, e) {
        if (!ctx.mutable()) return;
        const st = state(ctx);
        ctx.doc.activate();
        st.drawing = true;
        st.points = [{ x: e.point.x, y: e.point.y }];
        st.cursor = { x: e.point.x, y: e.point.y };
        st.live = e.altKey || ctx.settings().eraserMode === 'stroke';
        st.removed = [];
        st.polylines.clear();

        if (st.live) {
            // Whole-stroke mode: the first touch already erases.
            st.order = [...ctx.doc.inkLayer.children];
            eraseLive(ctx, st, [st.points[0]]);
        } else {
            const trail = new ctx.scope.Path();
            trail.add(e.point);
            trail.strokeCap = 'round';
            trail.strokeJoin = 'round';
            trail.strokeWidth = ctx.settings().brushSize;
            trail.strokeColor = new ctx.scope.Color(0.85, 0.2, 0.2);
            trail.strokeScaling = false;
            trail.opacity = 0.35;
            trail.data = { preview: true };
            st.trail = trail;
        }
        ctx.doc.view.requestUpdate();
        requestCursorRedraw(ctx, st);
    },

    onPointerDrag(ctx, e) {
        if (!ctx.mutable()) return;
        const st = state(ctx);
        if (!st.drawing) return;
        const prev = st.points[st.points.length - 1];
        const next = { x: e.point.x, y: e.point.y };
        st.points.push(next);
        st.cursor = next;
        if (st.live) {
            eraseLive(ctx, st, [prev, next]);
        } else if (st.trail) {
            st.trail.add(e.point);
        }
        ctx.doc.view.requestUpdate();
        requestCursorRedraw(ctx, st);
    },

    onPointerUp(ctx, e) {
        const st = state(ctx);
        if (!ctx.mutable() || !st.drawing) {
            reset(st);
            return;
        }
        const end = { x: e.point.x, y: e.point.y };
        st.cursor = end;
        if (st.live) {
            // The release position is part of the gesture — a flick can end
            // past the last move the browser delivered.
            const prev = st.points[st.points.length - 1];
            if (prev.x !== end.x || prev.y !== end.y) eraseLive(ctx, st, [prev, end]);
            const changed = st.removed.length > 0;
            reset(st);
            if (changed) ctx.commit('erase');
            ctx.doc.view.requestUpdate();
            ctx.requestOverlayUpdate();
            return;
        }
        const points = st.points.slice();
        if (points[points.length - 1].x !== end.x || points[points.length - 1].y !== end.y) points.push(end);
        reset(st);
        applyErase(ctx, points, e.altKey);
    },

    cancel(ctx) {
        const st = state(ctx);
        if (st.live) restoreRemoved(ctx, st);
        reset(st);
        ctx.doc.view.requestUpdate();
        ctx.requestOverlayUpdate();
    },

    getOverlay(ctx): ToolOverlay {
        const st = state(ctx);
        if (!st.cursor) return {};
        return { brushCursor: { x: st.cursor.x, y: st.cursor.y, radius: ctx.settings().brushSize / 2 } };
    },
};

/** Stroke width half for the brush growth; 0 for a filled item. */
function strokeHalfOf(item: paper.Item): number {
    const data = item.data as InkItemData;
    if (data?.paint !== 'stroke') return 0;
    return (data.strokeWidth ?? item.strokeWidth ?? 1) / 2;
}

/** Ink items the eraser may touch (not the clip mask, not a preview). */
function erasableItems(ctx: ToolContext): paper.Item[] {
    return [...ctx.doc.inkLayer.children].filter(
        (item) => !item.clipMask && !(item.data as { preview?: boolean })?.preview,
    );
}

/**
 * STROKE mode, one drag step: remove every mark the brush segment touches.
 * The polylines are flattened once per item per gesture and kept on the
 * state, so a long scrub costs a box test per item per step.
 */
function eraseLive(ctx: ToolContext, st: EraserState, segment: Pt[]): void {
    const brush = new BrushPath(segment);
    const brushRadius = ctx.settings().brushSize / 2;
    for (const item of erasableItems(ctx)) {
        if (!brush.mayTouchBounds(item.bounds, brushRadius + MAX_STROKE_WIDTH / 2)) continue;
        let polys = st.polylines.get(item);
        if (!polys) {
            polys = itemPolylines(ctx.scope, item);
            st.polylines.set(item, polys);
        }
        if (!brushTouchesItem(ctx.scope, item, polys, brush, brushRadius, strokeHalfOf(item))) continue;
        st.removed.push(item);
        item.remove();
        st.polylines.delete(item);
    }
}

/**
 * Put a cancelled live gesture's marks back at their original z-order: walk the
 * start-of-gesture snapshot and re-insert each removed item at its place (the
 * survivors are still in snapshot order, nothing else moves mid-gesture).
 */
function restoreRemoved(ctx: ToolContext, st: EraserState): void {
    ctx.doc.activate();
    const layer = ctx.doc.inkLayer;
    const removed = new Set(st.removed);
    let pos = 0;
    for (const item of st.order) {
        if (removed.has(item)) layer.insertChild(Math.min(pos, layer.children.length), item);
        pos++;
    }
    st.removed = [];
}

/** PARTIAL mode (or Alt = whole marks), applied once on release. */
function applyErase(ctx: ToolContext, rawPoints: Pt[], wholeMode: boolean): void {
    const doc = ctx.doc;
    doc.activate();
    const brushRadius = ctx.settings().brushSize / 2;
    const points = simplifyPolyline(rawPoints, brushTolerance(brushRadius));
    const brush = new BrushPath(points);
    // The brush's reach, generously padded by the widest stroke half.
    const pad = brushRadius + MAX_STROKE_WIDTH / 2 + 1;

    // The filled-item brush region: one resolved outline, built on first use and
    // shared by every filled item (a `subtract` against a clean region is cheap;
    // against the raw self-overlapping capsule it is not, and it was rebuilt
    // per item).
    let region: paper.PathItem | null = null;
    const brushRegion = () => {
        if (!region) region = outlineOfPolyline(ctx.scope, points, brushRadius);
        return region;
    };

    let changed = false;
    for (const item of erasableItems(ctx)) {
        if (!brush.mayTouchBounds(item.bounds, pad)) continue;
        const data = item.data as InkItemData;

        if (wholeMode) {
            if (brushTouchesItem(ctx.scope, item, itemPolylines(ctx.scope, item), brush, brushRadius, strokeHalfOf(item))) {
                item.remove();
                changed = true;
            }
        } else if (data?.paint === 'stroke') {
            if (eraseStroked(ctx, item, brush, brushRadius)) changed = true;
        } else {
            if (eraseFilled(ctx, item, brushRegion(), points[0])) changed = true;
        }
    }

    (region as paper.PathItem | null)?.remove();
    if (changed) ctx.commit('erase');
    ctx.doc.view.requestUpdate();
    ctx.requestOverlayUpdate();
}

/** Partially erase a stroked item; returns true if it changed. */
function eraseStroked(ctx: ToolContext, item: paper.Item, brush: BrushPath, brushRadius: number): boolean {
    const data = item.data as InkItemData;
    const eff = brushRadius + strokeHalfOf(item);
    const results: EraseStrokeResult[] = leafPaths(ctx.scope, item).map((p) =>
        eraseStrokePath(ctx.scope, p, brush, eff),
    );
    if (!results.some((r) => r.touched)) return false;

    const cap = (item as paper.Path).strokeCap || 'round';
    const join = (item as paper.Path).strokeJoin || 'round';
    item.remove();

    for (const res of results) {
        for (const run of res.runs) {
            if (run.length < 2) continue;
            const path = new ctx.scope.Path({ segments: run.map((p) => [p.x, p.y]), insert: false });
            path.simplify(ERASER_PIECE_SIMPLIFY_TOLERANCE);
            if (path.length < ERASER_MIN_PIECE) {
                path.remove();
                continue;
            }
            path.strokeCap = cap;
            path.strokeJoin = join;
            ctx.doc.addInkPath(path, { paint: 'stroke', strokeWidth: data.strokeWidth ?? item.strokeWidth ?? 1 });
        }
    }
    return true;
}

/**
 * Partially erase a filled item by subtracting the brush region; returns true
 * if it changed. `brushPoint` is any point of the brush path — a brush lying
 * entirely inside the fill crosses no edge, so it is tested by containment.
 */
function eraseFilled(ctx: ToolContext, item: paper.Item, region: paper.PathItem, brushPoint: Pt): boolean {
    const pathItem = item as paper.PathItem;
    const touches =
        pathItem.intersects(region) ||
        region.contains(item.bounds.center) ||
        pathItem.contains(new ctx.scope.Point(brushPoint.x, brushPoint.y));
    if (!touches) return false;
    const result = pathItem.subtract(region, { insert: false });
    item.remove();
    if (result.isEmpty()) {
        result.remove();
        return true;
    }
    ctx.doc.addInkPath(result, { paint: 'fill' });
    return true;
}
