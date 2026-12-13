/**
 * transform — geometry helpers for the select tool's bounding-box transforms and
 * the flip/rotate commands. Every operation bakes into path data (Paper's
 * `applyMatrix` is on), so the exported SVG never carries a transform attribute
 * and stays in the 300-space document coordinates.
 *
 * A multi-item selection transforms as a GROUP: every item moves about the same
 * pivot (the selection's union-bounds centre, unless a pivot is given), so their
 * relative positions are preserved.
 */

/** Union bounding box of the items, or null when the list is empty. */
export function selectionBounds(items: readonly paper.Item[]): paper.Rectangle | null {
    let bounds: paper.Rectangle | null = null;
    for (const item of items) {
        const b = item.bounds;
        bounds = bounds ? bounds.unite(b) : b.clone();
    }
    return bounds;
}

/** Flip the selection horizontally ('x') or vertically ('y') about `pivot`/centre. */
export function flipItems(items: readonly paper.Item[], axis: 'x' | 'y', pivot?: paper.Point): void {
    const bounds = selectionBounds(items);
    if (!bounds) return;
    const centre = pivot ?? bounds.center;
    const sx = axis === 'x' ? -1 : 1;
    const sy = axis === 'y' ? -1 : 1;
    for (const item of items) item.scale(sx, sy, centre);
}

/** Rotate the selection by `deg` degrees about `pivot`/centre. */
export function rotateItems(items: readonly paper.Item[], deg: number, pivot?: paper.Point): void {
    const bounds = selectionBounds(items);
    if (!bounds) return;
    const centre = pivot ?? bounds.center;
    for (const item of items) item.rotate(deg, centre);
}

/** Scale the selection by (sx, sy) about `pivot`. */
export function scaleItems(
    items: readonly paper.Item[],
    sx: number,
    sy: number,
    pivot: paper.Point,
): void {
    for (const item of items) item.scale(sx, sy, pivot);
}
