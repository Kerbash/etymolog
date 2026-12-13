/**
 * Node-edit tool (A, "direct select").
 *
 * Edits the anchors and handles of one ink item (the "target"): the item picked
 * from the selection on activation, or clicked. It shows every anchor and the
 * handles of selected anchors.
 *
 * - Click an anchor to select it (Shift toggles); drag anchors to move them
 *   (snapping; selected anchors move together); drag a handle to reshape it
 *   (Shift = 15°, Alt = break symmetry).
 * - Click the curve away from an anchor to insert a point there.
 * - Double-click an anchor toggles corner ↔ smooth.
 * - Delete/Backspace removes selected anchors (removing the item if < 2 remain).
 * - Marquee-drag selects the anchors inside the box; arrow keys nudge them.
 *
 * Works on any path: pencil strokes (now smoothed, stroked centerlines), pen,
 * lines, shapes, and legacy filled outlines — the hit test picks the NEAREST
 * anchor/handle so clustered legacy points don't grab the wrong node.
 */

import type { GlyphTool, ToolContext, ToolPointerEvent } from './toolRegistry';
import { hitRadiusFor } from './toolRegistry';
import type { NodeAnchor, NodeHandle, ToolOverlay } from '../core/overlayTypes';
import { constrainAngle } from '../core/snapping';
import { ANGLE_STEP_DEG, NUDGE_SMALL, NUDGE_LARGE } from '../core/constants';

type NodeMode = 'idle' | 'anchor' | 'handleIn' | 'handleOut' | 'marquee';

interface NodeState {
    target: paper.Item | null;
    selected: Set<paper.Segment>;
    mode: NodeMode;
    activeSeg: paper.Segment | null;
    grabStart: paper.Point | null;
    refStart: paper.Point | null;
    applied: paper.Point | null;
    marqueeStart: paper.Point | null;
    marquee: { x: number; y: number; width: number; height: number } | null;
    moved: boolean;
}

function state(ctx: ToolContext): NodeState {
    const s = ctx.scratch as { node?: NodeState };
    if (!s.node) {
        s.node = {
            target: null,
            selected: new Set(),
            mode: 'idle',
            activeSeg: null,
            grabStart: null,
            refStart: null,
            applied: null,
            marqueeStart: null,
            marquee: null,
            moved: false,
        };
    }
    return s.node;
}

function segmentsOf(item: paper.Item | null): paper.Segment[] {
    if (!item) return [];
    const anyItem = item as paper.Path & paper.CompoundPath;
    if (anyItem.segments) return anyItem.segments;
    if (anyItem.children) {
        return anyItem.children.flatMap((c) => (c as paper.Path).segments ?? []);
    }
    return [];
}

function isSmooth(seg: paper.Segment): boolean {
    const i = seg.handleIn;
    const o = seg.handleOut;
    if (i.isZero() || o.isZero()) return false;
    // Colinear-ish: the handles point in near-opposite directions.
    return Math.abs(i.angle - o.angle) > 150;
}

/** Anchor/handle/curve hit radius: 9 px for a mouse or stylus, finger-sized for touch. */
function hitRadius(ctx: ToolContext, e: ToolPointerEvent): number {
    return hitRadiusFor(ctx, e, 9);
}

