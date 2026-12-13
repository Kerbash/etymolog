/**
 * Helper utilities for useSmartForm hook.
 *
 * This module contains extracted helper functions to eliminate code duplication
 * and improve maintainability of the SmartForm system. All validation initialization,
 * field state creation, and state update logic is centralized here.
 *
 * @module useSmartFormHelpers
 */

import React from "react";
import type {
    smartFormWarningType,
    smartFormValidationType,
    smartFormAsyncValidator,
    registerFormState,
    FieldNotification,
    SectionState,
    CompletionState,
    SectionRegistration,
    FieldStateSummary,
    IsCompletePredicate,
    fieldOptions,
} from "./useSmartFormType";

/** Default debounce (ms) before an async validator fires after the last edit. */
export const DEFAULT_ASYNC_VALIDATOR_DEBOUNCE_MS = 350;

/**
 * How long (ms) an async validator may take before the probe is called off.
 *
 * While a probe is in flight the field is held INVALID so the form cannot be
 * submitted mid-check. That is right for a check that will answer — and a trap
 * for one that never does: "checking…" stayed up, and submit stayed blocked,
 * until the user typed again or left the page, because the probe's controller
 * only ever aborted on supersede / unmount (every wait should be bounded).
 * Past this bound the probe FAILS OPEN, exactly like a network
 * error already does: the checking state clears and the value passes the async
 * gate. That is safe for the same reason — the authoritative check runs
 * server-side at submit.
 */
export const DEFAULT_ASYNC_VALIDATOR_TIMEOUT_MS = 10_000;

/** Sentinel the probe deadline rejects with — told apart from the validator's own errors. */
const ASYNC_VALIDATOR_TIMED_OUT = Symbol("smart-form.asyncValidator.timedOut");

/**
 * Per-field runtime for in-flight async validation, owned by the hook (via a
 * `useRef`) so it survives handler-cache rebuilds. Keyed by field name.
 *  - `timer`      — pending debounce timeout (cleared when superseded)
 *  - `controller` — AbortController for the in-flight probe (aborted when superseded)
 *  - `token`      — monotonically-increasing supersede token; a probe whose
 *                   token no longer matches the entry's is stale and drops.
 */
export type AsyncValidationRuntimeEntry = {
    timer: ReturnType<typeof setTimeout> | null;
    controller: AbortController | null;
    token: number;
};
export type AsyncValidationRuntime = Map<string, AsyncValidationRuntimeEntry>;

/** Async-validation wiring passed into {@link createValidateValueHandler}. */
export interface AsyncValidationConfig {
    asyncValidator?: smartFormAsyncValidator;
    debounceMs?: number;
    /** Overrides {@link DEFAULT_ASYNC_VALIDATOR_TIMEOUT_MS} for this field's probe. */
    timeoutMs?: number;
    /** Hook-owned per-field runtime map (see {@link AsyncValidationRuntime}). */
    runtime?: AsyncValidationRuntime;
}

/**
 * Internal state structure for each field in the form.
 * Tracks the current status and validation state of individual form fields.
 *
 * This interface was moved from useSmartForm.tsx to allow helpers to use it.
 */
export interface FieldState {
    isEmpty: boolean;
    isTouched: boolean;
    /** Validator-managed warning. Null means validation passed. */
    validation: smartFormWarningType | null;
    /** Internal validity flag — drives isValid on public API and computeFormState. */
    isInputValid: boolean;
    isChanged: boolean;
    /** External notification set by form or field code. */
    notification: FieldNotification | null;
    /**
     * True while a debounced async validator probe is in flight. The field is
     * held invalid (`isInputValid: false`) for the duration so submit is gated;
     * inputs render a "checking…" spinner. Optional/undefined ⇒ not validating
     * (keeps every existing field state backward-compatible).
     */
    isValidating?: boolean;
}

/**
 * Determines if a field value should be considered empty.
 *
 * A value is empty if it is undefined, null, or an empty string.
 * This is used to set the isEmpty state for form fields across
 * the SmartForm system.
 *
 * **Use Cases:**
 * - Initial field state calculation
 * - Field reset state calculation
 * - Runtime isEmpty state updates
 *
 * @param value - The value to check
 * @returns true if the value is empty, false otherwise
 *
 * @example
 * ```typescript
 * calculateIsEmpty(undefined)  // true
 * calculateIsEmpty(null)       // true
 * calculateIsEmpty('')         // true
 * calculateIsEmpty('  ')       // false (whitespace is not empty)
 * calculateIsEmpty('hello')    // false
 * calculateIsEmpty(0)          // false (number 0 is not empty)
 * calculateIsEmpty(false)      // false (boolean false is not empty)
 * ```
 */
// Intentionally does NOT trim whitespace — this tracks UI emptiness (what the user sees),
// not validation semantics. Trimming happens in server-side validation, not here.
export const calculateIsEmpty = (value: any): boolean => {
    return value === undefined || value === '' || value === null;
};

