/**
 * @fileoverview Public type system for the SmartForm plugin architecture.
 *
 * This file defines:
 *   - `SmartFormPlugin` — the shape consumers implement
 *   - `PluginContext` — what plugins receive on install
 *   - `PluginInstance` — what plugins return (hooks + transforms + slots)
 *   - 60 event types — one per observable lifecycle moment
 *   - Renderer slot types — for visual replacement
 *
 * **Versioning policy:** the runtime checks each plugin's `apiVersion`
 * against `CURRENT_PLUGIN_API_VERSION` and warns on mismatch. Adding
 * new optional hooks does not bump the version; removing or changing
 * existing hooks does.
 */

import type {
    smartFormWarningType,
    FieldNotification,
    fieldOptions,
    SectionState,
    CompletionState,
    registerFormState,
} from "../../types/smartForm.types";
import type { FieldState } from "../useSmartFormHelpers";
import type { SmartFormNavigationAPI } from "../navigation";
import type { NavigationApiDeps } from "../navigation/createNavigationApi";
import type {
    SmartFormNavigationStrategy,
    SmartFormValidationStrategy,
    SmartFormCompletionStrategy,
    SmartFormSubmitStrategy,
} from "./strategy/types";

/**
 * Current runtime plugin API version. Plugins declare their own
 * `apiVersion`; mismatches generate a dev-mode console warning.
 */
export const CURRENT_PLUGIN_API_VERSION = 1 as const;

/**
 * Log levels available to plugins via `ctx.log()`. Output is gated to
 * dev builds (`process.env.NODE_ENV !== 'production'`).
 */
export type PluginLogLevel = "info" | "warn" | "error";

// ============================================================================
// PLUGIN SHAPE
// ============================================================================

/**
 * A SmartForm plugin. Consumers create one of these and pass it to
 * `useSmartForm({ plugins: [...] })`.
 *
 * The `install` function is called once per form mount. It receives a
 * `PluginContext` (read-only state + imperative primitives) and returns
 * a `PluginInstance` describing what hooks/transforms/slots the plugin
 * provides.
 *
 * **Pattern:**
 * ```ts
 * const myPlugin: SmartFormPlugin = {
 *     name: 'my-plugin',
 *     apiVersion: 1,
 *     install: (ctx) => {
 *         // local plugin state lives in this closure
 *         let counter = 0;
 *         return {
 *             onFieldChange: () => { counter++; },
 *             cleanup: () => ctx.log('info', `final count: ${counter}`),
 *         };
 *     },
 * };
 * ```
 */
export interface SmartFormPlugin {
    /** Unique identifier — for dedup, debug, devtools, dependency ordering. */
    name: string;

    /**
     * API contract version this plugin was authored against. Runtime
     * warns when this differs from `CURRENT_PLUGIN_API_VERSION` so a
     * v2 plugin running against a v1 runtime (or vice-versa) gets a
     * dev-mode console warning. Typed as `number` (not the literal
     * `1`) so newer plugins still compile against older smart-form
     * versions — the runtime adapter is responsible for compat.
     */
    apiVersion?: number;

    /**
     * Names of plugins this plugin depends on. Topologically sorted
     * before install — dependencies install first. Cycles produce a
     * dev warning and fall back to registration order.
     *
     * @example dependsOn: ['analytics']
     */
    dependsOn?: string[];

    /**
     * Setup function — runs once per form mount with the full plugin
     * context. Return a `PluginInstance` describing hooks, transforms,
     * strategy overrides, API extensions, and renderer slots.
     *
     * Errors thrown from `install` are caught + logged; the plugin is
     * skipped for that form mount.
     */
    install: (context: PluginContext) => PluginInstance;
}

// ============================================================================
// PLUGIN CONTEXT
// ============================================================================

/**
 * What plugins receive on `install`. Combines read-only state accessors
 * with imperative primitives for triggering form behavior.
 *
 * All accessor methods (`getFieldStates`, `getSections`, etc.) return
 * fresh state on each call — they're closures over refs, not snapshots.
 * Safe to call inside hook handlers.
 */
export interface PluginContext {
    /** The form's `name` prop passed to `registerForm`. */
    formName: string;

