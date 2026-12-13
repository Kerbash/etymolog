import React from "react";
import type {SmartFormEventHandlers} from "../smartForm/eventChain";

/** SETVALUE OPTIONS TYPE =========================================================================================== */
/**
 * Standard options for the setValue method on SmartField components.
 * All SmartField useImperativeHandle implementations should use this interface
 * for consistent programmatic value control.
 */
export interface SetValueOptions {
    /**
     * Whether to run validation after setting the value.
     * When true, calls validatorFunction and updates validation/isValid states.
     * @default true
     */
    doValidation?: boolean;

    /**
     * Whether to update fieldState (isEmpty, isChanged, isValid).
     * When true, compares new value against initial value and updates states accordingly.
     * @default true
     */
    toggleFieldState?: boolean;

    /**
     * Whether to mark the field as touched by the user.
     * Typically false for programmatic changes (API data, form reset)
     * and true only when simulating user interaction.
     * @default false
     */
    toggleTouch?: boolean;
}

/** REGISTER FIELD TYPE ============================================================================================= */
/**
 * Validation types and options have been moved to component-specific validators.
 * Each input component now defines its own validation options and exports a validator factory.
 *
 * For example, TextInput components use TextInputValidator with TextInputValidationOptions.
 * See the component files for their specific validator implementations.
 */

export type warningMode = "warning" | "error" | "info" | "success";

export type smartFormWarningType = {
    message: any;
    info?: any;
    type: warningMode;
}

/**
 * External notification for a field, set programmatically by form or field code.
 * Separate from validator-managed warnings — used for server errors, async checks, cross-field errors, etc.
 */
export type FieldNotification = {
    type: warningMode;
    message: any;
    /** Auto-clear this notification when the user edits the field. @default true */
    removeOnChange?: boolean;
    /** Show this notification OVER validation warnings. @default false */
    prioritized?: boolean;
}

/**
 * Internal entry in the centralized field warnings map.
 * The form owns this map; fields get readonly pointers into it.
 */
export type FieldWarningEntry = {
    /** Auto-managed by the validator system. */
    validation: smartFormWarningType | null;
    /** Set by form-level or field-level code (server errors, async checks, etc.) */
    notification: FieldNotification | null;
}

// Generic validation setting wrapper
export type smartFormValidationSetting<T> = {
    value: T;
    message?: string;
}

export type customValidatorFunction = (value: any, fieldName?: string) => smartFormWarningType | null;

// Base type that all validator options extend. The index signature is
// intentionally permissive (`unknown`) so factory-specific options can
// declare nested validator maps (e.g. `TextInputValidationOptions.validate:
// Record<string, ...>`, `CustomValidationOptions.rules: Record<...>`).
// Sub-factories still constrain each named field to its concrete type, so
// the loose index doesn't bypass per-rule type safety — it only allows the
// declared fields to escape the union shape the original signature pinned
// every key to.
export interface BaseValidatorOptions {
    customValidator?: customValidatorFunction;
    [key: string]: unknown;
}

export interface smartFormValidationType {
    validator: (value: any, fieldName?: string) => smartFormWarningType | null;
    htmlAttrs?: React.InputHTMLAttributes<HTMLInputElement>;
    options: BaseValidatorOptions;
}

/**
 * Async availability/uniqueness validator. Runs AFTER the synchronous
 * `validation` passes and is debounced by the SmartForm core, so consumers
 * never re-implement the debounce / abort / stale-drop dance. Returns `null`
 * when the value is available/valid, or a {@link smartFormWarningType} to
 * surface (e.g. "this name is already taken").
 *
 * The `signal` is aborted by the core when a newer keystroke supersedes this
 * probe — honour it (pass it to `fetch`) to cancel the in-flight request.
 *
 * While a probe is pending the field reports `isValidating: true` and is
 * treated as INVALID, so `formState.isSubmittable` stays `false` until it
 * resolves — submit is gated natively, no manual wiring at the call site.
 *
 * Network failures should FAIL OPEN (the core treats a thrown non-abort error
 * as "pass"): a flaky connection must never trap the user, and the
 * authoritative uniqueness check still runs server-side at submit time.
 *
 */
export type smartFormAsyncValidator = (
    value: any,
    signal: AbortSignal,
) => Promise<smartFormWarningType | null>;

