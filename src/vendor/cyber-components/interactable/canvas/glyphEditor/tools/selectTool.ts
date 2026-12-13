/**
 * Select tool (V).
 *
 * - Click an item to select it (Shift toggles); drag to move with snapping.
 * - Drag from empty space to marquee-select (items the box intersects).
 * - A transform box around the selection has eight resize handles (Shift = keep
 *   aspect, Alt = from centre) and a rotate handle above it (Shift = 15° steps).
 * - Snapping applies to move and to the dragged resize handle. Ctrl/Cmd bypasses.
 *
 * Multi-selection transforms as a group about the union-bounds pivot. Deletion,
 * select-all, duplicate, clipboard, z-order and flip/rotate commands live in the
 * component.
 */

import type { GlyphTool, ToolContext } from './toolRegistry';
import { hitRadiusFor } from './toolRegistry';
import type { ToolOverlay, TransformHandle, TransformBox } from '../core/overlayTypes';
import { selectionBounds, rotateItems, scaleItems } from './transform';

type Mode = 'idle' | 'move' | 'resize' | 'rotate' | 'marquee';

interface SelState {
    mode: Mode;
    moved: boolean;
    // move
    grabStart: paper.Point | null;
    refStart: paper.Point | null;
    applied: paper.Point | null;
    // resize
    handleId: string | null;
    startHandle: paper.Point | null;
    pivot: paper.Point | null;
    appliedSx: number;
    appliedSy: number;
    // rotate
    center: paper.Point | null;
    rotStart: number;
    appliedRot: number;
    // marquee
    marqueeStart: paper.Point | null;
    marquee: { x: number; y: number; width: number; height: number } | null;
}

function st(ctx: ToolContext): SelState {
    const s = ctx.scratch as { select?: SelState };
    if (!s.select) {
        s.select = {
            mode: 'idle',
            moved: false,
            grabStart: null,
            refStart: null,
            applied: null,
            handleId: null,
            startHandle: null,
            pivot: null,
            appliedSx: 1,
            appliedSy: 1,
            center: null,
            rotStart: 0,
            appliedRot: 0,
            marqueeStart: null,
            marquee: null,
        };
    }
    return s.select;
}

const ROTATE_OFFSET_PX = 26;
const HANDLE_HIT_PX = 10;

/** Resize-handle positions (document coords) for a bounds rectangle. */
function handlePoints(b: paper.Rectangle): Record<string, paper.Point> {
    const cx = (b.x + b.x + b.width) / 2;
    const cy = (b.y + b.y + b.height) / 2;
    const x2 = b.x + b.width;
    const y2 = b.y + b.height;
    const P = (x: number, y: number) => ({ x, y }) as paper.Point;
    return {
        nw: P(b.x, b.y),
        n: P(cx, b.y),
        ne: P(x2, b.y),
        e: P(x2, cy),
        se: P(x2, y2),
        s: P(cx, y2),
        sw: P(b.x, y2),
        w: P(b.x, cy),
    };
}

/** Opposite handle (the fixed pivot) for a given resize handle id. */
const OPPOSITE: Record<string, string> = {
    nw: 'se', n: 's', ne: 'sw', e: 'w', se: 'nw', s: 'n', sw: 'ne', w: 'e',
};

/**
 * Topmost ink item under `point`. `tolerance` is in document units: 6 for a
 * mouse, widened for a finger by the caller (see `hitRadiusFor`).
 */
function topmostInk(ctx: ToolContext, point: paper.Point, tolerance = 6): paper.Item | null {
    const result = ctx.doc.project.hitTest(point, { fill: true, stroke: true, segments: true, tolerance });
    if (!result || !result.item) return null;
    let item: paper.Item | null = result.item;
    while (item && item.parent && item.parent !== ctx.doc.inkLayer) item = item.parent;
    return item && item.parent === ctx.doc.inkLayer ? item : result.item;
}

function nearestAnchor(items: paper.Item[], p: paper.Point): paper.Point {
    let best: paper.Point | null = null;
    let bestDist = Infinity;
    const consider = (path: paper.Path) => {
        for (const s of path.segments ?? []) {
            const d = s.point.getDistance(p);
            if (d < bestDist) {
                bestDist = d;
                best = s.point.clone();
            }
        }
    };
    for (const item of items) {
        const children = (item as paper.CompoundPath).children;
        if (children && children.length) children.forEach((c) => consider(c as paper.Path));
        else consider(item as paper.Path);
    }
    return best ?? p.clone();
}

