/**
 * geometry — Paper helpers for P4: outline-stroke (expand a stroked centerline
 * into a filled outline), the eraser brush region, and splitting a stroked path
 * where an erase brush passes over it.
 *
 * Paper has no stroke expansion, so we build the outline as the filled union of a
 * disk at every vertex plus a quad for every edge, then `resolveCrossings()` to a
 * single clean boundary. Disks give ROUND caps and joins; a dot (one point)
 * becomes a circle. Legacy butt/miter stroked glyphs are outlined as round — a
 * documented approximation (our own tools all use round, and outline-stroke feeds
 * font export where the rounding is invisible at glyph scale).
 *
 * Erasing a STROKED path doesn't need booleans: we sample the centerline and keep
 * the runs whose distance to the brush pointer-path exceeds brushRadius +
 * strokeWidth/2, so a surviving round cap reaches exactly to the brush edge and
 * no further. Erasing a FILLED item is a plain boolean `subtract` of the brush
 * region (a self-overlapping capsule compound — Paper resolves it internally).
 *
 * The pointer path is the cost driver: a pen delivers hundreds of points per
 * second and a scrub back and forth over one spot piles them up in the same
 * place. Every erase therefore runs on a SIMPLIFIED pointer polyline
 * (`simplifyPolyline`) wrapped in a {@link BrushPath}, which rejects most
 * distance checks on a bounding box before doing any arithmetic, and the
 * centerline samples come from a flattened polyline (`resamplePolyline`) instead
 * of a Paper `getPointAt` per sample, which walks the curve list every call.
 */

import { ERASER_FLATTEN_TOLERANCE, ERASER_SAMPLE_STEP } from './constants';

type Pt = { x: number; y: number };

/** Axis-aligned box in document units. */
interface Box {
    x0: number;
    y0: number;
    x1: number;
    y1: number;
}

function boxOf(a: Pt, b: Pt): Box {
    return {
        x0: Math.min(a.x, b.x),
        y0: Math.min(a.y, b.y),
        x1: Math.max(a.x, b.x),
        y1: Math.max(a.y, b.y),
    };
}

/** True when the two boxes overlap once `a` is grown by `pad` on every side. */
function boxesTouch(a: Box, b: Box, pad: number): boolean {
    return a.x0 - pad <= b.x1 && a.x1 + pad >= b.x0 && a.y0 - pad <= b.y1 && a.y1 + pad >= b.y0;
}

/** Perpendicular unit vector of (b − a), or null for a zero-length edge. */
function edgeNormal(a: Pt, b: Pt): Pt | null {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    if (len < 1e-6) return null;
    return { x: -dy / len, y: dx / len };
}

/**
 * A CompoundPath covering the swept area of `points` at `halfWidth` (disks at
 * vertices + quads per edge). Self-overlapping — resolve or boolean against it.
 * Created with `insert: false` so it never lands in the ink layer.
 */
export function capsuleCompound(
    scope: paper.PaperScope,
    points: Pt[],
    halfWidth: number,
): paper.CompoundPath {
    const children: paper.Path[] = [];
    for (const p of points) {
        children.push(new scope.Path.Circle({ center: new scope.Point(p.x, p.y), radius: halfWidth, insert: false }));
    }
    for (let i = 0; i < points.length - 1; i++) {
        const a = points[i];
        const b = points[i + 1];
        const n = edgeNormal(a, b);
        if (!n) continue;
        const ox = n.x * halfWidth;
        const oy = n.y * halfWidth;
        children.push(
            new scope.Path({
                segments: [
                    [a.x + ox, a.y + oy],
                    [b.x + ox, b.y + oy],
                    [b.x - ox, b.y - oy],
                    [a.x - ox, a.y - oy],
                ],
                closed: true,
                insert: false,
            }),
        );
    }
    return new scope.CompoundPath({ children, insert: false });
}

/** Clean filled outline of the polyline `points` at `halfWidth` (round caps/joins). */
export function outlineOfPolyline(
    scope: paper.PaperScope,
    points: Pt[],
    halfWidth: number,
): paper.PathItem {
    const compound = capsuleCompound(scope, points, halfWidth);
    // `resolveCrossings` exists on every PathItem at runtime, but the bundled
    // paper .d.ts omits it from the CompoundPath/PathItem surface, so reach it
    // through a minimal structural cast rather than a lie about the class.
    const resolved = (compound as unknown as { resolveCrossings(): paper.PathItem }).resolveCrossings();
    if (resolved !== compound) compound.remove();
    resolved.reorient(true, true);
    return resolved;
}