export interface fieldOptions {
    validation?: smartFormValidationType;
    defaultValue?: any;
    /**
     * Controls whether validation warnings are displayed when the field is first registered or reset.
     *
     * **Behavior:**
     * - `false` (default): Warnings are suppressed until user interacts with the field
     * - `true`: Warnings are shown immediately if validation fails
     *
     * **Important Notes:**
     * - Field validity (`isValid`) is ALWAYS set correctly regardless of this setting
     * - Form submission is blocked if field is invalid, even if warning is hidden
     * - After user interaction (onBlur, onChange, etc.), warnings appear normally
     * - Applied to both initial registration and field reset
     *
     * @default false
     *
     * @example
     * ```typescript
     * // Field with required validation, no default, don't show error initially
     * registerField('username', {
     *   validation: TextInputValidator({ required: { value: true } }),
     *   showWarningOnInitial: false  // Error hidden until user interacts
     * });
     *
     * // Field that should show errors immediately
     * registerField('email', {
     *   validation: TextInputValidator({ required: { value: true } }),
     *   showWarningOnInitial: true   // Error shown immediately
     * });
     * ```
     */
    showWarningOnInitial?: boolean;
    /**
     * Optional async validator run AFTER the synchronous `validation` passes,
     * debounced by `asyncValidatorDebounceMs`. Use for server availability /
     * uniqueness checks ("is this slug taken?"). While the probe is in flight
     * the field reports `isValidating: true` and blocks submit; on resolve its
     * result feeds `isInputValid` like any other validator. See
     * {@link smartFormAsyncValidator}.
     */
    asyncValidator?: smartFormAsyncValidator;
    /** Debounce (ms) before the async validator fires after the last edit. @default 350 */
    asyncValidatorDebounceMs?: number;
    onBlur?: (event: React.FocusEvent<HTMLInputElement>) => void;
    onChange?: (event: React.ChangeEvent<HTMLInputElement>) => void;
    onValidated?: (event: React.ChangeEvent<HTMLInputElement>, value: any) => void; // called after validation occurs
    onFocus?: (event: React.FocusEvent<HTMLInputElement>) => void;
    onInput?: (event: React.FormEvent<HTMLInputElement>) => void;
    onSubmit?: (event: React.FormEvent<HTMLFormElement>) => void;
    /** Initial notification to display on the field at registration time. Populates the notification slot. */
    defaultNotification?: FieldNotification | null;
    disabled?: boolean;
    readOnly?: boolean;
}

// Fixed: Using intersection type to properly merge conflicting event handlers
export type registerSmartFormProps = {
    name: string;
    ref: React.RefObject<any>;
    defaultValue?: any;
    disabled?: boolean;
    readOnly?: boolean;
} & SmartFormEventHandlers & React.InputHTMLAttributes<HTMLInputElement>;

export type registerFieldState = {
    isEmpty: {
        value: boolean;
        setIsEmpty: (isEmpty: boolean) => void;
    };
    isTouched: {
        value: boolean;
        setIsTouched: (isTouched: boolean) => void;
    };
    isChanged: {
        value: boolean;
        setIsChanged: (isChanged: boolean) => void;
    };
    /** READONLY — derived from internal validation state. True when validator passes. */
    isValid: boolean;
    /**
     * READONLY — true while a debounced async validator probe is in flight for
     * this field. Inputs surface this as a "checking…" spinner; the field is
     * also treated as invalid (submit-blocked) until the probe resolves.
     */
    isValidating: boolean;
    /** READONLY — the current validator result. Null means validation passed. */
    validation: smartFormWarningType | null;
    /** External notification — writable by both form-level and field-level code. */
    notification: {
        value: FieldNotification | null;
        set: (notification: FieldNotification | null) => void;
    };
    /** READONLY — the resolved warning for display, considering validation + notification + priority. */
    display: smartFormWarningType | null;
    /** INTERNAL — for custom input components that run validation manually. Do not use in app code. */
    _setValidation: (warning: smartFormWarningType | null) => void;
}

export interface registerFieldReturnType {
    registerSmartFieldProps: registerSmartFormProps;
    fieldState: registerFieldState;
    utils: {
        validatorFunction: (value: any) => smartFormWarningType | null;
        validationOptions: {
            validator: (value: any, fieldName?: string) => smartFormWarningType | null;
            htmlAttrs?: React.InputHTMLAttributes<HTMLInputElement>;
            options: BaseValidatorOptions;
        } | null;
        resetField: () => void;
    };
}

/** REGISTER FORM TYPE ============================================================================================== */
type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };


export interface registerFormOptions {
    action?: string;
    method?: "get" | "post";
    /** whether to lock form and show the modal during submission default true */
    lockFormOnSubmit?: boolean;