export const selectTool: GlyphTool = {
    id: 'select',
    icon: 'cursor',
    label: 'Select (V) — move, resize, rotate',
    shortcut: 'v',
    cursor: 'default',

    deactivate(ctx) {
        const s = st(ctx);
        s.mode = 'idle';
        s.marquee = null;
        ctx.clearSnap();
    },

    onPointerDown(ctx, e) {
        if (!ctx.mutable()) return;
        ctx.doc.activate();
        const s = st(ctx);
        s.moved = false;
        const selection = ctx.getSelection();

        // 1) Transform handles (only with a live selection) — pick the NEAREST
        // handle within the radius, not the first, so adjacent handles (or the
        // rotate handle near a corner) don't grab the wrong one.
        if (selection.length) {
            const b = selectionBounds(selection);
            if (b) {
                const r = hitRadiusFor(ctx, e, HANDLE_HIT_PX);
                const rot = { x: (b.x + b.x + b.width) / 2, y: b.y - ROTATE_OFFSET_PX / ctx.doc.pxPerUnit() };
                const pts = handlePoints(b);
                let bestId: string | null = null;
                let bestDist = r;
                const rotDist = Math.hypot(e.point.x - rot.x, e.point.y - rot.y);
                if (rotDist <= bestDist) {
                    bestDist = rotDist;
                    bestId = 'rotate';
                }
                for (const id of Object.keys(pts)) {
                    const d = e.point.getDistance(pts[id] as paper.Point);
                    if (d <= bestDist) {
                        bestDist = d;
                        bestId = id;
                    }
                }
                if (bestId === 'rotate') {
                    s.mode = 'rotate';
                    s.center = b.center.clone();
                    s.rotStart = Math.atan2(e.point.y - s.center.y, e.point.x - s.center.x);
                    s.appliedRot = 0;
                    return;
                }
                if (bestId) {
                    s.mode = 'resize';
                    s.handleId = bestId;
                    s.startHandle = pts[bestId] as paper.Point;
                    s.pivot = e.altKey ? b.center.clone() : (pts[OPPOSITE[bestId]] as paper.Point);
                    s.appliedSx = 1;
                    s.appliedSy = 1;
                    return;
                }
            }
        }

        // 2) Item hit → select + move.
        const hit = topmostInk(ctx, e.point, Math.max(6, hitRadiusFor(ctx, e, 0)));
        if (hit) {
            if (e.shiftKey) {
                ctx.setSelection(
                    selection.includes(hit) ? selection.filter((i) => i !== hit) : [...selection, hit],
                );
            } else if (!selection.includes(hit)) {
                ctx.setSelection([hit]);
            }
            s.mode = 'move';
            s.grabStart = e.point;
            s.refStart = nearestAnchor(ctx.getSelection(), e.point);
            s.applied = new ctx.scope.Point(0, 0);
            return;
        }

        // 3) Empty → marquee.
        if (!e.shiftKey) ctx.setSelection([]);
        s.mode = 'marquee';
        s.marqueeStart = e.point;
        s.marquee = { x: e.point.x, y: e.point.y, width: 0, height: 0 };
        ctx.requestOverlayUpdate();
    },

    onPointerDrag(ctx, e) {
        if (!ctx.mutable()) return;
        const s = st(ctx);
        const sel = ctx.getSelection();

        if (s.mode === 'move' && s.grabStart && s.refStart && s.applied) {
            if (sel.length === 0) return;
            s.moved = true;
            const desired = s.refStart.add(e.point.subtract(s.grabStart));
            const snapped = ctx.snapFor(desired, e.ctrlKey || e.metaKey);
            const currentRef = s.refStart.add(s.applied);
            const step = snapped.subtract(currentRef);
            if (step.isZero()) return;
            for (const item of sel) item.translate(step);
            s.applied = s.applied.add(step);
            ctx.requestOverlayUpdate();
            ctx.doc.view.requestUpdate();
            return;
        }

        if (s.mode === 'resize' && s.startHandle && s.pivot && s.handleId) {
            s.moved = true;
            const current = ctx.snapFor(e.point, e.ctrlKey || e.metaKey);
            const horiz = s.handleId !== 'n' && s.handleId !== 's';
            const vert = s.handleId !== 'e' && s.handleId !== 'w';
            const denomX = s.startHandle.x - s.pivot.x;
            const denomY = s.startHandle.y - s.pivot.y;
            let desiredSx = horiz && Math.abs(denomX) > 1e-3 ? (current.x - s.pivot.x) / denomX : 1;
            let desiredSy = vert && Math.abs(denomY) > 1e-3 ? (current.y - s.pivot.y) / denomY : 1;
            if (e.shiftKey && horiz && vert) {
                // Keep aspect: use the larger magnitude for both axes.
                const m = Math.max(Math.abs(desiredSx), Math.abs(desiredSy));
                desiredSx = m * Math.sign(desiredSx || 1);
                desiredSy = m * Math.sign(desiredSy || 1);
            }
            const incSx = desiredSx / (s.appliedSx || 1);
            const incSy = desiredSy / (s.appliedSy || 1);
            if (Number.isFinite(incSx) && Number.isFinite(incSy) && (incSx !== 1 || incSy !== 1)) {
                scaleItems(sel, incSx, incSy, s.pivot);
                s.appliedSx = desiredSx;
                s.appliedSy = desiredSy;
                ctx.requestOverlayUpdate();
                ctx.doc.view.requestUpdate();
            }
            return;
        }

        if (s.mode === 'rotate' && s.center) {
            s.moved = true;
            const angle = Math.atan2(e.point.y - s.center.y, e.point.x - s.center.x);
            let targetDeg = ((angle - s.rotStart) * 180) / Math.PI;
            if (e.shiftKey) targetDeg = Math.round(targetDeg / 15) * 15;
            const delta = targetDeg - s.appliedRot;
            if (delta !== 0) {
                rotateItems(sel, delta, s.center);
                s.appliedRot = targetDeg;
                ctx.setStatus(`${Math.round(((targetDeg % 360) + 360) % 360)}°`);
                ctx.requestOverlayUpdate();
                ctx.doc.view.requestUpdate();
            }
            return;
        }

        if (s.mode === 'marquee' && s.marqueeStart) {
            const a = s.marqueeStart;
            s.marquee = {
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
        const s = st(ctx);
        if (s.mode === 'move' && s.moved) ctx.commit('move');
        else if (s.mode === 'resize' && s.moved) ctx.commit('resize');
        else if (s.mode === 'rotate' && s.moved) ctx.commit('rotate');
        else if (s.mode === 'marquee' && s.marquee) {
            const rect = new ctx.scope.Rectangle(s.marquee.x, s.marquee.y, s.marquee.width, s.marquee.height);
            if (rect.width > 1 || rect.height > 1) {
                const base = e.shiftKey ? [...ctx.getSelection()] : [];
                for (const item of ctx.doc.inkLayer.children) {
                    if ((item.data as { preview?: boolean })?.preview || item.clipMask) continue;
                    if (rect.intersects(item.bounds) || rect.contains(item.bounds)) {
                        if (!base.includes(item)) base.push(item);
                    }
                }
                ctx.setSelection(base);
            }
        }
        s.mode = 'idle';
        s.grabStart = null;
        s.marquee = null;
        s.marqueeStart = null;
        ctx.setStatus(null);
        ctx.clearSnap();
        ctx.requestOverlayUpdate();
    },

    getOverlay(ctx): ToolOverlay {
        const s = st(ctx);
        const sel = ctx.getSelection();
        let transformBox: TransformBox | null = null;
        if (sel.length && s.mode !== 'marquee') {
            const b = selectionBounds(sel);
            if (b) {
                const pts = handlePoints(b);
                const handles: TransformHandle[] = Object.keys(pts).map((id) => ({
                    id,
                    x: (pts[id] as paper.Point).x,
                    y: (pts[id] as paper.Point).y,
                }));
                const rotate = {
                    x: (b.x + b.x + b.width) / 2,
                    y: b.y - ROTATE_OFFSET_PX / ctx.doc.pxPerUnit(),
                };
                transformBox = {
                    rect: { x: b.x, y: b.y, width: b.width, height: b.height },
                    handles,
                    rotate,
                };
            }
        }
        return { transformBox, marquee: s.marquee };
    },
};
