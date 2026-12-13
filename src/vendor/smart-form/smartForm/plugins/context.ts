/**
 * @fileoverview PluginContext factory. The smart-form runtime calls
 * this once per form mount to build the context object that's passed
 * to every plugin's `install` function.
 *
 * The context closes over refs and getters from `useSmartForm` so
 * read-only state accessors always return fresh state — plugins don't
 * cache snapshots.
 *
 * Imperative actions (`setFieldNotification`, `triggerValidation`,
 * etc.) delegate to the same primitives the form already exposes,
 * ensuring plugins observe the same lifecycle the form does.
 */

import type {
    PluginContext,
    PluginLogLevel,
} from "./types";
import type { FieldState } from "../useSmartFormHelpers";
import type {
    SectionState,
    CompletionState,
    registerFormState,
    fieldOptions,
    smartFormWarningType,
    FieldNotification,
} from "../../types/smartForm.types";
import type { SmartFormNavigationAPI } from "../navigation";

/**
 * Inputs the runtime provides to build a `PluginContext`. All
 * accessors are stable references (typically refs or
 * already-memoized).
 */
export interface PluginContextDeps {
    formName: string;
    formId: string;

    // State accessors
    getFieldStates: () => Record<string, FieldState>;
    getFieldOptions: (name: string) => fieldOptions | undefined;
    getSections: () => SectionState[];
    getCompletion: () => CompletionState;
    getFormState: () => registerFormState;
    getFieldValues: () => Promise<Record<string, any>>;

    // Imperative actions (typically the same primitives `registerForm` returns)
    navigation: SmartFormNavigationAPI;
    setFormMessage: (msg: smartFormWarningType | null) => void;
    setFieldNotification: (
        name: string,
        n: FieldNotification | null,
        opts?: { silent?: boolean },
    ) => void;
    setFieldNotifications: (
        map: Record<string, FieldNotification>,
        opts?: { silent?: boolean },
    ) => void;
    clearAllFieldNotifications: () => void;
    triggerValidation: (name: string) => Promise<void>;
    setFieldValue: (
        name: string,
        value: any,
        opts?: { silent?: boolean; onlyIfStillEmpty?: boolean },
    ) => void;
    notifyAutofill: (
        fieldName: string,
        value: any,
        detectedAtMs: number,
    ) => void;
}

/**
 * Build a `PluginContext` from the runtime's dependencies. Storage
 * map is created fresh per form mount and cleared on teardown.
 */
export function buildPluginContext(deps: PluginContextDeps): PluginContext {
    const storage = new Map<string, unknown>();

    const log = makeLogger();

    return {
        formName: deps.formName,
        formId: deps.formId,
        getFieldStates: deps.getFieldStates,
        getFieldOptions: deps.getFieldOptions,
        getSections: deps.getSections,
        getCompletion: deps.getCompletion,
        getFormState: deps.getFormState,
        getFieldValues: deps.getFieldValues,
        navigation: deps.navigation,
        setFormMessage: deps.setFormMessage,
        setFieldNotification: deps.setFieldNotification,
        setFieldNotifications: deps.setFieldNotifications,
        clearAllFieldNotifications: deps.clearAllFieldNotifications,
        triggerValidation: deps.triggerValidation,
        setFieldValue: deps.setFieldValue,
        notifyAutofill: deps.notifyAutofill,
        log,
        storage,
    };
}

/**
 * Per-call logger. Tags output with `[smart-form:<plugin-name>]` —
 * the plugin name comes from the closure in the registry (each plugin
 * gets its own bound logger via `bindLoggerToPlugin`).
 */
function makeLogger(): (level: PluginLogLevel, ...args: any[]) => void {
    return (level, ...args) => {
        if (process.env.NODE_ENV === "production") return;
        const fn =
            level === "info"
                ? console.log
                : level === "warn"
                ? console.warn
                : console.error;
        fn("[smart-form]", ...args);
    };
}

/**
 * A logger whose output is tagged with a plugin's name. Used by the registry
 * when constructing per-plugin contexts (each plugin sees a logger that's
 * already prefixed with its name). It REPLACES the base `[smart-form]` tag
 * rather than wrapping the base logger, so it takes no base logger.
 */
export function bindLoggerToPlugin(
    pluginName: string,
): (level: PluginLogLevel, ...args: any[]) => void {
    return (level, ...args) => {
        if (process.env.NODE_ENV === "production") return;
        const fn =
            level === "info"
                ? console.log
                : level === "warn"
                ? console.warn
                : console.error;
        fn(`[smart-form:${pluginName}]`, ...args);
    };
}
