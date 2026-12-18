/**
 * Ink bounds of an SVG — the box its marks actually occupy, as opposed to the
 * canvas (`viewBox`) they were drawn on. Pure string parsing, no DOM.
 *
 * Why this exists: every glyph drawn in the glyph editor keeps the editor's
 * square 300 × 300 canvas as its `viewBox`, however small or wide the mark on
 * it. Fitted into a block-script slot with `meet`, a wide "head" form drawn
 * across the canvas still arrives as a SQUARE, so a 100 × 50 slot shows it at
 * 50 × 50 — the whole point of drawing a wide variant for a wide slot is lost.
 * Block composition fits each sign's INK into its slot instead
 * (`nestSvgToInk`, below).
 *
 * The estimate is CONSERVATIVE — it may be slightly larger than the true ink,
 * never smaller, so nothing is ever clipped:
 *  - a Bézier curve lies inside the hull of its control points, so a path's
 *    bounds are taken over every point its commands name;
 *  - strokes are padded by half their `stroke-width`.
 *
 * Anything it cannot measure exactly returns `null` and the caller falls back
 * to the full `viewBox`: a `transform`, an `<image>`, `<text>`, `<use>`, a
 * malformed path, a nested `<svg>` with an unparseable viewport, or any
 * element it does not know. Nested `<svg>` cells — the row a multi-glyph form
 * is combined into, or a placed sign — ARE measured through their viewports, at
 * every align × {meet, slice} and `none` (a Stretch cell, one scale per axis): `meet` fits the cell's ink inside its viewport and
 * clips it there; `slice` covers the viewport and lets the ink overflow
 * (`overflow="visible"`), the overflow measured up to the document's own
 * `viewBox` (the block root clips). Falling back draws exactly what the app
 * drew before, so an unrecognised source is never made WORSE.
 *
 * @module db/utils/svgInkBounds
 */

import { extractSvgInner, nestSvg, parseSvgViewBox, placementAttrs, type SvgPlacement, type SvgRect } from './svgCompose';

export interface InkBounds {
    x: number;
    y: number;
    width: number;
    height: number;
}

/** Elements that only group or describe, and paint nothing themselves. */
const CONTAINER_TAGS = new Set(['g', 'defs', 'title', 'desc', 'metadata', 'style']);

/** The nine `preserveAspectRatio` align keywords a nested cell may carry. */
const ALIGN_KEYWORDS = new Set([
    'xMinYMin', 'xMidYMin', 'xMaxYMin',
    'xMinYMid', 'xMidYMid', 'xMaxYMid',
    'xMinYMax', 'xMidYMax', 'xMaxYMax',
]);

/** A clip region in the CURRENT coordinate space — a slice cell's overflow stops here. */
interface Clip {
    x0: number;
    y0: number;
    x1: number;
    y1: number;
}

/** The smallest side an ink box may have, as a fraction of its larger side. */
const MIN_SIDE_FRACTION = 0.02;

