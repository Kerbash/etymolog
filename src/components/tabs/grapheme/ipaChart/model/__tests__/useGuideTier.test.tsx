// @vitest-environment happy-dom
import { describe, it, expect, afterEach } from 'vitest';
import { act } from 'react-dom/test-utils';
import { createRoot, type Root } from 'react-dom/client';
import { useEffect } from 'react';

import { getPreset, guideMapFor } from '../../../../../../generator';
import type { GuideMap } from '../../../../../../generator';
import { useGuideTier, TIER_ICON, type GuideTierLookup } from '../useGuideTier';

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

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

function run(guide: GuideMap | null): GuideTierLookup {
    let captured: GuideTierLookup | null = null;
    function Probe() {
        const value = useGuideTier(guide);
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

const FLOWING_GUIDE = guideMapFor(getPreset('flowing')!);

describe('useGuideTier', () => {
    it('resolves tie-bar and tie-less affricates to the same tier', () => {
        const { tierFor } = run(FLOWING_GUIDE);
        expect(tierFor('tʃ')).toBe(tierFor('t͡ʃ'));
    });

    it('resolves a mark-bearing symbol to its base tier', () => {
        const { tierFor } = run(FLOWING_GUIDE);
        expect(tierFor('pʰ')).toBe(tierFor('p'));
    });

    it('returns null for every sound when there is no guide', () => {
        const { tierFor } = run(null);
        expect(tierFor('p')).toBeNull();
        expect(tierFor('a')).toBeNull();
    });

    it('exposes a badge glyph for each tier', () => {
        expect(TIER_ICON.core).toBe('★');
        expect(TIER_ICON.flavour).toBe('◇');
        expect(TIER_ICON.avoid).toBe('✕');
    });
});
