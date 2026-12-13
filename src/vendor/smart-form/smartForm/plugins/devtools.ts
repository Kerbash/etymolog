/**
 * @fileoverview Devtools window export — exposes per-form plugin info,
 * event log, and perf metrics on `window.__SMART_FORM_DEVTOOLS__` for
 * debugging plugin interactions without an IDE attached.
 *
 * Production builds: this module no-ops every export. The window
 * handle is set up lazily on first form mount.
 *
 * Usage from console:
 * ```js
 * window.__SMART_FORM_DEVTOOLS__.eventLog('addItem')
 * window.__SMART_FORM_DEVTOOLS__.plugins('addItem')
 * window.__SMART_FORM_DEVTOOLS__.perfMetrics('addItem')
 * ```
 */

import type { HookName, BasePluginEvent } from "./types";
import type { InstalledPlugin, PluginRegistry } from "./registry";
import type { SmartFormStrategy } from "./strategy/types";

// ============================================================================
// TYPES
// ============================================================================

export interface DevtoolEvent {
    timestamp: number;
    hookName: HookName;
    event: BasePluginEvent;
}

export interface PluginInfo {
    name: string;
    apiVersion: number;
    dependsOn: string[];
    hooks: HookName[];
}

export interface PerfMetrics {
    /** Per plugin → per hook → array of duration samples (ms). */
    [pluginName: string]: { [hookName: string]: number[] };
}

export interface FormInstance {
    formId: string;
    formName: string;
    registry: PluginRegistry;
    strategy: SmartFormStrategy;
    eventLog: DevtoolEvent[];
    perf: PerfMetrics;
}

export interface SmartFormDevtools {
    forms: Map<string, FormInstance>;
    plugins: (formName: string) => PluginInfo[];
    eventLog: (formName: string, n?: number) => DevtoolEvent[];
    perfMetrics: (formName: string) => PerfMetrics;
    pluginStrategy: (formName: string) => SmartFormStrategy | null;
    dump: (formName: string) => Record<string, unknown> | null;
}

// ============================================================================
// CIRCULAR BUFFER FOR EVENT LOG
// ============================================================================

const EVENT_LOG_CAPACITY = 100;

/**
 * Append an event to a form's event log. Trims to capacity. If the
 * form isn't registered with devtools (production or pre-mount), no-op.
 */
export function recordDevtoolEvent(
    formName: string,
    hookName: HookName,
    event: BasePluginEvent,
): void {
    if (process.env.NODE_ENV === "production") return;
    const dev = ensureDevtools();
    if (!dev) return;
    const form = dev.forms.get(formName);
    if (!form) return;
    form.eventLog.push({ timestamp: Date.now(), hookName, event });
    if (form.eventLog.length > EVENT_LOG_CAPACITY) {
        form.eventLog.splice(0, form.eventLog.length - EVENT_LOG_CAPACITY);
    }
}

/**
 * Record a perf sample for a plugin's hook. Keeps the last 50
 * samples per plugin/hook combo.
 */
export function recordPerfMetric(
    formName: string,
    pluginName: string,
    hookName: HookName,
    durationMs: number,
): void {
    if (process.env.NODE_ENV === "production") return;
    const dev = ensureDevtools();
    if (!dev) return;
    const form = dev.forms.get(formName);
    if (!form) return;
    if (!form.perf[pluginName]) form.perf[pluginName] = {};
    if (!form.perf[pluginName][hookName]) form.perf[pluginName][hookName] = [];
    const arr = form.perf[pluginName][hookName];
    arr.push(durationMs);
    if (arr.length > 50) arr.splice(0, arr.length - 50);
}

// ============================================================================
// REGISTER / UNREGISTER FORM
// ============================================================================

/**
 * Register a form with devtools. Called once per form mount in dev.
 * Production no-op.
 */
export function registerFormForDevtools(
    formName: string,
    formId: string,
    registry: PluginRegistry,
    strategy: SmartFormStrategy,
): void {
    if (process.env.NODE_ENV === "production") return;
    const dev = ensureDevtools();
    if (!dev) return;
    dev.forms.set(formName, {
        formId,
        formName,
        registry,
        strategy,
        eventLog: [],
        perf: {},
    });
}

/** Unregister a form from devtools (called on unmount). */
export function unregisterFormFromDevtools(formName: string): void {
    if (process.env.NODE_ENV === "production") return;
    const dev = ensureDevtools();
    if (!dev) return;
    dev.forms.delete(formName);
}

// ============================================================================
// WINDOW HANDLE
// ============================================================================

let cachedDev: SmartFormDevtools | null = null;

/** Lazy-initialize the window handle on first dev access. */
function ensureDevtools(): SmartFormDevtools | null {
    if (process.env.NODE_ENV === "production") return null;
    if (typeof window === "undefined") return null;
    if (cachedDev) return cachedDev;

    const win = window as Window & { __SMART_FORM_DEVTOOLS__?: SmartFormDevtools };
    if (win.__SMART_FORM_DEVTOOLS__) {
        cachedDev = win.__SMART_FORM_DEVTOOLS__;
        return cachedDev;
    }

    const handle: SmartFormDevtools = {
        forms: new Map(),
        plugins: (formName) => {
            const f = handle.forms.get(formName);
            if (!f) return [];
            return f.registry.plugins.map(toPluginInfo);
        },
        eventLog: (formName, n) => {
            const f = handle.forms.get(formName);
            if (!f) return [];
            return n ? f.eventLog.slice(-n) : [...f.eventLog];
        },
        perfMetrics: (formName) => {
            const f = handle.forms.get(formName);
            if (!f) return {};
            return JSON.parse(JSON.stringify(f.perf));
        },
        pluginStrategy: (formName) => {
            const f = handle.forms.get(formName);
            return f ? f.strategy : null;
        },
        dump: (formName) => {
            const f = handle.forms.get(formName);
            if (!f) return null;
            return {
                formId: f.formId,
                formName: f.formName,
                plugins: f.registry.plugins.map(toPluginInfo),
                strategy: f.strategy,
                eventLog: f.eventLog.slice(-20), // last 20 only in dump
                perfSummary: summarizePerf(f.perf),
            };
        },
    };
    win.__SMART_FORM_DEVTOOLS__ = handle;
    cachedDev = handle;
    return handle;
}

function toPluginInfo(p: InstalledPlugin): PluginInfo {
    return {
        name: p.name,
        apiVersion: p.apiVersion,
        dependsOn: p.dependsOn,
        hooks: Array.from(p.hooksSubscribed),
    };
}

function summarizePerf(perf: PerfMetrics): Record<string, Record<string, { count: number; avgMs: number; maxMs: number }>> {
    const out: Record<string, Record<string, { count: number; avgMs: number; maxMs: number }>> = {};
    for (const [plugin, hooks] of Object.entries(perf)) {
        out[plugin] = {};
        for (const [hook, samples] of Object.entries(hooks)) {
            if (samples.length === 0) continue;
            const total = samples.reduce((a, b) => a + b, 0);
            const max = samples.reduce((a, b) => (b > a ? b : a), 0);
            out[plugin][hook] = {
                count: samples.length,
                avgMs: total / samples.length,
                maxMs: max,
            };
        }
    }
    return out;
}
