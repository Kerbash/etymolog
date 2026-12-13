/**
 * Pencil tool — freehand strokes rendered as a SMOOTHED, STROKED centerline path.
 *
 * The pointer path is collected and, on release, fitted with Paper's
 * `Path.simplify()` (tolerance {@link PENCIL_SIMPLIFY_TOLERANCE}) into a handful
 * of bezier anchors, then stored exactly like a line/pen stroke:
 * `fill="none" stroke="currentColor" stroke-width=W` with round caps/joins. That
 * makes a pencil stroke node-editable (drag its anchors with no spikes) and
 * width-adjustable after save/reload, unlike the old filled perfect-freehand
 * outline. The only visual loss is velocity thinning (pressure was hardcoded).
 *
 * Legacy filled-outline pencil glyphs (from older versions) still load as filled
 * paths and keep working — this only changes what NEW strokes produce.
 *
 * Transient state lives on `ctx.scratch` (per instance).
 */

import type { GlyphTool, ToolContext, ToolPointerEvent } from './toolRegistry';
import type { InkItemData } from '../core/glyphDocument';
import { PENCIL_SIMPLIFY_TOLERANCE, MIN_SHAPE_SIZE } from '../core/constants';

interface PencilState {
    /** The in-progress path (also the live preview); becomes the committed item. */
    path: paper.Path | null;
    width: number;
}

function state(ctx: ToolContext): PencilState {
    const s = ctx.scratch as { pencil?: PencilState };
    if (!s.pencil) s.pencil = { path: null, width: 4 };
    return s.pencil;
}

function reset(st: PencilState): void {
    st.path?.remove();
    st.path = null;
}

/** Paint the in-progress path as a stroked preview (so preview == result). */
function paintPreviewStroke(ctx: ToolContext, path: paper.Path, width: number): void {
    const data: InkItemData & { preview: boolean } = { paint: 'stroke', strokeWidth: width, preview: true };
    path.data = data;
    path.strokeCap = 'round';
    path.strokeJoin = 'round';
    ctx.doc.paintItem(path);
    path.opacity = 0.75;
}

export const pencilTool: GlyphTool = {
    id: 'pencil',
    icon: 'pencil',
    label: 'Pencil (P) — freehand',
    shortcut: 'p',
    cursor: 'crosshair',
    options: ['width'],

    deactivate(ctx) {
        reset(state(ctx));
    },

    onPointerDown(ctx: ToolContext, e: ToolPointerEvent) {
        if (!ctx.mutable()) return;
        const st = state(ctx);
        ctx.doc.activate();
        st.width = ctx.strokeWidth();
        const path = new ctx.scope.Path();
        path.add(e.point);
        paintPreviewStroke(ctx, path, st.width);
        st.path = path;
    },

    onPointerDrag(ctx: ToolContext, e: ToolPointerEvent) {
        if (!ctx.mutable()) return;
        const st = state(ctx);
        if (!st.path) return;
        st.path.add(e.point);
        ctx.doc.view.requestUpdate();
    },

    onPointerUp(ctx: ToolContext, e: ToolPointerEvent) {
        const st = state(ctx);
        const path = st.path;
        if (!ctx.mutable() || !path) {
            reset(st);
            return;
        }
        // The release position is part of the stroke — a fast flick can end
        // several pixels past the last pointermove the browser delivered.
        const last = path.lastSegment?.point;
        if (!last || last.getDistance(e.point) > 0.01) path.add(e.point);

        // A tap (no real travel) makes nothing.
        if (path.segments.length < 2 || path.length < MIN_SHAPE_SIZE) {
            reset(st);
            return;
        }

        // Fit the raw points into a few bezier anchors so it node-edits cleanly.
        path.simplify(PENCIL_SIMPLIFY_TOLERANCE);

        const data: InkItemData = { paint: 'stroke', strokeWidth: st.width };
        path.data = data;
        path.opacity = 1;
        st.path = null;
        ctx.doc.paintItem(path);
        ctx.commit('draw');
    },
};