/**
 * Result object returned by initializeFieldValidation.
 */
export interface ValidationInitResult {
    /**
     * Validation warning to display to the user.
     * May be null if validation passed OR if showWarningOnInitial is false.
     */
    validation: smartFormWarningType | null;

    /**
     * Actual validation state.
     * Always reflects the true validity regardless of warning visibility.
     */
    isValid: boolean;

    /**
     * The actual validation result from the validator (before showWarningOnInitial suppression).
     * Useful for internal tracking and debugging.
     */
    actualValidation: smartFormWarningType | null;
}

/**
 * Initializes validation state for a field based on its validator configuration.
 *
 * This function only handles validator-based initialization. External notifications
 * (defaultNotification) are handled separately by the caller when building FieldState.
 *
 * **Priority system:**
 * 1. **validation rules** - If validation exists, runs validator on defaultValue (or empty string)
 * 2. **no validation** - Field is considered valid by default
 *
 * **showWarningOnInitial Behavior:**
 * - When `true`: Validation result is shown immediately if validation fails
 * - When `false`: Validation result is suppressed until user interacts with field
 * - **Important**: `isValid` is ALWAYS set correctly regardless of display visibility
 * - Form submission is blocked if `isValid = false`, even if validation is hidden
 *
 * @param defaultValue - The initial value of the field
 * @param validation - Validation configuration from fieldOptions
 * @param fieldName - Name of the field (for validator context)
 * @param showWarningOnInitial - Whether to show validation on initialization (default: false)
 * @returns Object containing validation, isValid, and actualValidation
 *
 * @example
 * ```typescript
 * // Case 1: Field with required validation, no default value, suppress display
 * const result = initializeFieldValidation(
 *   undefined,
 *   TextInputValidator({ required: { value: true, message: 'Required' } }),
 *   'username',
 *   false
 * );
 * // result = {
 * //   validation: null,              // Display suppressed
 * //   isValid: false,                // But field is still invalid
 * //   actualValidation: {...}        // Actual result stored
 * // }
 *
 * // Case 2: Field with validation, valid default value
 * const result = initializeFieldValidation(
 *   'john@example.com',
 *   TextInputValidator({ pattern: /^[\w-\.]+@([\w-]+\.)+[\w-]{2,4}$/ }),
 *   'email',
 *   true
 * );
 * // result = { validation: null, isValid: true, actualValidation: null }
 * ```
 */
export const initializeFieldValidation = (
    defaultValue: any,
    validation: smartFormValidationType | undefined,
    fieldName: string,
    showWarningOnInitial: boolean = false
): ValidationInitResult => {
    let validationResult: smartFormWarningType | null = null;
    let actualValidation: smartFormWarningType | null = null;
    let isValid: boolean;

    if (validation) {
        // Always run validator if validation exists, even if defaultValue is undefined.
        // Validate against defaultValue if provided, otherwise validate empty string.
        const valueToValidate = defaultValue !== undefined ? defaultValue : '';
        const validatorOutput = validation.validator(valueToValidate, fieldName);

        // Store the actual result for internal tracking
        actualValidation = validatorOutput;

        // Apply showWarningOnInitial logic
        // If validation failed AND warnings should be suppressed initially, set to null
        if (validatorOutput !== null && !showWarningOnInitial) {
            validationResult = null;  // Suppress display
        } else {
            validationResult = validatorOutput;
        }

        // isValid is based on actual validation result, NOT display visibility
        // This ensures form submission is blocked for invalid fields even if display is hidden
        isValid = validatorOutput === null;
    } else {
        // No validation rules = valid by default
        isValid = true;
    }

    return { validation: validationResult, isValid, actualValidation };
};

/**
 * Creates the initial FieldState object for a newly registered or reset field.
 *
 * **FieldState Properties:**
 * - `isEmpty`: Calculated from defaultValue using calculateIsEmpty()
 * - `isTouched`: Always false on initialization
 * - `validation`: From validator initialization (may be null if valid or suppressed)
 * - `isInputValid`: From validator initialization (true validity, ignoring display suppression)
 * - `isChanged`: Always false on initialization
 * - `notification`: From defaultNotification if provided, otherwise null
 *
 * @param defaultValue - The initial value of the field
 * @param validation - The validation result (may be null if valid or suppressed)
 * @param isValid - The validation status
 * @param notification - Optional initial notification (from defaultNotification)
 * @returns A complete FieldState object ready for use
 */
export const createInitialFieldState = (
    defaultValue: any,
    validation: smartFormWarningType | null,
    isValid: boolean,
    notification?: FieldNotification | null
): FieldState => ({
    isEmpty: calculateIsEmpty(defaultValue),
    isTouched: false,
    validation: validation,
    isInputValid: isValid,
    isChanged: false,
    notification: notification ?? null,
    isValidating: false,
});

