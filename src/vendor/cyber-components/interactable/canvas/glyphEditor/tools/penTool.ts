/**
 * Bezier pen tool (B).
 *
 * - Click places a CORNER anchor; click-drag places a SMOOTH anchor whose out
 *   handle follows the drag (symmetric in handle). Alt during the drag breaks
 *   symmetry (a cusp — only the out handle is set).
 * - Clicking the first anchor closes the path; Enter / double-click / Done
 *   finishes it open; Backspace removes the last anchor; Escape cancels.
 * - Shift constrains the handle (and the straight preview segment) to 15°.
 * - Snapping applies to anchor placement (Ctrl/Cmd bypasses).
 *
 * Output is a stroked path (same storage model as the line tool); if the path is
 * closed and Fill is on, it is stored filled. In-progress state lives on
 * `ctx.scratch.pen`; the growing path is a preview (data.preview) until finish.
 */

import type { GlyphTool, ToolContext, ToolPointerEvent } from './toolRegistry';
import { constrainAngle } from '../core/snapping';
import { paintPreview, makeStroke, makeFill } from './inkPaint';
import { ANGLE_STEP_DEG } from '../core/constants';
import type { InkItemData } from '../core/glyphDocument';

interface PenState {
    path: paper.Path | null;
    rubber: paper.Path | null;
    mode: 'idle' | 'drawing';
    dragging: boolean;
    closeOnUp: boolean;
    downCss: { x: number; y: number };
}

function state(ctx: ToolContext): PenState {
    const s = ctx.scratch as { pen?: PenState };
    if (!s.pen) {
        s.pen = { path: null, rubber: null, mode: 'idle', dragging: false, closeOnUp: false, downCss: { x: 0, y: 0 } };
    }
    return s.pen;
}

function clearRubber(st: PenState): void {
    st.rubber?.remove();
    st.rubber = null;
}

function reset(ctx: ToolContext, st: PenState): void {
    st.path?.remove();
    clearRubber(st);
    st.path = null;
    st.mode = 'idle';
    st.dragging = false;
    st.closeOnUp = false;
    ctx.clearSnap();
    ctx.setStatus(null);
    ctx.setBusy(false);
}

function width(ctx: ToolContext): number {
    return ctx.settings().strokeWidth;
}

function closeRadius(ctx: ToolContext): number {
    return 12 / ctx.doc.pxPerUnit();
}