/** Flatten a path to a polyline of document points (a clone is flattened, not the original). */
export function flattenPath(_scope: paper.PaperScope, path: paper.Path, tolerance: number): Pt[] {
    const clone = path.clone({ insert: false }) as paper.Path;
    clone.flatten(tolerance);
    const pts = clone.segments.map((s) => ({ x: s.point.x, y: s.point.y }));
    if (path.closed && pts.length > 1) pts.push({ ...pts[0] });
    clone.remove();
    return pts;
}

/** Every leaf Path of an item (a Path yields itself; a CompoundPath its children). */
export function leafPaths(scope: paper.PaperScope, item: paper.Item): paper.Path[] {
    if (item instanceof scope.CompoundPath) return [...item.children] as paper.Path[];
    if (item instanceof scope.Path) return [item];
    return [];
}

/** Outline a stroked item into a filled path, honouring its stroke width. */
export function outlineStrokedItem(
    scope: paper.PaperScope,
    item: paper.Item,
    flattenTolerance: number,
): paper.PathItem | null {
    const half = (item.strokeWidth || 1) / 2;
    const parts: paper.PathItem[] = [];
    for (const path of leafPaths(scope, item)) {
        const pts = flattenPath(scope, path, flattenTolerance);
        if (pts.length === 0) continue;
        parts.push(outlineOfPolyline(scope, pts, half));
    }
    if (parts.length === 0) return null;
    let result = parts[0];
    for (let i = 1; i < parts.length; i++) {
        const united = result.unite(parts[i]);
        result.remove();
        parts[i].remove();
        result = united;
    }
    return result;
}

/**
 * The FILLED area of an ink item as a PathItem (insert:false): a filled item is
 * cloned, a stroked item is outlined at its width. Used by the boolean ops and
 * the outline-stroke command. Returns null when it has no area.
 */
export function toFilledArea(
    scope: paper.PaperScope,
    item: paper.Item,
    flattenTolerance: number,
): paper.PathItem | null {
    const data = item.data as { paint?: string };
    if (data?.paint === 'stroke') return outlineStrokedItem(scope, item, flattenTolerance);
    if (item instanceof scope.Path || item instanceof scope.CompoundPath) {
        return item.clone({ insert: false }) as paper.PathItem;
    }
    return null;
}

/** Shortest distance from `p` to the polyline through `poly`. */
export function pointToPolylineDistance(p: Pt, poly: Pt[]): number {
    if (poly.length === 0) return Infinity;
    if (poly.length === 1) return Math.hypot(p.x - poly[0].x, p.y - poly[0].y);
    let best = Infinity;
    for (let i = 0; i < poly.length - 1; i++) {
        best = Math.min(best, pointSegmentDistance(p, poly[i], poly[i + 1]));
    }
    return best;
}

