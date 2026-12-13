/**
 * snapping — pure geometry for snapping a point to the grid, guide lines and
 * existing ink anchors. No Paper dependency, so it is unit-tested headlessly and
 * shared by every drawing tool and the select-tool move.
 *
 * Priority is points > guides > grid, nearest wins within a priority. A point
 * snaps BOTH axes (it is a location); guides and grid snap each axis
 * independently (a vertical guide fixes x, a horizontal one fixes y). The snap
 * radius is passed in DOCUMENT units — the caller converts the ~8px screen
 * radius through the current zoom so the feel is constant at any magnification.
 */

export interface SnapFlags {
    grid: boolean;
    guides: boolean;
    points: boolean;
}

export interface SnapTargets {
    /** Grid spacing in document units (<= 0 disables the grid regardless of flag). */
    gridSize: number;
    /** Vertical guide-line x positions (cell edges + axis-'x' guide lines). */
    guideXs: number[];
    /** Horizontal guide-line y positions (cell edges + axis-'y' guide lines). */
    guideYs: number[];
    /** Existing ink anchor points (document coords). */
    points: Array<{ x: number; y: number }>;
}

export interface SnapOutcome {
    x: number;
    y: number;
    snapped: boolean;
    /** True when the result landed on an existing anchor (both axes). */
    pointSnap: boolean;
    /** The guide line the x-axis snapped to, for the overlay highlight (or null). */
    guideX: number | null;
    /** The guide line the y-axis snapped to, for the overlay highlight (or null). */
    guideY: number | null;
}

const NO_SNAP = (x: number, y: number): SnapOutcome => ({
    x,
    y,
    snapped: false,
    pointSnap: false,
    guideX: null,
    guideY: null,
});

/** Nearest value in `candidates` within `radius` of `v`, or null. */
function nearest(v: number, candidates: number[], radius: number): number | null {
    let best: number | null = null;
    let bestDist = radius;
    for (const c of candidates) {
        const d = Math.abs(v - c);
        if (d <= bestDist) {
            bestDist = d;
            best = c;
        }
    }
    return best;
}

/**
 * Snap `p` to the highest-priority target within `radius` (document units).
 * Returns the original point (snapped: false) when nothing is in range or every
 * flag is off.
 */
export function snapPoint(
    p: { x: number; y: number },
    flags: SnapFlags,
    targets: SnapTargets,
    radius: number,
): SnapOutcome {
    if (radius <= 0) return NO_SNAP(p.x, p.y);

    // 1) Points — highest priority, snaps both axes to one anchor.
    if (flags.points && targets.points.length) {
        let best: { x: number; y: number } | null = null;
        let bestDist = radius;
        for (const pt of targets.points) {
            const d = Math.hypot(p.x - pt.x, p.y - pt.y);
            if (d <= bestDist) {
                bestDist = d;
                best = pt;
            }
        }
        if (best) {
            return { x: best.x, y: best.y, snapped: true, pointSnap: true, guideX: null, guideY: null };
        }
    }

    // 2/3) Guides then grid, per axis (guide wins over grid within range).
    const resolveAxis = (v: number, guideVals: number[]): { val: number | null; guide: number | null } => {
        const g = flags.guides ? nearest(v, guideVals, radius) : null;
        if (g != null) return { val: g, guide: g };
        const grid =
            flags.grid && targets.gridSize > 0
                ? nearest(v, [Math.round(v / targets.gridSize) * targets.gridSize], radius)
                : null;
        return { val: grid, guide: null };
    };

    const ax = resolveAxis(p.x, targets.guideXs);
    const ay = resolveAxis(p.y, targets.guideYs);

    const x = ax.val ?? p.x;
    const y = ay.val ?? p.y;
    const snapped = ax.val != null || ay.val != null;
    return { x, y, snapped, pointSnap: false, guideX: ax.guide, guideY: ay.guide };
}

/**
 * Constrain the segment from `from` to `to` to the nearest multiple of
 * `stepDeg` degrees, preserving its length. Used for Shift on the line tool and
 * polygon rotation.
 */
export function constrainAngle(
    from: { x: number; y: number },
    to: { x: number; y: number },
    stepDeg: number,
): { x: number; y: number } {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const len = Math.hypot(dx, dy);
    if (len === 0) return { x: to.x, y: to.y };
    const step = (stepDeg * Math.PI) / 180;
    const angle = Math.atan2(dy, dx);
    const snapped = Math.round(angle / step) * step;
    return { x: from.x + Math.cos(snapped) * len, y: from.y + Math.sin(snapped) * len };
}

/** Regular-polygon vertices, centre `c`, circumradius `r`, rotation `rotRad`. */
export function polygonVertices(
    c: { x: number; y: number },
    r: number,
    sides: number,
    rotRad: number,
): Array<{ x: number; y: number }> {
    const n = Math.max(3, Math.round(sides));
    const out: Array<{ x: number; y: number }> = [];
    for (let i = 0; i < n; i++) {
        const a = rotRad + (i / n) * Math.PI * 2;
        out.push({ x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r });
    }
    return out;
}
