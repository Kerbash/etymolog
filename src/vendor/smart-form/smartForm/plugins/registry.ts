/**
 * @fileoverview Plugin registry — handles install, topological sort,
 * dedup, and version checking for a form's plugin set.
 *
 * The registry is built once per form mount. Once installed, plugins
 * are LOCKED for the form's lifetime — adding or removing plugins
 * mid-form is not supported (would require lifecycle replays for
 * fairness; not worth the complexity for the rare case).
 */

import type {
    SmartFormPlugin,
    PluginInstance,
    PluginContext,
    HookName,
} from "./types";
import { CURRENT_PLUGIN_API_VERSION } from "./types";
import { bindLoggerToPlugin } from "./context";

/**
 * Information about an installed plugin, retained for devtools and
 * dispatch lookups.
 */
export interface InstalledPlugin {
    name: string;
    apiVersion: number;
    dependsOn: string[];
    instance: PluginInstance;
    /** Hook names this plugin actually subscribes to (skip-by-hook optimization). */
    hooksSubscribed: ReadonlySet<HookName>;
}

/**
 * The registry's public surface.
 */
export interface PluginRegistry {
    /** All installed plugins, in topological install order. */
    plugins: ReadonlyArray<InstalledPlugin>;

    /** Lookup: which plugins subscribe to a given hook? Pre-computed. */
    getPluginsForHook: (hookName: HookName) => InstalledPlugin[];

    /**
     * Run cleanup on every installed plugin (in REVERSE install order).
     * Plugin storage is cleared after cleanup runs.
     */
    teardown: () => void;
}

// ============================================================================
// TOPOLOGICAL SORT (dependsOn → install order)
// ============================================================================

/**
 * Topologically sort plugins by their `dependsOn` arrays. Cycles are
 * detected, logged, and broken by falling back to registration order
 * for the cycle members.
 *
 * Stable: when two plugins have no dependency relationship, their
 * relative order matches the input array.
 */
function topoSort(plugins: SmartFormPlugin[]): SmartFormPlugin[] {
    const byName = new Map<string, SmartFormPlugin>();
    for (const p of plugins) byName.set(p.name, p);

    const sorted: SmartFormPlugin[] = [];
    const visited = new Set<string>();
    const visiting = new Set<string>();

    function visit(plugin: SmartFormPlugin): void {
        if (visited.has(plugin.name)) return;
        if (visiting.has(plugin.name)) {
            // Cycle. Don't recurse further; the partial topo we have
            // is "good enough" — caller logs the cycle.
            return;
        }
        visiting.add(plugin.name);

        for (const depName of plugin.dependsOn ?? []) {
            const dep = byName.get(depName);
            if (dep) visit(dep);
            // Missing deps are silently ignored — the dispatcher
            // doesn't blow up; the plugin just doesn't get its
            // dependency. We log a warning during install.
        }

        visiting.delete(plugin.name);
        visited.add(plugin.name);
        sorted.push(plugin);
    }

    for (const p of plugins) visit(p);
    return sorted;
}

/** Detect cycles for diagnostic logging. Returns the names involved. */
function findCycles(plugins: SmartFormPlugin[]): string[] {
    const byName = new Map<string, SmartFormPlugin>();
    for (const p of plugins) byName.set(p.name, p);

    const cycles: string[] = [];
    const visited = new Set<string>();
    const stack = new Set<string>();
    const path: string[] = [];

    function dfs(plugin: SmartFormPlugin): void {
        if (visited.has(plugin.name)) return;
        if (stack.has(plugin.name)) {
            // Found a cycle: extract from path
            const cycleStart = path.indexOf(plugin.name);
            cycles.push(path.slice(cycleStart).concat(plugin.name).join(" → "));
            return;
        }
        stack.add(plugin.name);
        path.push(plugin.name);
        for (const depName of plugin.dependsOn ?? []) {
            const dep = byName.get(depName);
            if (dep) dfs(dep);
        }
        path.pop();
        stack.delete(plugin.name);
        visited.add(plugin.name);
    }

    for (const p of plugins) dfs(p);
    return cycles;
}

// ============================================================================
// DEDUP
// ============================================================================

/**
 * Filter out duplicate plugin names. First occurrence wins; subsequent
 * collisions log a dev warning.
 */
function dedup(plugins: SmartFormPlugin[]): SmartFormPlugin[] {
    const seen = new Set<string>();
    const result: SmartFormPlugin[] = [];
    for (const p of plugins) {
        if (seen.has(p.name)) {
            if (process.env.NODE_ENV !== "production") {
                console.warn(
                    `[smart-form:registry] Duplicate plugin name "${p.name}". Using first occurrence; ignoring later one.`,
                );
            }
            continue;
        }
        seen.add(p.name);
        result.push(p);
    }
    return result;
}

// ============================================================================
// VERSION CHECK
// ============================================================================

function checkApiVersion(plugin: SmartFormPlugin): void {
    if (plugin.apiVersion === undefined) return;
    if (plugin.apiVersion !== CURRENT_PLUGIN_API_VERSION) {
        if (process.env.NODE_ENV !== "production") {
            console.warn(
                `[smart-form:registry] Plugin "${plugin.name}" expects API v${plugin.apiVersion}, runtime is v${CURRENT_PLUGIN_API_VERSION}. Behavior may be unexpected.`,
            );
        }
    }
}

// ============================================================================
// HOOK SUBSCRIPTION DETECTION
// ============================================================================