/**
 * Resolves which warning to display for a field based on validation and notification state.
 *
 * Priority:
 * 1. If notification is prioritized → show notification
 * 2. If validation warning exists → show validation
 * 3. If notification exists (non-prioritized) → show notification
 * 4. Otherwise → null (nothing to display)
 */
export const resolveDisplay = (
    validation: smartFormWarningType | null,
    notification: FieldNotification | null
): smartFormWarningType | null => {
    if (notification?.prioritized) {
        return { type: notification.type, message: notification.message };
    }
    if (validation) {
        return validation;
    }
    if (notification) {
        return { type: notification.type, message: notification.message };
    }
    return null;
};

/**
 * Updates a field's state with partial updates following the SmartForm state pattern.
 *
 * This utility reduces boilerplate when updating individual field state properties.
 * It follows the immutable state update pattern required by React's setState.
 *
 * **Pattern:**
 * ```typescript
 * setFieldStates(prev => ({
 *   ...prev,
 *   [fieldName]: { ...prev[fieldName], ...updates }
 * }));
 * ```
 *
 * @param setFieldStates - The setState function from useSmartForm
 * @param fieldName - The name of the field to update
 * @param updates - Partial FieldState object with properties to update
 *
 * @example
 * ```typescript
 * // Instead of this verbose pattern:
 * setFieldStates(prev => ({
 *   ...prev,
 *   ['username']: {...prev['username'], isTouched: true, isEmpty: false}
 * }));
 *
 * // Use this cleaner helper:
 * updateFieldState(setFieldStates, 'username', {
 *   isTouched: true,
 *   isEmpty: false
 * });
 *
 * // Single property update:
 * updateFieldState(setFieldStates, 'email', { validation: null });
 * ```
 */
export const updateFieldState = (
    setFieldStates: React.Dispatch<React.SetStateAction<Record<string, FieldState>>>,
    fieldName: string,
    updates: Partial<FieldState>
): void => {
    setFieldStates(prev => ({
        ...prev,
        [fieldName]: { ...prev[fieldName], ...updates }
    }));
};

/**
 * Factory function that creates a field state property object with value and setter.
 *
 * This is used to generate the fieldState return object in registerField.
 * Properties with { value, setter } pairs (isEmpty, isTouched, isChanged) follow
 * the same pattern: `{ value, setXxx }` where `setXxx` is a function that updates
 * only that specific property.
 *
 * **Why This Helper Exists:**
 * The registerField return object has multiple { value, setter } property definitions.
 * This helper eliminates the duplication by generating these properties programmatically.
 *
 * @param currentValue - The current value of the state property
 * @param setFieldStates - The setState function from useSmartForm
 * @param fieldName - The name of the field
 * @param propertyKey - The key in FieldState to update (e.g., 'isTouched', 'validation')
 * @returns Object with value getter and setter function
 *
 * @example
 * ```typescript
 * // Create isTouched property
 * const isTouchedProperty = createFieldStateSetter(
 *   fieldState.isTouched,
 *   setFieldStates,
 *   'username',
 *   'isTouched'
 * );
 * // Returns: {
 * //   value: false,
 * //   setter: (val) => { setFieldStates(...) }
 * // }
 *
 * // Use in registerField return:
 * fieldState: {
 *   isEmpty: createFieldStateSetter(fieldState.isEmpty, setFieldStates, name, 'isEmpty'),
 *   isTouched: createFieldStateSetter(fieldState.isTouched, setFieldStates, name, 'isTouched'),
 *   // ... etc
 * }
 * ```
 *
 * **Note:** The return object uses `setter` as the key, not `setXxx`. The calling
 * code should rename it appropriately (e.g., `{ value, setter: setIsEmpty }`).
 */
export const createFieldStateSetter = <T>(
    currentValue: T,
    setFieldStates: React.Dispatch<React.SetStateAction<Record<string, FieldState>>>,
    fieldName: string,
    propertyKey: keyof FieldState
): { value: T; setter: (value: T) => void } => ({
    value: currentValue,
    setter: (value: T) => {
        setFieldStates(prev => ({
            ...prev,
            [fieldName]: { ...prev[fieldName], [propertyKey]: value }
        }));
    }
});

/**
 * ============================================================================================
 * DYNAMIC FIELD HANDLER FACTORIES
 * ============================================================================================
 *
 * These factory functions create event handlers for form fields WITHOUT using React hooks.
 * This is critical for supporting dynamic field registration (e.g., adding/removing rows in a table)
 * because calling hooks inside a callback violates React's Rules of Hooks.
 *
 * **Previous Architecture Problem:**
 * The old `registerField` function called `useCallback` inside itself for handlers like
 * `handleSetTouched`, `handleSetEmpty`, etc. Since `registerField` is called during render
 * for each field, adding a new field (like a table row) would increase the hook count,
 * causing the error: "Rendered more hooks than during the previous render"
 *
 * **New Architecture:**
 * These factory functions are pure JavaScript functions that return handlers.
 * The handlers close over the state setter and field name, providing stable references
 * without involving React hooks. This allows fields to be registered/unregistered dynamically.
 *
 * @module useSmartFormHelpers/handlers
 */