function pointSegmentDistance(p: Pt, a: Pt, b: Pt): number {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len2 = dx * dx + dy * dy;
    if (len2 < 1e-9) return Math.hypot(p.x - a.x, p.y - a.y);
    let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

/** Signed area of (a, b, c): the side of line ab that c lies on. */
function orient(a: Pt, b: Pt, c: Pt): number {
    return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
}

/**
 * Shortest distance between segments ab and cd — 0 when they cross. A touch at
 * an endpoint or a collinear overlap is caught by the endpoint distances, so
 * only a PROPER crossing needs the orientation test.
 */
export function segmentSegmentDistance(a: Pt, b: Pt, c: Pt, d: Pt): number {
    const o1 = orient(a, b, c);
    const o2 = orient(a, b, d);
    const o3 = orient(c, d, a);
    const o4 = orient(c, d, b);
    if (o1 * o2 < 0 && o3 * o4 < 0) return 0;
    return Math.min(
        pointSegmentDistance(a, c, d),
        pointSegmentDistance(b, c, d),
        pointSegmentDistance(c, a, b),
        pointSegmentDistance(d, a, b),
    );
}

/**
 * Reduce a pointer polyline to the points that matter at `tolerance`:
 * consecutive points closer than half the tolerance are dropped, then a
 * Douglas–Peucker pass removes every point within `tolerance` of the chord
 * between its surviving neighbours. The first and last points always survive,
 * so the swept area is unchanged to within the tolerance — invisible when the
 * tolerance is a fraction of the brush radius — while a 1000-point scrub along
 * a line collapses to a handful of points.
 */
export function simplifyPolyline(points: Pt[], tolerance: number): Pt[] {
    if (points.length < 3) return points.map((p) => ({ x: p.x, y: p.y }));
    const minD2 = (tolerance * 0.5) ** 2;
    const dedup: Pt[] = [{ x: points[0].x, y: points[0].y }];
    for (let i = 1; i < points.length; i++) {
        const last = dedup[dedup.length - 1];
        const p = points[i];
        if ((p.x - last.x) ** 2 + (p.y - last.y) ** 2 >= minD2) dedup.push({ x: p.x, y: p.y });
    }
    // The gesture's true end point is kept even when it was a near-duplicate.
    const end = points[points.length - 1];
    const lastKept = dedup[dedup.length - 1];
    if (dedup.length > 1 && (lastKept.x !== end.x || lastKept.y !== end.y)) dedup.push({ x: end.x, y: end.y });
    if (dedup.length < 3) return dedup;

    const keep = new Uint8Array(dedup.length);
    keep[0] = 1;
    keep[dedup.length - 1] = 1;
    const stack: Array<[number, number]> = [[0, dedup.length - 1]];
    while (stack.length > 0) {
        const [s, e] = stack.pop()!;
        if (e - s < 2) continue;
        let maxD = -1;
        let idx = -1;
        for (let i = s + 1; i < e; i++) {
            const d = pointSegmentDistance(dedup[i], dedup[s], dedup[e]);
            if (d > maxD) {
                maxD = d;
                idx = i;
            }
        }
        if (maxD > tolerance) {
            keep[idx] = 1;
            stack.push([s, idx], [idx, e]);
        }
    }
    return dedup.filter((_, i) => keep[i] === 1);
}

/**
 * Points every `step` units along the polyline `pts` (arc length, pure
 * arithmetic), always including the first and last point. Replaces
 * `Path.getPointAt` per sample, which re-walks the curve list on every call.
 */
export function resamplePolyline(pts: Pt[], step: number): Pt[] {
    if (pts.length === 0) return [];
    const out: Pt[] = [{ x: pts[0].x, y: pts[0].y }];
    let carry = 0; // distance walked since the last emitted sample
    for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        const len = Math.hypot(b.x - a.x, b.y - a.y);
        if (len < 1e-9) continue;
        let t = step - carry;
        while (t <= len) {
            out.push({ x: a.x + ((b.x - a.x) * t) / len, y: a.y + ((b.y - a.y) * t) / len });
            t += step;
        }
        carry = len - (t - step);
    }
    const end = pts[pts.length - 1];
    const last = out[out.length - 1];
    if (Math.hypot(end.x - last.x, end.y - last.y) > 1e-6) out.push({ x: end.x, y: end.y });
    return out;
}

/**
 * The swept pointer polyline with a bounding box per edge, so "is this point /
 * this edge within `r` of the brush" is a box reject before any distance math.
 * Built once per gesture (or once per drag step in live mode) and shared by
 * every item the erase visits.
 */
export class BrushPath {
    readonly points: Pt[];
    /** Overall box of the polyline (no padding). */
    readonly bounds: Box;
    private readonly edgeBoxes: Box[];

    constructor(points: Pt[]) {
        if (points.length === 0) throw new Error('BrushPath needs at least one point');
        this.points = points;
        this.edgeBoxes = [];
        if (points.length === 1) {
            this.edgeBoxes.push(boxOf(points[0], points[0]));
        } else {
            for (let i = 0; i < points.length - 1; i++) this.edgeBoxes.push(boxOf(points[i], points[i + 1]));
        }
        const b = { ...this.edgeBoxes[0] };
        for (const e of this.edgeBoxes) {
            b.x0 = Math.min(b.x0, e.x0);
            b.y0 = Math.min(b.y0, e.y0);
            b.x1 = Math.max(b.x1, e.x1);
            b.y1 = Math.max(b.y1, e.y1);
        }
        this.bounds = b;
    }

    /** True when the brush polyline comes within `r` of `p`. */
    within(p: Pt, r: number): boolean {
        const pb = boxOf(p, p);
        if (!boxesTouch(this.bounds, pb, r)) return false;
        const pts = this.points;
        if (pts.length === 1) return Math.hypot(p.x - pts[0].x, p.y - pts[0].y) <= r;
        for (let i = 0; i < pts.length - 1; i++) {
            if (!boxesTouch(this.edgeBoxes[i], pb, r)) continue;
            if (pointSegmentDistance(p, pts[i], pts[i + 1]) <= r) return true;
        }
        return false;
    }

    /** True when the brush polyline comes within `r` of segment ab. */
    segmentWithin(a: Pt, b: Pt, r: number): boolean {
        const sb = boxOf(a, b);
        if (!boxesTouch(this.bounds, sb, r)) return false;
        const pts = this.points;
        if (pts.length === 1) return pointSegmentDistance(pts[0], a, b) <= r;
        for (let i = 0; i < pts.length - 1; i++) {
            if (!boxesTouch(this.edgeBoxes[i], sb, r)) continue;
            if (segmentSegmentDistance(a, b, pts[i], pts[i + 1]) <= r) return true;
        }
        return false;
    }

