/**
 * @fileoverview SmartForm — readOnly + Style-Preset type definitions.
 *
 * Two layers:
 *
 *   1. `slots`   — field-type → component registry (e.g. text → a text input).
 *                   Each component handles BOTH editable and read-only states
 *                   internally via the `readOnly` prop.
 *   2. `theme`    — CSS custom properties + arbitrary constants applied to the
 *                   form root, so different presets can paint the same
 *                   components in different colors / sizes / radii / etc.
 *
 * Plain forms are a SEPARATE concern, built ad-hoc with `useSmartForm`.
 * The slot abstraction here is for inline-editable surfaces.
 */

import type { StylePreset, StylePresetOverrides } from '@vendor/style-switcher';
import type { registerFieldReturnType } from './smartForm.types';

// ============================================================================
// FIELD VARIANT PROPS
// ============================================================================

/**
 * Props every field component receives when rendered through `<SmartFormField>`.
 *
 * The same component renders editable AND read-only states — `readOnly`
 * locks editing and triggers component-internal styling adjustments
 * (no hover border, no focus ring, no pen icon, etc.).
 */
export interface FieldVariantProps {
    /** Hookup props from `registerField` — ref, name, event handlers, validation HTML attrs. */
    registerSmartFieldProps: registerFieldReturnType['registerSmartFieldProps'];
    /** Field state — validation, isEmpty, isTouched, notification, display. */
    fieldState: registerFieldReturnType['fieldState'];
    /**
     * Field utilities — validator function, validation options, reset
     * handler. Spread by `<SmartFormField>` from `{...field}` along with
     * `registerSmartFieldProps` and `fieldState`. Optional in this
     * interface so consumers building custom slot components can ignore
     * it; required at the call site when forwarding to a smart-form
     * input that itself extends `registerFieldReturnType` (e.g.
     * LabelShiftTextInput).
     */
    utils?: registerFieldReturnType['utils'];
    /** When true, lock editing and render the read-only visual treatment. */
    readOnly?: boolean;
    /** Semantic element to render as. Components may honor or ignore this. */
    as?: 'span' | 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6' | 'p' | 'div';
    /** Placeholder when the value is empty. */
    placeholder?: string;
    /** Human-readable label (used by some components for accessibility / floating labels). */
    displayName?: string;
    className?: string;
}

// ============================================================================
// FIELD TYPE NAMES
// ============================================================================

/**
 * Field type names that ship with `smart-form` (today: none — apps register
 * their own). Listed here as documentation + IDE autocomplete via
 * {@link SmartFormFieldType}.
 *
 * When the package starts shipping built-in field types in `defaultPreset`,
 * add their names here. App-specific types stay outside this constant.
 */
export const KNOWN_SMART_FORM_FIELD_TYPES: readonly string[] = [
    // 'text',
    // 'boolean',
    // 'select',
    // 'date',
    // ...add as the package ships built-ins
] as const;

type KnownFieldType = typeof KNOWN_SMART_FORM_FIELD_TYPES[number];

/**
 * Field type name passed to `<SmartFormField type="...">`.
 *
 * Uses the "extensible string union" pattern (`Known | string & {}`) so:
 *  - IDE autocompletes the known set when typing
 *  - any string is still accepted at compile time (apps register their own types)
 *
 * Mismatches between this type and `preset.slots[type]` are caught at runtime
 * (slot logs a warning + renders a fallback `<input>`).
 */
export type SmartFormFieldType = KnownFieldType | (string & {});

// ============================================================================
// CSS VAR KEYS — typed with extensible union for autocomplete
// ============================================================================

/**
 * The set of CSS custom-property keys SmartForm components understand by
 * convention. Components inside the package read these via
 * `var(--smart-form-color-*, var(--app-fallback))` so unset slots fall through
 * to global tokens.
 *
 * Apps are free to define additional `--smart-form-*` (or any `--*`) vars
 * via `theme.cssVars` — `SmartFormCssVarKey` is the extensible-union type
 * (`KnownKey | string & {}`) so IDE autocomplete shows the canonical set
 * but arbitrary strings are still accepted.
 */
export const KNOWN_SMART_FORM_CSS_VARS = [
    // ── Colors ───────────────────────────────────────────────────────────
    '--smart-form-color-primary',
    '--smart-form-color-secondary',
    '--smart-form-color-text',
    '--smart-form-color-text-muted',
    '--smart-form-color-bg',
    '--smart-form-color-bg-muted',
    '--smart-form-color-border',
    '--smart-form-color-error',
    '--smart-form-color-success',
    '--smart-form-color-warning',
    '--smart-form-color-info',
    // ── Geometry ─────────────────────────────────────────────────────────
    '--smart-form-radius',
    '--smart-form-spacing-sm',
    '--smart-form-spacing-md',
    '--smart-form-spacing-lg',
] as const;

