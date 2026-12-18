/**
 * A listed vowel pair (or `‿`-joined vowels) is offered WHOLE to one box first;
 * when no template takes it that way, a template may SPLIT it, one sign per
 * box (`matchExact`). Owner, 2026-12-17: "can we do a CVV … or even like VV?"
 */
import { describe, expect, it } from 'vitest';

import { segmentEntries } from '../segment';
import type { BlockRole } from '../types';
import { fakeGrapheme, gEntry, indexOf, ipaEntry, roles, scheme, template } from './fixtures';

const index = indexOf(fakeGrapheme(15, 'n'), fakeGrapheme(12, 'l'), fakeGrapheme(1, 'a'), fakeGrapheme(5, 'u'), fakeGrapheme(2, 't'));
const [N, L, A, U, T] = [15, 12, 1, 5, 2];
const word = (...ids: (number | string)[]) =>
    ids.map((id, position) => (typeof id === 'number' ? gEntry(id, position) : ipaEntry(id, position)));

const V2: BlockRole = { id: 'V2', label: 'Second vowel', matcher: { kind: 'class', letter: 'V' } };
const ROLES = [roles.C1, roles.V, V2, roles.C2];
const C = template('C', ['C1']);
const CV = template('CV', ['C1', 'V']);
const CVV = template('CVV', ['C1', 'V', 'V2']);
const VV = template('VV', ['V', 'V2']);
const bySyllable = (templates: Parameters<typeof scheme>[1], diphthongs?: string[]) => ({
    ...scheme(ROLES, templates),
    split: diphthongs ? { mode: 'syllables' as const, diphthongs } : { mode: 'syllables' as const },
});

describe('a listed vowel pair split across two vowel boxes', () => {
    it('CVV: tau → one block, a in V and u in V2', () => {
        expect(segmentEntries(word(T, A, U), bySyllable([CVV], ['au']), index)).toEqual([
            { kind: 'block', templateId: 'CVV', entryIndices: [0, 1, 2] },
        ]);
    });

    it('VV: au on its own → one block', () => {
        expect(segmentEntries(word(A, U), bySyllable([VV], ['au']), index)).toEqual([
            { kind: 'block', templateId: 'VV', entryIndices: [0, 1] },
        ]);
    });

    it('nlau with C, CVV → n + lau, every sign in a box', () => {
        expect(segmentEntries(word(N, L, A, U), bySyllable([C, CVV], ['au']), index)).toEqual([
            { kind: 'block', templateId: 'C', entryIndices: [0] },
            { kind: 'block', templateId: 'CVV', entryIndices: [1, 2, 3] },
        ]);
    });

    it('list order decides between CVV and CV: CVV first → split, CV first → shared box', () => {
        expect(segmentEntries(word(T, A, U), bySyllable([CVV, CV], ['au']), index)[0]).toMatchObject({ templateId: 'CVV' });
        expect(segmentEntries(word(T, A, U), bySyllable([CV, CVV], ['au']), index)).toEqual([
            { kind: 'block', templateId: 'CV', entryIndices: [0, 1, 2], roleIds: ['C1', 'V', 'V'] },
        ]);
    });

    it('vowels joined with ‿ split the same way: a‿u → VV', () => {
        expect(segmentEntries(word(A, '‿', U), bySyllable([VV]), index)).toEqual([
            { kind: 'block', templateId: 'VV', entryIndices: [0, 2] },
        ]);
    });

    it('an unlisted pair is still two syllables: t a u with CVV → ta can not fill CVV, nothing splits', () => {
        expect(segmentEntries(word(T, A, U), bySyllable([CVV, CV]), index)).toEqual([
            { kind: 'block', templateId: 'CV', entryIndices: [0, 1] },
            { kind: 'single', entryIndices: [2] },
        ]);
    });

    it('a split still needs every box to accept its sign: C V C2 never takes a·u', () => {
        const CVC = template('CVC', ['C1', 'V', 'C2']);
        expect(segmentEntries(word(T, A, U), bySyllable([CVC], ['au']), index)).toEqual([
            { kind: 'single', entryIndices: [0], consonant: true },
            { kind: 'single', entryIndices: [1] },
            { kind: 'single', entryIndices: [2] },
        ]);
    });
});