    /** True when the brush polyline, grown by `r`, could overlap a Paper bounds rectangle. */
    mayTouchBounds(bounds: paper.Rectangle, r: number): boolean {
        return boxesTouch(this.bounds, { x0: bounds.left, y0: bounds.top, x1: bounds.right, y1: bounds.bottom }, r);
    }
}

/**
 * Every leaf path of an ink item as a flattened polyline (document points), at
 * the eraser's flatten tolerance. A closed path repeats its first point at the
 * end so the seam edge is tested too.
 */
export function itemPolylines(scope: paper.PaperScope, item: paper.Item): Pt[][] {
    return leafPaths(scope, item).map((p) => flattenPath(scope, p, ERASER_FLATTEN_TOLERANCE));
}

/**
 * Whether the brush, grown by `strokeHalf` for a stroked item, touches the item
 * at all — the whole-mark test. `polylines` is the item's cached
 * {@link itemPolylines}. A filled item also counts as touched when a brush
 * point lies inside it (the brush entirely within the fill crosses no edge).
 */
export function brushTouchesItem(
    scope: paper.PaperScope,
    item: paper.Item,
    polylines: Pt[][],
    brush: BrushPath,
    brushRadius: number,
    strokeHalf: number,
): boolean {
    const r = brushRadius + strokeHalf;
    if (!brush.mayTouchBounds(item.bounds, r)) return false;
    for (const poly of polylines) {
        if (poly.length === 0) continue;
        if (poly.length === 1) {
            if (brush.within(poly[0], r)) return true;
            continue;
        }
        for (let i = 0; i < poly.length - 1; i++) {
            if (brush.segmentWithin(poly[i], poly[i + 1], r)) return true;
        }
    }
    if (strokeHalf === 0 && (item instanceof scope.Path || item instanceof scope.CompoundPath)) {
        for (const p of brush.points) {
            if ((item as paper.PathItem).contains(new scope.Point(p.x, p.y))) return true;
        }
    }
    return false;
}

export interface EraseStrokeResult {
    /** True if any part of the item fell inside the brush. */
    touched: boolean;
    /** Surviving pieces as point runs; empty when the whole item was erased. */
    runs: Pt[][];
}

/**
 * Split one stroked PATH where the brush (the `pointer` polyline, or a prebuilt
 * {@link BrushPath}, at `effectiveRadius` = brushRadius + strokeWidth/2) passes
 * over it. Returns the surviving runs (point lists). A closed path whose seam is
 * in a surviving arc is stitched back into one run.
 */
export function eraseStrokePath(
    scope: paper.PaperScope,
    path: paper.Path,
    pointer: Pt[] | BrushPath,
    effectiveRadius: number,
): EraseStrokeResult {
    const brush = pointer instanceof BrushPath ? pointer : new BrushPath(pointer);
    const len = path.length;
    if (len < 1e-6) {
        const p = { x: path.firstSegment.point.x, y: path.firstSegment.point.y };
        const inside = brush.within(p, effectiveRadius);
        return { touched: inside, runs: inside ? [] : [[p]] };
    }
    const polyline = flattenPath(scope, path, ERASER_FLATTEN_TOLERANCE);
    // Far from the brush: the whole flattened path survives, untouched.
    if (!brush.mayTouchBounds(path.bounds, effectiveRadius)) return { touched: false, runs: [polyline] };

    const samples = resamplePolyline(polyline, ERASER_SAMPLE_STEP);
    const n = samples.length - 1;
    const inside: boolean[] = new Array(samples.length);
    let touched = false;
    for (let i = 0; i <= n; i++) {
        const hit = brush.within(samples[i], effectiveRadius);
        inside[i] = hit;
        if (hit) touched = true;
    }
    if (!touched) return { touched: false, runs: [samples] };

    // Build runs of consecutive OUTSIDE samples.
    const runs: Pt[][] = [];
    let cur: Pt[] | null = null;
    for (let i = 0; i <= n; i++) {
        if (!inside[i]) {
            if (!cur) {
                cur = [];
                runs.push(cur);
            }
            cur.push(samples[i]);
        } else {
            cur = null;
        }
    }
    // On a closed path, an arc crossing the t=0 seam shows up as a trailing run +
    // a leading run that are really one — stitch them.
    if (path.closed && runs.length >= 2 && !inside[0] && !inside[n]) {
        const first = runs.shift()!;
        runs[runs.length - 1].push(...first);
    }
    return { touched, runs };
}