type KnownCssVar = typeof KNOWN_SMART_FORM_CSS_VARS[number];

/**
 * CSS var key for `theme.cssVars`. Extensible union — known keys
 * autocomplete; arbitrary `--*` keys still accepted.
 */
export type SmartFormCssVarKey = KnownCssVar | (string & {});

/**
 * Typed helper for authoring `theme.cssVars`. Wrap your literal to get
 * IDE autocomplete on the known keys without losing the ability to ship
 * custom vars.
 *
 * @example
 * ```ts
 * theme: {
 *     cssVars: smartFormCssVars({
 *         '--smart-form-color-primary': '#222',  // ← autocompletes
 *         '--smart-form-color-text': '#111',     // ← autocompletes
 *         '--my-app-accent': '#3aff8a',          // ← also accepted
 *     }),
 * }
 * ```
 */
export function smartFormCssVars<
    T extends Partial<Record<KnownCssVar, string>> & Record<string, string>,
>(vars: T): T {
    return vars;
}

// ============================================================================
// THEME TOKENS — CSS variables and arbitrary constants
// ============================================================================

/**
 * Theme tokens carried by a style preset. Apps inject these to recolor /
 * resize / re-skin the same components without writing custom SCSS.
 *
 * Two slots:
 *
 *   - `cssVars`   — CSS custom properties, written onto the form root via
 *                   inline style. Component SCSS reads `var(--smart-form-...)`.
 *                   Keys MUST start with `--`. Use {@link smartFormCssVars}
 *                   for autocomplete on the canonical set.
 *   - `constants` — Arbitrary JS/TS values components can read at runtime
 *                   via `useSmartFormContext().stylePreset.theme?.constants`.
 *                   Use for things that don't fit CSS:
 *                     - default page sizes / pagination chunks
 *                     - animation durations in milliseconds
 *                     - feature flags ("compact mode", "show pen icon", ...)
 *                     - app-specific behavior toggles
 *                   Reach for `constants` sparingly — prefer CSS vars for
 *                   anything visual, props for anything per-field.
 *
 * Both slots are optional. Presets that ship neither are valid.
 *
 * **Convention**: namespace CSS var keys with `--smart-form-*` to avoid
 * leaking into page-wide styles. Components fall back to global tokens with
 * `var(--smart-form-color-primary, var(--text-primary, #000))`.
 */
export interface SmartFormThemeTokens {
    cssVars?: Readonly<Partial<Record<SmartFormCssVarKey, string>>>;
    constants?: Readonly<Record<string, unknown>>;
}

// ============================================================================
// STYLE PRESET
// ============================================================================

/**
 * A complete style preset for smart-form — registry mapping field-type
 * strings to a single component per type, plus optional theme tokens.
 *
 * Structurally an extension of the generic `StylePreset` from `style-switcher`
 * with `theme` narrowed to `SmartFormThemeTokens` so authoring an inline
 * preset literal gets IDE autocomplete on `--smart-form-*` keys.
 *
 * MUST be `interface … extends`, not `type … = StylePreset`. A bare type
 * alias would resolve `theme` to the generic `StyleThemeTokens` (cssVars
 * widened to `Record<string, string>`) and the autocomplete would be lost.
 *
 * Apps export their own presets and pass them via
 * `<SmartForm stylePreset={preset}>` or via `<StyleSwitcher base={preset}>`.
 *
 * **Every constant in a preset is overridable** via `createStylePreset(base, overrides)`
 * — pass overrides for any subset of `name`, `slots`, `theme.cssVars`, or
 * `theme.constants`.
 *
 * @example
 * ```ts
 * import {
 *     createStylePreset,
 *     defaultPreset,
 *     smartFormCssVars,
 * } from '@vendor/smart-form/smartForm';
 *
 * export const cyberpunkPreset = createStylePreset(defaultPreset, {
 *     name: 'cyberpunk',
 *     slots: { text: TerminalTextField },
 *     theme: {
 *         cssVars: smartFormCssVars({
 *             '--smart-form-color-primary': '#3aff8a',
 *             '--smart-form-color-bg': '#1a1a2e',
 *         }),
 *     },
 * });
 * ```
 */
export interface SmartFormStylePreset extends StylePreset {
    /** Optional theme tokens — narrowed to {@link SmartFormThemeTokens} for autocomplete. */
    readonly theme?: SmartFormThemeTokens;
}

/**
 * Re-export under the smart-form name so the existing barrel re-export at
 * `smartForm/index.ts` keeps working unchanged.
 */
export type SmartFormPresetOverrides = StylePresetOverrides;