/**
 * Creates a handler that marks a field as touched.
 *
 * @param setFieldStates - The setState function from useSmartForm
 * @param fieldName - The name of the field
 * @returns A function that sets isTouched to true for the field
 */
export const createSetTouchedHandler = (
    setFieldStates: React.Dispatch<React.SetStateAction<Record<string, FieldState>>>,
    fieldName: string
): (() => void) => {
    return () => {
        setFieldStates(prev => {
            const currentField = prev[fieldName];
            if (currentField?.isTouched === true) {
                return prev; // Optimization: avoid unnecessary update
            }
            return {
                ...prev,
                [fieldName]: { ...prev[fieldName], isTouched: true }
            };
        });
    };
};

/**
 * Creates a handler that updates the isEmpty state based on input value.
 *
 * @param setFieldStates - The setState function from useSmartForm
 * @param fieldName - The name of the field
 * @returns A function that calculates and sets isEmpty based on the event value
 */
export const createSetEmptyHandler = (
    setFieldStates: React.Dispatch<React.SetStateAction<Record<string, FieldState>>>,
    fieldName: string
): ((event: React.ChangeEvent<HTMLInputElement>) => void) => {
    return (event: React.ChangeEvent<HTMLInputElement>) => {
        const value = event.currentTarget?.value || event.target.value;
        const isEmpty = calculateIsEmpty(value);

        setFieldStates(prev => {
            const currentField = prev[fieldName];
            if (currentField?.isEmpty === isEmpty) {
                return prev; // Optimization: avoid unnecessary update
            }
            return {
                ...prev,
                [fieldName]: { ...prev[fieldName], isEmpty }
            };
        });
    };
};

/**
 * Creates a handler that marks a field as changed (dirty) on user input.
 *
 * The native onChange/onInput chain previously only tracked `isEmpty` — so a
 * native input (LabelShiftTextInput → FancyTextInput) edit that stayed
 * non-empty (e.g. "Title" → "Title edited") never flipped `isChanged`, leaving
 * `formState.isChanged` false. That silently broke every `isChanged`-gated
 * affordance (stay-on-page "unsaved changes" bars, `NavigationGuard`) for plain
 * text fields; only the imperative `setFieldValue` path (custom inputs) flipped
 * it. This
 * makes native edits consistent with that path — set `isChanged: true` on input.
 *
 * Mirrors `setFieldValue`'s unconditional-true semantics (a field that's edited
 * is dirty, even if subsequently reverted to its original value — the imperative
 * path behaves the same; `resetField` / `resetChangedOnSuccess` clear it). The
 * already-`true` short-circuit keeps a typing burst from re-rendering per key.
 *
 * EXCEPTION — self-managed inputs: an input that maintains its OWN baseline
 * diff (a rich-text or custom editor) calls
 * `fieldState.isChanged.setIsChanged(value !== baseline)` on every edit, which
 * is MORE accurate than this handler's blanket `true` — it clears again when
 * the user reverts to the original value. This handler runs after the input's
 * own onChange in the event chain, so without an escape hatch it CLOBBERED
 * that accurate `false` on every keystroke: type a char, delete it, and the
 * field stayed dirty forever (Save enabled, NavigationGuard armed, for a form
 * that is byte-identical to its baseline). Such inputs stamp
 * `smartFormSelfManagedIsChanged: true` on the events they emit, and this
 * handler yields to them. Native inputs (no marker, no baseline of their own)
 * keep the unconditional-true behaviour this handler exists for.
 */
export const createSetChangedHandler = (
    setFieldStates: React.Dispatch<React.SetStateAction<Record<string, FieldState>>>,
    fieldName: string
): ((event?: any) => void) => {
    return (event?: any) => {
        if (event?.smartFormSelfManagedIsChanged === true) {
            return; // the input's own baseline diff already set isChanged
        }
        setFieldStates(prev => {
            const currentField = prev[fieldName];
            if (currentField?.isChanged === true) {
                return prev; // Optimization: already dirty — no re-render
            }
            return {
                ...prev,
                [fieldName]: { ...prev[fieldName], isChanged: true }
            };
        });
    };
};

/**
 * Optional plugin lifecycle hooks the validate-handler can call.
 * Wired by the smart-form runtime to the plugin dispatcher;
 * undefined for backward-compat callers that don't use plugins.
 */
export interface ValidationLifecycleCallbacks {
    /** Fires before the validator runs. */
    onValidationStart?: (fieldName: string, value: any) => void;
    /** Fires when the validator throws (caught + suppressed otherwise). */
    onValidationError?: (fieldName: string, value: any, error: Error) => void;
}

