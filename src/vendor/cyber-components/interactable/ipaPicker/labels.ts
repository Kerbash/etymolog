/**
 * Maps from the chart data keys (place / manner / vowel-height / vowel-backness)
 * to the friendly plain-word translation keys in {@link defaultTranslationMap}.
 *
 * Kept in a plain `.ts` module (no component export) so a browse consumer can
 * import the maps without pulling a component in, and so etymolog's
 * `react-refresh/only-export-components` rule is never tripped. `PLACE_SUB_KEY`
 * lived in `ConsonantChart.tsx` originally; it moved here when the manner /
 * height / backness subtitle maps were added for the `plainFirst` browse mode.
 *
 * @module cyber-components/interactable/ipaPicker/labels
 */

import type { IpaPickerTranslationKey } from './types';

/** Place-of-articulation key → friendly subtitle translation key ("lips"). */
export const PLACE_SUB_KEY: Record<string, IpaPickerTranslationKey> = {
    bilabial: 'placeSub_bilabial',
    labiodental: 'placeSub_labiodental',
    dental: 'placeSub_dental',
    alveolar: 'placeSub_alveolar',
    postalveolar: 'placeSub_postalveolar',
    retroflex: 'placeSub_retroflex',
    palatal: 'placeSub_palatal',
    velar: 'placeSub_velar',
    uvular: 'placeSub_uvular',
    pharyngeal: 'placeSub_pharyngeal',
    glottal: 'placeSub_glottal',
};

/** Manner-of-articulation key → friendly subtitle translation key ("a hiss"). */
export const MANNER_SUB_KEY: Record<string, IpaPickerTranslationKey> = {
    plosive: 'mannerSub_plosive',
    nasal: 'mannerSub_nasal',
    trill: 'mannerSub_trill',
    tap: 'mannerSub_tap',
    fricative: 'mannerSub_fricative',
    lateral_fricative: 'mannerSub_lateral_fricative',
    approximant: 'mannerSub_approximant',
    lateral_approximant: 'mannerSub_lateral_approximant',
};

/** Vowel-height key → friendly subtitle translation key ("mouth almost closed"). */
export const HEIGHT_SUB_KEY: Record<string, IpaPickerTranslationKey> = {
    close: 'heightSub_close',
    'near-close': 'heightSub_near-close',
    'close-mid': 'heightSub_close-mid',
    mid: 'heightSub_mid',
    'open-mid': 'heightSub_open-mid',
    'near-open': 'heightSub_near-open',
    open: 'heightSub_open',
};

/** Vowel-backness key → friendly subtitle translation key ("tongue forward"). */
export const BACKNESS_SUB_KEY: Record<string, IpaPickerTranslationKey> = {
    front: 'backnessSub_front',
    central: 'backnessSub_central',
    back: 'backnessSub_back',
};
