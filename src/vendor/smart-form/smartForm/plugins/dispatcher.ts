/**
 * @fileoverview Hook dispatcher — fires lifecycle events to registered
 * plugins. Built on top of the `PluginRegistry`.
 *
 * Performance design:
 *   - **Lazy event objects**: payload is built only if at least one
 *     plugin subscribes. The dispatcher takes a thunk, not a pre-built
 *     event.
 *   - **Skip-by-hook**: walks only plugins with the specific hook,
 *     not the full plugin list.
 *   - **RAF coalescing**: high-frequency hooks (`onFieldChange`,
 *     `onFieldFocus`, `onFieldBlur`) batch by frame and dispatch the
 *     latest event per field per frame.
 *   - **Async-aware**: hooks returning `Promise<void>` are awaited
 *     before the next plugin's same hook fires (preserves install
 *     order semantics).
 *   - **Error-isolated**: a throwing hook is caught + logged but never
 *     breaks the form.
 *
 * Devtool support:
 *   - Every dispatch records to a circular buffer (dev-only) for
 *     post-hoc debugging via `__SMART_FORM_DEVTOOLS__`.
 *   - Per-hook timing metrics (dev-only) for perf regression hunting.
 */

import type { PluginRegistry } from "./registry";
import type {
    HookName,
    BasePluginEvent,
} from "./types";
import { HIGH_FREQUENCY_HOOKS } from "./types";
import { recordDevtoolEvent, recordPerfMetric } from "./devtools";

// ============================================================================
// DISPATCHER
// ============================================================================

export interface HookDispatcher {
    /**
     * Fire an event synchronously. Hook returns are not awaited — use
     * `dispatchAsync` if you need ordering for async plugins.
     *
     * The `buildEvent` callback is called only if at least one plugin
     * subscribes — `dispatch('onFieldChange', () => buildExpensivePayload())`
     * is free when no one's listening.
     */
    dispatch: <E extends BasePluginEvent>(
        hookName: HookName,
        buildEvent: () => E,
    ) => void;

    /**
     * Fire an event and await each plugin's hook in order. Use for
     * `onSubmitStart` and other lifecycle moments where plugins may
     * block (e.g. autosave wants to flush before submit).
     */
    dispatchAsync: <E extends BasePluginEvent>(
        hookName: HookName,
        buildEvent: () => E,
    ) => Promise<void>;

    /**
     * Force-flush any pending RAF-coalesced events. Call before
     * unmounting a form to avoid losing events that were queued for
     * the next frame.
     */
    flushPending: () => void;
}

// ============================================================================
// IMPLEMENTATION
// ============================================================================