    /**
     * Unique identifier for this form mount. Survives prop changes;
     * regenerated on remount. Useful for keying external storage.
     */
    formId: string;

    // ─── READ-ONLY STATE ACCESSORS ───────────────────────────────────

    /** Current per-field state map (validation, touched, isEmpty, etc.). */
    getFieldStates: () => Record<string, FieldState>;

    /** Last-seen registration options for a field, or `undefined`. */
    getFieldOptions: (name: string) => fieldOptions | undefined;

    /** Aggregated per-section state. */
    getSections: () => SectionState[];

    /** Form-wide completion aggregate. */
    getCompletion: () => CompletionState;

    /** Full derived form state — same shape as `formState` from `registerForm`. */
    getFormState: () => registerFormState;

    /**
     * Current field values, including async-resolved ones. Same as
     * `registerForm`'s `getFormValues`. Async because some inputs
     * (file uploads, rich-text editors) resolve their values
     * asynchronously.
     */
    getFieldValues: () => Promise<Record<string, any>>;

    // ─── IMPERATIVE ACTIONS ──────────────────────────────────────────

    /**
     * The full navigation API (scroll/glow/zoom).
     *
     * **Lifecycle gotcha:** at `install()` time the navigation API is
     * a NO-OP STUB — the real API is built after all plugins install
     * (so the strategies + extensions can flow in). The stub is then
     * swapped via a getter, so:
     *
     * ✅ **DO** call `ctx.navigation.glowField(...)` from inside hooks
     *    (onFieldChange, onSubmitError, etc.) — by the time hooks
     *    fire, `navigation` is the real API.
     *
     * ❌ **DON'T** capture the reference at install:
     *
     *      install: (ctx) => {
     *          const nav = ctx.navigation;       // captured stub
     *          return { onFieldChange: () => nav.glowField(...) }; // BROKEN
     *      }
     *
     * ✅ **DO** capture `ctx` itself and re-read `.navigation`:
     *
     *      install: (ctx) => ({
     *          onFieldChange: () => ctx.navigation.glowField(...) // ok
     *      })
     */
    navigation: SmartFormNavigationAPI;

    /** Set or clear the form-level message (rendered in NotificationBoard). */
    setFormMessage: (msg: smartFormWarningType | null) => void;

    /**
     * Set a notification on a single field. Same semantics as
     * `registerForm().setFieldNotification` — auto-glows on `error` type
     * unless `silent: true`.
     */
    setFieldNotification: (
        name: string,
        notification: FieldNotification | null,
        opts?: { silent?: boolean },
    ) => void;

    /** Bulk-set field notifications. */
    setFieldNotifications: (
        map: Record<string, FieldNotification>,
        opts?: { silent?: boolean },
    ) => void;

    /** Clear every field's notification. */
    clearAllFieldNotifications: () => void;

    /**
     * Run the field's validator and update its state. Use when
     * cross-field cascades or external events should re-validate a
     * field that hasn't been edited.
     *
     * No-op if the field isn't registered or has no validator.
     */
    triggerValidation: (name: string) => Promise<void>;

    /**
     * Imperatively set a field's value. Updates the DOM ref AND React
     * state, so subsequent reads see the new value. Triggers the
     * field's validation chain unless `silent: true`.
     *
     * Options:
     *   - `silent`: skip the validation re-run after the set
     *   - `onlyIfStillEmpty`: race-prevention guard for autofill-style
     *     callers — the state update is skipped if the field is no
     *     longer empty when the React commit lands (e.g., user typed
     *     between the plugin's empty-check and this call).
     *
     * Use cases: autosave restore, prefill from external data,
     * autofill detection, A/B test default-value swaps.
     */
    setFieldValue: (
        name: string,
        value: any,
        opts?: { silent?: boolean; onlyIfStillEmpty?: boolean },
    ) => void;

    /**
     * Notify the plugin runtime that browser autofill was detected for
     * a field, dispatching the `onFieldAutofill` event with
     * `detectedAtMs` so analytics observers can distinguish autofill
     * from user typing.
     *
     * Typically only called by the `autofill-detection` default plugin;
     * exposed on `PluginContext` so custom autofill detectors can
     * fire the same event.
     */
    notifyAutofill: (
        fieldName: string,
        value: any,
        detectedAtMs: number,
    ) => void;

