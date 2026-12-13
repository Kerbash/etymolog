/**
 * IPA Chart Display Components
 *
 * The syllabary chart and the shared flavour-guide pieces (picker, legend,
 * tiers, coverage hook). The browse-page charts that once lived here
 * (combined / consonant / vowel / extra-sounds, and the single chart cell)
 * were removed in the IPA chart rebuild — the "Sounds & letters" page now
 * composes the picker chart parts from `cyber-components` instead (see
 * `components/tabs/grapheme/ipaChart/`).
 *
 * @module display/ipaChart
 */

export { default as IPASyllabaryChart } from './IPASyllabaryChart';

// The flavour guide overlay (Phase 4 of the word generator).
export { default as GuidePicker } from './GuidePicker';
export type { GuidePickerProps } from './GuidePicker';
export { default as GuideLegend } from './GuideLegend';
export type { GuideLegendProps } from './GuideLegend';
export { useGuidePreset } from './useGuidePreset';
export type { GuidePresetState } from './useGuidePreset';
export * from './guideTiers';

export * from './types';