export const nodeTool: GlyphTool = {
    id: 'node',
    icon: 'bezier2',
    label: 'Edit nodes (A) — drag anchors & handles, click the curve to add a point',
    shortcut: 'a',
    cursor: 'default',

    activate(ctx) {
        const st = state(ctx);
        const sel = ctx.getSelection();
        st.target = sel.length ? sel[0] : null;
        st.selected = new Set();
        if (st.target) ctx.setSelection([st.target]);
        ctx.requestOverlayUpdate();
    },

    deactivate(ctx) {
        const st = state(ctx);
        st.mode = 'idle';
        st.marquee = null;
        st.selected = new Set();
        ctx.clearSnap();
    },

    onPointerDown(ctx, e) {
        if (!ctx.mutable()) return;
        ctx.doc.activate();
        const st = state(ctx);
        const r = hitRadius(ctx, e);
        st.moved = false;

        // 1) + 2) Pick the NEAREST candidate within the radius — the nearest
        // anchor of the target, and the nearest handle of a selected anchor. A
        // handle wins only when it is strictly nearer than the nearest anchor (or
        // no anchor is in range): otherwise a handle sitting near its anchor, or
        // a cluster of legacy outline points, grabs the wrong thing.
        const segs = segmentsOf(st.target);
        let bestAnchor: paper.Segment | null = null;
        let bestAnchorDist = r;
        for (const seg of segs) {
            const d = seg.point.getDistance(e.point);
            if (d <= bestAnchorDist) {
                bestAnchorDist = d;
                bestAnchor = seg;
            }
        }
        let bestHandle: { seg: paper.Segment; which: 'in' | 'out'; dist: number } | null = null;
        const considerHandle = (seg: paper.Segment, which: 'in' | 'out', handle: paper.Point) => {
            if (handle.isZero()) return;
            const d = seg.point.add(handle).getDistance(e.point);
            if (d <= r && (!bestHandle || d < bestHandle.dist)) bestHandle = { seg, which, dist: d };
        };
        for (const seg of st.selected) {
            considerHandle(seg, 'out', seg.handleOut);
            considerHandle(seg, 'in', seg.handleIn);
        }

        if (bestHandle && (!bestAnchor || (bestHandle as { dist: number }).dist < bestAnchorDist)) {
            const h = bestHandle as { seg: paper.Segment; which: 'in' | 'out' };
            st.mode = h.which === 'out' ? 'handleOut' : 'handleIn';
            st.activeSeg = h.seg;
            return;
        }
        if (bestAnchor) {
            const hitSeg = bestAnchor;
            if (e.shiftKey) {
                if (st.selected.has(hitSeg)) st.selected.delete(hitSeg);
                else st.selected.add(hitSeg);
            } else if (!st.selected.has(hitSeg)) {
                st.selected = new Set([hitSeg]);
            }
            st.mode = 'anchor';
            st.grabStart = e.point;
            st.refStart = hitSeg.point.clone();
            st.applied = new ctx.scope.Point(0, 0);
            ctx.requestOverlayUpdate();
            return;
        }

        // 3) Click on an item: curve of the target → add a point; other item → retarget.
        const hit = ctx.doc.project.hitTest(e.point, { stroke: true, fill: true, tolerance: r });
        const hitItem = hit?.item ? inkRoot(ctx, hit.item) : null;
        if (hitItem && hitItem === st.target && hit?.location) {
            const seg = (hit.item as paper.Path).divideAt(hit.location);
            if (seg) {
                st.selected = new Set([seg]);
                ctx.commit('node-add');
            }
            ctx.requestOverlayUpdate();
            return;
        }
        if (hitItem && hitItem !== st.target) {
            st.target = hitItem;
            st.selected = new Set();
            ctx.setSelection([hitItem]);
            ctx.requestOverlayUpdate();
            return;
        }

        // 4) Empty space → marquee (within the target) or clear selection.
        if (st.target) {
            st.mode = 'marquee';
            st.marqueeStart = e.point;
            st.marquee = { x: e.point.x, y: e.point.y, width: 0, height: 0 };
            if (!e.shiftKey) st.selected = new Set();
        }
        ctx.requestOverlayUpdate();
    },

    onPointerDrag(ctx, e) {
        if (!ctx.mutable()) return;
        const st = state(ctx);
        if (st.mode === 'anchor' && st.grabStart && st.refStart && st.applied) {
            st.moved = true;
            const desired = st.refStart.add(e.point.subtract(st.grabStart));
            const snapped = ctx.snapFor(desired, e.ctrlKey || e.metaKey);
            const currentRef = st.refStart.add(st.applied);
            const step = snapped.subtract(currentRef);
            if (step.isZero()) return;
            for (const seg of st.selected) seg.point = seg.point.add(step);
            st.applied = st.applied.add(step);
            ctx.requestOverlayUpdate();
            ctx.doc.view.requestUpdate();
            return;
        }
        if ((st.mode === 'handleOut' || st.mode === 'handleIn') && st.activeSeg) {
            st.moved = true;
            const seg = st.activeSeg;
            let tip = ctx.snapFor(e.point, e.ctrlKey || e.metaKey);
            if (e.shiftKey) {
                const c = constrainAngle(seg.point, tip, ANGLE_STEP_DEG);
                tip = new ctx.scope.Point(c.x, c.y);
            }
            const handle = tip.subtract(seg.point);
            if (st.mode === 'handleOut') {
                seg.handleOut = handle;
                if (!e.altKey) seg.handleIn = handle.multiply(-1);
            } else {
                seg.handleIn = handle;
                if (!e.altKey) seg.handleOut = handle.multiply(-1);
            }
            ctx.requestOverlayUpdate();
            ctx.doc.view.requestUpdate();
            return;
        }
        if (st.mode === 'marquee' && st.marqueeStart) {
            const a = st.marqueeStart;
            st.marquee = {
                x: Math.min(a.x, e.point.x),
                y: Math.min(a.y, e.point.y),
                width: Math.abs(e.point.x - a.x),
                height: Math.abs(e.point.y - a.y),
            };
            ctx.requestOverlayUpdate();
        }
    },

    onPointerUp(ctx, e) {
        if (!ctx.mutable()) return;
        const st = state(ctx);
        if (st.mode === 'anchor') {
            if (st.moved) ctx.commit('node-move');
        } else if (st.mode === 'handleOut' || st.mode === 'handleIn') {
            if (st.moved) ctx.commit('node-handle');
        } else if (st.mode === 'marquee' && st.marquee) {
            const rect = new ctx.scope.Rectangle(
                st.marquee.x,
                st.marquee.y,
                st.marquee.width,
                st.marquee.height,
            );
            for (const seg of segmentsOf(st.target)) {
                if (rect.contains(seg.point)) st.selected.add(seg);
            }
        }
        void e;
        st.mode = 'idle';
        st.activeSeg = null;
        st.grabStart = null;
        st.marquee = null;
        st.marqueeStart = null;
        ctx.clearSnap();
        ctx.requestOverlayUpdate();
    },

    onDoubleClick(ctx, e) {
        if (!ctx.mutable()) return;
        const st = state(ctx);
        const r = hitRadius(ctx, e);
        for (const seg of segmentsOf(st.target)) {
            if (seg.point.getDistance(e.point) <= r) {
                if (isSmooth(seg) || !seg.handleIn.isZero() || !seg.handleOut.isZero()) {
                    // → corner
                    seg.handleIn = new ctx.scope.Point(0, 0);
                    seg.handleOut = new ctx.scope.Point(0, 0);
                } else {
                    // → smooth: tangent along the neighbours.
                    smoothSegment(ctx, seg);
                }
                ctx.commit('node-toggle');
                ctx.requestOverlayUpdate();
                return;
            }
        }
    },

    onKeyDown(ctx, key) {
        const st = state(ctx);
        if (key.key === 'Delete' || key.key === 'Backspace') {
            if (st.selected.size === 0) return true; // in node mode, never delete the item
            deleteSelectedAnchors(ctx, st);
            return true;
        }
        if (key.key === 'Escape') {
            if (st.selected.size) {
                st.selected = new Set();
                ctx.requestOverlayUpdate();
                return true;
            }
            return false;
        }
        const step = key.shiftKey ? NUDGE_LARGE : NUDGE_SMALL;
        const deltas: Record<string, [number, number]> = {
            ArrowUp: [0, -step],
            ArrowDown: [0, step],
            ArrowLeft: [-step, 0],
            ArrowRight: [step, 0],
        };
        const d = deltas[key.key];
        if (d && st.selected.size) {
            const delta = new ctx.scope.Point(d[0], d[1]);
            for (const seg of st.selected) seg.point = seg.point.add(delta);
            ctx.commit('node-nudge');
            ctx.requestOverlayUpdate();
            return true;
        }
        return false;
    },

    getOverlay(ctx): ToolOverlay {
        const st = state(ctx);
        const anchors: NodeAnchor[] = [];
        const handles: NodeHandle[] = [];
        for (const seg of segmentsOf(st.target)) {
            const selected = st.selected.has(seg);
            anchors.push({ x: seg.point.x, y: seg.point.y, selected, smooth: isSmooth(seg) });
            if (selected) {
                if (!seg.handleIn.isZero()) {
                    const h = seg.point.add(seg.handleIn);
                    handles.push({ ax: seg.point.x, ay: seg.point.y, hx: h.x, hy: h.y });
                }
                if (!seg.handleOut.isZero()) {
                    const h = seg.point.add(seg.handleOut);
                    handles.push({ ax: seg.point.x, ay: seg.point.y, hx: h.x, hy: h.y });
                }
            }
        }
        return { anchors, handles, marquee: st.marquee };
    },
};

/** The ink-layer ancestor of a hit item (hit may land on a CompoundPath child). */
function inkRoot(ctx: ToolContext, item: paper.Item): paper.Item {
    let it: paper.Item = item;
    while (it.parent && it.parent !== ctx.doc.inkLayer) it = it.parent;
    return it;
}

function smoothSegment(ctx: ToolContext, seg: paper.Segment): void {
    const prev = seg.previous?.point ?? seg.point;
    const next = seg.next?.point ?? seg.point;
    const tangent = next.subtract(prev).multiply(0.25);
    seg.handleOut = tangent;
    seg.handleIn = tangent.multiply(-1);
    void ctx;
}

function deleteSelectedAnchors(ctx: ToolContext, st: NodeState): void {
    for (const seg of st.selected) seg.remove();
    st.selected = new Set();
    // If the target no longer has enough points, remove the whole item.
    if (segmentsOf(st.target).length < 2) {
        st.target?.remove();
        st.target = null;
        ctx.setSelection([]);
    }
    ctx.commit('node-delete');
    ctx.requestOverlayUpdate();
}
