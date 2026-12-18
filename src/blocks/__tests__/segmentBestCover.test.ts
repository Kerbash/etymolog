/**
 * A syllable no template covers whole is cut into the pieces that leave the
 * fewest signs outside a block, then use the fewest blocks (`segmentBestCover`).
 *
 * Owner report 2026-12-17: in a real conlang (templates in the order C, CV, CVC,
 * VC; split by syllable) the word /nlau/ came out as four loose signs. The
 * syllables were right (`nla · u`), but no template covers `nla`, and the old
 * fallback read it in TEMPLATE order: the lone-consonant template `C`, listed
 * first, took `n`, then `l`, and left `a` alone. `n` + `la` draws every sign.
 */
import { describe, expect, it } from 'vitest';

import { segmentEntries } from '../segment';
import { fakeGrapheme, gEntry, indexOf, roles, scheme, template } from './fixtures';

const index = indexOf(
    fakeGrapheme(15, 'n'),
    fakeGrapheme(12, "l", { category: "logogram" }), // a logogram category, read as /l/
    fakeGrapheme(1, 'a'),
    fakeGrapheme(5, 'u'),
    fakeGrapheme(2, 't'),
    fakeGrapheme(3, 'k'),
);
const [N, L, A, U, T, K] = [15, 12, 1, 5, 2, 3];
const word = (...ids: number[]) => ids.map((id, position) => gEntry(id, position));

// The owner's templates, in the owner's order.
const C = template('C', ['C1']);
const CV = template('CV', ['C1', 'V']);
const CVC = template('CVC', ['C1', 'V', 'C2']);
const VC = template('VC', ['V', 'C2']);
const owner = (diphthongs?: string[]) => ({
    ...scheme([roles.C1, roles.V, roles.C2], [C, CV, CVC, VC]),
    split: diphthongs ? { mode: 'syllables' as const, diphthongs } : { mode: 'syllables' as const },
});

describe('segmentBestCover — an uncovered syllable', () => {
    it('nlau → n + la, then u alone (no template takes a lone vowel)', () => {
        expect(segmentEntries(word(N, L, A, U), owner(), index)).toEqual([
            { kind: 'block', templateId: 'C', entryIndices: [0] },
            { kind: 'block', templateId: 'CV', entryIndices: [1, 2] },
            { kind: 'single', entryIndices: [3] },
        ]);
    });

    it('with `au` said as one vowel: nlau → n + lau (both vowels share the V slot)', () => {
        expect(segmentEntries(word(N, L, A, U), owner(['au']), index)).toEqual([
            { kind: 'block', templateId: 'C', entryIndices: [0] },
            { kind: 'block', templateId: 'CV', entryIndices: [1, 2, 3], roleIds: ['C1', 'V', 'V'] },
        ]);
    });

    it('a CCVC syllable with no CCVC template → C + CVC', () => {
        expect(segmentEntries(word(N, L, A, T), owner(), index)).toEqual([
            { kind: 'block', templateId: 'C', entryIndices: [0] },
            { kind: 'block', templateId: 'CVC', entryIndices: [1, 2, 3] },
        ]);
    });

    it('fewer loose signs beats fewer blocks: without a C template, nla → n alone + la', () => {
        const s = { ...scheme([roles.C1, roles.V, roles.C2], [CV, CVC]), split: { mode: 'syllables' as const } };
        expect(segmentEntries(word(N, L, A), s, index)).toEqual([
            { kind: 'single', entryIndices: [0], consonant: true },
            { kind: 'block', templateId: 'CV', entryIndices: [1, 2] },
        ]);
    });

    it('a covered syllable is untouched: ta stays one CV block, even with C listed first', () => {
        expect(segmentEntries(word(T, A), owner(), index)).toEqual([{ kind: 'block', templateId: 'CV', entryIndices: [0, 1] }]);
    });

    it('never cuts inside a diphthong: k + tau with `au`, never kta + u', () => {
        const s = { ...scheme([roles.C1, roles.V, roles.C2], [C, CV]), split: { mode: 'syllables' as const, diphthongs: ['au'] } };
        const segments = segmentEntries(word(K, T, A, U), s, index);
        expect(segments).toEqual([
            { kind: 'block', templateId: 'C', entryIndices: [0] },
            { kind: 'block', templateId: 'CV', entryIndices: [1, 2, 3], roleIds: ['C1', 'V', 'V'] },
        ]);
    });

    it('template order mode is unchanged (still greedy, first template wins)', () => {
        const s = { ...scheme([roles.C1, roles.V, roles.C2], [C, CV, CVC, VC]), split: { mode: 'templates' as const } };
        expect(segmentEntries(word(N, L, A), s, index)).toEqual([
            { kind: 'block', templateId: 'C', entryIndices: [0] },
            { kind: 'block', templateId: 'C', entryIndices: [1] },
            { kind: 'single', entryIndices: [2] },
        ]);
    });
});
