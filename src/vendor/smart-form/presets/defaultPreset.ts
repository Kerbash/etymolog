/**
 * @fileoverview SmartForm default style preset — intentionally empty.
 *
 * Used when `<SmartForm>` is rendered without an explicit `stylePreset`
 * prop and isn't wrapped in a `<StyleSwitcher>`. Apps are expected to ship
 * their own preset and pass it explicitly; this empty fallback exists only
 * so the slot doesn't crash on missing context. When a `<SmartFormField>`
 * resolves against this preset, the slot's fallback chain logs a dev-mode
 * warning and renders a generic `<input>`.
 *
 * To customize: define your own `SmartFormStylePreset` and pass it via
 * `<SmartForm stylePreset={preset}>`.
 */

import type { SmartFormStylePreset } from '../types/smartFormPreset.types';

export const defaultPreset: SmartFormStylePreset = {
    name: 'default',
    slots: {},
    theme: {
        cssVars: {},
    },
};