    useFormEncoding?: boolean; // whether to use "application/x-www-form-urlencoded" (true) or "json" (false) for submission; default true
    defaultFormBehavior?: boolean; // if the form should use the default HTML form behavior (page reload)

    /**
     * Whether to automatically handle error responses from the server.
     * When true, if the server returns { success: false }, an error will be thrown automatically.
     * This will trigger the SmartForm's error state instead of showing success.
     * Default: true
     *
     * @example
     * Server returns: { success: false, error: { message: "Unauthorized" } }
     * Result: SmartForm shows error modal with "Unauthorized" message
     */
    handleErrorResponse?: boolean;

    /**
     * Whether to automatically scroll + glow the first invalid field
     * after a failed submit attempt. Triggers when:
     *
     *   - the submit pipeline rejects locally (validation failure), OR
     *   - `submitFunc` rejects, OR
     *   - the server response carries `fieldErrors: Record<string, string>`
     *     that get propagated via `setFieldNotifications`
     *
     * Implementation: after the error path runs, the form calls
     * `navigation.zoomToFirstInvalid({ color: 'error' })` on the next
     * `requestAnimationFrame` so React state updates have committed
     * and the new "errored" field DOM is queryable.
     *
     * Opt-in by design — existing forms aren't affected. Set `true`
     * to enable for new forms; the UX win is significant on long
     * forms where the first error might be far above the submit
     * button.
     *
     * @default false
     */
    zoomOnSubmitError?: boolean;

    /**
     * Override the user-facing strings displayed by the lock-modal
     * progress UI during submission. All fields are optional; defaults
     * are plain English. Provide via your translation pipeline (e.g.
     * `t('form.progress.verifying')`) to localize the modal.
     *
     * `startingTitle` shows briefly at modal mount before the first step
     * advances; `savedShortLabel` is the brief "Saved" banner on success;
     * `defaultErrorMessage` is the fallback when a thrown error has no
     * message of its own.
     */
    progressStepLabels?: {
        verifying?: string;
        submitting?: string;
        startingTitle?: string;
        savedShortLabel?: string;
        defaultErrorMessage?: string;
    };

    /** if provided, this function is called before form submission. return false causes submission to be cancelled. can be async. */
    preSubmit?: (formValue: Record<string, any>, formRef: React.RefObject<HTMLFormElement>) => Promise<[boolean, Record<string, JsonValue>?]> | [boolean, Record<string, JsonValue>?];
    submitFunc?: (formValue: Record<string, JsonValue>, formRef: React.RefObject<HTMLFormElement>) => Promise<Record<any, any>>
    postSubmit?: (response: Record<any, any> | null, formRef: React.RefObject<HTMLFormElement>) => void;
    /**
     * When `true`, every registered field's `isChanged` flag is reset to
     * `false` after a *successful* submit — marking the form pristine again so
     * the "unsaved changes" indicator + the unsaved-changes NavigationGuard
     * clear, and a successful save isn't masked by a lingering dirty flag.
     *
     * Default `false` (legacy behaviour: the dirty flag persists until the host
     * re-mounts / re-initialises the form — e.g. via `router.refresh()` + new
     * `defaultValue`s, which does NOT clear the client-side field state on its
     * own). Opt in for stay-on-page forms (settings panels, inline editors)
     * that don't navigate away on save.
     */
    resetChangedOnSuccess?: boolean;
    includeCredential?: boolean; // default true (if the submission is to our backend)

    /**
     * Override the `fetch` implementation used by the built-in submit path
     * (the default JSON/form POST — NOT used when a custom `submitFunc` is
     * supplied). Must be `fetch`-compatible. Defaults to the global `fetch`.
     *
     * The motivating use: pass an interceptor that transparently handles an
     * auth step-up (a re-authentication prompt that then retries the request).
     * Because it wraps only the final POST, response parsing and error
     * handling are unchanged. A wrapper that never resolves (because it
     * navigated away) is supported — the form simply stays in its submitting
     * state while the browser leaves the page.
     */
    fetchImpl?: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
}

export interface formProps {
    name: string;
    ref: React.RefObject<any>;
    action?: string;
    method?: "get" | "post";
    onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
}

/** FORM SECTION & COMPLETION TYPES ================================================================================= */

/**
 * Read-only snapshot of a single field's state as seen by a section's isComplete predicate.
 * Only the boolean flags that matter for completion decisions are exposed — no values.
 */
export interface FieldStateSummary {
    name: string;
    isValid: boolean;
    isEmpty: boolean;
    isTouched: boolean;
    isChanged: boolean;
}

