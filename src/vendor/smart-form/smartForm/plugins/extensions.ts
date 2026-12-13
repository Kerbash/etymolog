/**
 * @fileoverview API extension chain runner.
 *
 * Plugins can add new methods to two APIs:
 *   - `extendNavigationApi` → adds methods to the navigation API
 *   - `extendFormApi`       → adds methods to the form API (the
 *                              object returned by `registerForm`)
 *
 * Built-in methods cannot be replaced — only added to. Each plugin
 * sees previous plugins' extensions, so plugins compose.
 *
 * Errors thrown by an extension factory are caught + logged + the
 * extension is skipped.
 */

import type { PluginRegistry } from "./registry";
import type { SmartFormNavigationAPI } from "../navigation";
import type { NavigationApiDeps } from "../navigation/createNavigationApi";

/**
 * Apply every plugin's `extendNavigationApi` to the base API. Returns
 * an extended object that includes all original methods plus any new
 * ones contributed by plugins.
 */
export function applyNavigationExtensions(
    registry: PluginRegistry,
    baseApi: SmartFormNavigationAPI,
    deps: NavigationApiDeps,
): SmartFormNavigationAPI & Record<string, (...args: any[]) => any> {
    let extended: any = baseApi;
    for (const p of registry.plugins) {
        const fn = p.instance.extendNavigationApi;
        if (!fn) continue;
        try {
            const additions = fn(extended, deps);
            if (!additions || typeof additions !== "object") continue;
            // Don't allow plugins to clobber built-in methods.
            const safeAdditions: Record<string, (...args: any[]) => any> = {};
            for (const [methodName, methodFn] of Object.entries(additions)) {
                if (methodName in baseApi) {
                    if (process.env.NODE_ENV !== "production") {
                        console.warn(
                            `[smart-form:extensions] Plugin "${p.name}" tried to override built-in navigation method "${methodName}". Override ignored — use a transform or strategy instead.`,
                        );
                    }
                    continue;
                }
                if (typeof methodFn === "function") {
                    safeAdditions[methodName] = methodFn;
                }
            }
            extended = { ...extended, ...safeAdditions };
        } catch (e) {
            if (process.env.NODE_ENV !== "production") {
                console.error(
                    `[smart-form:extensions] Plugin "${p.name}" extendNavigationApi threw — skipping:`,
                    e,
                );
            }
        }
    }
    return extended;
}

/**
 * Apply every plugin's `extendFormApi` to the base form API. Same
 * rules as `applyNavigationExtensions` — built-ins cannot be replaced;
 * plugins compose by seeing each other's additions.
 */
export function applyFormExtensions(
    registry: PluginRegistry,
    baseApi: Record<string, any>,
): Record<string, any> {
    let extended: Record<string, any> = baseApi;
    for (const p of registry.plugins) {
        const fn = p.instance.extendFormApi;
        if (!fn) continue;
        try {
            const additions = fn(extended);
            if (!additions || typeof additions !== "object") continue;
            const safeAdditions: Record<string, (...args: any[]) => any> = {};
            for (const [methodName, methodFn] of Object.entries(additions)) {
                if (methodName in baseApi) {
                    if (process.env.NODE_ENV !== "production") {
                        console.warn(
                            `[smart-form:extensions] Plugin "${p.name}" tried to override built-in form method "${methodName}". Override ignored.`,
                        );
                    }
                    continue;
                }
                if (typeof methodFn === "function") {
                    safeAdditions[methodName] = methodFn;
                }
            }
            extended = { ...extended, ...safeAdditions };
        } catch (e) {
            if (process.env.NODE_ENV !== "production") {
                console.error(
                    `[smart-form:extensions] Plugin "${p.name}" extendFormApi threw — skipping:`,
                    e,
                );
            }
        }
    }
    return extended;
}