export function createHookDispatcher(registry: PluginRegistry): HookDispatcher {
    /**
     * Coalescing buffer for high-frequency hooks. Keyed by hook name
     * + a discriminator (typically `fieldName`). The latest event
     * supersedes earlier ones within the same frame.
     */
    const pendingEvents = new Map<
        string,
        { hookName: HookName; event: BasePluginEvent }
    >();
    let rafScheduled = false;

    function fireSync(hookName: HookName, event: BasePluginEvent): void {
        // Always record to devtools (dev-only, no-op in prod) so the
        // event log is a complete lifecycle trace, even for hooks
        // nobody subscribes to.
        recordDevtoolEvent(event.formName, hookName, event);

        const subs = registry.getPluginsForHook(hookName);
        if (subs.length === 0) return;

        for (const plugin of subs) {
            const handler = (plugin.instance as any)[hookName] as
                | ((e: BasePluginEvent) => void | Promise<void>)
                | undefined;
            if (!handler) continue;

            const start = performanceNow();
            try {
                const result = handler(event);
                if (result && typeof (result as any).then === "function") {
                    // Plugin returned a promise from a sync dispatch —
                    // we don't await, but we attach a catch so unhandled
                    // rejections don't bubble out.
                    (result as Promise<void>).catch((err) => {
                        if (process.env.NODE_ENV !== "production") {
                            console.error(
                                `[smart-form:dispatcher] Plugin "${plugin.name}" hook "${hookName}" rejected:`,
                                err,
                            );
                        }
                    });
                }
            } catch (e) {
                if (process.env.NODE_ENV !== "production") {
                    console.error(
                        `[smart-form:dispatcher] Plugin "${plugin.name}" hook "${hookName}" threw:`,
                        e,
                    );
                }
            } finally {
                recordPerfMetric(event.formName, plugin.name, hookName, performanceNow() - start);
            }
        }
    }

    async function fireAsync(
        hookName: HookName,
        event: BasePluginEvent,
    ): Promise<void> {
        recordDevtoolEvent(event.formName, hookName, event);

        const subs = registry.getPluginsForHook(hookName);
        if (subs.length === 0) return;

        for (const plugin of subs) {
            const handler = (plugin.instance as any)[hookName] as
                | ((e: BasePluginEvent) => void | Promise<void>)
                | undefined;
            if (!handler) continue;

            const start = performanceNow();
            try {
                await handler(event);
            } catch (e) {
                if (process.env.NODE_ENV !== "production") {
                    console.error(
                        `[smart-form:dispatcher] Plugin "${plugin.name}" hook "${hookName}" threw (async):`,
                        e,
                    );
                }
            } finally {
                recordPerfMetric(event.formName, plugin.name, hookName, performanceNow() - start);
            }
        }
    }

    function flushPending(): void {
        if (pendingEvents.size === 0) return;
        const items = Array.from(pendingEvents.values());
        pendingEvents.clear();
        for (const { hookName, event } of items) {
            fireSync(hookName, event);
        }
    }

    function schedulePendingFlush(): void {
        if (rafScheduled) return;
        rafScheduled = true;
        if (typeof window !== "undefined" && typeof window.requestAnimationFrame === "function") {
            window.requestAnimationFrame(() => {
                rafScheduled = false;
                flushPending();
            });
        } else {
            // SSR / non-browser: flush on next microtask
            queueMicrotask(() => {
                rafScheduled = false;
                flushPending();
            });
        }
    }

    return {
        dispatch: (hookName, buildEvent) => {
            const subs = registry.getPluginsForHook(hookName);
            const hasDevtools =
                process.env.NODE_ENV !== "production" &&
                typeof window !== "undefined";

            // Skip entirely only when nobody cares: no subscribers AND
            // dev-mode devtools wouldn't record anyway. This keeps the
            // event log complete in dev (so devtools traces all
            // lifecycle moments) without paying the cost in prod.
            if (subs.length === 0 && !hasDevtools) return;

            // Build event payload defensively. A buggy thunk that
            // throws here would otherwise take down the entire
            // dispatch and skip every subscribing plugin — we'd
            // rather log + swallow than leak the failure.
            let event: BasePluginEvent;
            try {
                event = buildEvent();
            } catch (e) {
                if (process.env.NODE_ENV !== "production") {
                    console.error(
                        `[smart-form:dispatcher] buildEvent for "${hookName}" threw — skipping dispatch:`,
                        e,
                    );
                }
                return;
            }

            if (HIGH_FREQUENCY_HOOKS.has(hookName)) {
                // Coalesce by hook name + best-effort discriminator.
                // High-frequency hooks today are field-only, so
                // `fieldName` is reliably present. We fall back to
                // sectionId / "_global_" defensively in case the
                // high-frequency set grows.
                const fieldName = (event as any).fieldName;
                const sectionId = (event as any).sectionId;
                // Use ??-with-empty-string-treated-as-missing so an
                // empty fieldName doesn't collapse into one bucket.
                const discriminator =
                    (typeof fieldName === "string" && fieldName.length > 0
                        ? fieldName
                        : typeof sectionId === "string" && sectionId.length > 0
                        ? sectionId
                        : "_global_");
                pendingEvents.set(`${hookName}:${discriminator}`, { hookName, event });
                schedulePendingFlush();
                return;
            }

            fireSync(hookName, event);
        },
        dispatchAsync: async (hookName, buildEvent) => {
            const subs = registry.getPluginsForHook(hookName);
            const hasDevtools =
                process.env.NODE_ENV !== "production" &&
                typeof window !== "undefined";
            if (subs.length === 0 && !hasDevtools) return;
            let event: BasePluginEvent;
            try {
                event = buildEvent();
            } catch (e) {
                if (process.env.NODE_ENV !== "production") {
                    console.error(
                        `[smart-form:dispatcher] buildEvent for "${hookName}" (async) threw — skipping dispatch:`,
                        e,
                    );
                }
                return;
            }
            await fireAsync(hookName, event);
        },
        flushPending,
    };
}

// ============================================================================
// PERF UTIL
// ============================================================================

/** Best-effort high-resolution timer. */
function performanceNow(): number {
    if (typeof performance !== "undefined" && typeof performance.now === "function") {
        return performance.now();
    }
    return Date.now();
}