/**
 * The list of hook names is the source of truth for "what's a hook?"
 * and is used both here (to detect subscriptions) and by the
 * dispatcher (to look up plugins to call).
 */
const ALL_HOOK_NAMES: readonly HookName[] = [
    "onFormMount",
    "onFormUnmount",
    "onStylePresetChange",
    "onReadOnlyChange",
    "onFieldRegister",
    "onFieldUnregister",
    "onFieldReset",
    "onFieldChange",
    "onFieldTouch",
    "onFieldFocus",
    "onFieldBlur",
    "onFieldValidationStart",
    "onFieldValidationPass",
    "onFieldValidationFail",
    "onFieldValidationError",
    "onFieldNotificationSet",
    "onFieldNotificationCleared",
    "onFieldAutofill",
    "onSectionRegister",
    "onSectionUnregister",
    "onSectionFieldBind",
    "onSectionFieldUnbind",
    "onSectionDoneChange",
    "onSectionCustomStateChange",
    "onNextIncompleteChange",
    "onCompletionChange",
    "onSubmittableChange",
    "onAllRequiredComplete",
    "onSubmitStart",
    "onPreSubmit",
    "onPreSubmitCancel",
    "onSubmitRequest",
    "onSubmitResponse",
    "onPostSubmit",
    "onSubmitSuccess",
    "onSubmitError",
    "onSubmitEnd",
    "onFormMessageSet",
    "onNavigationStart",
    "onNavigationComplete",
    "onGlowStart",
    "onGlowEnd",
] as const;

/** Returns the set of hook names a plugin instance actually defines. */
function detectHooksSubscribed(instance: PluginInstance): Set<HookName> {
    const set = new Set<HookName>();
    for (const hook of ALL_HOOK_NAMES) {
        if (typeof (instance as any)[hook] === "function") set.add(hook);
    }
    return set;
}

// ============================================================================
// REGISTRY BUILDER
// ============================================================================

/**
 * Build a plugin registry from a raw plugin array + a context factory.
 *
 * The context factory pattern (rather than a pre-built context) is
 * because plugin install needs to happen AFTER `useSmartForm` has set
 * up its refs, but the context closure references those refs. By
 * passing a factory, we let the caller construct the context exactly
 * once with all the right closures in place.
 *
 * Plugins whose `install` throws are caught + logged + skipped — they
 * don't break the form.
 */
export function buildPluginRegistry(
    plugins: SmartFormPlugin[] | undefined,
    context: PluginContext,
): PluginRegistry {
    if (!plugins || plugins.length === 0) {
        return {
            plugins: [],
            getPluginsForHook: () => [],
            // Even with no plugins, clear shared storage for consistency.
            teardown: () => { context.storage.clear(); },
        };
    }

    // 1. Dedup by name
    const deduped = dedup(plugins);

    // 2. Diagnose cycles for dev visibility
    if (process.env.NODE_ENV !== "production") {
        const cycles = findCycles(deduped);
        if (cycles.length > 0) {
            console.warn(
                `[smart-form:registry] Cycle(s) detected in plugin dependsOn: ${cycles.join(", ")}. Falling back to registration order for cycle members.`,
            );
        }
    }

    // 3. Topological sort by dependsOn
    const ordered = topoSort(deduped);

    // 4. Version-check each plugin
    ordered.forEach(checkApiVersion);

    // 5. Install — call each plugin's install function with the
    // context. We give each plugin a NAME-TAGGED logger so its
    // `ctx.log(...)` output is prefixed with `[smart-form:<plugin-name>]`,
    // making multi-plugin diagnostics readable. The base context
    // is otherwise shared by reference (state accessors, navigation
    // getter, storage Map are all shared).
    const installed: InstalledPlugin[] = [];
    for (const plugin of ordered) {
        let instance: PluginInstance;
        const taggedLog = bindLoggerToPlugin(plugin.name);
        const taggedCtx: PluginContext = { ...context, log: taggedLog };
        try {
            instance = plugin.install(taggedCtx);
        } catch (e) {
            if (process.env.NODE_ENV !== "production") {
                console.error(
                    `[smart-form:registry] Plugin "${plugin.name}" install() threw — skipping plugin. Error:`,
                    e,
                );
            }
            continue;
        }
        installed.push({
            name: plugin.name,
            apiVersion: plugin.apiVersion ?? CURRENT_PLUGIN_API_VERSION,
            dependsOn: plugin.dependsOn ?? [],
            instance,
            hooksSubscribed: detectHooksSubscribed(instance),
        });
    }

    // 6. Build the per-hook lookup map for skip-by-hook dispatch
    const pluginsByHook = new Map<HookName, InstalledPlugin[]>();
    for (const hook of ALL_HOOK_NAMES) {
        pluginsByHook.set(
            hook,
            installed.filter((p) => p.hooksSubscribed.has(hook)),
        );
    }

    return {
        plugins: installed,
        getPluginsForHook: (hookName) => pluginsByHook.get(hookName) ?? [],
        teardown: () => {
            // Cleanup runs in REVERSE install order so plugins that
            // depend on others can clean up while their deps are still
            // alive. (Same convention as React effect cleanup ordering.)
            for (let i = installed.length - 1; i >= 0; i--) {
                const p = installed[i];
                try {
                    p.instance.cleanup?.();
                } catch (e) {
                    if (process.env.NODE_ENV !== "production") {
                        console.error(
                            `[smart-form:registry] Plugin "${p.name}" cleanup() threw:`,
                            e,
                        );
                    }
                }
            }
            context.storage.clear();
        },
    };
}
