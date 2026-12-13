// @vitest-environment happy-dom
import { describe, it, expect } from 'vitest';

import { IPA_SYMBOL_BY_IPA } from '@vendor/cyber-components/interactable/ipaPicker';

import { STARTER_SOUNDS } from '../starterSounds';

describe('starterSounds', () => {
    it('is the ten common starter sounds', () => {
        expect([...STARTER_SOUNDS]).toEqual(['p', 't', 'k', 'm', 'n', 's', 'l', 'a', 'i', 'u']);
    });

    it('every starter sound is a real chart symbol', () => {
        for (const sound of STARTER_SOUNDS) {
            expect(IPA_SYMBOL_BY_IPA.has(sound)).toBe(true);
        }
    });
});
