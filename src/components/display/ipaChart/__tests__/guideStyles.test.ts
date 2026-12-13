/**
 * @fileoverview The guide overlay's SOURCE ratchet.
 *
 * `src/styles/__tests__/tokens.test.ts` already proves that every token the app
 * references exists and that no stylesheet hardcodes a colour. What it cannot
 * see is whether the guide is painted with the RIGHT tokens — three specific
 * pairs, chosen because a tier is a state that stays on the screen (the
 * persistent `good` / `info` / `disabled` family), not feedback about an action.
 * A future edit that reaches for `--status-success` because it is greener would
 * pass every other test in the repo.
 *
 * Two surfaces are watched here:
 *
 *  - the APP stylesheets that still paint tiers directly: the syllabary chart
 *    (row/column headers) and the legend (its swatches). These must use the
 *    persistent status pairs ONLY, with no hardcoded colour and no `var()`
 *    fallback that could smuggle one past the app-wide ratchet.
 *  - the VENDORED key-decoration classes the rebuilt "Sounds & letters" page
 *    now tints its chart keys through (`keyDim` / `keyBadge` in
 *    `cyber-components`'s `ipaPicker.module.scss`). The old per-cell stylesheet
 *    that this ratchet used to read was deleted in the rebuild; the key
 *    decoration replaces it. The package follows its own
 *    house style (etymolog-token-with-cyber-fallback, e.g.
 *    `var(--status-bad, var(--status-error))`), so it is checked against its own
 *    token set rather than the app's fallback-free one.
 *
 * Node environment: this reads the real stylesheets. Vitest replaces
 * `*.module.scss` imports with a class-name proxy, so the only way to see what
 * a stylesheet actually DECLARES is to read the file.
 */

/// <reference types="node" />

import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const DIR = resolve(__dirname, '..');
const read = (file: string) => readFileSync(join(DIR, file), 'utf8');

const SYLLABARY = 'IPASyllabaryChart.module.scss';
const LEGEND = 'guideLegend.module.scss';

/** The app stylesheets that still paint tiers directly. */
const APP_SHEETS = [SYLLABARY, LEGEND];

/**
 * The picker key-decoration stylesheet. The page tints its chart keys through
 * these classes, so this is where the tier "paint" lives after the rebuild.
 */
const PACKAGE_SCSS = resolve(
    __dirname,
    '../../../..',
    'vendor/cyber-components/interactable/ipaPicker/ipaPicker.module.scss',
);
const readPackage = () => readFileSync(PACKAGE_SCSS, 'utf8');

/** The only colour tokens the APP guide rules are allowed to paint with. */
const ALLOWED_GUIDE_TOKENS = [
    '--status-good',
    '--status-good-bg',
    '--status-info',
    '--status-info-bg',
    '--status-disabled',
    '--status-disabled-bg',
];

/**
 * The tokens the PACKAGE key decoration paints the tiers with: a neutral badge
 * (`--text-secondary`) and the persistent-negative "avoid" hue (`--status-bad`,
 * with the cyber-components `--status-error` fallback). `--interactive-base`
 * (the `.keySelected` ring) is deliberately NOT here — it is a selection cue,
 * not a guide colour, which is why the scanned selectors stop at
 * `keyDim`/`keyBadge`.
 */
const ALLOWED_DECORATION_TOKENS = ['--text-secondary', '--status-bad', '--status-error'];

/** The declarations that can carry a colour. */
const COLOUR_PROPERTY = /\b(background|background-color|box-shadow|outline|outline-color|border|border-color|color|fill|stroke)\s*:/;

/** Strip comments — this file's own prose about a banned pattern is not a use of it. */
function stripComments(source: string): string {
    return source.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:])\/\/.*/gm, '$1 ');
}

/**
 * The declarations of every rule whose selector mentions `guide`, `swatch`,
 * `keyDim` or `keyBadge`, flattened. (`swatch` because the legend's key uses
 * the same three tokens under its own names; `keyDim`/`keyBadge` because those
 * are the picker classes the page tints keys through.)
 *
 * A brace-counting slice rather than a real parser: these are nested SCSS
 * blocks a few levels deep, and everything the ratchet asks about is a
 * declaration inside one of them.
 */
