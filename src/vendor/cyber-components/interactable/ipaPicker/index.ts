/**
 * IPA picker — public barrel.
 *
 * The pure data + logic core (chart data, the unified symbol index, tiered
 * search, and code-point-safe text edits), plus the presentational `IpaPicker`
 * component, its view-model helpers, hooks and types.
 *
 * @module cyber-components/interactable/ipaPicker
 */

export * from './data/ipaChart';
export * from './data/ipaSymbols';
export * from './search';
export * from './textEdits';

// Component
export { default as IpaPicker, defaultTranslationMap, translationMapKeys } from './ipaPicker';
export * from './types';
export type { KeyModel } from './keyModel';
export { modelForSymbol, modelForRaw } from './keyModel';

// Browse chart parts — the PanelApi seam and the panels / helpers a consumer
// composes outside IpaPicker.
export type { PanelApi, KeyDecoration } from './panelApi';
export { default as ConsonantChart } from './components/ConsonantChart';
export { default as VowelChart } from './components/VowelChart';
export { default as MorePanel } from './components/MorePanel';
export { default as ChartGrid } from './components/ChartGrid';
export { default as KeyButton } from './components/KeyButton';
export { default as DescriptionStrip, type StripState } from './components/DescriptionStrip';
export { default as SectionTabs, type SectionTabItem } from './components/SectionTabs';
export { useRovingGrid } from './hooks/useRovingGrid';
export { useContainerWidth } from './hooks/useContainerWidth';
export { PLACE_SUB_KEY, MANNER_SUB_KEY, HEIGHT_SUB_KEY, BACKNESS_SUB_KEY } from './labels';