/**
 * Creates an async validation handler for a field.
 *
 * @param setFieldStates - The setState function from useSmartForm
 * @param fieldName - The name of the field
 * @param validatorFunc - The validator function (or null/undefined if no validation)
 * @param onValidated - Optional callback when validation passes
 * @param lifecycle - Optional plugin lifecycle hooks (start/error)
 * @param asyncConfig - Optional async-validator wiring. When an `asyncValidator`
 *   is supplied, the core runs it AFTER the sync validator passes — debounced,
 *   abortable, and stale-dropped — holding the field invalid (`isValidating`)
 *   until it resolves. Omitting it preserves the original sync-only behavior.
 * @returns An async function that validates the value and updates field state
 */
export const createValidateValueHandler = (
    setFieldStates: React.Dispatch<React.SetStateAction<Record<string, FieldState>>>,
    fieldName: string,
    validatorFunc: ((value: any) => smartFormWarningType | null) | undefined,
    onValidated?: (event: React.ChangeEvent<HTMLInputElement>, value: any) => void,
    lifecycle?: ValidationLifecycleCallbacks,
    asyncConfig?: AsyncValidationConfig
): ((event: React.ChangeEvent<HTMLInputElement>, value: any) => Promise<void>) => {
    return async (event: React.ChangeEvent<HTMLInputElement>, value: any) => {
        // Fire start lifecycle BEFORE the validator runs so observers
        // see the start event regardless of pass/fail/throw outcome.
        try {
            lifecycle?.onValidationStart?.(fieldName, value);
        } catch (e) {
            if (process.env.NODE_ENV !== "production") {
                console.error(
                    `[smart-form:validate] onValidationStart callback for "${fieldName}" threw:`,
                    e,
                );
            }
        }

        try {
            // Run validator if it exists
            const validationResult = validatorFunc ? validatorFunc(value) : null;

            // If there are no errors and validator ran, run onValidated callback
            if (validatorFunc && validationResult === null && onValidated) {
                onValidated(event, value);
            }

            // ── Async availability gate ──────────────────────────────────────
            // The async validator runs ONLY when the sync validator passed and
            // the value is non-empty. The core owns the debounce / abort /
            // stale-drop so no call site re-implements that dance.
            const asyncValidator = asyncConfig?.asyncValidator;
            const runtime = asyncConfig?.runtime;
            const willRunAsync =
                !!asyncValidator && validationResult === null && !calculateIsEmpty(value);

            // Any edit supersedes a prior in-flight probe — cancel it. This also
            // covers the sync-fail / field-cleared paths (no new probe is
            // scheduled below, but a stale one must still be torn down).
            const priorEntry = runtime?.get(fieldName);
            if (priorEntry) {
                if (priorEntry.timer) {
                    clearTimeout(priorEntry.timer);
                    priorEntry.timer = null;
                }
                if (priorEntry.controller) {
                    priorEntry.controller.abort();
                    priorEntry.controller = null;
                }
                priorEntry.token++;
            }

            // Update field state only if there are changes to avoid unnecessary re-renders
            setFieldStates(prev => {
                const currentField = prev[fieldName];

                // Check if notification should be auto-cleared (removeOnChange defaults to true)
                const shouldClearNotification =
                    currentField?.notification != null &&
                    currentField.notification.removeOnChange !== false;

                // No sync validator AND no async probe to launch: preserve the
                // original light-touch behavior (only clear an auto-clear
                // notification; never fabricate validity). A lingering
                // isValidating flag is still cleared for safety.
                if (!validatorFunc && !willRunAsync) {
                    const needsValidatingReset = currentField?.isValidating === true;
                    if (!shouldClearNotification && !needsValidatingReset) return prev;
                    return {
                        ...prev,
                        [fieldName]: {
                            ...currentField,
                            ...(shouldClearNotification ? { notification: null } : {}),
                            ...(needsValidatingReset ? { isValidating: false } : {}),
                        },
                    };
                }

                // A pending async probe holds the field invalid so isSubmittable
                // stays false until the server answers.
                const newIsValid = willRunAsync ? false : validationResult === null;

                // Deep comparison without JSON.stringify
                const validationChanged =
                    currentField?.validation?.message !== validationResult?.message ||
                    currentField?.validation?.type !== validationResult?.type;
                const validatingChanged =
                    (currentField?.isValidating ?? false) !== willRunAsync;

                if (
                    currentField?.isInputValid === newIsValid &&
                    !validationChanged &&
                    !shouldClearNotification &&
                    !validatingChanged
                ) {
                    return prev;
                }

                return {
                    ...prev,
                    [fieldName]: {
                        ...currentField,
                        validation: validationResult,
                        isInputValid: newIsValid,
                        isValidating: willRunAsync,
                        ...(shouldClearNotification ? { notification: null } : {}),
                    }
                };
            });

            // Schedule the debounced probe. Each probe owns a supersede `token`;
            // when it resolves it writes state only if still the latest, then
            // feeds `isInputValid` like any other validator. Network failure
            // fails OPEN — a flaky connection never traps the user, and the
            // authoritative uniqueness check still runs server-side at submit.
            if (willRunAsync && runtime && asyncValidator) {
                let entry = runtime.get(fieldName);
                if (!entry) {
                    entry = { timer: null, controller: null, token: 0 };
                    runtime.set(fieldName, entry);
                }
                const probeEntry = entry;
                const myToken = probeEntry.token;
                const controller = new AbortController();
                probeEntry.controller = controller;
                probeEntry.timer = setTimeout(() => {
                    probeEntry.timer = null;
                    void (async () => {
                        // BOUNDED — see DEFAULT_ASYNC_VALIDATOR_TIMEOUT_MS. The
                        // race settles the probe even if the validator ignores
                        // its signal; the abort also cancels the request for
                        // validators that honour it.
                        let timedOut = false;
                        let deadlineTimer: ReturnType<typeof setTimeout> | undefined;
                        const deadline = new Promise<never>((_resolve, reject) => {
                            deadlineTimer = setTimeout(() => {
                                timedOut = true;
                                reject(ASYNC_VALIDATOR_TIMED_OUT);
                                controller.abort();
                            }, asyncConfig?.timeoutMs ?? DEFAULT_ASYNC_VALIDATOR_TIMEOUT_MS);
                        });
                        try {
                            const pending = Promise.resolve(asyncValidator(value, controller.signal));
                            // Losing the race must not leave an unhandled rejection behind.
                            pending.catch(() => {});
                            const asyncResult = await Promise.race([pending, deadline]);
                            // Drop stale / aborted results — only the latest probe writes.
                            if (probeEntry.token !== myToken || controller.signal.aborted) return;
                            // A `success`-typed result is positive feedback ("available!"),
                            // NOT an error — keep the field valid so it stays submittable
                            // while still surfacing the green message/✓.
                            const asyncIsValid =
                                asyncResult === null || asyncResult.type === "success";
                            setFieldStates(prev => {
                                const cur = prev[fieldName];
                                if (!cur) return prev;
                                return {
                                    ...prev,
                                    [fieldName]: {
                                        ...cur,
                                        validation: asyncResult,
                                        isInputValid: asyncIsValid,
                                        isValidating: false,
                                    },
                                };
                            });
                        } catch (err) {
                            // An abort is "superseded by a newer edit — say
                            // nothing" ONLY when it was not our own deadline:
                            // a timed-out probe is aborted too, and must still
                            // fall through to the fail-open below.
                            if (!timedOut && (err as { name?: string })?.name === "AbortError") return;
                            if (probeEntry.token !== myToken) return;
                            // Fail open: clear the checking state and let the value
                            // pass the async gate (keep whatever sync validity stands).
                            setFieldStates(prev => {
                                const cur = prev[fieldName];
                                if (!cur) return prev;
                                return {
                                    ...prev,
                                    [fieldName]: {
                                        ...cur,
                                        isValidating: false,
                                        isInputValid: cur.validation == null,
                                    },
                                };
                            });
                        } finally {
                            if (deadlineTimer !== undefined) clearTimeout(deadlineTimer);
                        }
                    })();
                }, asyncConfig?.debounceMs ?? DEFAULT_ASYNC_VALIDATOR_DEBOUNCE_MS);
            }
        } catch (err) {
            console.error('Unexpected validation error', err);
            try {
                lifecycle?.onValidationError?.(
                    fieldName,
                    value,
                    err instanceof Error ? err : new Error(String(err)),
                );
            } catch (e) {
                if (process.env.NODE_ENV !== "production") {
                    console.error(
                        `[smart-form:validate] onValidationError callback for "${fieldName}" threw:`,
                        e,
                    );
                }
            }
            setFieldStates(prev => ({
                ...prev,
                [fieldName]: {
                    ...prev[fieldName],
                    validation: {
                        message: 'Validation error occurred',
                        type: 'error',
                    },
                    isInputValid: false
                }
            }));
        }
    };
};

