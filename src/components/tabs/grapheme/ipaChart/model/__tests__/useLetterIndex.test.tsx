// @vitest-environment happy-dom
import { describe, it, expect, afterEach } from 'vitest';
import { act } from 'react-dom/test-utils';
import { createRoot, type Root } from 'react-dom/client';
import { useEffect } from 'react';

import type { GraphemeComplete } from '../../../../../../db/types';
import { useLetterIndex, type LetterIndex } from '../useLetterIndex';

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

/** A grapheme that counts as a letter (has a glyph). */
const withGlyph = (id: number, name: string): GraphemeComplete =>
    ({ id, name, glyphs: [{} as never] }) as unknown as GraphemeComplete;
/** A grapheme with no glyphs — must NOT count as a letter. */
const noGlyph = (id: number, name: string): GraphemeComplete =>
    ({ id, name, glyphs: [] }) as unknown as GraphemeComplete;

let root: Root | null = null;

afterEach(() => {
    if (root) {
        try {
            act(() => root!.unmount());
        } catch {
            /* already unmounted */
        }
        root = null;
    }
});

function run(map: ReadonlyMap<string, GraphemeComplete>): LetterIndex {
    let captured: LetterIndex | null = null;
    function Probe() {
        const value = useLetterIndex(map);
        useEffect(() => {
            captured = value;
        });
        return null;
    }
    const container = document.createElement('div');
    root = createRoot(container);
    act(() => root!.render(<Probe />));
    return captured!;
}

describe('useLetterIndex', () => {
    it('finds an exact-key letter', () => {
        const index = run(new Map([['l', withGlyph(1, 'el')]]));
        expect(index.letterFor('l')?.name).toBe('el');
    });

    it('falls back to a phoneme-identity match (tʃ letters chart t͡ʃ)', () => {
        const index = run(new Map([['tʃ', withGlyph(1, 'cheth')]]));
        expect(index.letterFor('t͡ʃ')?.name).toBe('cheth');
    });

    it('treats ɡ and g as the same letter', () => {
        const index = run(new Map([['ɡ', withGlyph(1, 'gimel')]]));
        expect(index.letterFor('g')?.name).toBe('gimel');
    });

    it('does NOT match pʰ to a plain p', () => {
        const index = run(new Map([['p', withGlyph(1, 'pe')]]));
        expect(index.letterFor('pʰ')).toBeNull();
    });

    it('lets an exact key beat an identity match', () => {
        const index = run(
            new Map([
                ['tʃ', withGlyph(1, 'from-tie-less')],
                ['t͡ʃ', withGlyph(2, 'from-tie')],
            ]),
        );
        expect(index.letterFor('t͡ʃ')?.name).toBe('from-tie');
        expect(index.letterFor('tʃ')?.name).toBe('from-tie-less');
    });

    it('does not count a grapheme with no glyphs as a letter', () => {
        const index = run(new Map([['l', noGlyph(1, 'el')]]));
        expect(index.letterFor('l')).toBeNull();
        expect(index.groups.consonants).not.toContain('l');
    });

    it('groups letters into consonants / vowels / other', () => {
        const index = run(
            new Map([
                ['p', withGlyph(1, 'pe')],
                ['a', withGlyph(2, 'ah')],
                ['ka', withGlyph(3, 'ka')],
                ['tʃ', withGlyph(4, 'cheth')],
            ]),
        );
        expect(index.groups.consonants).toEqual(expect.arrayContaining(['p', 'tʃ']));
        expect(index.groups.vowels).toEqual(['a']);
        expect(index.groups.other).toEqual(['ka']);
    });

    it('reports count as the map size and starter progress', () => {
        const index = run(
            new Map([
                ['p', withGlyph(1, 'pe')],
                ['t', withGlyph(2, 'te')],
                ['q', withGlyph(3, 'qoph')],
            ]),
        );
        expect(index.count).toBe(3);
        expect(index.starter.done).toEqual(['p', 't']);
        expect(index.starter.todo).toEqual(['k', 'm', 'n', 's', 'l', 'a', 'i', 'u']);
    });
});