/**
 * Argument passed to a section's custom `isComplete` predicate.
 * `extraState` is whatever the caller passed via `customState` on `<FormSection>`.
 */
export interface IsCompleteArgs<T = unknown> {
    fields: FieldStateSummary[];
    extraState?: T;
}

/**
 * Predicate that decides whether a section is "complete".
 * Default predicate used when no override is supplied:
 *   ({ fields }) => fields.length > 0 && fields.every(f => f.isValid && !f.isEmpty)
 */
export type IsCompletePredicate<T = unknown> = (args: IsCompleteArgs<T>) => boolean;

/**
 * Internal registry entry created by `<FormSection>` and stored in `useSmartForm`'s
 * section ref. Refs to predicate and customState are used so that changing either
 * does NOT trigger re-registration — only a lightweight version bump re-computes
 * the aggregated completion state.
 */
export interface SectionRegistration {
    id: string;
    label: string;
    required: boolean;
    isCompleteRef: React.MutableRefObject<IsCompletePredicate<unknown> | undefined>;
    customStateRef: React.MutableRefObject<unknown>;
}

/**
 * Aggregated per-section state exposed on `formState.sections`.
 */
export interface SectionState {
    id: string;
    label: string;
    required: boolean;
    done: boolean;
    /** Names of fields bound to this section (ordered by registration). */
    fieldIds: string[];
}

/**
 * Aggregated form-level completion state exposed on `formState.completion`.
 * `pct` denominator is required-only — optional sections appear in `sections[]`
 * but don't affect `pct` or `isSubmittable`.
 */
export interface CompletionState {
    doneCount: number;
    requiredDoneCount: number;
    totalCount: number;
    requiredTotalCount: number;
    /** 0..100 integer. When `requiredTotalCount === 0` → `pct = 100`. */
    pct: number;
    /** First required section whose `done === false`, or null when all required are done. */
    nextIncomplete: SectionState | null;
    /** All required sections are done. When no sections are registered → true. */
    isSubmittable: boolean;
}

/**
 * Aggregated read-only form state derived from all registered field states.
 * Only metadata (validity, emptiness, etc.) — no field values exposed.
 */
export interface registerFormState {
    /** false if ANY field fails validation, or no fields registered */
    isValid: boolean;
    /** true if ALL children have isEmpty === true (or no fields registered) */
    isEmpty: boolean;
    /** true if ANY child has isTouched === true */
    isTouched: boolean;
    /** true if ANY child has isChanged === true */
    isChanged: boolean;
    /**
     * True while the form's submit pipeline is in flight (from the
     * moment `onSubmitFunc` runs until the promise resolves — success
     * OR failure). Use this to suppress NavigationGuard's "leave?"
     * modal during the user's own submit:
     *   `<NavigationGuard active={formState.isChanged && !formState.isSubmitting} />`
     * Flips back to `false` in the finally branch, so a thrown error
     * still re-enables guard logic.
     */
    isSubmitting: boolean;
    /** Number of registered fields */
    fieldCount: number;
    /** Number of fields failing validation */
    invalidFieldCount: number;
    /**
     * Derived submit gate.
     * When no FormSection is used: `isValid && !isEmpty` (legacy behavior).
     * When sections are used: also requires all REQUIRED sections to be done.
     */
    isSubmittable: boolean;
    /** Per-section aggregated state. Empty array when no FormSection is rendered. */
    sections: SectionState[];
    /** Form-wide completion aggregate. Required-only denominator. */
    completion: CompletionState;
}

export interface registerFormReturnType {
    registerFormProps: formProps;
    formState: registerFormState;

    /** Form-level message displayed in SmartFormNotificationBoard. */
    formMessage: {
        value: smartFormWarningType | null;
        set: (message: smartFormWarningType | null) => void;
    };

    /**
     * Set an external notification on a specific field. Pass null to clear.
     *
     * When `notification.type === 'error'`, the field auto-glows once
     * via the navigation API (red soft pulse). Use `{ silent: true }`
     * to skip the glow — useful for high-frequency setters or batch
     * clears that shouldn't flash every field.
     */
    setFieldNotification: (
        fieldName: string,
        notification: FieldNotification | null,
        options?: { silent?: boolean },
    ) => void;
    /** Clear a specific field's notification. */
    clearFieldNotification: (fieldName: string) => void;
    /**
     * Batch-set notifications on multiple fields at once.
     *
     * Same auto-glow-on-error behavior as `setFieldNotification` — every
     * `error`-typed entry in the map triggers a glow on its field. Use
     * `{ silent: true }` to suppress the glow burst.
     */
    setFieldNotifications: (
        map: Record<string, FieldNotification>,
        options?: { silent?: boolean },
    ) => void;
    /** Clear all field notifications across the form. */
    clearAllFieldNotifications: () => void;

