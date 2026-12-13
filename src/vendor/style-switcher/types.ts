/**
 * @fileoverview Generic style-preset type definitions.
 *
 * `StylePreset` is the data-shape handed to `StyleSwitcherProvider`. It's
 * intentionally generic — no smart-form coupling,
 * no `--smart-form-*` constraint. Apps decide their own slot key conventions
 * and CSS-var namespaces.
 *
 * Smart-form keeps a narrowed wrapper (`SmartFormStylePreset extends StylePreset`)
 * over in `smart-form/types/smartFormPreset.types.ts` so smart-form-side
 * authors get IDE autocomplete on `--smart-form-*` keys.
 */

import type { ComponentType } from 'react';

// ============================================================================
// THEME TOKENS
// ============================================================================

/**
 * Theme tokens carried by a style preset. Two slots:
 *
 *   - `cssVars`   — CSS custom properties applied to the StyleSwitcher
 *                   wrapper element via inline `style`. Every descendant —
 *                   client OR server — sees the tokens via `var(--your-var-name)`.
 *                   Keys must start with `--`. The package is namespace-agnostic;
 *                   apps choose their own convention (e.g. smart-form uses
 *                   `--smart-form-*`).
 *   - `constants` — Arbitrary JS values components can read at runtime via
 *                   `useStyleSwitcherPreset()?.theme?.constants`. Use sparingly —
 *                   prefer CSS vars for anything visual.
 *
 * Both slots are optional.
 */
export interface StyleThemeTokens {
    /**
     * CSS custom properties — values may be `undefined` so smart-form-style
     * narrowed wrappers (e.g. `Partial<Record<KnownKey, string>>`) remain
     * structurally compatible. Inline-style omits keys whose value is
     * undefined, so this does the right thing at runtime.
     */
    readonly cssVars?: Readonly<Record<string, string | undefined>>;
    readonly constants?: Readonly<Record<string, unknown>>;
}

// ============================================================================
// STYLE PRESET
// ============================================================================

/**
 * A style preset — a registry of swappable components keyed by slot name,
 * plus optional theme tokens.
 *
 * Apps build presets as plain objects and pass them to
 * `<StyleSwitcherProvider>` to inject the preset into a subtree.
 *
 * Slots are typed `ComponentType<any>` at the registry level — apps decide
 * their per-slot prop contracts. (Smart-form's `<SmartFormField>` slot
 * dispatches by field type; non-form chrome dispatches by chrome-part name.)
 */
export interface StylePreset {
    /** Preset name — for dev tools / debugging. */
    readonly name: string;
    /** Slot name → component implementation. */
    readonly slots: Readonly<Record<string, ComponentType<any>>>;
    /** Optional theme tokens — see {@link StyleThemeTokens}. */
    readonly theme?: StyleThemeTokens;
}

// ============================================================================
// PRESET OVERRIDES (input to createStylePreset)
// ============================================================================

/**
 * Override semantics applied by `createStylePreset(base, overrides)`:
 *   - `name`             — replaced if present
 *   - `slots`            — shallow-merged: base ∪ overrides (overrides win per key)
 *   - `theme.cssVars`    — shallow-merged
 *   - `theme.constants`  — shallow-merged
 */
export interface StylePresetOverrides {
    name?: string;
    slots?: StylePreset['slots'];
    theme?: {
        cssVars?: Readonly<Record<string, string | undefined>>;
        constants?: Readonly<Record<string, unknown>>;
    };
}