    // ─── PLUGIN-PRIVATE UTILITIES ────────────────────────────────────

    /**
     * Tagged dev-only logger. Output prefixed with `[smart-form:<plugin-name>]`.
     * Production builds no-op. Useful for debug breadcrumbs without
     * leaking into production console output.
     */
    log: (level: PluginLogLevel, ...args: any[]) => void;

    /**
     * Per-plugin storage Map. Cleared automatically on form unmount.
     * Use for plugin-local state that doesn't fit cleanly in the
     * install closure (e.g. shared between hooks within the same
     * plugin).
     */
    storage: Map<string, unknown>;
}

// ============================================================================
// PLUGIN INSTANCE
// ============================================================================

/**
 * What a plugin's `install` function returns. All fields optional.
 *
 * **Hooks** observe state transitions. They receive typed event objects
 * and may return `void` or `Promise<void>` (the dispatcher awaits
 * promises before firing the next plugin's same hook).
 *
 * **Transforms** mutate values. They receive previous state and return
 * the new state. Run in plugin install order.
 *
 * **Strategy** overrides decisions/defaults. Shallow-merged in install
 * order; user options on `registerForm` always win.
 *
 * **Extensions** add new methods to the navigation/form APIs. Chain in
 * install order (each plugin sees previous extensions).
 *
 * **Renderers** replace built-in visual slots. First plugin per slot
 * wins; collisions warn.
 */
export interface PluginInstance {
    // ─── FORM LIFECYCLE ──────────────────────────────────────────────

    onFormMount?: (e: FormMountEvent) => void;
    onFormUnmount?: (e: FormUnmountEvent) => void;
    onStylePresetChange?: (e: StylePresetChangeEvent) => void;
    onReadOnlyChange?: (e: ReadOnlyChangeEvent) => void;

    // ─── FIELD LIFECYCLE ─────────────────────────────────────────────

    onFieldRegister?: (e: FieldRegisterEvent) => void;
    onFieldUnregister?: (e: FieldUnregisterEvent) => void;
    onFieldReset?: (e: FieldResetEvent) => void;

    // ─── FIELD STATE CHANGES ─────────────────────────────────────────

    onFieldChange?: (e: FieldChangeEvent) => void;
    onFieldTouch?: (e: FieldTouchEvent) => void;
    onFieldFocus?: (e: FieldFocusEvent) => void;
    onFieldBlur?: (e: FieldBlurEvent) => void;
    onFieldValidationStart?: (e: FieldValidationStartEvent) => void;
    onFieldValidationPass?: (e: FieldValidationPassEvent) => void;
    onFieldValidationFail?: (e: FieldValidationFailEvent) => void;
    onFieldValidationError?: (e: FieldValidationErrorEvent) => void;
    onFieldNotificationSet?: (e: FieldNotificationSetEvent) => void;
    onFieldNotificationCleared?: (e: FieldNotificationClearedEvent) => void;
    onFieldAutofill?: (e: FieldAutofillEvent) => void;

    // ─── SECTION LIFECYCLE ───────────────────────────────────────────

    onSectionRegister?: (e: SectionRegisterEvent) => void;
    onSectionUnregister?: (e: SectionUnregisterEvent) => void;
    onSectionFieldBind?: (e: SectionFieldBindEvent) => void;
    onSectionFieldUnbind?: (e: SectionFieldUnbindEvent) => void;
    onSectionDoneChange?: (e: SectionDoneChangeEvent) => void;
    onSectionCustomStateChange?: (e: SectionCustomStateChangeEvent) => void;
    onNextIncompleteChange?: (e: NextIncompleteChangeEvent) => void;

    // ─── COMPLETION ──────────────────────────────────────────────────

    onCompletionChange?: (e: CompletionChangeEvent) => void;
    onSubmittableChange?: (e: SubmittableChangeEvent) => void;
    onAllRequiredComplete?: (e: AllRequiredCompleteEvent) => void;

    // ─── SUBMIT LIFECYCLE ────────────────────────────────────────────

