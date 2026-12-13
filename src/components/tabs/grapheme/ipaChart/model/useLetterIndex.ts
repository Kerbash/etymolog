/**
 * Turns the raw `phonemeMap` (every phoneme string a user typed → the first
 * grapheme that claims it) into the questions the page actually asks: "does this
 * sound have a letter?", "which of my letters are consonants / vowels / other?",
 * and "how far through the starter sounds am I?".
 *
 * The map's KEYS are raw user strings: `tʃ` or `t͡ʃ`, `g` or `ɡ`, `pʰ`, a
 * multi-sound `ka`. Matching therefore tries the exact key first (an exact
 * spelling always wins) and falls back to a phoneme-identity match, so a chart
 * symbol `t͡ʃ` finds a user's `tʃ` letter. A grapheme only counts as "a letter"
 * when it has at least one glyph (a glyph-less grapheme cannot exist today, but
 * the type allows one, and the old chart cell guarded this).
 *
 * @module ipaChart/model/useLetterIndex
 */

import { useMemo } from 'react';

import { IPA_SYMBOLS } from '@vendor/cyber-components/interactable/ipaPicker';

import type { GraphemeComplete } from '../../../../../db/types';
import { phonemeIdentity } from '../../../../../generator';

import { STARTER_SOUNDS } from './starterSounds';
import { classifyForLetters } from './soundFacts';

export interface LetterGroups {
    consonants: string[];
    vowels: string[];
    other: string[];
}

export interface LetterIndex {
    /** The grapheme that letters this sound, exact key first then by identity, or `null`. */
    letterFor(ipa: string): GraphemeComplete | null;
    /** Every raw phoneme key that has a drawn letter, grouped and ordered. */
    groups: LetterGroups;
    /** Sounds in the script (= `phonemeMap.size`, the header fact). */
    count: number;
    /** Starter sounds split into those that have a letter and those that do not. */
    starter: { done: string[]; todo: string[] };
}

/** Chart index position of each symbol, for stable "chart order first" grouping. */
const SYMBOL_ORDER: ReadonlyMap<string, number> = new Map(
    IPA_SYMBOLS.map((symbol, index) => [symbol.ipa, index]),
);

function hasLetter(grapheme: GraphemeComplete | undefined): grapheme is GraphemeComplete {
    return Boolean(grapheme && grapheme.glyphs.length > 0);
}

function orderKeys(keys: string[]): string[] {
    return [...keys].sort((a, b) => {
        const ia = SYMBOL_ORDER.get(a) ?? Number.POSITIVE_INFINITY;
        const ib = SYMBOL_ORDER.get(b) ?? Number.POSITIVE_INFINITY;
        if (ia !== ib) return ia - ib;
        return a.localeCompare(b);
    });
}

export function useLetterIndex(
    phonemeMap: ReadonlyMap<string, GraphemeComplete>,
): LetterIndex {
    return useMemo<LetterIndex>(() => {
        // By-identity index: only real letters, first writer wins.
        const byIdentity = new Map<string, GraphemeComplete>();
        const consonants: string[] = [];
        const vowels: string[] = [];
        const other: string[] = [];

        for (const [key, grapheme] of phonemeMap) {
            if (!hasLetter(grapheme)) continue;
            const identity = phonemeIdentity(key);
            if (!byIdentity.has(identity)) byIdentity.set(identity, grapheme);
            const group = classifyForLetters(key);
            if (group === 'consonant') consonants.push(key);
            else if (group === 'vowel') vowels.push(key);
            else other.push(key);
        }

        const letterFor = (ipa: string): GraphemeComplete | null => {
            const exact = phonemeMap.get(ipa);
            if (hasLetter(exact)) return exact;
            const byId = byIdentity.get(phonemeIdentity(ipa));
            return hasLetter(byId) ? byId : null;
        };

        const done: string[] = [];
        const todo: string[] = [];
        for (const sound of STARTER_SOUNDS) {
            if (letterFor(sound)) done.push(sound);
            else todo.push(sound);
        }

        return {
            letterFor,
            groups: {
                consonants: orderKeys(consonants),
                vowels: orderKeys(vowels),
                other: orderKeys(other),
            },
            count: phonemeMap.size,
            starter: { done, todo },
        };
    }, [phonemeMap]);
}