    getFormValues: () => Promise<Record<string, any>>;
    submitFunctionHelper: (formValue: Record<string, any>, formRef: React.RefObject<HTMLFormElement>) => Promise<Record<any, any>>;
    inputRefs: {
        [key: string]: React.RefObject<any>;
    };

    /**
     * Navigation API — imperative scroll/glow/zoom primitives. Spread
     * onto `<SmartForm {...formProps}>` so the component can forward
     * it to the context for `useSmartFormNavigation()` consumers.
     *
     * Optional on the type for backwards-compat: callers that build
     * their own formProps manually (rare) won't have it, and
     * `<SmartForm>` falls back to a no-op API in that case. The
     * `useSmartForm` hook always populates it.
     */
    navigation?: import("../smartForm/navigation").SmartFormNavigationAPI;

    /**
     * Reactive field-value store API — same `{...formProps}` ride as
     * `navigation`. `<SmartForm>` forwards it to context so descendants
     * can use `useFieldValue` / `useFieldValues` / `useSmartFormValues`.
     *
     * Optional for backwards-compat: hand-assembled form props won't
     * have it and `<SmartForm>` falls back to a no-op store. The
     * `useSmartForm` hook always populates it.
     *
     * See `smartForm/values/fieldValueStore.ts` for the design.
     */
    valueStore?: import("../smartForm/values").SmartFormValueStoreAPI;

    /**
     * Subscribe to SUCCESSFUL submits. Fires at the same point in the
     * pipeline as `resetChangedOnSuccess` — after `postSubmit`, after the
     * dirty-flag reset, before the lock modal's success chrome. Returns an
     * unsubscribe function; a throwing listener is isolated (logged in dev)
     * and never turns a successful submit into a failed one.
     *
     * Exists because plugins are locked at `useSmartForm({ plugins })` time,
     * so anything composed later (e.g. a draft-persistence hook) cannot install
     * an `onSubmitSuccess` hook. Rides `{...formProps}` into `<SmartForm>`
     * and lands on the context.
     *
     * Optional for backwards-compat with hand-assembled form props; the
     * `useSmartForm` hook always populates it.
     */
    subscribeSubmitSuccess?: (callback: () => void) => () => void;
}

/** UseSmartForm FORM TYPE ========================================================================================== */
export type useSmartFormMode = "onChange" | "onBlur" | "onSubmit" | "all" | "onFocus" | "onInput";

export interface useSmartFormType {
    mode?: useSmartFormMode;

    /**
     * Plugins to install on this form. Each plugin's `install` runs
     * once on mount; plugins are LOCKED for the form's lifetime.
     *
     * Default plugins (autofill detection, server-error-response
     * handler) auto-install BEFORE these in the registration order,
     * so user plugins observe their effects. To replace a default,
     * disable it via `disableDefaultPlugins` and install your
     * customized variant here.
     *
     * @example
     * ```tsx
     * const { registerField, registerForm } = useSmartForm({
     *     mode: 'onChange',
     *     plugins: [myPlugin({ onEvent: console.log })],
     * });
     * ```
     */
    plugins?: import("../smartForm/plugins").SmartFormPlugin[];

    /**
     * Names of default plugins to skip auto-installing. Pass the
     * names from `DEFAULT_PLUGIN_NAMES`:
     *
     *   - `'autofill-detection'` — opt out of browser-autofill DOM polling
     *   - `'handle-error-response'` — opt out of automatic
     *     `{success: false}` → form/field notification mapping
     *
     * Pass `'all'` (or use `defaultPlugins: false` if added in the
     * future) to skip every default. Mostly useful for tests where
     * the polling timers are noise, or for forms with custom
     * response shapes that need their own response handler.
     *
     * @example
     * ```tsx
     * useSmartForm({
     *     disableDefaultPlugins: ['autofill-detection'],
     *     plugins: [myCustomAutofillDetector()],
     * });
     * ```
     */
    disableDefaultPlugins?: import("../smartForm/plugins").DefaultPluginName[];
}

// Updated interface for SmartForm ref
export interface useSmartFormRef {
    readonly value: any;

    customMethod?(): any;

    getFormData?(): { [k: string]: FormDataEntryValue };

    reset?(): void;
}

export type smartFormValue = JsonValue
export type smartFormValues = Record<string, smartFormValue>

