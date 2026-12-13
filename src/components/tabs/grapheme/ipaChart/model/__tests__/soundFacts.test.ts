// @vitest-environment happy-dom
import { describe, it, expect } from 'vitest';

import {
    friendlyTitle,
    technicalName,
    plainExplanation,
    classifyForLetters,
} from '../soundFacts';

describe('soundFacts', () => {
    describe('friendlyTitle', () => {
        it('turns a sound-alike into "X as in Y"', () => {
            expect(friendlyTitle('ʃ')).toBe('“sh” as in ship');
        });

        it('keeps a quoted example word in the sentence', () => {
            // ɾ → "the tt in American 'butter'"
            expect(friendlyTitle('ɾ')).toBe("“tt” as in American 'butter'");
        });

        it('keeps a phrase hint whole instead of quoting it', () => {
            expect(friendlyTitle('ʔ')).toBe('The catch in uh-oh');
            expect(friendlyTitle('ç')).toBe("German ch in 'ich'");
        });

        it('falls back to "A sound of your own" for an unknown string', () => {
            expect(friendlyTitle('xyz')).toBe('A sound of your own');
        });

        it('gives a non-empty, sentence-cased title for a multi-sound key', () => {
            const title = friendlyTitle('ka');
            expect(title.length).toBeGreaterThan(0);
            expect(title[0]).toBe(title[0].toUpperCase());
        });
    });

    describe('technicalName', () => {
        it('uses the chart name', () => {
            expect(technicalName('ʃ')).toBe('voiceless postalveolar fricative');
        });

        it('is non-empty for a sound the chart does not index', () => {
            expect(technicalName('ka').length).toBeGreaterThan(0);
            expect(technicalName('pʰ')).toContain('aspirated');
        });
    });

    describe('plainExplanation', () => {
        it('describes a consonant by place, manner and voicing', () => {
            expect(plainExplanation('ʃ')).toBe('Behind ridge · a hiss · no voice');
        });

        it('describes a vowel by height, backness and rounding', () => {
            const line = plainExplanation('i');
            expect(line).not.toBeNull();
            expect(line!.startsWith('Mouth almost closed')).toBe(true);
            expect(line).toContain('lips relaxed');
        });

        it('returns null for a key with no plain chart coordinates', () => {
            expect(plainExplanation('t͡ʃ')).toBeNull();
            expect(plainExplanation('ka')).toBeNull();
        });
    });

    describe('classifyForLetters', () => {
        it.each([
            ['p', 'consonant'],
            ['t͡ʃ', 'consonant'],
            ['tʃ', 'consonant'],
            ['pʰ', 'consonant'],
            ['ʔ', 'consonant'],
            ['a', 'vowel'],
            ['ɚ', 'vowel'],
            ['ka', 'other'],
        ] as const)('classifies %s as %s', (ipa, expected) => {
            expect(classifyForLetters(ipa)).toBe(expected);
        });
    });
});