function guideBlocks(source: string): string {
    const clean = stripComments(source);
    const out: string[] = [];
    const selector = /[.&][A-Za-z0-9_.&:\-\s,]*(?:guide|swatch|keyDim|keyBadge)[A-Za-z]*[^{}]*\{/g;
    for (const match of clean.matchAll(selector)) {
        let depth = 1;
        let i = match.index! + match[0].length;
        const start = i;
        while (i < clean.length && depth > 0) {
            if (clean[i] === '{') depth += 1;
            else if (clean[i] === '}') depth -= 1;
            i += 1;
        }
        out.push(`${match[0]}${clean.slice(start, i)}`);
    }
    return out.join('\n');
}

/** Collect the var() tokens used in colour-bearing declarations of a block set. */
function colourTokens(blocks: string): string[] {
    const found: string[] = [];
    for (const line of blocks.split('\n')) {
        if (!COLOUR_PROPERTY.test(line)) continue;
        for (const match of line.matchAll(/var\(\s*(--[a-zA-Z0-9-]+)/g)) {
            found.push(match[1]);
        }
    }
    return found;
}

describe('guide overlay — the APP stylesheets', () => {
    it('finds the guide rules at all (an empty scan would pass everything)', () => {
        for (const file of APP_SHEETS) {
            const blocks = guideBlocks(read(file));
            expect(blocks.length, `${file} has no guide rules`).toBeGreaterThan(40);
        }
    });

    it.each(APP_SHEETS)(
        '%s paints the tiers with the three persistent status pairs only',
        (file) => {
            // Only the COLOUR-bearing declarations are checked: a guide rule is
            // free to reach for `--radius-chip` for its corners, and pinning
            // shape tokens here would be a rule about the wrong thing.
            const offences = colourTokens(guideBlocks(read(file)))
                .filter((token) => !ALLOWED_GUIDE_TOKENS.includes(token))
                .map((token) => `${file}: ${token}`);
            expect(offences).toEqual([]);
        },
    );

    it.each(APP_SHEETS)('%s hardcodes no colour in a guide rule', (file) => {
        // Duplicated from the app-wide ratchet on purpose: this is the rule the
        // overlay is most likely to break, and a local failure names the file.
        expect(guideBlocks(read(file))).not.toMatch(/#[0-9a-fA-F]{3,8}\b|\brgba?\s*\(|\bhsla?\s*\(/);
    });

    it.each(APP_SHEETS)('%s passes no fallback to var()', (file) => {
        for (const match of guideBlocks(read(file)).matchAll(/var\(\s*--[a-zA-Z0-9-]+([^)]*)/g)) {
            expect(match[1]).not.toContain(',');
        }
    });

    it.each(APP_SHEETS)('%s never makes --status-good a text colour', (file) => {
        // 2.74:1 on the light page. It is a fill and a ring, never a letter.
        expect(stripComments(read(file))).not.toMatch(/(^|[^-])color\s*:\s*var\(\s*--status-good/);
    });
});

describe('guide overlay — the picker key decoration', () => {
    it('finds the key-decoration rules in the package stylesheet', () => {
        const blocks = guideBlocks(readPackage());
        expect(blocks.length, 'ipaPicker.module.scss has no keyDim/keyBadge rules').toBeGreaterThan(
            40,
        );
    });

    it('tints the tiers with the neutral badge and the persistent-bad hue only', () => {
        const offences = colourTokens(guideBlocks(readPackage()))
            .filter((token) => !ALLOWED_DECORATION_TOKENS.includes(token))
            .map((token) => `ipaPicker.module.scss: ${token}`);
        expect(offences).toEqual([]);
    });

    it('hardcodes no colour in a key-decoration rule', () => {
        expect(guideBlocks(readPackage())).not.toMatch(
            /#[0-9a-fA-F]{3,8}\b|\brgba?\s*\(|\bhsla?\s*\(/,
        );
    });

    it('never buries a letter the user has already drawn', () => {
        // The replacement for the old cell's "lifts the unassigned dimming" and
        // "assigned-avoid stays readable" rules: an "avoid" sound is dimmed
        // (`.keyDim`), but a sound that already HAS a letter is work done, so
        // its dimming is lifted back up — never below 0.6, even when the current
        // flavour would rather it had not been used.
        const clean = stripComments(readPackage());

        const dim = clean.slice(clean.indexOf('.keyDim {'));
        const baseOpacity = Number(dim.match(/opacity:\s*([\d.]+)/)?.[1]);
        expect(baseOpacity, 'avoid keys must actually dim').toBeLessThan(0.6);

        const hasLetter = clean.slice(clean.indexOf('.keyHasLetter.keyDim'));
        const liftedOpacity = Number(hasLetter.match(/opacity:\s*([\d.]+)/)?.[1]);
        expect(liftedOpacity, 'a has-letter key is never below 0.6 opacity').toBeGreaterThanOrEqual(
            0.6,
        );
        expect(liftedOpacity).toBeGreaterThan(baseOpacity);
    });
});
