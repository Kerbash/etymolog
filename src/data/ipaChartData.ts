/**
 * IPA Chart Data Definitions
 *
 * Comprehensive IPA (International Phonetic Alphabet) chart data
 * organized for rendering consonant tables and vowel trapezoids.
 *
 * MOVED (Phase 1, IPA picker rebuild): the definitions now live in
 * `src/vendor/cyber-components/interactable/ipaPicker/data/ipaChart` so the shared IPA
 * picker can read the same chart. This module is a thin re-export shim kept so
 * every existing app importer (`src/data/ipaChartData`) keeps working unchanged.
 * Add new chart data in the package file, not here.
 *
 * @module data/ipaChartData
 */

export * from '@vendor/cyber-components/interactable/ipaPicker/data/ipaChart';
export { default } from '@vendor/cyber-components/interactable/ipaPicker/data/ipaChart';