    onSubmitStart?: (e: SubmitStartEvent) => void | Promise<void>;
    onPreSubmit?: (e: PreSubmitEvent) => void;
    onPreSubmitCancel?: (e: PreSubmitCancelEvent) => void;
    onSubmitRequest?: (e: SubmitRequestEvent) => void;
    onSubmitResponse?: (e: SubmitResponseEvent) => void;
    onPostSubmit?: (e: PostSubmitEvent) => void;
    onSubmitSuccess?: (e: SubmitSuccessEvent) => void;
    onSubmitError?: (e: SubmitErrorEvent) => void;
    onSubmitEnd?: (e: SubmitEndEvent) => void;

    // ─── FORM MESSAGE ────────────────────────────────────────────────

    onFormMessageSet?: (e: FormMessageSetEvent) => void;

    // ─── NAVIGATION ──────────────────────────────────────────────────

    onNavigationStart?: (e: NavigationStartEvent) => void;
    onNavigationComplete?: (e: NavigationCompleteEvent) => void;
    onGlowStart?: (e: GlowStartEvent) => void;
    onGlowEnd?: (e: GlowEndEvent) => void;

    // ─── TRANSFORMS (mutate behavior, not just observe) ──────────────

    /**
     * Modify the values about to be submitted. Runs after `preSubmit`
     * but before `submitFunc`. Each plugin sees the previous plugin's
     * output.
     *
     * @example transformSubmitValues: (values) => ({...values, locale: 'en'})
     */
    transformSubmitValues?: (
        values: Record<string, any>,
        ctx: TransformContext,
    ) => Record<string, any> | Promise<Record<string, any>>;

    /**
     * Modify the response before `postSubmit`. Useful for unwrapping
     * envelopes, normalizing field names, etc.
     */
    transformResponse?: (
        response: any,
        ctx: TransformContext,
    ) => any | Promise<any>;

    /**
     * Augment validator output. Runs AFTER the field's own validator —
     * the plugin sees the validator's result and can override it (e.g.
     * add server-side check, soften the message, etc.).
     *
     * Return `null` to mark valid, a `smartFormWarningType` to mark
     * invalid.
     */
    transformValidation?: (
        result: smartFormWarningType | null,
        name: string,
        value: any,
    ) => smartFormWarningType | null | Promise<smartFormWarningType | null>;

    /**
     * Override navigation's "is this field errored?" predicate.
     * Default: `state.validation !== null || state.notification?.type === 'error'`.
     *
     * Return `true` to treat as errored regardless of state.
     */
    transformIsErrored?: (
        defaultResult: boolean,
        state: FieldState,
        name: string,
    ) => boolean;

    /**
     * Override navigation's "is this field pending?" predicate.
     * Default: `!state.isInputValid || state.isEmpty`.
     *
     * Pending fields are highlighted by `glowSectionPending` /
     * `zoomToNextIncomplete({ flashPending: true })`.
     */
    transformIsPending?: (
        defaultResult: boolean,
        state: FieldState,
        name: string,
    ) => boolean;

    // ─── STRATEGY OVERRIDES ──────────────────────────────────────────

    /**
     * Decisions and defaults for the form's behaviors. Shallow-merged
     * across plugins in install order; user-supplied options on
     * `registerForm` always win over plugin strategies.
     */
    strategy?: {
        navigation?: Partial<SmartFormNavigationStrategy>;
        validation?: Partial<SmartFormValidationStrategy>;
        completion?: Partial<SmartFormCompletionStrategy>;
        submit?: Partial<SmartFormSubmitStrategy>;
    };

    // ─── API EXTENSIONS ──────────────────────────────────────────────

    /**
     * Add new methods to the navigation API. Each plugin sees previous
     * extensions, so plugins can build on each other's work. Built-in
     * methods cannot be replaced via this — use a strategy or
     * transform.
     *
     * @example
     * extendNavigationApi: (api) => ({
     *     zoomToFieldWithDelay: async (name, ms) => {
     *         await new Promise(r => setTimeout(r, ms));
     *         api.zoomToField(name);
     *     },
     * }),
     */
    extendNavigationApi?: (
        defaultApi: SmartFormNavigationAPI,
        deps: NavigationApiDeps,
    ) => Record<string, (...args: any[]) => any>;

    /**
     * Add new methods to the form API (the object returned by
     * `registerForm`). Useful for "form.exportAsPDF()", "form.fillFromTemplate()", etc.
     */
    extendFormApi?: (
        defaultApi: Record<string, any>,
    ) => Record<string, (...args: any[]) => any>;