/**
 * Creates a handler that wraps validation to handle both regular inputs and file inputs.
 *
 * @param validateValueHandler - The validation handler created by createValidateValueHandler
 * @returns A function that extracts the appropriate value from the event and validates it
 */
export const createValidationEventHandler = (
    validateValueHandler: ((event: React.ChangeEvent<HTMLInputElement>, value: any) => Promise<void>) | null
): ((event: React.ChangeEvent<HTMLInputElement> | React.FocusEvent<HTMLInputElement>) => Promise<void>) => {
    return async (event: React.ChangeEvent<HTMLInputElement> | React.FocusEvent<HTMLInputElement>) => {
        if (!validateValueHandler) return;

        // Check if this is a file input
        const isFileInput = event.target.type === 'file';

        // For file inputs, use .files; for regular inputs, use .value
        const value = isFileInput ? event.target.files : event.target.value;

        await validateValueHandler(event as React.ChangeEvent<HTMLInputElement>, value);
    };
};

/**
 * Creates a reset handler for a field that restores it to its initial state.
 *
 * ## The editor write is capability-detected, never assumed
 *
 * `getInputRef()` returns whatever the field's `ref` was attached to. For a
 * native `<input>` that is a DOM node with a writable `value`. For a custom
 * input it is an IMPERATIVE HANDLE, and many of them
 * (selects, switches, rich-text editors, galleries) publish
 * `{ get value(), setValue() }` — a GETTER-ONLY
 * accessor. Assigning to one THROWS in strict mode (all module code is
 * strict), which is how a single custom field could abort a whole
 * `resetField` loop mid-way (a draft discard resets every restored field in
 * one pass).
 *
 * So: prefer `setValue()`, fall back to the property assignment, and let
 * neither escape. A reset must never throw per-field — the field state above
 * has already been reset, and the value store (written by the `resetField`
 * wrapper in `useSmartForm`) stays authoritative for readers either way.
 *
 * @param setFieldStates - The setState function from useSmartForm
 * @param fieldName - The name of the field
 * @param getInitialOptions - Function that returns the initial field options
 * @param getInputRef - Function that returns the input ref for this field
 * @returns A function that resets the field to its initial state
 */
