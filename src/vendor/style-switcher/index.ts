/**
 * @fileoverview Public API surface for style-switcher: a tiny context that
 * hands a style preset (slot components + theme tokens) to a subtree.
 */

// Types
export type {
    StylePreset,
    StyleThemeTokens,
    StylePresetOverrides,
} from './types';

// React wrapper + context
export {
    StyleSwitcherProvider,
    useStyleSwitcherPreset,
} from './StyleSwitcherContext';

// Convenience hook for resolving a single slot from the current preset.