const NUMBER_RE = /[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g;

function attr(tag: string, name: string): string | null {
    const match = tag.match(new RegExp(`\\s${name}\\s*=\\s*["']([^"']*)["']`, 'i'));
    return match ? match[1] : null;
}

function numAttr(tag: string, name: string, fallback: number | null = null): number | null {
    const raw = attr(tag, name);
    if (raw === null) return fallback;
    const value = Number(raw.trim());
    return Number.isFinite(value) ? value : null;
}

class Box {
    minX = Infinity;
    minY = Infinity;
    maxX = -Infinity;
    maxY = -Infinity;

    add(x: number, y: number, pad = 0) {
        this.minX = Math.min(this.minX, x - pad);
        this.minY = Math.min(this.minY, y - pad);
        this.maxX = Math.max(this.maxX, x + pad);
        this.maxY = Math.max(this.maxY, y + pad);
    }

    get empty() {
        return this.minX > this.maxX;
    }
}

/**
 * Points whose bounding box contains everything a path draws, or `null` for a
 * path this cannot follow (malformed data, an arc with flags it cannot read).
 *
 * Absolute AND relative commands are followed (`m l h v c s q t a z`, either
 * case, with implicit repeats). Relative coordinates are resolved against the
 * current point at the START of each segment, as the SVG spec says, so a
 * freehand stroke written as `M x y c … c …` (what the glyph editor's pencil
 * saves) measures exactly like its absolute twin. Every control point of a
 * Bézier is included — the curve lies inside their hull, so the box is
 * conservative. An arc contributes its endpoints plus the extreme points of
 * its ellipse that fall inside the swept angle (`arcExtremes`), which is exact.
 */
function pathPoints(d: string): Array<[number, number]> | null {
    const tokens = d.match(/[A-Za-z]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g);
    if (!tokens) return [];
    const points: Array<[number, number]> = [];
    let command = '';
    let cx = 0;
    let cy = 0;
    // Where the current subpath started: `Z` returns there.
    let sx = 0;
    let sy = 0;
    let i = 0;
    const isCommand = (token: string | undefined) => token !== undefined && /^[A-Za-z]$/.test(token);
    // Read `count` numbers of the current segment, or `null` if any is missing.
    const read = (count: number): number[] | null => {
        const values: number[] = [];
        for (let k = 0; k < count; k++) {
            const token = tokens[i];
            if (token === undefined || isCommand(token)) return null;
            const value = Number(token);
            if (!Number.isFinite(value)) return null;
            values.push(value);
            i++;
        }
        return values;
    };
    while (i < tokens.length) {
        const token = tokens[i];
        if (isCommand(token)) {
            command = token;
            i++;
            if (command === 'Z' || command === 'z') {
                cx = sx;
                cy = sy;
                continue;
            }
            if (!'MLTCSQHVA'.includes(command.toUpperCase())) return null;
            continue;
        }
        if (command === '' || command === 'Z' || command === 'z') return null; // A number with no command before it.
        const upper = command.toUpperCase();
        const rel = command !== upper;
        const ox = rel ? cx : 0;
        const oy = rel ? cy : 0;
        switch (upper) {
            case 'H': {
                const v = read(1);
                if (!v) return null;
                cx = ox + v[0];
                break;
            }
            case 'V': {
                const v = read(1);
                if (!v) return null;
                cy = oy + v[0];
                break;
            }
            case 'M':
            case 'L':
            case 'T': {
                const v = read(2);
                if (!v) return null;
                cx = ox + v[0];
                cy = oy + v[1];
                if (upper === 'M') {
                    sx = cx;
                    sy = cy;
                    // Further pairs after a moveto are linetos (same case).
                    command = rel ? 'l' : 'L';
                }
                break;
            }
            case 'S':
            case 'Q': {
                const v = read(4);
                if (!v) return null;
                points.push([ox + v[0], oy + v[1]]);
                cx = ox + v[2];
                cy = oy + v[3];
                break;
            }
            case 'C': {
                const v = read(6);
                if (!v) return null;
                points.push([ox + v[0], oy + v[1]], [ox + v[2], oy + v[3]]);
                cx = ox + v[4];
                cy = oy + v[5];
                break;
            }
            case 'A': {
                const v = read(7);
                if (!v) return null;
                const [rx, ry, rotation, large, sweep] = v;
                // Flags must be exactly 0 or 1 (compact "011" flag runs are not split).
                if ((large !== 0 && large !== 1) || (sweep !== 0 && sweep !== 1)) return null;
                const x1 = cx;
                const y1 = cy;
                cx = ox + v[5];
                cy = oy + v[6];
                for (const point of arcExtremes(x1, y1, rx, ry, rotation, large === 1, sweep === 1, cx, cy)) points.push(point);
                break;
            }
            default:
                return null;
        }
        if (!Number.isFinite(cx) || !Number.isFinite(cy)) return null;
        points.push([cx, cy]);
    }
    return points;
}

/**
 * The points of an elliptical arc (SVG endpoint parameterisation) that bound
 * it, beyond its two endpoints: the ellipse's leftmost / rightmost / top /
 * bottom points that lie inside the swept angle. Follows the SVG spec's
 * conversion to centre form (F.6.5), including scaling up radii that are too
 * small to reach. A zero radius is a straight line (no extra points).
 */
function arcExtremes(
    x1: number, y1: number, rxIn: number, ryIn: number, rotationDeg: number,
    large: boolean, sweep: boolean, x2: number, y2: number,
): Array<[number, number]> {
    let rx = Math.abs(rxIn);
    let ry = Math.abs(ryIn);
    if (rx === 0 || ry === 0 || (x1 === x2 && y1 === y2)) return [];
    const phi = (rotationDeg * Math.PI) / 180;
    const cos = Math.cos(phi);
    const sin = Math.sin(phi);
    const dx = (x1 - x2) / 2;
    const dy = (y1 - y2) / 2;
    const x1p = cos * dx + sin * dy;
    const y1p = -sin * dx + cos * dy;
    const lambda = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
    if (lambda > 1) {
        const s = Math.sqrt(lambda);
        rx *= s;
        ry *= s;
    }
    const num = rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p;
    const den = rx * rx * y1p * y1p + ry * ry * x1p * x1p;
    let coef = den === 0 ? 0 : Math.sqrt(Math.max(0, num / den));
    if (large === sweep) coef = -coef;
    const cxp = (coef * rx * y1p) / ry;
    const cyp = (-coef * ry * x1p) / rx;
    const centerX = cos * cxp - sin * cyp + (x1 + x2) / 2;
    const centerY = sin * cxp + cos * cyp + (y1 + y2) / 2;
    const angle = (ux: number, uy: number) => Math.atan2(uy, ux);
    const theta1 = angle((x1p - cxp) / rx, (y1p - cyp) / ry);
    let delta = angle((-x1p - cxp) / rx, (-y1p - cyp) / ry) - theta1;
    if (sweep && delta < 0) delta += 2 * Math.PI;
    if (!sweep && delta > 0) delta -= 2 * Math.PI;

    const at = (t: number): [number, number] => [
        centerX + rx * Math.cos(t) * cos - ry * Math.sin(t) * sin,
        centerY + rx * Math.cos(t) * sin + ry * Math.sin(t) * cos,
    ];
    // Angles where x(t) or y(t) is extreme, each with its opposite (+π).
    const tx = Math.atan2(-ry * sin, rx * cos);
    const ty = Math.atan2(ry * cos, rx * sin);
    const candidates = [tx, tx + Math.PI, ty, ty + Math.PI];
    const inSweep = (t: number) => {
        const twoPi = 2 * Math.PI;
        // Offset of t from theta1 along the sweep direction, in [0, 2π).
        const offset = (((sweep ? t - theta1 : theta1 - t) % twoPi) + twoPi) % twoPi;
        return offset <= Math.abs(delta);
    };
    return candidates.filter(inSweep).map(at);
}

/** One nested `<svg>` element found at the top level of some markup. */
interface NestedSvg {
    /** Just the opening tag. */
    openTag: string;
    /** Everything between the opening tag and the matching close. */
    inner: string;
}

/**
 * Split markup into its top-level nested `<svg>` elements and everything else.
 * Depth-counted, so a nested svg inside a nested svg stays inside its parent.
 * `null` when the tags do not balance.
 */
function splitNestedSvgs(inner: string): { nested: NestedSvg[]; rest: string } | null {
    const nested: NestedSvg[] = [];
    let rest = '';
    let cursor = 0;
    const tagRe = /<svg\b[^>]*?(\/?)>|<\/svg\s*>/gi;
    let depth = 0;
    let start = -1;
    let openEnd = -1;
    for (const match of inner.matchAll(tagRe)) {
        const index = match.index ?? 0;
        const isClose = match[0].startsWith('</');
        const selfClosing = !isClose && match[1] === '/';
        if (!isClose) {
            if (depth === 0) {
                start = index;
                openEnd = index + match[0].length;
            }
            if (selfClosing) {
                // An empty nested viewport draws nothing; drop it.
                if (depth === 0) {
                    rest += inner.slice(cursor, start);
                    cursor = openEnd;
                }
                continue;
            }
            depth++;
        } else {
            if (depth === 0) return null;
            depth--;
            if (depth === 0) {
                const closeEnd = index + match[0].length;
                rest += inner.slice(cursor, start);
                nested.push({
                    openTag: inner.slice(start, openEnd),
                    inner: inner.slice(openEnd, index),
                });
                cursor = closeEnd;
            }
        }
    }
    if (depth !== 0) return null;
    rest += inner.slice(cursor);
    return { nested, rest };
}

/**
 * The raw ink box of some markup in its own coordinates (no margin), or `null`
 * when it cannot be measured exactly. A nested `<svg>` viewport — the cells a
 * multi-glyph form's row is built from, or a placed sign — is measured
 * recursively and mapped through its viewport (`x`/`y`/`width`/`height` +
 * `viewBox` + `preserveAspectRatio`), at every align × {meet, slice}: `meet`
 * fits the ink inside the viewport and clips it there, `slice` covers the
 * viewport and lets the ink overflow, clipped only to `clip` (the document's
 * own `viewBox` — the block root). `clip` is the enclosing viewport's bounds in
 * the CURRENT coordinate space.
 */
function measureInk(inner: string, clip: Clip): Box | null {
    const split = splitNestedSvgs(inner);
    if (!split) return null;
    if (/\stransform\s*=/i.test(split.rest)) return null;

    const box = new Box();

    for (const cell of split.nested) {
        const x = numAttr(cell.openTag, 'x', 0);
        const y = numAttr(cell.openTag, 'y', 0);
        const w = numAttr(cell.openTag, 'width');
        const h = numAttr(cell.openTag, 'height');
        const hasViewBox = /\sviewBox\s*=/i.test(cell.openTag);
        const aspect = (attr(cell.openTag, 'preserveAspectRatio') ?? 'xMidYMid meet').trim();
        if (x === null || y === null || w === null || h === null || !(w > 0) || !(h > 0) || !hasViewBox) return null;
        if (/\stransform\s*=/i.test(cell.openTag)) return null;
        const [alignKeyword, scaleKeyword] = aspect.split(/\s+/);
        // `none` stretches each axis on its own (a block's Stretch cell); any
        // other unparseable align → not measurable exactly.
        const stretch = alignKeyword === 'none';
        if (!stretch && !ALIGN_KEYWORDS.has(alignKeyword)) return null;
        const slice = !stretch && scaleKeyword === 'slice';
        const fx = alignKeyword.startsWith('xMin') ? 0 : alignKeyword.startsWith('xMax') ? 1 : 0.5;
        const fy = alignKeyword.endsWith('YMin') ? 0 : alignKeyword.endsWith('YMax') ? 1 : 0.5;
        const vb = parseSvgViewBox(cell.openTag);
        const cellClip: Clip = { x0: vb.x, y0: vb.y, x1: vb.x + vb.width, y1: vb.y + vb.height };
        const child = measureInk(cell.inner, cellClip);
        if (child === null) return null;
        if (child.empty) continue;
        // `meet` fits the ink inside the viewport and letterboxes; `slice` covers
        // the smaller side and lets the rest overflow; `none` maps the viewBox
        // onto the viewport exactly, one scale per axis.
        const uniform = slice ? Math.max(w / vb.width, h / vb.height) : Math.min(w / vb.width, h / vb.height);
        const scaleX = stretch ? w / vb.width : uniform;
        const scaleY = stretch ? h / vb.height : uniform;
        const tx = x + (w - vb.width * scaleX) * fx - vb.x * scaleX;
        const ty = y + (h - vb.height * scaleY) * fy - vb.y * scaleY;
        let minX = child.minX;
        let minY = child.minY;
        let maxX = child.maxX;
        let maxY = child.maxY;
        if (!slice) {
            // A `meet` viewport hides its overflow: clip the ink to the viewBox.
            minX = Math.max(minX, vb.x);
            minY = Math.max(minY, vb.y);
            maxX = Math.min(maxX, vb.x + vb.width);
            maxY = Math.min(maxY, vb.y + vb.height);
            if (minX > maxX || minY > maxY) continue;
        }
        let bx0 = tx + minX * scaleX;
        let by0 = ty + minY * scaleY;
        let bx1 = tx + maxX * scaleX;
        let by1 = ty + maxY * scaleY;
        if (slice) {
            // `overflow="visible"` spills past the viewport; the document root still clips.
            bx0 = Math.max(bx0, clip.x0);
            by0 = Math.max(by0, clip.y0);
            bx1 = Math.min(bx1, clip.x1);
            by1 = Math.min(by1, clip.y1);
            if (bx0 > bx1 || by0 > by1) continue;
        }
        box.add(bx0, by0);
        box.add(bx1, by1);
    }

    for (const match of split.rest.matchAll(/<([a-zA-Z][\w:-]*)\b[^>]*>/g)) {
        const tag = match[0];
        const name = match[1].toLowerCase();
        if (CONTAINER_TAGS.has(name)) continue;

        const strokeWidth = attr(tag, 'stroke') && attr(tag, 'stroke') !== 'none' ? (numAttr(tag, 'stroke-width', 1) ?? 1) : 0;
        const pad = strokeWidth / 2;

        switch (name) {
            case 'path': {
                const points = pathPoints(attr(tag, 'd') ?? '');
                if (points === null) return null;
                for (const [px, py] of points) box.add(px, py, pad);
                break;
            }
            case 'rect': {
                const rx = numAttr(tag, 'x', 0);
                const ry = numAttr(tag, 'y', 0);
                const rw = numAttr(tag, 'width');
                const rh = numAttr(tag, 'height');
                if (rx === null || ry === null || rw === null || rh === null) return null;
                box.add(rx, ry, pad);
                box.add(rx + rw, ry + rh, pad);
                break;
            }
            case 'circle':
            case 'ellipse': {
                const cx = numAttr(tag, 'cx', 0);
                const cy = numAttr(tag, 'cy', 0);
                const rx = name === 'circle' ? numAttr(tag, 'r') : numAttr(tag, 'rx');
                const ry = name === 'circle' ? rx : numAttr(tag, 'ry');
                if (cx === null || cy === null || rx === null || ry === null) return null;
                box.add(cx - rx, cy - ry, pad);
                box.add(cx + rx, cy + ry, pad);
                break;
            }
            case 'line': {
                const coords = ['x1', 'y1', 'x2', 'y2'].map((n) => numAttr(tag, n, 0));
                if (coords.some((c) => c === null)) return null;
                const [x1, y1, x2, y2] = coords as number[];
                box.add(x1, y1, pad);
                box.add(x2, y2, pad);
                break;
            }
            case 'polyline':
            case 'polygon': {
                const values = (attr(tag, 'points') ?? '').match(NUMBER_RE)?.map(Number) ?? [];
                if (values.length % 2 !== 0) return null;
                for (let k = 0; k < values.length; k += 2) box.add(values[k], values[k + 1], pad);
                break;
            }
            default:
                // image, text, use, foreignObject, anything unknown.
                return null;
        }
    }
    return box;
}

/**
 * The ink bounds of `svg` in its own `viewBox` coordinates, with no margin: a
 * sign fitted into a block box touches the box edge, so neighbouring signs
 * touch each other. `null` when they cannot be determined exactly (see the module comment).
 */
export function estimateInkBounds(svg: string): InkBounds | null {
    // The document's own viewBox is where a slice cell's overflow finally stops.
    const rootVb = parseSvgViewBox(svg);
    const box = measureInk(extractSvgInner(svg), {
        x0: rootVb.x,
        y0: rootVb.y,
        x1: rootVb.x + rootVb.width,
        y1: rootVb.y + rootVb.height,
    });
    if (box === null) return null;

    if (box.empty) return null;

    let width = box.maxX - box.minX;
    let height = box.maxY - box.minY;
    const larger = Math.max(width, height);
    if (!(larger > 0)) return null;

    // A perfectly straight mark has a zero side, which is not a valid viewBox.
    const minSide = larger * MIN_SIDE_FRACTION;
    let x = box.minX;
    let y = box.minY;
    if (width < minSide) {
        x -= (minSide - width) / 2;
        width = minSide;
    }
    if (height < minSide) {
        y -= (minSide - height) / 2;
        height = minSide;
    }

    return { x, y, width, height };
}

/**
 * `nestSvg`, but the source's INK — not its canvas — is fitted into `rect`.
 * `placement` picks the align × meet/slice (`SvgPlacement`); omitted ⇒
 * `xMidYMid meet` with no `overflow` (aspect preserved, centred) — the exact
 * bytes written before placement existed. A source whose ink cannot be measured
 * is nested exactly as `nestSvg` nests it (same `placement`) — into
 * `fallbackRect` when given (a whole canvas carries its own margins, bare ink
 * does not).
 *
 * Used for block-script slots only: the slot rectangle IS the placement there,
 * so the empty canvas around a mark is noise. Everywhere else (a grapheme's
 * glyph row, the word strategies) the canvas position is kept, because it is
 * how a writer places a mark relative to its neighbours.
 */
export function nestSvgToInk(svg: string, rect: SvgRect, fallbackRect: SvgRect = rect, placement?: SvgPlacement): string {
    const ink = estimateInkBounds(svg);
    if (!ink) return nestSvg(svg, fallbackRect, placement);
    const viewBox = [ink.x, ink.y, ink.width, ink.height].map(roundCoord).join(' ');
    const inner = extractSvgInner(svg);
    const { par, overflow } = placementAttrs(placement);
    return `<svg x="${rect.x}" y="${rect.y}" width="${rect.w}" height="${rect.h}" viewBox="${viewBox}" preserveAspectRatio="${par}"${overflow}>${hairlineFloor(inner)}${inner}</svg>`;
}

const DRAWABLE_RE = /<(path|rect|circle|ellipse|line|polyline|polygon)\b([^>]*?)\/?>/gi;
/** Attributes a hairline copy must not inherit from its original. */
const PAINT_ATTR_RE = /\s(?:fill|stroke|stroke-width|stroke-opacity|fill-opacity|style|class|id|vector-effect)\s*=\s*("[^"]*"|'[^']*')/gi;

/**
 * A 1-screen-pixel outline under every mark: `vector-effect:
 * non-scaling-stroke` keeps it 1 px however far the block is scaled down, so
 * a thin pen stroke in a small block never thins to nothing (a 2 px stroke on
 * the 300 px glyph canvas is ~0.3 px in a 36 px word preview). At normal
 * sizes the real ink is wider than 1 px and covers it. Each copy is painted
 * in its original's colour — its stroke, else its fill, else `currentColor`.
 *
 * Only called for sources `estimateInkBounds` measured, so every element here
 * is one of the plain shapes it understands (no transforms), or a plain
 * nested `<svg>` cell, which gets its own floor inside its own viewport.
 */
function hairlineFloor(inner: string): string {
    const split = splitNestedSvgs(inner);
    if (!split) return '';
    let out = '';
    for (const match of split.rest.matchAll(DRAWABLE_RE)) {
        const [tag, name, attrs] = match;
        const stroke = attr(tag, 'stroke');
        const fill = attr(tag, 'fill');
        const paint = stroke && stroke !== 'none' ? stroke : fill && fill !== 'none' ? fill : 'currentColor';
        const geometry = attrs.replace(PAINT_ATTR_RE, '');
        out += `<${name}${geometry} fill="none" stroke="${paint}" stroke-width="1" vector-effect="non-scaling-stroke" data-hairline=""/>`;
    }
    // A multi-glyph row: the same floor inside each cell, in the cell's own
    // viewport so it lands on its mark.
    for (const cell of split.nested) {
        const floor = hairlineFloor(cell.inner);
        if (floor) out += `${cell.openTag}${floor}</svg>`;
    }
    return out;
}

/** Four decimals: deterministic output without float noise in the markup. */
function roundCoord(value: number): string {
    return String(Math.round(value * 10000) / 10000);
}