export const createResetFieldHandler = (
    setFieldStates: React.Dispatch<React.SetStateAction<Record<string, FieldState>>>,
    fieldName: string,
    getInitialOptions: () => fieldOptions | undefined,
    getInputRef: () => React.RefObject<HTMLInputElement> | undefined
): (() => void) => {
    return () => {
        const initialOptions = getInitialOptions();
        if (!initialOptions) {
            console.warn(`Cannot reset field "${fieldName}": initial options not found`);
            return;
        }

        // `??` (not `||`) so legitimate falsy defaults like `false`,
        // `''`, and `0` survive a reset — `||` would coerce them to
        // undefined and silently drop the registrar's intent.
        const defaultValue = initialOptions.defaultValue ?? undefined;
        const showWarningOnInitial = initialOptions.showWarningOnInitial === true;

        const { validation, isValid } = initializeFieldValidation(
            defaultValue,
            initialOptions.validation,
            fieldName,
            showWarningOnInitial
        );

        const newFieldState = createInitialFieldState(
            defaultValue,
            validation,
            isValid,
            initialOptions.defaultNotification ?? null
        );
        setFieldStates(prev => ({
            ...prev,
            [fieldName]: newFieldState
        }));

        // Write the editor back to its initial value — same capability
        // ladder as `setFieldValue` in useSmartForm (imperative `setValue`
        // first, property assignment second, both non-throwing).
        const inputRef = getInputRef();
        const inputElement = inputRef?.current;
        if (inputElement) {
            const resetValue = defaultValue !== undefined ? defaultValue : '';
            const imperativeSetValue = (inputElement as any).setValue;
            if (typeof imperativeSetValue === 'function') {
                try {
                    imperativeSetValue.call(inputElement, resetValue);
                } catch {
                    // The handle rejected the write; fieldState + store are
                    // already reset, which is what the rest of the form reads.
                }
            } else {
                try {
                    (inputElement as any).value = resetValue;
                } catch {
                    // Getter-only accessor (`get value()` with no setter) —
                    // assignment throws in strict mode. Nothing to recover.
                }
            }
        }
    };
};

/**
 * Interface for all handlers associated with a field.
 * Used by the handler registry for caching.
 */
export interface FieldHandlers {
    handleSetTouched: () => void;
    handleSetEmpty: (event: React.ChangeEvent<HTMLInputElement>) => void;
    handleSetChanged: () => void;
    validateValue: ((event: React.ChangeEvent<HTMLInputElement>, value: any) => Promise<void>) | null;
    handleValidation: ((event: React.ChangeEvent<HTMLInputElement> | React.FocusEvent<HTMLInputElement>) => Promise<void>) | null;
    resetField: () => void;
}

/**
 * Default, section-less completion state used when no `<FormSection>` is rendered.
 * `pct: 100` and `isSubmittable: true` are vacuously true when no sections exist —
 * the top-level `registerFormState.isSubmittable` still enforces `isValid && !isEmpty`
 * in that case, so an empty form isn't actually submittable.
 */
export const EMPTY_COMPLETION_STATE: CompletionState = {
    doneCount: 0,
    requiredDoneCount: 0,
    totalCount: 0,
    requiredTotalCount: 0,
    pct: 100,
    nextIncomplete: null,
    isSubmittable: true,
};

