/**
 * @fileoverview Stroked glyphs (produced by the P2 line/shape tools) must
 * survive the etymolog rendering pipeline: `normalizeGlyphSvg` keeps the stroke
 * attributes while theming the colour, and `svgCompose` nests the glyph so the
 * stroke width scales with the glyph (no `vector-effect: non-scaling-stroke`).
 */

import { describe, it, expect } from 'vitest';

import normalizeGlyphSvg from '../../../components/form/glyphForm/normalizeGlyphSvg';
import { extractSvgInner, nestSvg, combineSvgRow } from '../svgCompose';

const STROKE_GLYPH =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300" width="300" height="300">' +
    '<path d="M50 50 L150 150" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" />' +
    '</svg>';

// A legacy stroke colour the svgDrawer could have stored (a CSS var, not a hex
// literal — the token ratchet forbids colour literals even in tests).
const LEGACY_COLOUR = 'var(--black)';
const LEGACY_STROKE =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300">' +
    `<path d="M50 50 L150 150" fill="none" stroke="${LEGACY_COLOUR}" stroke-width="4" stroke-linecap="round" />` +
    '</svg>';

describe('normalizeGlyphSvg on stroked glyphs', () => {
    it('keeps stroke-width / linecap / linejoin and leaves fill="none" alone', () => {
        const out = normalizeGlyphSvg(STROKE_GLYPH);
        expect(out).toContain('stroke-width="4"');
        expect(out).toContain('stroke-linecap="round"');
        expect(out).toContain('stroke-linejoin="round"');
        expect(out).toContain('fill="none"');
        expect(out).toContain('stroke="currentColor"');
    });

    it('themes a legacy concrete stroke colour to currentColor, keeping width', () => {
        const out = normalizeGlyphSvg(LEGACY_STROKE);
        expect(out).toContain('stroke="currentColor"');
        expect(out).not.toContain(LEGACY_COLOUR);
        expect(out).toContain('stroke-width="4"');
    });
});

describe('svgCompose preserves stroke attributes (width scales with the glyph)', () => {
    it('extractSvgInner keeps the stroke path verbatim', () => {
        const inner = extractSvgInner(STROKE_GLYPH);
        expect(inner).toContain('stroke-width="4"');
        expect(inner).toContain('stroke="currentColor"');
    });

    it('nestSvg keeps the original viewBox so the browser rescales strokes', () => {
        const nested = nestSvg(STROKE_GLYPH, { x: 0, y: 0, w: 24, h: 24 });
        expect(nested).toContain('viewBox="0 0 300 300"');
        expect(nested).toContain('stroke-width="4"');
        // No non-scaling-stroke anywhere — the stroke must scale with the cell.
        expect(nested).not.toContain('non-scaling-stroke');
    });

    it('combineSvgRow carries stroked glyphs into a row', () => {
        const row = combineSvgRow([STROKE_GLYPH, STROKE_GLYPH]);
        expect((row.match(/stroke-width="4"/g) || []).length).toBe(2);
        expect(row).not.toContain('non-scaling-stroke');
    });
});