    // ─── COMPONENT SLOTS (replace built-in visuals) ──────────────────

    /**
     * Replace built-in visual elements with custom renderers. First
     * plugin per slot wins; collisions log a dev warning. User-supplied
     * props on the rendering component always override plugin renderers.
     */
    renderers?: {
        /** Replace the box-shadow glow attention cue. */
        attention?: AttentionRenderer;
        /** Replace the form-level notification board. */
        notificationBoard?: NotificationBoardRenderer;
        /** Replace the submit progress indicator. */
        progressIndicator?: ProgressIndicatorRenderer;
        /** Replace the per-section status marker (the dot/badge). */
        sectionMarker?: SectionMarkerRenderer;
        /** Replace the completion-status text + bar. */
        completionStatus?: CompletionStatusRenderer;
    };

    // ─── CLEANUP ─────────────────────────────────────────────────────

    /**
     * Runs once on form unmount, after all hooks. Use for unsubscribing
     * from external services, clearing timers the plugin owns, etc.
     * Plugin storage is cleared automatically.
     */
    cleanup?: () => void;
}

// ============================================================================
// EVENT BASE TYPES
// ============================================================================

/**
 * Base shape every event extends. `formName` and `formId` always
 * present so multi-form analytics can disambiguate.
 */
export interface BasePluginEvent {
    formName: string;
    formId: string;
    /** Wall-clock timestamp when the event was emitted. */
    timestamp: number;
}

/**
 * Base shape for events that carry field metadata.
 */
export interface BaseFieldEvent extends BasePluginEvent {
    fieldName: string;
}

/**
 * Base shape for events that carry section metadata.
 */
export interface BaseSectionEvent extends BasePluginEvent {
    sectionId: string;
}

/**
 * Context passed to transforms. Subset of `PluginContext` — transforms
 * shouldn't trigger lifecycle events while running.
 */
export interface TransformContext {
    formName: string;
    formId: string;
    getFieldStates: () => Record<string, FieldState>;
    getCompletion: () => CompletionState;
    log: (level: PluginLogLevel, ...args: any[]) => void;
}

// ============================================================================
// FORM LIFECYCLE EVENTS
// ============================================================================

export interface FormMountEvent extends BasePluginEvent {}
export interface FormUnmountEvent extends BasePluginEvent {}

export interface StylePresetChangeEvent extends BasePluginEvent {
    presetName: string;
    previousPresetName: string | null;
}

export interface ReadOnlyChangeEvent extends BasePluginEvent {
    readOnly: boolean;
    previousReadOnly: boolean;
}

// ============================================================================
// FIELD LIFECYCLE EVENTS
// ============================================================================

export interface FieldRegisterEvent extends BaseFieldEvent {
    options: fieldOptions;
}

export interface FieldUnregisterEvent extends BaseFieldEvent {}

export interface FieldResetEvent extends BaseFieldEvent {
    /** Value the field was reset TO. */
    defaultValue: any;
}

// ============================================================================
// FIELD STATE EVENTS
// ============================================================================

export interface FieldChangeEvent extends BaseFieldEvent {
    /** New value. May be undefined for clears. */
    value: any;
    /** Previous value (best-effort — may be stale for async-resolved inputs). */
    previousValue: any;
}

export interface FieldTouchEvent extends BaseFieldEvent {}
export interface FieldFocusEvent extends BaseFieldEvent {
    /** Native focus event when available. */
    nativeEvent?: FocusEvent;
}
export interface FieldBlurEvent extends BaseFieldEvent {
    nativeEvent?: FocusEvent;
}

export interface FieldValidationStartEvent extends BaseFieldEvent {
    value: any;
}
export interface FieldValidationPassEvent extends BaseFieldEvent {
    value: any;
}
export interface FieldValidationFailEvent extends BaseFieldEvent {
    value: any;
    warning: smartFormWarningType;
}
export interface FieldValidationErrorEvent extends BaseFieldEvent {
    value: any;
    error: Error;
}

export interface FieldNotificationSetEvent extends BaseFieldEvent {
    notification: FieldNotification;
    /** True when called via the silent option (no auto-glow). */
    silent: boolean;
}
export interface FieldNotificationClearedEvent extends BaseFieldEvent {
    /** Why the notification was cleared. */
    reason: "manual" | "auto-on-change" | "bulk-clear";
    previousNotification: FieldNotification;
}