/**
 * Computes aggregated form-level state from all registered field states,
 * optionally merging in per-section completion data.
 *
 * Pure function — no hooks, safe to call anywhere.
 *
 * **Backwards compat:** When `sections` and `completion` are omitted (or empty /
 * default), `isSubmittable` reduces to the legacy `isValid && !isEmpty` rule. When
 * sections ARE present, `isSubmittable` additionally requires all required sections
 * to be done (via `completion.isSubmittable`).
 */
export const computeFormState = (
    fieldStates: Record<string, FieldState>,
    sections: SectionState[] = [],
    completion: CompletionState = EMPTY_COMPLETION_STATE,
    isSubmitting: boolean = false,
): registerFormState => {
    const fields = Object.values(fieldStates);
    const fieldCount = fields.length;
    const isValid = fieldCount > 0 && fields.every(f => f.isInputValid);
    const isEmpty = fieldCount === 0 || fields.every(f => f.isEmpty);
    const isTouched = fields.some(f => f.isTouched);
    const isChanged = fields.some(f => f.isChanged);
    const invalidFieldCount = fields.filter(f => !f.isInputValid).length;

    const legacySubmittable = isValid && !isEmpty;
    const isSubmittable = sections.length === 0
        ? legacySubmittable
        : legacySubmittable && completion.isSubmittable;

    return {
        isValid,
        isEmpty,
        isTouched,
        isChanged,
        isSubmitting,
        fieldCount,
        invalidFieldCount,
        isSubmittable,
        sections,
        completion,
    };
};

/**
 * ============================================================================================
 * SECTION + COMPLETION COMPUTATION
 * ============================================================================================
 */

/**
 * Default section completion predicate.
 * A section is "complete" when it has at least one registered field AND every field is
 * both valid and non-empty. Sections with no fields default to "not done" so that a required
 * empty section blocks submission.
 */
export const defaultIsComplete: IsCompletePredicate = ({ fields }) =>
    fields.length > 0 && fields.every(f => f.isValid && !f.isEmpty);

/**
 * Build a stable FieldStateSummary from internal FieldState.
 * Summary exposes only the boolean flags needed for completion decisions — never values.
 */
const toFieldSummary = (name: string, field: FieldState): FieldStateSummary => ({
    name,
    isValid: field.isInputValid,
    isEmpty: field.isEmpty,
    isTouched: field.isTouched,
    isChanged: field.isChanged,
});

/**
 * Pure aggregator that turns raw field states + a section registry + a field→section map
 * into the section and completion state exposed on `formState`.
 *
 * - Iterates sections in registration order (map insertion order).
 * - Orphan fields (unbound to any section) simply aren't counted toward any section.
 * - `pct` uses required-only denominator. When no required sections exist, `pct = 100`.
 * - `nextIncomplete` is the first REQUIRED section that isn't done.
 * - `isSubmittable` on CompletionState is true when all required sections are done
 *   (vacuously true with zero required sections — the caller's `registerFormState`
 *   still enforces the field-level `isValid && !isEmpty` floor).
 */
export const computeSectionsAndCompletion = (
    fieldStates: Record<string, FieldState>,
    sectionRegistry: Record<string, SectionRegistration>,
    fieldSectionMap: Record<string, string>,
): { sections: SectionState[]; completion: CompletionState } => {
    // Invert field→section map into section→field[] for efficient per-section field lookup.
    const sectionFieldLists: Record<string, string[]> = {};
    for (const [fieldName, sectionId] of Object.entries(fieldSectionMap)) {
        if (!sectionFieldLists[sectionId]) sectionFieldLists[sectionId] = [];
        sectionFieldLists[sectionId].push(fieldName);
    }

    const sections: SectionState[] = Object.values(sectionRegistry).map((reg) => {
        const fieldIds = sectionFieldLists[reg.id] ?? [];
        const fieldSummaries: FieldStateSummary[] = fieldIds
            .map((name) => fieldStates[name] ? toFieldSummary(name, fieldStates[name]) : null)
            .filter((s): s is FieldStateSummary => s !== null);

        const predicate = reg.isCompleteRef.current ?? defaultIsComplete;
        const done = predicate({ fields: fieldSummaries, extraState: reg.customStateRef.current });

        return {
            id: reg.id,
            label: reg.label,
            required: reg.required,
            done,
            fieldIds,
        };
    });

    const totalCount = sections.length;
    const doneCount = sections.filter(s => s.done).length;
    const requiredSections = sections.filter(s => s.required);
    const requiredTotalCount = requiredSections.length;
    const requiredDoneCount = requiredSections.filter(s => s.done).length;
    const pct = requiredTotalCount === 0
        ? 100
        : Math.round((requiredDoneCount / requiredTotalCount) * 100);
    const nextIncomplete = requiredSections.find(s => !s.done) ?? null;
    const isSubmittable = requiredDoneCount === requiredTotalCount;

    return {
        sections,
        completion: {
            doneCount,
            requiredDoneCount,
            totalCount,
            requiredTotalCount,
            pct,
            nextIncomplete,
            isSubmittable,
        },
    };
};

