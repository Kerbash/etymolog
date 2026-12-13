/**
 * Line / polyline tool.
 *
 * - Press-drag-release draws a single segment.
 * - Click, click, click… builds a polyline with a live rubber-band to the
 *   cursor; double-click or Enter finishes; clicking the first vertex closes it;
 *   Backspace drops the last vertex; Escape cancels.
 * - Shift constrains the current segment to 15° steps (relative to the previous
 *   vertex / the drag anchor). Ctrl/Cmd held bypasses snapping.
 *
 * All in-progress state lives on `ctx.scratch.line` (per instance). Produces a
 * stroked path (open or closed).
 */

import type { GlyphTool, ToolContext, ToolPointerEvent } from './toolRegistry';
import { constrainAngle } from '../core/snapping';
import { makeStroke, paintPreview } from './inkPaint';
import { ANGLE_STEP_DEG, MIN_SHAPE_SIZE } from '../core/constants';

interface LineState {
    mode: 'idle' | 'drag' | 'poly';
    vertices: paper.Point[];
    downPoint: paper.Point | null;
    downCss: { x: number; y: number };
    moved: boolean;
    preview: paper.Path | null; // committed-so-far polyline
    rubber: paper.Path | null; // segment to the cursor
}

function state(ctx: ToolContext): LineState {
    const s = ctx.scratch as { line?: LineState };
    if (!s.line) {
        s.line = {
            mode: 'idle',
            vertices: [],
            downPoint: null,
            downCss: { x: 0, y: 0 },
            moved: false,
            preview: null,
            rubber: null,
        };
    }
    return s.line;
}

function clearPreviews(st: LineState): void {
    st.preview?.remove();
    st.rubber?.remove();
    st.preview = null;
    st.rubber = null;
}

function reset(ctx: ToolContext, st: LineState): void {
    clearPreviews(st);
    st.mode = 'idle';
    st.vertices = [];
    st.downPoint = null;
    st.moved = false;
    ctx.clearSnap();
    ctx.setStatus(null);
    ctx.setBusy(false);
}

/** The moving endpoint: Shift locks the angle, otherwise snapping applies. */
function movingPoint(ctx: ToolContext, anchor: paper.Point, e: ToolPointerEvent): paper.Point {
    if (e.shiftKey && anchor) {
        const c = constrainAngle(anchor, e.point, ANGLE_STEP_DEG);
        return new ctx.scope.Point(c.x, c.y);
    }
    return ctx.snapFor(e.point, e.ctrlKey || e.metaKey);
}