export interface FieldAutofillEvent extends BaseFieldEvent {
    value: any;
    /** Which polling tier detected it (100, 300, 600, or 1000 ms). */
    detectedAtMs: number;
}

// ============================================================================
// SECTION LIFECYCLE EVENTS
// ============================================================================

export interface SectionRegisterEvent extends BaseSectionEvent {
    label: string;
    required: boolean;
}

export interface SectionUnregisterEvent extends BaseSectionEvent {}

export interface SectionFieldBindEvent extends BaseSectionEvent {
    fieldName: string;
}

export interface SectionFieldUnbindEvent extends BaseSectionEvent {
    fieldName: string;
}

export interface SectionDoneChangeEvent extends BaseSectionEvent {
    done: boolean;
    previousDone: boolean;
}

export interface SectionCustomStateChangeEvent extends BaseSectionEvent {}

export interface NextIncompleteChangeEvent extends BasePluginEvent {
    nextIncomplete: SectionState | null;
    previousNextIncomplete: SectionState | null;
}

// ============================================================================
// COMPLETION EVENTS
// ============================================================================

export interface CompletionChangeEvent extends BasePluginEvent {
    completion: CompletionState;
    previousCompletion: CompletionState;
}

export interface SubmittableChangeEvent extends BasePluginEvent {
    isSubmittable: boolean;
    previousIsSubmittable: boolean;
}

export interface AllRequiredCompleteEvent extends BasePluginEvent {
    /** Number of required sections at the moment of completion. */
    sectionCount: number;
}

// ============================================================================
// SUBMIT LIFECYCLE EVENTS
// ============================================================================

export interface SubmitStartEvent extends BasePluginEvent {
    /** Snapshot of values at the moment submit fired. */
    values: Record<string, any>;
}

export interface PreSubmitEvent extends BasePluginEvent {
    values: Record<string, any>;
}

export interface PreSubmitCancelEvent extends BasePluginEvent {
    values: Record<string, any>;
    /** What `preSubmit` returned (the second tuple element, if any). */
    transformedValues: Record<string, any> | undefined;
}

export interface SubmitRequestEvent extends BasePluginEvent {
    values: Record<string, any>;
    /** True when calling `submitFunc`; false for built-in fetch. */
    customSubmitFunc: boolean;
}

export interface SubmitResponseEvent extends BasePluginEvent {
    response: any;
    /** Server `success: false`. */
    isErrorResponse: boolean;
}

export interface PostSubmitEvent extends BasePluginEvent {
    response: any;
}

export interface SubmitSuccessEvent extends BasePluginEvent {
    response: any;
    totalDurationMs: number;
}

export interface SubmitErrorEvent extends BasePluginEvent {
    error: Error;
    totalDurationMs: number;
    /** Field names with `!isInputValid` at error time. */
    invalidFieldNames: string[];
}

export interface SubmitEndEvent extends BasePluginEvent {
    /** Whether the submit ultimately succeeded. */
    success: boolean;
    totalDurationMs: number;
}

// ============================================================================
// FORM MESSAGE EVENTS
// ============================================================================

export interface FormMessageSetEvent extends BasePluginEvent {
    message: smartFormWarningType | null;
    previousMessage: smartFormWarningType | null;
}

// ============================================================================
// NAVIGATION EVENTS
// ============================================================================

export type NavigationKind =
    | "scrollToField"
    | "scrollToSection"
    | "scrollToFirstInvalid"
    | "scrollToNextIncomplete"
    | "glowField"
    | "glowSection"
    | "glowAllInvalid"
    | "glowSectionPending"
    | "zoomToField"
    | "zoomToSection"
    | "zoomToFirstInvalid"
    | "zoomToNextIncomplete";

export interface NavigationStartEvent extends BasePluginEvent {
    kind: NavigationKind;
    targetName: string | null;
    options: any;
    /** Whether a target was found and the action proceeded. */
    resolved: boolean;
}

export interface NavigationCompleteEvent extends BasePluginEvent {
    kind: NavigationKind;
    targetName: string | null;
    /** Best-effort scroll-completion timestamp. */
    completedAt: number;
}

