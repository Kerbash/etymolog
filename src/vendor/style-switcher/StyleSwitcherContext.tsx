"use client";

/**
 * @fileoverview StyleSwitcher context — provides the resolved style preset
 * to nested consumers without prop-drilling.
 *
 * Client-only. The consuming component must be a Client Component — Server
 * Components can render a `<StyleSwitcher>` wrapper, but anything inside
 * that wants to *read* the preset via `useStyleSwitcherPreset` (or
 * `useSlot`) must be a client.
 */

import { createContext, useContext } from 'react';
import type { StylePreset } from './types';

const StyleSwitcherContext = createContext<StylePreset | null>(null);

export const StyleSwitcherProvider = StyleSwitcherContext.Provider;

/** Returns the closest StyleSwitcher's resolved preset, or null when none mounted. */
export function useStyleSwitcherPreset(): StylePreset | null {
    return useContext(StyleSwitcherContext);
}
