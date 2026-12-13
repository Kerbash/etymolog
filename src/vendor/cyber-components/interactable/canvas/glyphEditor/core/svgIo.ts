/**
 * svgIo — the glyph SVG wire format, as pure string/DOM transforms.
 *
 * This module carries the editor's single most important contract: the stored
 * glyph is ALWAYS an SVG in the 300 × 300 document space, painted in
 * `currentColor`, with no view transform, no guide marks and no Paper
 * metadata. Everything here is intentionally free of any Paper.js dependency so
 * it can be unit-tested headlessly and so the invariant lives in one auditable
 * place rather than being scattered through the renderer.
 *
 * The flow:
 *   - IMPORT:  raw stored SVG → {@link sanitizeGlyphSvg} → inner markup fed to
 *              Paper's `importSVG` (done by `core/document.ts`).
 *   - EXPORT:  Paper's `exportSVG` string → {@link normalizeExportedInner} →
 *              {@link buildGlyphSvg} → the canonical stored string.
 */

import { DOC_SIZE, EXPORT_PRECISION, ALLOWED_TAGS } from './constants';

/** Paint values that are the ABSENCE of paint and must survive untouched. */
const NON_COLOURS = new Set(['none', 'transparent', 'inherit', 'currentcolor']);

/** `fill="…"` / `stroke="…"` (single or double quoted). */
const PAINT_ATTRIBUTE = /\b(fill|stroke)\s*=\s*(["'])([^"']*)\2/gi;

/** `fill: …` / `stroke: …` inside a `style` declaration list. */
const PAINT_DECLARATION = /\b(fill|stroke)\s*:\s*([^;"']+)/gi;

function isConcreteColour(value: string): boolean {
    const trimmed = value.trim();
    if (trimmed === '' || NON_COLOURS.has(trimmed.toLowerCase())) return false;
    // `url(#gradient)` is a paint SERVER, not a colour — dropping the reference
    // would leave the shape unpainted rather than theme-following, so leave it.
    if (/^url\(/i.test(trimmed)) return false;
    return true;
}

/**
 * Rewrite every concrete painted colour to `currentColor`.
 *
 * A glyph is ONE colour by definition — the colour of the text it sits in.
 * `currentColor` is the only value that follows the reader's theme; a baked
 * `#000`/`var(--black)` glyph vanishes on a dark background. `none` /
 * `transparent` are preserved so an outlined (stroke-only) shape stays hollow.
 */
export function forceCurrentColor(svg: string): string {
    return svg
        .replace(PAINT_ATTRIBUTE, (match, prop: string, quote: string, value: string) =>
            isConcreteColour(value) ? `${prop}=${quote}currentColor${quote}` : match,
        )
        .replace(PAINT_DECLARATION, (match, prop: string, value: string) =>
            isConcreteColour(value) ? `${prop}:currentColor` : match,
        );
}

/** Round a number to the export precision, trimming a trailing `.0`. */
export function roundCoord(n: number, precision = EXPORT_PRECISION): number {
    const factor = 10 ** precision;
    return Math.round((n + Number.EPSILON) * factor) / factor;
}

/**
 * Round every number in a blob of SVG markup (path `d`, coordinates, radii) to
 * the export precision, so the stored string is compact and stable rather than
 * carrying 15 significant digits of floating-point noise from Paper.
 */
export function roundSvgNumbers(markup: string, precision = EXPORT_PRECISION): string {
    return markup.replace(/-?\d*\.\d+(?:e-?\d+)?/gi, (m) => {
        const n = Number(m);
        if (!Number.isFinite(n)) return m;
        return String(roundCoord(n, precision));
    });
}

/**
 * Strip Paper.js bookkeeping attributes that `exportSVG` sometimes emits
 * (`id`, `data-paper-data`, `version`, `xmlns:xlink`). They are never part of
 * the glyph's meaning and would otherwise leak implementation detail into
 * stored data and defeat equality checks.
 */
export function stripPaperMeta(markup: string): string {
    return markup
        .replace(/\s+data-paper-data=(["'])[\s\S]*?\1/gi, '')
        .replace(/\s+id=(["'])[^"']*\1/gi, '')
        .replace(/\s+version=(["'])[^"']*\1/gi, '')
        .replace(/\s+xmlns:xlink=(["'])[^"']*\1/gi, '');
}

/**
 * The canonical wrapper. `inner` is the ink markup (possibly empty — an empty
 * glyph exports an SVG with no children so consumers can detect emptiness).
 */
export function buildGlyphSvg(inner: string): string {
    const body = inner.trim();
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${DOC_SIZE} ${DOC_SIZE}" width="${DOC_SIZE}" height="${DOC_SIZE}">${
        body ? `\n  ${body}\n` : ''
    }</svg>`;
}

/**
 * Turn the body Paper's `exportSVG` produced into stored-ready inner markup:
 * force `currentColor`, round numbers, drop Paper metadata. Does NOT wrap — see
 * {@link buildGlyphSvg}.
 */
export function normalizeExportedInner(inner: string): string {
    return stripPaperMeta(roundSvgNumbers(forceCurrentColor(inner))).trim();
}

/** True when the glyph SVG has no painted children. */
export function isGlyphSvgEmpty(svg: string | null | undefined): boolean {
    if (!svg) return true;
    const match = svg.match(/<svg[^>]*>([\s\S]*?)<\/svg>/i);
    if (!match) return true;
    return match[1].trim() === '';
}

/** True when the SVG embeds a raster `<image>` — handled outside the editor. */
export function hasRasterImage(svg: string | null | undefined): boolean {
    return !!svg && /<image[\s>]/i.test(svg);
}

export interface SanitizeResult {
    /** Inner markup (no outer `<svg>`), ready to hand to Paper's `importSVG`. */
    inner: string;
    /** False when the input could not be parsed as SVG at all. */
    ok: boolean;
    /** True when at least one element was dropped (script/image/unknown tag). */
    dropped: boolean;
}

/**
 * Sanitize a stored glyph SVG for import.
 *
 * Keeps only the geometry tags in {@link ALLOWED_TAGS}; drops `<script>`,
 * `<image>`, `<style>`, foreign objects and any unknown element, and strips
 * every `on*` event-handler attribute and `href`/`xlink:href` from what
 * remains. Returns the surviving INNER markup (children of `<svg>`), so the
 * caller re-wraps with {@link buildGlyphSvg} or feeds it straight to Paper.
 *
 * `ok: false` means the string was not SVG at all (a parser error) — the caller
 * must surface that rather than silently blanking the drawing.
 */
export function sanitizeGlyphSvg(svg: string | null | undefined): SanitizeResult {
    if (!svg || svg.trim() === '') return { inner: '', ok: true, dropped: false };

    const parser = new DOMParser();
    const doc = parser.parseFromString(svg, 'image/svg+xml');

    // DOMParser reports malformed XML as a <parsererror> node rather than
    // throwing — treat that as an un-loadable drawing.
    if (doc.querySelector('parsererror')) {
        return { inner: '', ok: false, dropped: false };
    }
    const root = doc.querySelector('svg');
    if (!root) return { inner: '', ok: false, dropped: false };

    let dropped = false;

    // Depth-first clean: remove disallowed elements and dangerous attributes.
    const clean = (node: Element): void => {
        // Iterate over a static copy — we mutate childNodes as we go.
        for (const child of Array.from(node.children)) {
            const tag = child.tagName.toLowerCase();
            if (!ALLOWED_TAGS.has(tag)) {
                child.remove();
                dropped = true;
                continue;
            }
            // Strip event handlers and external references on the kept element.
            for (const attr of Array.from(child.attributes)) {
                const name = attr.name.toLowerCase();
                if (name.startsWith('on') || name === 'href' || name === 'xlink:href') {
                    child.removeAttribute(attr.name);
                    dropped = true;
                }
            }
            clean(child);
        }
    };
    clean(root);

    const inner = Array.from(root.children)
        .map((el) => el.outerHTML)
        .join('\n  ')
        .trim();

    return { inner, ok: true, dropped };
}
