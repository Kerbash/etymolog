// @vitest-environment happy-dom
import { describe, it, expect } from 'vitest';

import { IPA_SYMBOL_BY_IPA } from '@vendor/cyber-components/interactable/ipaPicker';

import { ENGLISH_CONSONANTS, ENGLISH_VOWELS, exampleWordOf } from '../englishSounds';

describe('englishSounds', () => {
    it('every English consonant and vowel is a real chart symbol with a sound-alike', () => {
        for (const ipa of [...ENGLISH_CONSONANTS, ...ENGLISH_VOWELS]) {
            const symbol = IPA_SYMBOL_BY_IPA.get(ipa);
            expect(symbol, `symbol for ${ipa}`).toBeDefined();
            expect(symbol?.soundsLike, `soundsLike for ${ipa}`).toBeTruthy();
        }
    });

    it('includes the affricates and r-coloured schwa', () => {
        expect(ENGLISH_CONSONANTS).toContain('t͡ʃ');
        expect(ENGLISH_CONSONANTS).toContain('d͡ʒ');
        expect(ENGLISH_VOWELS).toContain('ɚ');
    });

    describe('exampleWordOf', () => {
        it('takes the word after " in "', () => {
            expect(exampleWordOf('sh in ship')).toBe('ship');
            expect(exampleWordOf('g in go')).toBe('go');
            expect(exampleWordOf('ee in see')).toBe('see');
        });

        it('prefers a quoted example word', () => {
            expect(exampleWordOf("the tt in American 'butter'")).toBe('butter');
            expect(exampleWordOf("er in American 'butter'")).toBe('butter');
        });

        it('returns undefined when there is no " in "', () => {
            expect(exampleWordOf('rolled r')).toBeUndefined();
            expect(exampleWordOf(undefined)).toBeUndefined();
            expect(exampleWordOf('')).toBeUndefined();
        });

        it('matches the real sound-alike on an English key', () => {
            const sh = IPA_SYMBOL_BY_IPA.get('ʃ');
            expect(exampleWordOf(sh?.soundsLike)).toBe('ship');
        });
    });
});
