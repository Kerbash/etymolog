/**
 * @fileoverview Renderer slot resolver. First plugin per slot wins;
 * subsequent collisions log a dev warning and are skipped.
 *
 * The resolved renderer set is consumed by the smart-form runtime
 * (e.g. `glowElement` consults the `attention` slot before falling
 * back to the built-in box-shadow glow).
 */

import type {
    PluginInstance,
    AttentionRenderer,
    NotificationBoardRenderer,
    ProgressIndicatorRenderer,
    SectionMarkerRenderer,
    CompletionStatusRenderer,
} from "./types";
import type { PluginRegistry } from "./registry";

// ============================================================================
// RESOLVED SLOTS
// ============================================================================

/**
 * The fully-resolved renderer set after first-wins resolution. Any
 * field may be `null` if no plugin provided one — consumers fall back
 * to the built-in renderer in that case.
 */
export interface ResolvedRenderers {
    attention: AttentionRenderer | null;
    notificationBoard: NotificationBoardRenderer | null;
    progressIndicator: ProgressIndicatorRenderer | null;
    sectionMarker: SectionMarkerRenderer | null;
    completionStatus: CompletionStatusRenderer | null;
}

/**
 * Resolve renderer slots from the plugin registry. **Last plugin
 * wins** — later registrations override earlier ones. This matches
 * common conflict-resolution intuition for layered systems: a
 * user-installed plugin (which always comes after smart-form's
 * built-ins / defaults in the install order) gets to take over the
 * slot rather than being silently shadowed.
 *
 * Collisions log a dev warning so authors know they replaced
 * something, and so accidental double-providers (typo'd two plugins
 * to provide `attention`) surface in development.
 */
export function resolveRendererSlots(registry: PluginRegistry): ResolvedRenderers {
    const resolved: ResolvedRenderers = {
        attention: null,
        notificationBoard: null,
        progressIndicator: null,
        sectionMarker: null,
        completionStatus: null,
    };

    // Track which plugin currently owns each slot — for the warning
    // when a later plugin overrides.
    const owners: Partial<Record<keyof ResolvedRenderers, string>> = {};

    for (const p of registry.plugins) {
        const renderers = p.instance.renderers;
        if (!renderers) continue;

        for (const slotName of Object.keys(resolved) as (keyof ResolvedRenderers)[]) {
            const renderer = renderers[slotName] as ResolvedRenderers[typeof slotName] | undefined;
            if (!renderer) continue;

            if (resolved[slotName] !== null && process.env.NODE_ENV !== "production") {
                console.warn(
                    `[smart-form:slots] Slot "${slotName}" was provided by plugin "${owners[slotName]}"; plugin "${p.name}" overrides it (last-wins).`,
                );
            }

            // Last-wins: assign and update owner.
            (resolved[slotName] as ResolvedRenderers[typeof slotName]) = renderer;
            owners[slotName] = p.name;
        }
    }

    return resolved;
}

/**
 * Convenience: are any renderer slots filled? Lets the runtime skip
 * coordination logic when nobody's overriding visuals.
 */
export function hasAnyRenderer(slots: ResolvedRenderers): boolean {
    return Object.values(slots).some((v) => v !== null);
}

// Re-export type for callers
export type {
    AttentionRenderer,
    NotificationBoardRenderer,
    ProgressIndicatorRenderer,
    SectionMarkerRenderer,
    CompletionStatusRenderer,
};

// `PluginInstance` import only used for type discovery within this file
// (the renderers field shape comes from there). Re-import is harmless.
export type { PluginInstance };
