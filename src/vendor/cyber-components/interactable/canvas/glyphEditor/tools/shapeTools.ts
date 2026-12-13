/**
 * Rectangle, Ellipse and Regular-polygon tools.
 *
 * - Rect/Ellipse: drag corner-to-corner. Shift = square/circle; Alt = draw from
 *   the centre. Ctrl/Cmd held bypasses snapping.
 * - Polygon: drag centre-out; the drag direction sets rotation, Shift snaps
 *   rotation to 15°; side count comes from the options bar.
 *
 * All three produce uniform path geometry (never `<rect>`/`<ellipse>` elements),
 * stroked or filled per the Fill toggle. In-progress state lives on
 * `ctx.scratch.shape`.
 */

import type { GlyphTool, ToolContext, ToolPointerEvent } from './toolRegistry';
import { constrainAngle, polygonVertices } from '../core/snapping';
import { makeStroke, makeFill, paintPreview } from './inkPaint';
import { ANGLE_STEP_DEG, MIN_SHAPE_SIZE } from '../core/constants';

type ShapeKind = 'rect' | 'ellipse' | 'polygon';

interface ShapeState {
    anchor: paper.Point | null;
    downCss: { x: number; y: number };
    preview: paper.Path | null;
}

function state(ctx: ToolContext): ShapeState {
    const s = ctx.scratch as { shape?: ShapeState };
    if (!s.shape) s.shape = { anchor: null, downCss: { x: 0, y: 0 }, preview: null };
    return s.shape;
}

function reset(ctx: ToolContext, st: ShapeState): void {
    st.preview?.remove();
    st.preview = null;
    st.anchor = null;
    ctx.clearSnap();
    ctx.setStatus(null);
}

function point(ctx: ToolContext, e: ToolPointerEvent): paper.Point {
    return ctx.snapFor(e.point, e.ctrlKey || e.metaKey);
}

/** Build the (un-painted) path for a shape from anchor → current, or null if too small. */
function buildPath(
    ctx: ToolContext,
    kind: ShapeKind,
    anchor: paper.Point,
    current: paper.Point,
    e: ToolPointerEvent,
): { path: paper.Path; status: string } | null {
    const S = ctx.scope;

    if (kind === 'polygon') {
        let dx = current.x - anchor.x;
        let dy = current.y - anchor.y;
        let r = Math.hypot(dx, dy);
        if (r < MIN_SHAPE_SIZE) return null;
        let rot = Math.atan2(dy, dx);
        if (e.shiftKey) {
            const c = constrainAngle(anchor, current, ANGLE_STEP_DEG);
            rot = Math.atan2(c.y - anchor.y, c.x - anchor.x);
        }
        const sides = ctx.settings().sides;
        const verts = polygonVertices({ x: anchor.x, y: anchor.y }, r, sides, rot);
        const path = new S.Path();
        for (const v of verts) path.add(new S.Point(v.x, v.y));
        path.closed = true;
        return { path, status: `r ${r.toFixed(1)} u · ${sides} sides` };
    }

    // rect / ellipse — a bounding rectangle with Shift (square) / Alt (centre).
    let ax = anchor.x;
    let ay = anchor.y;
    let cx = current.x;
    let cy = current.y;
    if (e.shiftKey) {
        const w = cx - ax;
        const h = cy - ay;
        const s = Math.max(Math.abs(w), Math.abs(h));
        cx = ax + Math.sign(w || 1) * s;
        cy = ay + Math.sign(h || 1) * s;
    }
    let rect: paper.Rectangle;
    if (e.altKey) {
        const w = cx - ax;
        const h = cy - ay;
        rect = new S.Rectangle(new S.Point(ax - w, ay - h), new S.Point(ax + w, ay + h));
    } else {
        rect = new S.Rectangle(new S.Point(ax, ay), new S.Point(cx, cy));
    }
    if (rect.width < MIN_SHAPE_SIZE || rect.height < MIN_SHAPE_SIZE) return null;
    const path = kind === 'rect' ? new S.Path.Rectangle(rect) : new S.Path.Ellipse(rect);
    return { path, status: `${rect.width.toFixed(1)} × ${rect.height.toFixed(1)} u` };
}

function makeShapeTool(
    kind: ShapeKind,
    meta: { icon: string; label: string; shortcut: string },
): GlyphTool {
    return {
        id: kind,
        icon: meta.icon,
        label: meta.label,
        shortcut: meta.shortcut,
        cursor: 'crosshair',
        options: kind === 'polygon' ? ['width', 'fill', 'sides'] : ['width', 'fill'],

        deactivate(ctx) {
            reset(ctx, state(ctx));
        },

        onPointerDown(ctx, e) {
            if (!ctx.mutable()) return;
            const st = state(ctx);
            st.anchor = point(ctx, e);
            st.downCss = { x: e.cssX, y: e.cssY };
        },

        onPointerDrag(ctx, e) {
            if (!ctx.mutable()) return;
            const st = state(ctx);
            if (!st.anchor) return;
            st.preview?.remove();
            st.preview = null;
            const current = point(ctx, e);
            const built = buildPath(ctx, kind, st.anchor, current, e);
            if (!built) {
                ctx.setStatus(null);
                return;
            }
            paintPreview(ctx, built.path, ctx.settings().fill, ctx.settings().strokeWidth);
            st.preview = built.path;
            ctx.setStatus(built.status);
            ctx.doc.view.requestUpdate();
        },

        onPointerUp(ctx, e) {
            const st = state(ctx);
            if (!ctx.mutable()) {
                reset(ctx, st);
                return;
            }
            if (!st.anchor) {
                reset(ctx, st);
                return;
            }
            const current = point(ctx, e);
            const built = buildPath(ctx, kind, st.anchor, current, e);
            // Clear preview + anchor BEFORE committing so the preview item is
            // not what gets serialized.
            st.preview?.remove();
            st.preview = null;
            st.anchor = null;
            ctx.clearSnap();
            ctx.setStatus(null);
            if (!built) return;
            const s = ctx.settings();
            if (s.fill) makeFill(ctx, built.path);
            else makeStroke(ctx, built.path, s.strokeWidth);
            ctx.commit(kind);
        },

        cancel(ctx) {
            reset(ctx, state(ctx));
        },
    };
}

export const rectTool = makeShapeTool('rect', {
    icon: 'square',
    label: 'Rectangle (R) — drag; Shift = square, Alt = from centre',
    shortcut: 'r',
});

export const ellipseTool = makeShapeTool('ellipse', {
    icon: 'circle',
    label: 'Ellipse (O) — drag; Shift = circle, Alt = from centre',
    shortcut: 'o',
});

export const polygonTool = makeShapeTool('polygon', {
    icon: 'pentagon',
    label: 'Polygon (N) — drag out from centre; Shift = snap rotation',
    shortcut: 'n',
});
