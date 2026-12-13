/**
 * Built-in palette library integrity: every piece is a well-formed 300-space
 * glyph SVG, drawn inside the canvas, with a unique id; every category is
 * non-empty. Catches authoring typos (off-canvas coordinates, duplicate ids,
 * empty SVGs) without needing a headless Paper render.
 */

import { describe, it, expect } from 'vitest';

import { BUILTIN_PALETTE } from '../builtins';

const allPieces = BUILTIN_PALETTE.flatMap((c) => c.pieces);

/** Every numeric token inside each `d="..."` attribute of an SVG string. */
function pathNumbers(svg: string): number[] {
    const nums: number[] = [];
    const dAttr = /\sd="([^"]*)"/g;
    let m: RegExpExecArray | null;
    while ((m = dAttr.exec(svg))) {
        const tokens = m[1].match(/-?\d+(?:\.\d+)?/g) ?? [];
        for (const t of tokens) nums.push(Number(t));
    }
    return nums;
}

/** Absolute M/L anchor coordinate pairs across each `d="..."`. */
function absoluteAnchors(svg: string): Array<[number, number]> {
    const pts: Array<[number, number]> = [];
    const dAttr = /\sd="([^"]*)"/g;
    let m: RegExpExecArray | null;
    while ((m = dAttr.exec(svg))) {
        const cmd = /[ML]\s*(-?\d+(?:\.\d+)?)[ ,]+(-?\d+(?:\.\d+)?)/g;
        let c: RegExpExecArray | null;
        while ((c = cmd.exec(m[1]))) pts.push([Number(c[1]), Number(c[2])]);
    }
    return pts;
}

describe('built-in palette library', () => {
    it('has the expected categories, each non-empty', () => {
        expect(BUILTIN_PALETTE.length).toBeGreaterThanOrEqual(12);
        for (const cat of BUILTIN_PALETTE) {
            expect(cat.id, cat.label).toBeTruthy();
            expect(cat.label).toBeTruthy();
            expect(cat.pieces.length, `${cat.label} should have pieces`).toBeGreaterThanOrEqual(2);
        }
    });

    it('includes the Circles "open semicircle" arcs (feedback #2/#3) and a Components lane', () => {
        const circles = BUILTIN_PALETTE.find((c) => c.id === 'circles')!;
        const names = circles.pieces.map((p) => p.name.toLowerCase());
        expect(names.some((n) => n.includes('half arc'))).toBe(true);
        expect(names.some((n) => n.includes('quarter arc'))).toBe(true);
        const components = BUILTIN_PALETTE.find((c) => c.id === 'components')!;
        expect(components.pieces.length).toBeGreaterThanOrEqual(10);
        // Positional radicals carry a defaultBox so they drop into place.
        expect(components.pieces.every((p) => !!p.defaultBox)).toBe(true);
    });

    it('every piece id is unique', () => {
        const ids = allPieces.map((p) => p.id);
        expect(new Set(ids).size).toBe(ids.length);
    });

    it('every piece is a well-formed 300-space glyph SVG with content', () => {
        for (const p of allPieces) {
            expect(p.id, p.name).toBeTruthy();
            expect(p.name).toBeTruthy();
            expect(p.svg, p.name).toContain('viewBox="0 0 300 300"');
            expect(p.svg, p.name).toMatch(/<path\b/);
            expect(p.svg, p.name).toMatch(/\sd="/);
            // currentColor ink (stroke or fill), never a hardcoded colour.
            expect(p.svg, p.name).toContain('currentColor');
            expect(/#[0-9a-fA-F]{3,6}/.test(p.svg), p.name).toBe(false);
        }
    });

    it('keeps every drawn coordinate inside the canvas', () => {
        for (const p of allPieces) {
            const nums = pathNumbers(p.svg);
            expect(nums.length, p.name).toBeGreaterThan(0);
            // Gross-error net: a stray absolute coord well past the canvas (e.g.
            // 400) is caught; relative deltas may legitimately reach ±diameter.
            for (const n of nums) {
                expect(Number.isFinite(n), `${p.name}: ${n}`).toBe(true);
                expect(n, `${p.name}: ${n}`).toBeGreaterThanOrEqual(-130);
                expect(n, `${p.name}: ${n}`).toBeLessThanOrEqual(300);
            }
            // Absolute anchors must sit strictly inside the 0–300 canvas.
            const anchors = absoluteAnchors(p.svg);
            expect(anchors.length, `${p.name} has no absolute anchor`).toBeGreaterThan(0);
            for (const [x, y] of anchors) {
                expect(x, `${p.name} x`).toBeGreaterThanOrEqual(0);
                expect(x, `${p.name} x`).toBeLessThanOrEqual(300);
                expect(y, `${p.name} y`).toBeGreaterThanOrEqual(0);
                expect(y, `${p.name} y`).toBeLessThanOrEqual(300);
            }
        }
    });

    it('defaultBoxes (where present) are inside the canvas', () => {
        for (const p of allPieces) {
            if (!p.defaultBox) continue;
            const { x, y, w, h } = p.defaultBox;
            expect(x, p.name).toBeGreaterThanOrEqual(0);
            expect(y, p.name).toBeGreaterThanOrEqual(0);
            expect(x + w, p.name).toBeLessThanOrEqual(300);
            expect(y + h, p.name).toBeLessThanOrEqual(300);
        }
    });
});
