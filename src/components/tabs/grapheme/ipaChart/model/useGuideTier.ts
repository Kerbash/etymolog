/**
 * Resolves a flavour tier (core / extra / avoid) for any sound the chart draws,
 * matching the picker's "paint the tier onto the key" behaviour.
 *
 * The guide map is keyed by `describePhoneme(sound).base`, so a chart `t͡ʃ`, a
 * user's `tʃ` and a preset's `tʃ` all resolve to the same tier, and `pʰ` resolves
 * to `p`'s tier — the same identity rule the generator uses everywhere.
 *
 * @module ipaChart/model/useGuideTier
 */

import { useCallback } from 'react';

import { describePhoneme } from '../../../../../generator';
import type { GuideMap, GuideTier } from '../../../../../generator';

/** Badge glyph for each tier. Its meaning is spelled out in the FlavourBar. */
export const TIER_ICON: Record<GuideTier, string> = {
    core: '★', // ★
    flavour: '◇', // ◇
    avoid: '✕', // ✕
};

export interface GuideTierLookup {
    tierFor(ipa: string): GuideTier | null;
}

export function useGuideTier(guide: GuideMap | null | undefined): GuideTierLookup {
    const tierFor = useCallback(
        (ipa: string): GuideTier | null => {
            if (!guide) return null;
            const base = describePhoneme(ipa)?.base ?? ipa;
            return guide.get(base) ?? null;
        },
        [guide],
    );

    return { tierFor };
}
