/**
 * @fileoverview Strategy merger. Combines defaults → plugin strategies
 * → user options into a single resolved `SmartFormStrategy`.
 *
 * Merge semantics:
 *   - Shallow merge per category (navigation/validation/completion/submit)
 *   - Each plugin sees previous plugins' merged result as the new
 *     default; later plugins override earlier ones for conflicting keys
 *   - User-supplied options on `registerForm` always win (most specific)
 *   - Nested objects (e.g. `glowDefaults`) are also shallow-merged
 *
 * The merger never mutates inputs — every step returns a new object.
 */

import type { PluginInstance } from "../types";
import type {
    SmartFormStrategy,
    SmartFormCompletionStrategy,
} from "./types";
import { DEFAULT_STRATEGY } from "./defaults";

/**
 * Shallow-merge one plugin's strategy contribution into a base. Handles
 * the nested `glowDefaults` object so partial overrides (e.g. just
 * `iterations`) don't wipe sibling keys.
 */
function mergeNavigationStrategy(
    base: SmartFormStrategy["navigation"],
    override: NonNullable<PluginInstance["strategy"]>["navigation"],
): SmartFormStrategy["navigation"] {
    if (!override) return base;
    return {
        ...base,
        ...override,
        glowDefaults: {
            ...base.glowDefaults,
            ...(override.glowDefaults ?? {}),
        },
    };
}

function mergeValidationStrategy(
    base: SmartFormStrategy["validation"],
    override: NonNullable<PluginInstance["strategy"]>["validation"],
): SmartFormStrategy["validation"] {
    if (!override) return base;
    return { ...base, ...override };
}

function mergeCompletionStrategy(
    base: SmartFormStrategy["completion"],
    override: NonNullable<PluginInstance["strategy"]>["completion"],
): SmartFormStrategy["completion"] {
    if (!override) return base;
    return { ...base, ...override };
}

function mergeSubmitStrategy(
    base: SmartFormStrategy["submit"],
    override: NonNullable<PluginInstance["strategy"]>["submit"],
): SmartFormStrategy["submit"] {
    if (!override) return base;
    return { ...base, ...override };
}

/**
 * Apply a plugin instance's strategy block onto a base strategy.
 * Returns the merged result — does not mutate the base.
 */
export function applyPluginStrategy(
    base: SmartFormStrategy,
    pluginStrategy: PluginInstance["strategy"] | undefined,
): SmartFormStrategy {
    if (!pluginStrategy) return base;
    return {
        navigation: mergeNavigationStrategy(base.navigation, pluginStrategy.navigation),
        validation: mergeValidationStrategy(base.validation, pluginStrategy.validation),
        completion: mergeCompletionStrategy(base.completion, pluginStrategy.completion),
        submit: mergeSubmitStrategy(base.submit, pluginStrategy.submit),
    };
}

/**
 * Build the fully-merged strategy from default + array of plugin
 * instances + user overrides. Plugin order matters — later plugins
 * win over earlier ones for conflicting keys.
 *
 * `userOverrides` is a partial strategy (typically derived from
 * `registerForm` options like `zoomOnSubmitError`); it's applied last
 * and always wins.
 */
export function mergeStrategies(
    pluginInstances: PluginInstance[],
    userOverrides?: Partial<{
        navigation: Partial<SmartFormStrategy["navigation"]>;
        validation: Partial<SmartFormStrategy["validation"]>;
        completion: Partial<SmartFormCompletionStrategy>;
        submit: Partial<SmartFormStrategy["submit"]>;
    }>,
): SmartFormStrategy {
    let merged: SmartFormStrategy = DEFAULT_STRATEGY;
    for (const inst of pluginInstances) {
        merged = applyPluginStrategy(merged, inst.strategy);
    }
    if (userOverrides) {
        merged = applyPluginStrategy(merged, userOverrides);
    }
    return merged;
}