function readout(ctx: ToolContext, from: paper.Point, to: paper.Point): void {
    const len = from.getDistance(to);
    const deg = Math.round((Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI);
    ctx.setStatus(`${len.toFixed(1)} u · ${((deg % 360) + 360) % 360}°`);
}

function strokeWidth(ctx: ToolContext): number {
    return ctx.settings().strokeWidth;
}

/** Redraw the committed-polyline preview through the current vertices. */
function drawPolyPreview(ctx: ToolContext, st: LineState): void {
    st.preview?.remove();
    st.preview = null;
    if (st.vertices.length < 1) return;
    const path = new ctx.scope.Path();
    for (const v of st.vertices) path.add(v);
    paintPreview(ctx, path, false, strokeWidth(ctx));
    st.preview = path;
}

function drawRubber(ctx: ToolContext, st: LineState, from: paper.Point, to: paper.Point): void {
    st.rubber?.remove();
    const path = new ctx.scope.Path([from, to]);
    paintPreview(ctx, path, false, strokeWidth(ctx));
    path.opacity = 0.5;
    st.rubber = path;
    ctx.doc.view.requestUpdate();
}

export const lineTool: GlyphTool = {
    id: 'line',
    icon: 'slash-lg',
    label: 'Line / polyline (L) — click to add points, double-click to finish',
    shortcut: 'l',
    cursor: 'crosshair',
    options: ['width'],

    deactivate(ctx) {
        reset(ctx, state(ctx));
    },

    isBusy(ctx) {
        return state(ctx).mode === 'poly';
    },

    onPointerDown(ctx, e) {
        if (!ctx.mutable()) return;
        const st = state(ctx);
        const p = movingPoint(ctx, st.vertices[st.vertices.length - 1] ?? e.point, e);
        st.downPoint = p;
        st.downCss = { x: e.cssX, y: e.cssY };
        st.moved = false;
        if (st.mode === 'idle') st.mode = 'drag';
    },

    onPointerDrag(ctx, e) {
        if (!ctx.mutable()) return;
        const st = state(ctx);
        if (!st.downPoint) return;
        if (Math.hypot(e.cssX - st.downCss.x, e.cssY - st.downCss.y) > 3) st.moved = true;
        // Single-segment drag preview (only meaningful out of poly mode).
        if (st.mode === 'drag') {
            const to = movingPoint(ctx, st.downPoint, e);
            drawRubber(ctx, st, st.downPoint, to);
            readout(ctx, st.downPoint, to);
        } else if (st.mode === 'poly') {
            const last = st.vertices[st.vertices.length - 1];
            const to = movingPoint(ctx, last, e);
            drawRubber(ctx, st, last, to);
            readout(ctx, last, to);
        }
    },

    onPointerUp(ctx, e) {
        if (!ctx.mutable()) {
            reset(ctx, state(ctx));
            return;
        }
        const st = state(ctx);
        const anchor = st.mode === 'poly' ? st.vertices[st.vertices.length - 1] : st.downPoint;
        const p = anchor ? movingPoint(ctx, anchor, e) : ctx.snapFor(e.point, e.ctrlKey || e.metaKey);

        // A drag that moved = a single committed segment.
        if (st.mode === 'drag' && st.moved && st.downPoint) {
            if (st.downPoint.getDistance(p) >= MIN_SHAPE_SIZE) {
                const path = new ctx.scope.Path([st.downPoint, p]);
                makeStroke(ctx, path, strokeWidth(ctx));
                reset(ctx, st);
                ctx.commit('line');
            } else {
                reset(ctx, st);
            }
            return;
        }

        // A click: start, extend, or close a polyline.
        if (st.mode === 'drag') {
            // First click from idle → begin a polyline.
            st.vertices = [st.downPoint ?? p];
            st.mode = 'poly';
            ctx.setBusy(true);
            drawPolyPreview(ctx, st);
            return;
        }

        // st.mode === 'poly'
        const first = st.vertices[0];
        const closeDoc = 12 / ctx.doc.pxPerUnit();
        if (first && st.vertices.length >= 2 && first.getDistance(p) <= closeDoc) {
            finishPoly(ctx, st, true);
            return;
        }
        // Ignore a duplicate click on the same spot as the last vertex.
        const last = st.vertices[st.vertices.length - 1];
        if (!last || last.getDistance(p) > 0.01) st.vertices.push(p);
        drawPolyPreview(ctx, st);
    },

    onPointerHover(ctx, e) {
        const st = state(ctx);
        if (st.mode !== 'poly') return;
        const last = st.vertices[st.vertices.length - 1];
        if (!last) return;
        const to = movingPoint(ctx, last, e);
        drawRubber(ctx, st, last, to);
        readout(ctx, last, to);
    },

    onDoubleClick(ctx) {
        const st = state(ctx);
        if (st.mode === 'poly') finishPoly(ctx, st, false);
    },

    onKeyDown(ctx, key) {
        const st = state(ctx);
        if (st.mode !== 'poly') return false;
        if (key.key === 'Enter') {
            finishPoly(ctx, st, false);
            return true;
        }
        if (key.key === 'Backspace') {
            st.vertices.pop();
            if (st.vertices.length === 0) reset(ctx, st);
            else drawPolyPreview(ctx, st);
            return true;
        }
        if (key.key === 'Escape') {
            reset(ctx, st);
            return true;
        }
        return false;
    },

    finish(ctx) {
        const st = state(ctx);
        if (st.mode === 'poly') finishPoly(ctx, st, false);
        else reset(ctx, st);
    },

    cancel(ctx) {
        reset(ctx, state(ctx));
    },
};

/** Commit the in-progress polyline if it has ≥2 vertices; otherwise discard. */
function finishPoly(ctx: ToolContext, st: LineState, close: boolean): void {
    const verts = st.vertices;
    if (verts.length < 2) {
        reset(ctx, st);
        return;
    }
    clearPreviews(st);
    const path = new ctx.scope.Path();
    for (const v of verts) path.add(v);
    if (close) path.closed = true;
    makeStroke(ctx, path, strokeWidth(ctx));
    st.mode = 'idle';
    st.vertices = [];
    st.downPoint = null;
    ctx.clearSnap();
    ctx.setStatus(null);
    ctx.setBusy(false);
    ctx.commit('polyline');
}