export interface GlowStartEvent extends BasePluginEvent {
    targetElement: Element;
    color: string;
    durationMs: number;
    iterations: number;
}

export interface GlowEndEvent extends BasePluginEvent {
    targetElement: Element;
    /** "animationend" if the CSS animation fired; "timeout" if the safety
     *  net cleaned up; "interaction" if a persistent glow was dismissed
     *  by the user's next pointerdown/keydown. */
    via: "animationend" | "timeout" | "interaction";
}

// ============================================================================
// RENDERER SLOTS
// ============================================================================

/**
 * Renderers are imperative — they receive a target element and props,
 * apply visuals, and return a cleanup function. They DON'T render
 * React components into the form's tree (that would require renderer
 * coordination across forms).
 *
 * For React-based renderers, the function can manage a portal
 * internally.
 */

export interface AttentionRendererProps {
    /** Element to draw attention to. Already-resolved (display:contents handled). */
    target: HTMLElement;
    color: string;
    durationMs: number;
    iterations: number;
    /** Optional message — useful for tooltip-style renderers. */
    message?: string;
}

/** Returns optional cleanup function. */
export type AttentionRenderer = (
    props: AttentionRendererProps,
) => void | (() => void);

export interface NotificationBoardRendererProps {
    message: smartFormWarningType;
    onDismiss: () => void;
}
export type NotificationBoardRenderer = (
    props: NotificationBoardRendererProps,
) => React.ReactNode;

export interface ProgressIndicatorRendererProps {
    overallPercent: number;
    stepLabel?: string;
    fileProgress?: { fieldName: string; percent: number };
}
export type ProgressIndicatorRenderer = (
    props: ProgressIndicatorRendererProps,
) => React.ReactNode;

export interface SectionMarkerRendererProps {
    section: SectionState;
}
export type SectionMarkerRenderer = (
    props: SectionMarkerRendererProps,
) => React.ReactNode;

export interface CompletionStatusRendererProps {
    completion: CompletionState;
    sections: SectionState[];
}
export type CompletionStatusRenderer = (
    props: CompletionStatusRendererProps,
) => React.ReactNode;

// ============================================================================
// HOOK NAME UNION (for dispatcher type-safety)
// ============================================================================

/**
 * Union of every observation hook name. Used by the dispatcher's
 * `Map<HookName, PluginInstance[]>` for skip-by-hook performance.
 */
export type HookName =
    | "onFormMount"
    | "onFormUnmount"
    | "onStylePresetChange"
    | "onReadOnlyChange"
    | "onFieldRegister"
    | "onFieldUnregister"
    | "onFieldReset"
    | "onFieldChange"
    | "onFieldTouch"
    | "onFieldFocus"
    | "onFieldBlur"
    | "onFieldValidationStart"
    | "onFieldValidationPass"
    | "onFieldValidationFail"
    | "onFieldValidationError"
    | "onFieldNotificationSet"
    | "onFieldNotificationCleared"
    | "onFieldAutofill"
    | "onSectionRegister"
    | "onSectionUnregister"
    | "onSectionFieldBind"
    | "onSectionFieldUnbind"
    | "onSectionDoneChange"
    | "onSectionCustomStateChange"
    | "onNextIncompleteChange"
    | "onCompletionChange"
    | "onSubmittableChange"
    | "onAllRequiredComplete"
    | "onSubmitStart"
    | "onPreSubmit"
    | "onPreSubmitCancel"
    | "onSubmitRequest"
    | "onSubmitResponse"
    | "onPostSubmit"
    | "onSubmitSuccess"
    | "onSubmitError"
    | "onSubmitEnd"
    | "onFormMessageSet"
    | "onNavigationStart"
    | "onNavigationComplete"
    | "onGlowStart"
    | "onGlowEnd";

/**
 * Hook names that fire frequently and should be RAF-coalesced when
 * dispatched. The dispatcher batches these per-frame so a burst of
 * keystrokes doesn't fan out to every plugin's handler 60 times/s.
 */
export const HIGH_FREQUENCY_HOOKS: ReadonlySet<HookName> = new Set([
    "onFieldChange",
    "onFieldFocus",
    "onFieldBlur",
]);