export const penTool: GlyphTool = {
    id: 'pen',
    icon: 'pen',
    label: 'Pen (B) — click for corners, drag for curves, click the start to close',
    shortcut: 'b',
    cursor: 'crosshair',
    options: ['width', 'fill'],

    deactivate(ctx) {
        reset(ctx, state(ctx));
    },

    isBusy(ctx) {
        return state(ctx).mode === 'drawing';
    },

    onPointerDown(ctx, e) {
        if (!ctx.mutable()) return;
        const st = state(ctx);
        st.downCss = { x: e.cssX, y: e.cssY };
        const p = ctx.snapFor(e.point, e.ctrlKey || e.metaKey);

        if (st.mode === 'idle') {
            ctx.doc.activate();
            const path = new ctx.scope.Path();
            path.add(p);
            paintPreview(ctx, path, false, width(ctx));
            st.path = path;
            st.mode = 'drawing';
            st.dragging = true;
            st.closeOnUp = false;
            ctx.setBusy(true);
            return;
        }

        // Drawing: close if the click is on the first anchor, else add an anchor.
        const path = st.path!;
        const first = path.firstSegment?.point;
        if (first && path.segments.length >= 2 && first.getDistance(p) <= closeRadius(ctx)) {
            st.closeOnUp = true;
            st.dragging = false;
            return;
        }
        path.add(p);
        st.dragging = true;
    },

    onPointerDrag(ctx, e) {
        if (!ctx.mutable()) return;
        const st = state(ctx);
        if (!st.path || !st.dragging) return;
        const seg = st.path.lastSegment;
        if (!seg) return;
        // The handle follows the cursor from the anchor; Shift locks its angle.
        let tip = ctx.snapFor(e.point, e.ctrlKey || e.metaKey);
        if (e.shiftKey) {
            const c = constrainAngle(seg.point, tip, ANGLE_STEP_DEG);
            tip = new ctx.scope.Point(c.x, c.y);
        }
        const handle = tip.subtract(seg.point);
        seg.handleOut = handle;
        // Symmetric unless Alt (cusp → leave the in handle independent/zero).
        seg.handleIn = e.altKey ? seg.handleIn : handle.multiply(-1);
        ctx.setStatus(`${handle.length.toFixed(1)} u · ${((Math.round((handle.angle)) % 360) + 360) % 360}°`);
        ctx.doc.view.requestUpdate();
    },

    onPointerUp(ctx, e) {
        if (!ctx.mutable()) {
            reset(ctx, state(ctx));
            return;
        }
        const st = state(ctx);
        st.dragging = false;
        if (st.closeOnUp) {
            finalize(ctx, st, true);
            return;
        }
        // Resume the rubber preview from the last anchor to the cursor.
        drawRubber(ctx, st, e);
    },

    onPointerHover(ctx, e) {
        const st = state(ctx);
        if (st.mode !== 'drawing') return;
        drawRubber(ctx, st, e);
    },

    onDoubleClick(ctx) {
        const st = state(ctx);
        if (st.mode === 'drawing') finalize(ctx, st, false);
    },

    onKeyDown(ctx, key) {
        const st = state(ctx);
        if (st.mode !== 'drawing') return false;
        if (key.key === 'Enter') {
            finalize(ctx, st, false);
            return true;
        }
        if (key.key === 'Backspace') {
            const path = st.path;
            if (path && path.segments.length > 0) path.lastSegment.remove();
            if (!path || path.segments.length === 0) reset(ctx, st);
            else {
                ctx.doc.paintItem(path);
                (path.data as InkItemData & { preview: boolean }).preview = true;
                path.opacity = 0.7;
                ctx.doc.view.requestUpdate();
            }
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
        if (st.mode === 'drawing') finalize(ctx, st, false);
        else reset(ctx, st);
    },

    cancel(ctx) {
        reset(ctx, state(ctx));
    },
};

function drawRubber(ctx: ToolContext, st: PenState, e: ToolPointerEvent): void {
    const path = st.path;
    if (!path || path.segments.length === 0) return;
    clearRubber(st);
    const last = path.lastSegment;
    let tip = ctx.snapFor(e.point, e.ctrlKey || e.metaKey);
    if (e.shiftKey) {
        const c = constrainAngle(last.point, tip, ANGLE_STEP_DEG);
        tip = new ctx.scope.Point(c.x, c.y);
    }
    const rubber = new ctx.scope.Path();
    rubber.add(last.clone());
    rubber.add(new ctx.scope.Segment(tip));
    paintPreview(ctx, rubber, false, width(ctx));
    rubber.opacity = 0.5;
    st.rubber = rubber;
    ctx.doc.view.requestUpdate();
}

/** Commit the in-progress path if it has ≥2 anchors; otherwise discard. */
function finalize(ctx: ToolContext, st: PenState, close: boolean): void {
    const path = st.path;
    clearRubber(st);
    if (!path || path.segments.length < 2) {
        reset(ctx, st);
        return;
    }
    if (close) path.closed = true;
    // Convert the preview path into a committed item.
    const fill = close && ctx.settings().fill;
    path.remove(); // detach, then re-add through the paint helper for clean data
    if (fill) makeFill(ctx, path);
    else makeStroke(ctx, path, width(ctx));
    st.path = null;
    st.mode = 'idle';
    ctx.clearSnap();
    ctx.setStatus(null);
    ctx.setBusy(false);
    ctx.commit('pen');
}
