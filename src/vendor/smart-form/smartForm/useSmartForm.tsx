"use client"

import React, {useRef, useState, useCallback, useLayoutEffect, useEffect, useMemo} from "react";
import {eventChainToFunction} from "./eventChain";
import {
    initializeFieldValidation,
    createInitialFieldState,
    updateFieldState,
    type FieldState,
    // Handler factory functions for dynamic field support
    createSetTouchedHandler,
    createSetEmptyHandler,
    createSetChangedHandler,
    createValidateValueHandler,
    createValidationEventHandler,
    createResetFieldHandler,
    computeFormState,
    computeSectionsAndCompletion,
    EMPTY_COMPLETION_STATE,
    resolveDisplay,
    type FieldHandlers,
    type AsyncValidationRuntime
} from './useSmartFormHelpers';
import {createSubmissionGuard} from './submissionGuard';
import {sendDefaultSubmit} from './defaultSubmitRequest';
import type {
    fieldOptions,
    FieldNotification,
    registerFieldReturnType,
    registerFormOptions, registerFormReturnType,
    smartFormWarningType,
    useSmartFormMode, useSmartFormType,
    SectionRegistration,
} from "../types";
import {useProcessingLockModal, ProcessingLockModalSuccessContent, ProcessingLockModalFailureContent} from "@vendor/cyber-components/graphics/loading/processingLockModal/processingLockModal";
import ProcessingLockModalProgressContent, {type ProcessingProgressHandle, type Step as ProgressStep} from '@vendor/cyber-components/graphics/loading/processingLockModalProgressContent/ProcessingLockModalProgressContent';
import { createNavigationApi, type SmartFormNavigationAPI } from "./navigation";
import {
    createFieldValueStore,
    type FieldValueStore,
    type SetFieldValueOptions,
    type SmartFormValueStoreAPI,
} from "./values";
import {
    buildPluginRegistry,
    createHookDispatcher,
    mergeStrategies,
    resolveRendererSlots,
    applyNavigationExtensions,
    runTransformSubmitValues,
    runTransformResponse,
    registerFormForDevtools,
    unregisterFormFromDevtools,
    buildDefaultPlugins,
    type PluginRegistry,
    type HookDispatcher,
    type PluginContext,
    type SmartFormStrategy,
    type ResolvedRenderers,
    type TransformContext,
} from "./plugins";

/**
 * Parameters for the default form submission behavior.
 */
interface DefaultFormBehaviorParams {
    formValues: Record<string, any>;
    method?: string;
    action?: string;
    target?: '_blank' | '_self' | '_parent' | '_top' | string;
}

/**
 * Creates and submits a form programmatically using traditional form submission.
 * This will cause a page navigation or open a new tab/window, unlike fetch() which stays on the same page.
 *
 * @param formValues - Object containing form field names and their values
 * @param method - HTTP method for form submission (defaults to 'POST')
 * @param action - URL endpoint where the form will be submitted (defaults to empty string)
 * @param target - Where to open the response (_blank for new tab, _self for current window, etc.)
 *
 * @returns undefined - Since this causes navigation, no response data is available
 *
 * @example
 * ```typescript
 * defaultFormBehavior({
 *   formValues: { username: 'john', password: 'secret' },
 *   method: 'POST',
 *   action: '/login',
 *   target: '_blank'
 * });
 * ```
 */
const defaultFormBehavior = ({
                                 formValues,
                                 method,
                                 action,
                                 target,
                             }: DefaultFormBehaviorParams): undefined => {
    // create a pseudo form and submit it
    const form = document.createElement('form');
    form.method = method || 'POST';
    form.action = action || '';

    // Convert formValues to hidden inputs
    Object.entries(formValues).forEach(([key, value]) => {
        const input = document.createElement('input');
        input.type = 'hidden';
        input.name = key;

        // Handle different value types
        if (Array.isArray(value)) {
            // For arrays, you might want multiple inputs or JSON string
            input.value = JSON.stringify(value);
        } else if (typeof value === 'object' && value !== null) {
            input.value = JSON.stringify(value);
        } else {
            input.value = String(value || '');
        }

        form.appendChild(input);
    });

    // Optional: open in new tab/window
    if (target) {
        form.target = target;
    }

    // Add to DOM, submit, then remove
    document.body.appendChild(form);
    form.submit();
    document.body.removeChild(form);

    // Since this navigates away, response would be undefined
    return undefined;
};

/**
 * A comprehensive React hook for managing form state, validation, and event handling.
 *
 * This hook provides a complete solution for form management including:
 * - Field registration with validation rules
 * - Real-time validation feedback
 * - Form submission handling (both fetch and traditional navigation)
 * - Async value resolution for complex input components
 *
 * @param mode - When to trigger validation ('onChange', 'onBlur', 'onFocus', 'onSubmit', or 'all')
 * @returns Object containing registerField, unregisterField, and registerForm functions
 *
 * @example
 * ```typescript
 * const { registerField, registerForm } = useSmartForm({ mode: 'onChange' });
 *
 * const { registerSmartFieldProps, fieldState } = registerField('email', {
 *   validation: { required: { value: true, message: 'Email is required' } }
 * });
 *
 * return <input {...registerSmartFieldProps} />;
 * ```
 */
export default function useSmartForm({
                                         mode = "onChange",
                                         plugins,
                                         disableDefaultPlugins,
                                     }: useSmartFormType = {}) {

    // Backward-compat: legacy `handleErrorResponse: false` on
    // `registerForm` is detected later (it's per-form, set inside
    // registerForm's options) and converted to a runtime-side disable
    // — see the registerForm callback for the implementation. Here we
    // set up the registry for whatever's known at mount.

    // Stable identity for this form mount — used by plugins to key
    // their per-form storage/devtools and as a discriminator across
    // multiple form instances on the same page.
    const formIdRef = useRef<string>(`smart-form-${Math.random().toString(36).slice(2, 11)}`);

    // Store refs for all registered input fields (for direct DOM access)
    // Using useRef instead of useState to avoid "setState during render" warnings
    const inputRefMap = useRef<Record<string, React.RefObject<HTMLInputElement>>>({});
    // Store the current state of all fields (validation, touched, empty status)
    const [fieldStates, setFieldStates] = useState<Record<string, FieldState>>({});
    // Store pending field registrations to be processed after render
    // Using useRef instead of useState to avoid "setState during render" warnings
    // when registerField is called during component render
    const pendingRegistrationsRef = useRef<Record<string, fieldOptions>>({});
    /**
     * Last-seen registration options per field name. Tracks whatever the most
     * recent `registerField(name, options)` call passed in, so secondary
     * consumers (e.g. `<SmartFormField>` slots calling `getFieldHandle`) can
     * reconstruct the correct event chain (with the registrar's onChange,
     * validation, etc.) instead of bringing their own. Without this, a
     * slot's secondary `registerField` call would otherwise rebuild the
     * cached handlers from its own (typically empty) options and silently
     * disable the registrar's validators.
     */
    const lastOptionsRef = useRef<Record<string, fieldOptions>>({});
    // Store initial field options for reset functionality
    const [initialFieldOptions, setInitialFieldOptions] = useState<Record<string, fieldOptions>>({});
    // Store the current form ref
    const formRef = useRef<HTMLFormElement>(null);
    // Get the lock modal in case we need to show it during submission
    const {showProcessingLockModal, setContent, clearContent} = useProcessingLockModal();

    // Form-level message for SmartFormNotificationBoard (persistent post-submission feedback)
    const [formMessage, setFormMessage] = useState<smartFormWarningType | null>(null);

    // Submit pipeline in-flight flag. Toggles `true` when `onSubmitFunc` starts,
    // back to `false` in the finally branch (whether the promise resolved or
    // threw). Surfaces on `formState.isSubmitting` so callers can suppress
    // NavigationGuard's "leave?" modal during the user's own submit. A mirror
    // ref is kept in sync so plugin ctx getters (which are built once per
    // mount) see the current value — same pattern as fieldStatesRef below.
    const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
    const isSubmittingRef = useRef<boolean>(false);
    isSubmittingRef.current = isSubmitting;

    // Synchronous re-entry guard (upgraded to the
    // success-latching state machine in `./submissionGuard`). Two windows:
    //
    // 1. The state-driven `isSubmitting` above flips to `true` ONLY after
    //    several awaits inside `onSubmitFunc` — a rapid double-click can see
    //    `isSubmitting === false` and enter the pipeline a second time, in
    //    parallel (duplicate creates).
    // 2. After a SUCCESSFUL submit whose `postSubmit` navigates away, the
    //    form stays mounted + interactive until the destination renders —
    //    releasing the guard on response (the old boolean behaviour) let a
    //    second click re-run the whole pipeline (observed: a second POST
    //    that failed and put a bogus error modal over the created entity).
    //
    // The guard closes both: `tryAcquire()` is a synchronous test-and-set at
    // the top of `onSubmitFunc`; success LATCHES it (released only by a field
    // edit — see `releaseSubmitLatch` — or unmount); failure releases in the
    // `finally` so retry still works. See `submissionGuard.ts` for the full
    // state machine + rationale.
    //
    // `submitGuardRef` is INDEPENDENT from the state-mirrored
    // `isSubmittingRef` above — that one is overwritten on every render
    // (`isSubmittingRef.current = isSubmitting`), so guard state stored
    // there would be clobbered.
    const submitGuardRef = useRef(createSubmissionGuard());

    // Stable per-mount callback handed to every registered field's
    // onChange/onInput chain (and `setFieldValue`): a user editing the form
    // after a successful submit re-arms the guard — new content is a
    // legitimate new submission. No-op while a submit is in flight.
    const releaseSubmitLatch = useCallback((): void => {
        submitGuardRef.current.releaseLatch();
    }, []);

    /**
     * Handler cache for memoization - stores created handlers per field.
     * This ensures handlers are stable across renders and only recreated when necessary.
     * Using a ref instead of state because we don't want handler cache changes to trigger re-renders.
     *
     * **Why This Matters:**
     * - Prevents unnecessary re-renders when handlers haven't changed
     * - Ensures event handlers maintain referential equality for React's optimization
     * - Handlers are invalidated and recreated when field options change
     */
    const handlerCacheRef = useRef<Record<string, {
        handlers: FieldHandlers;
        optionsHash: string;  // Simple hash to detect option changes
    }>>({});

    /**
     * Per-field runtime for in-flight async validation (debounce timer +
     * AbortController + supersede token). Owned here (not in the handler
     * cache) so it survives handler-cache rebuilds — a field's async probe
     * must not be orphaned just because its options hash changed. Cleared on
     * unregister and aborted en masse on unmount. See
     * `createValidateValueHandler`'s `asyncConfig`.
     */
    const asyncValidationRuntimeRef = useRef<AsyncValidationRuntime>(new Map());

    // ============================================================================================
    // FIELD VALUE STORE — see `values/fieldValueStore.ts`
    // ============================================================================================
    //
    // The canonical store of CURRENT field values. Written by the event
    // chain's capture step, `setFieldValue`, reset, and registration
    // seeding; read by `getFormValues` (fallback for unmounted fields),
    // `triggerValidation`, and the reactive `useFieldValue` hooks.
    //
    // Lazy-init ref (not `useRef(createFieldValueStore())`) so the
    // factory doesn't allocate a throwaway store on every render.
    const valueStoreLazyRef = useRef<FieldValueStore | null>(null);
    if (valueStoreLazyRef.current === null) {
        valueStoreLazyRef.current = createFieldValueStore();
    }
    const valueStore = valueStoreLazyRef.current;

    /**
     * Composed event handlers per field (the output of
     * `eventChainToFunction`). `handlerCacheRef` caches only the atomic
     * handlers — the COMPOSED chain (which includes the registrar's
     * `options.onChange`) is rebuilt on every `registerField` call, so
     * `setFieldValue` needs this stash to replay the chain for
     * unmounted/DOM-less fields. Render-phase ref write, same pattern as
     * `lastOptionsRef`.
     */
    const composedEventHandlersRef = useRef<Record<string, Record<string, (event: any) => void>>>({});

    /**
     * The `options.defaultValue` that produced each field's current store
     * seed. Lets re-registration distinguish "same default as before"
     * from "the registrar's default CHANGED" (async data landed, a
     * router.refresh() brought new server props) — the latter re-seeds
     * the store while the field is still pristine. See the seeding rule
     * inside `registerField`.
     */
    const seedSourceRef = useRef<Map<string, unknown>>(new Map());

    /**
     * Fields seeded silently during the render phase whose subscribers
     * still need a notification. Flushed by the registration
     * `useLayoutEffect` — notifying mid-render would trigger
     * setState-during-render in subscribed components.
     */
    const pendingValueNotifyRef = useRef<Set<string>>(new Set());

    // ============================================================================================
    // SECTION STATE — declared here (above `registerForm`) so the memo closure can read them.
    //
    // Design notes:
    // - Sections are stored in a ref (`sectionsRef`) keyed by id. `<FormSection>` upserts its
    //   own entry on mount via `registerSection` and removes on unmount via `unregisterSection`.
    // - Field-to-section bindings live in `fieldSectionMapRef` and are written by
    //   `<FormSection>` after it DOM-queries its own rendered subtree. We deliberately do NOT
    //   modify field components or `registerField` — the binding is driven from the outside.
    // - `sectionsVersion` is a monotonically-increasing integer that every mutation bumps.
    //   Including it in `registerForm`'s deps re-creates the callback so consumers relying on
    //   reference equality re-render with fresh section/completion state.
    // - `onFieldRegister` is retained in the context surface for future use but is a no-op
    //   today — `<FormSection>` uses DOM queries (scoped by the `data-form-section` marker
    //   on its root `<div style="display: contents">`) to determine which fields are its,
    //   which correctly handles nested sections via `.closest()` filtering.
    // ============================================================================================
    const sectionsRef = useRef<Record<string, SectionRegistration>>({});
    const fieldSectionMapRef = useRef<Record<string, string>>({});
    const [sectionsVersion, setSectionsVersion] = useState(0);

    // ============================================================================================
    // NAVIGATION API
    // ============================================================================================
    //
    // Built once per form mount, with closures over refs that always point at
    // the latest state. Each method-call reads fresh data from the refs, so
    // the API object's identity stays stable while behavior tracks the form.
    //
    // `fieldStatesRef`, `completionRef`, `initialOptionsRef`, and
    // `formMessageRef` mirror their React-state counterparts so we don't
    // recreate the API every render — that would churn the context value
    // and force a re-render of every <FormSection> and field.
    const fieldStatesRef = useRef<Record<string, FieldState>>({});
    fieldStatesRef.current = fieldStates;
    const completionRef = useRef(EMPTY_COMPLETION_STATE);
    const initialOptionsRef = useRef<Record<string, fieldOptions>>({});
    initialOptionsRef.current = initialFieldOptions;
    // `completionRef.current` is updated below, after `computedCompletion`
    // is derived from the section/field state memo.

    /**
     * Create a ref for a field - safe to call during render since it uses ref mutation.
     *
     * @param name - The name of the field to create a ref for
     * @returns A React ref object for the input element
     */
    const createFieldRef = useCallback((name: string) => {
        if (!inputRefMap.current[name]) {
            const newRef = {current: null} as React.RefObject<HTMLInputElement>;
            inputRefMap.current = {
                ...inputRefMap.current,
                [name]: newRef
            };
            return newRef;
        }
        return inputRefMap.current[name];
    }, []);

    /**
     * Process pending field registrations after render cycle completes.
     * This is done in useLayoutEffect to ensure DOM updates happen synchronously.
     */
    useLayoutEffect(() => {
        // Flush value-store seed notifications queued during the render
        // phase (registerField seeds silently — see pendingValueNotifyRef).
        // Runs before paint, so subscribers (useFieldValue consumers)
        // catch up without a visible flash of the unseeded value.
        if (pendingValueNotifyRef.current.size > 0) {
            const namesToNotify = Array.from(pendingValueNotifyRef.current);
            pendingValueNotifyRef.current.clear();
            namesToNotify.forEach((n) => valueStore.notify(n));
        }

        const pendingRegistrations = pendingRegistrationsRef.current;
        if (Object.keys(pendingRegistrations).length === 0) return;

        const newFieldStates: Record<string, FieldState> = {};

        Object.entries(pendingRegistrations).forEach(([name, options]) => {
            // Skip if already exists
            if (fieldStates[name]) return;

            // `??` (not `||`) so legitimate falsy defaults like
            // `false`, `''`, and `0` survive — `||` would coerce
            // them to undefined and silently drop the registrar's
            // intent (e.g. a boolean default of `false`
            // would never reach the input).
            const defaultValue = options.defaultValue ?? undefined;
            // showWarningOnInitial defaults to false to match typical UX patterns
            // (don't show errors until user interacts with field)
            // Only show warnings if explicitly set to true
            const showWarningOnInitial = options.showWarningOnInitial === true;

            // Run validator on default value to get initial validation state
            // showWarningOnInitial controls whether the validation warning is displayed initially
            const { validation, isValid } = initializeFieldValidation(
                defaultValue,
                options.validation,
                name,
                showWarningOnInitial
            );

            // Create initial field state with optional default notification
            newFieldStates[name] = createInitialFieldState(defaultValue, validation, isValid, options.defaultNotification);

            // Create ref for this field
            createFieldRef(name);
        });

        // Update state if there are new fields to add
        if (Object.keys(newFieldStates).length > 0) {
            setFieldStates(prev => ({...prev, ...newFieldStates}));
            // Store initial options for reset functionality
            setInitialFieldOptions(prev => ({...prev, ...pendingRegistrations}));
        }

        // Always clear pending registrations ref after processing
        pendingRegistrationsRef.current = {};
    });

    // ─── AUTOFILL DETECTION ─────────────────────────────────────────────
    //
    // Browser autofill (Chrome/Firefox/Safari built-in password
    // managers, 1Password, LastPass, Bitwarden, Dashlane, etc.)
    // bypasses React's synthetic event system entirely — DOM input
    // values are set directly without firing onChange. The form would
    // observe `isEmpty: true` indefinitely without compensation.
    //
    // The compensation logic lives in the **default plugin**
    // `autofillDetectionPlugin` (auto-installed unless disabled via
    // `disableDefaultPlugins: ['autofill-detection']`). The plugin
    // polls at 100/300/600/1000ms post-mount, comparing DOM values
    // against React-state `isEmpty`, and calls `setFieldValue` to
    // sync (which re-runs validation).
    //
    // The plugin also dispatches `onFieldAutofill` events for
    // observers — see `plugins/defaults/autofillDetection.ts`.

    /**
     * Main function to register a new form field with validation, event handling, and state management.
     *
     * This function sets up a field with:
     * - Input ref for direct DOM access
     * - Validation rules and real-time feedback
     * - Event handlers (onChange, onBlur, onFocus)
     * - State tracking (isEmpty, isTouched, isChanged, isValid, validation, notification, display)
     *
     * **IMPORTANT - Dynamic Field Support:**
     * This function NO LONGER uses hooks internally. All handlers are created using factory
     * functions from useSmartFormHelpers.ts. This allows fields to be registered/unregistered
     * dynamically (e.g., adding rows to a table) without violating React's Rules of Hooks.
     *
     * @param name - Unique identifier for the field
     * @param options - Configuration object including validation rules, default values, and event handlers
     * @returns Object containing props to spread on input element, field state accessors, and validation function
     *
     * @example
     * ```typescript
     * const { registerSmartFieldProps, fieldState } = registerField('username', {
     *   validation: {
     *     required: { value: true, message: 'Username required' },
     *     minLength: { value: 3, message: 'At least 3 characters' }
     *   },
     *   defaultValue: 'john_doe'
     * });
     * ```
     */
    const registerField = useCallback(
        (
            name: string,
            options: fieldOptions = {}
        ): registerFieldReturnType => {
            // Track the most recent options the registrar provided so
            // `getFieldHandle` (used by `<SmartFormField>` slots that consume an
            // already-registered field) can rebuild a handle with the registrar's
            // event chain instead of clobbering it.
            lastOptionsRef.current = {
                ...lastOptionsRef.current,
                [name]: options,
            };
            // If field doesn't exist in state yet, queue it for registration
            // Using ref mutation instead of setState to avoid "setState during render" warnings
            if (!fieldStates[name] && !pendingRegistrationsRef.current[name]) {
                pendingRegistrationsRef.current = {
                    ...pendingRegistrationsRef.current,
                    [name]: options
                };
            }
            // `??` (not `||`) so legitimate falsy defaults like
            // `false`, `''`, and `0` survive — `||` would coerce
            // them to undefined and silently drop the registrar's
            // intent (e.g. a boolean default of `false`
            // would never reach the input).
            const defaultValue = options.defaultValue ?? undefined;

            // ─── VALUE-STORE SEEDING (render-phase, silent) ─────────────
            // Rules:
            //  1. No store entry yet + a defined default → seed.
            //  2. Entry exists, but the registrar's `defaultValue` CHANGED
            //     since it produced the current seed (async data landed,
            //     router.refresh() delivered new server props) AND the
            //     store still holds EXACTLY the previous seed (nothing —
            //     user or programmatic — wrote a different value since)
            //     AND the field is untouched/unchanged → re-seed. Late
            //     defaults must not be masked by an early `''` seed
            //     (e.g. `defaultValue: fetched?.x ?? ''`).
            //  3. Otherwise → keep the store value. User data wins; a late
            //     default never overwrites something the user typed.
            //
            // The store-value-equals-previous-seed comparison is the
            // PRIMARY guard — it directly answers "has anything written a
            // different value since seeding?" without depending on event
            // bookkeeping. The touched/changed check is the belt for the
            // revert-to-seed edge (user types, then manually clears back
            // to the seeded value — their deliberate clear shouldn't be
            // stomped by a late default).
            //
            // Mutations are SILENT here because registerField runs during
            // the host component's render — subscriber callbacks setState,
            // which is illegal mid-render. Notifications are queued and
            // flushed in the registration useLayoutEffect above.
            if (defaultValue !== undefined) {
                if (!valueStore.has(name)) {
                    valueStore.setSilent(name, defaultValue);
                    seedSourceRef.current.set(name, defaultValue);
                    pendingValueNotifyRef.current.add(name);
                } else if (!Object.is(defaultValue, seedSourceRef.current.get(name))) {
                    const stateNow = fieldStates[name];
                    const untouched = !stateNow || (!stateNow.isTouched && !stateNow.isChanged);
                    const storeStillSeed = Object.is(
                        valueStore.get(name),
                        seedSourceRef.current.get(name),
                    );
                    if (untouched && storeStillSeed) {
                        if (valueStore.setSilent(name, defaultValue)) {
                            pendingValueNotifyRef.current.add(name);
                        }
                    }
                    // Record the latest registrar default either way so a
                    // later reset / pristine re-check compares against it.
                    seedSourceRef.current.set(name, defaultValue);
                }
            }

            // Create a simple hash of options to detect changes for cache invalidation
            // We only care about properties that affect handler behavior
            const optionsHash = JSON.stringify({
                hasValidation: !!options.validation,
                hasOnChange: !!options.onChange,
                hasOnBlur: !!options.onBlur,
                hasOnFocus: !!options.onFocus,
                hasOnInput: !!options.onInput,
                hasOnValidated: !!options.onValidated,
                hasAsyncValidator: !!options.asyncValidator,
            });

            // Check if we have cached handlers that are still valid
            const cachedEntry = handlerCacheRef.current[name];
            let handlers: FieldHandlers;

            if (cachedEntry && cachedEntry.optionsHash === optionsHash) {
                // Use cached handlers
                handlers = cachedEntry.handlers;
            } else {
                // Create new handlers using factory functions (no hooks!)

                // Handler to mark field as touched
                const handleSetTouched = createSetTouchedHandler(setFieldStates, name);

                // Handler to update isEmpty state
                const handleSetEmpty = createSetEmptyHandler(setFieldStates, name);

                // Handler to mark the field dirty (isChanged) on native input —
                // mirrors the imperative `setFieldValue` path so plain text
                // fields flip `formState.isChanged` like custom inputs do.
                const handleSetChanged = createSetChangedHandler(setFieldStates, name);

                // Set up validator function
                let validatorFunc: ((value: any) => smartFormWarningType | null) | undefined;
                if (options.validation) {
                    validatorFunc = (value: any) => options.validation!.validator(value, name);
                } else {
                    validatorFunc = () => null;
                }

                // Create validation handler with plugin lifecycle hooks
                // wired in. The runtime dispatcher fires
                // onFieldValidationStart / onFieldValidationError on
                // every validate call. Validation pass/fail are
                // emitted by the diff-dispatch effect from the
                // resulting fieldStates change.
                const validateValue = createValidateValueHandler(
                    setFieldStates,
                    name,
                    validatorFunc,
                    options.onValidated,
                    {
                        onValidationStart: (fieldName, value) => {
                            pluginRuntime.dispatcher.dispatch(
                                "onFieldValidationStart",
                                () => ({
                                    formName: pluginRuntime.ctx.formName || pluginRuntime.ctx.formId,
                                    formId: pluginRuntime.ctx.formId,
                                    timestamp: Date.now(),
                                    fieldName,
                                    value,
                                }),
                            );
                        },
                        onValidationError: (fieldName, value, error) => {
                            pluginRuntime.dispatcher.dispatch(
                                "onFieldValidationError",
                                () => ({
                                    formName: pluginRuntime.ctx.formName || pluginRuntime.ctx.formId,
                                    formId: pluginRuntime.ctx.formId,
                                    timestamp: Date.now(),
                                    fieldName,
                                    value,
                                    error,
                                }),
                            );
                        },
                    },
                    {
                        asyncValidator: options.asyncValidator,
                        debounceMs: options.asyncValidatorDebounceMs,
                        runtime: asyncValidationRuntimeRef.current,
                    },
                );

                // Create the event-wrapping validation handler
                const handleValidation = createValidationEventHandler(validateValue);

                // Create reset handler with getters that read from refs
                // `initialOptionsRef` (live mirror), NOT the `initialFieldOptions`
                // captured in this closure: handlers are CACHED by options hash,
                // so a field whose hash never changes keeps the handler built on
                // its FIRST render — where `initialFieldOptions` is still `{}`
                // (registrations commit in the layout effect that runs after).
                // Reading the stale capture made every such `resetField()` bail
                // with "initial options not found", silently skipping the
                // fieldState reset while still restoring the value store.
                const baseResetField = createResetFieldHandler(
                    setFieldStates,
                    name,
                    () => initialOptionsRef.current[name] ?? initialFieldOptions[name],
                    () => inputRefMap.current[name]
                );

                /**
                 * Reset wrapper — also restores the value store so
                 * unmounted/DOM-less editors (and the next surface to
                 * mount) see the reset value, not the pre-reset one.
                 * Uses the registrar's LATEST default (lastOptionsRef),
                 * matching what a freshly-mounted input would seed with
                 * — `initialFieldOptions` (first-ever registration) is
                 * only the fallback.
                 */
                const resetField = () => {
                    baseResetField();
                    const latestDefault =
                        lastOptionsRef.current[name]?.defaultValue
                        ?? initialOptionsRef.current[name]?.defaultValue
                        ?? undefined;
                    if (latestDefault !== undefined) {
                        valueStore.set(name, latestDefault);
                    } else {
                        valueStore.delete(name);
                    }
                    seedSourceRef.current.set(name, latestDefault);
                };

                handlers = {
                    handleSetTouched,
                    handleSetEmpty,
                    handleSetChanged,
                    validateValue,
                    handleValidation,
                    resetField
                };

                // Cache the handlers
                handlerCacheRef.current[name] = {
                    handlers,
                    optionsHash
                };
            }

            // Set up validation HTML attributes
            let htmlValidationOptions: React.InputHTMLAttributes<HTMLInputElement> = {};
            if (options.validation) {
                htmlValidationOptions = options.validation.htmlAttrs || {};
            }

            /**
             * Plugin-dispatch helpers for native focus/blur events.
             * The diff-dispatch path can't infer focus/blur transitions
             * from `fieldStates` (those events don't change state),
             * so we hook the event chain directly.
             */
            const dispatchFocus = (event: React.FocusEvent<HTMLInputElement>) => {
                pluginRuntime.dispatcher.dispatch("onFieldFocus", () => ({
                    formName: pluginRuntime.ctx.formName || pluginRuntime.ctx.formId,
                    formId: pluginRuntime.ctx.formId,
                    timestamp: Date.now(),
                    fieldName: name,
                    nativeEvent: event.nativeEvent,
                }));
            };
            const dispatchBlur = (event: React.FocusEvent<HTMLInputElement>) => {
                pluginRuntime.dispatcher.dispatch("onFieldBlur", () => ({
                    formName: pluginRuntime.ctx.formName || pluginRuntime.ctx.formId,
                    formId: pluginRuntime.ctx.formId,
                    timestamp: Date.now(),
                    fieldName: name,
                    nativeEvent: event.nativeEvent,
                }));
            };

            /**
             * Value-store capture — the FIRST handler on the change/input
             * chains. Strictly synchronous (executeHandlerChain runs the
             * handlers' sync prefixes in array order; an await before the
             * store write would also race React's event-pooling teardown).
             *
             * Extraction rules mirror what real + synthetic events carry:
             *  - checkbox BEFORE the generic value branch — a checkbox
             *    node has `'value' in target === true` (the useless "on"),
             *  - file inputs carry FileList on `.files`,
             *  - everything else: `'value' in target` (covers native
             *    nodes AND the partial `{ target: { value } }` synthetic
             *    events custom inputs dispatch),
             *  - nothing extractable → SKIP. Never clobber the store on a
             *    valueless event.
             *
             * `store.set` dedupes via Object.is, so the standard double
             * onChange+onInput firing of one keystroke notifies once.
             */
            const captureValue = (event: any): void => {
                try {
                    const target = event?.target ?? event?.currentTarget;
                    if (!target) return;
                    if (target.type === "checkbox") {
                        valueStore.set(name, !!target.checked);
                        return;
                    }
                    if (target.type === "file") {
                        valueStore.set(name, target.files ?? null);
                        return;
                    }
                    if ("value" in target) {
                        valueStore.set(name, target.value);
                    }
                } catch (e) {
                    // Capture must never break the event chain — but a
                    // swallowed failure means the store silently stops
                    // tracking this field, so surface it in dev.
                    if (process.env.NODE_ENV !== "production") {
                        console.error(
                            `[smart-form:values] value capture for "${name}" threw `
                            + `(store may be stale for this field):`,
                            e,
                        );
                    }
                }
            };

            /**
             * Build the event handling chain.
             * Different events trigger different sequences of handlers based on the mode.
             *
             * `releaseSubmitLatch` rides every onChange/onInput: a user
             * editing any field after a successful submit re-arms the
             * submission guard (new content = legitimate new submission).
             * Stable per-mount, so it doesn't churn the handler cache.
             */
            const eventChain: Record<useSmartFormMode, Array<(event: any) => void>> = {
                onChange: options.onChange
                    ? [captureValue, options.onChange, handlers.handleSetEmpty, handlers.handleSetChanged, releaseSubmitLatch]
                    : [captureValue, handlers.handleSetEmpty, handlers.handleSetChanged, releaseSubmitLatch],
                onBlur: options.onBlur
                    ? [options.onBlur, dispatchBlur]
                    : [dispatchBlur],
                onFocus: options.onFocus
                    ? [options.onFocus, handlers.handleSetTouched, dispatchFocus]
                    : [handlers.handleSetTouched, dispatchFocus],
                onInput: options.onInput
                    ? [captureValue, options.onInput, handlers.handleSetEmpty, handlers.handleSetChanged, releaseSubmitLatch]
                    : [captureValue, handlers.handleSetEmpty, handlers.handleSetChanged, releaseSubmitLatch],
                onSubmit: options.onSubmit ? [options.onSubmit] : [],
                all: [],
            }

            // Add validation to the appropriate event chain based on mode
            if (handlers.handleValidation) {
                eventChain[mode].push(handlers.handleValidation);

                // CRITICAL AUTOFILL FIX:
                // For onChange mode, also add validation to onInput
                // (autofill fires onInput but not onChange)
                // Both fire for manual typing, but deduplication prevents double state updates
                if (mode === 'onChange') {
                    eventChain['onInput'].push(handlers.handleValidation);
                }
            }

            // Get or create ref for this field
            const ref = createFieldRef(name);

            // Convert the event chain into actual event handler functions
            const eventHandlers = eventChainToFunction(eventChain);

            // Stash the composed chain so `setFieldValue` can replay it
            // for unmounted/DOM-less fields (render-phase ref write).
            composedEventHandlersRef.current[name] = eventHandlers;

            /**
             * Provide fallback state for fields that haven't been initialized yet.
             * This prevents errors when trying to read state before the field is fully registered.
             * Uses helper to create consistent fallback state (eliminates code duplication).
             */
            const fallBackFieldState: FieldState = createInitialFieldState(
                defaultValue,
                null,
                false, // Fallback assumes invalid until validated
                options.defaultNotification
            );

            const fieldState = fieldStates[name] || fallBackFieldState;

            // Get the validator function for the return value
            let validatorFunc: ((value: any) => smartFormWarningType | null) | undefined;
            if (options.validation) {
                validatorFunc = (value: any) => options.validation!.validator(value, name);
            } else {
                validatorFunc = () => null;
            }

            /**
             * Live-value default resolution. Once the store holds a value
             * for this field (the registration seed, then every user
             * edit), THAT is what a newly-mounting editor should seed
             * with — this is what makes a twin-layout toggle re-mount
             * inputs with whatever the user typed in the other layout.
             * Falls back to the registration default before any seed
             * exists (first render, value-less fields).
             *
             * Note: `isChanged` baselines and `resetField` continue to
             * use registration-time options — the store never redefines
             * "what counts as changed".
             */
            const resolvedDefaultValue = valueStore.has(name)
                ? valueStore.get(name)
                : defaultValue;

            return {
                registerSmartFieldProps: {
                    name,
                    ref,
                    ...htmlValidationOptions,
                    ...eventHandlers,
                    ...(resolvedDefaultValue !== undefined && {defaultValue: resolvedDefaultValue}),
                    disabled: options.disabled || false,
                    readOnly: options.readOnly || false,
                },

                fieldState: {
                    isEmpty: {
                        value: fieldState.isEmpty,
                        setIsEmpty: (value: boolean) => updateFieldState(setFieldStates, name, { isEmpty: value })
                    },
                    isTouched: {
                        value: fieldState.isTouched,
                        setIsTouched: (value: boolean) => updateFieldState(setFieldStates, name, { isTouched: value })
                    },
                    isChanged: {
                        value: fieldState.isChanged,
                        setIsChanged: (value: boolean) => updateFieldState(setFieldStates, name, { isChanged: value })
                    },
                    // READONLY — derived from internal isInputValid (NOT from validation === null,
                    // because showWarningOnInitial: false suppresses validation display but field is still invalid)
                    isValid: fieldState.isInputValid,
                    // READONLY — true while a debounced async validator probe is in flight.
                    // Drives the "checking…" spinner; the field is also held invalid meanwhile.
                    isValidating: fieldState.isValidating ?? false,
                    // READONLY — current validator result (null = passed)
                    validation: fieldState.validation,
                    // Writable — external notification (server errors, async checks, etc.)
                    notification: {
                        value: fieldState.notification,
                        set: (v: FieldNotification | null) => updateFieldState(setFieldStates, name, { notification: v }),
                    },
                    // READONLY — resolved display warning considering validation + notification + priority
                    display: resolveDisplay(fieldState.validation, fieldState.notification),
                    // INTERNAL — for custom input components that run validation manually
                    _setValidation: (v: smartFormWarningType | null) => {
                        updateFieldState(setFieldStates, name, { validation: v, isInputValid: v === null });
                    },
                },

                utils: {
                    validatorFunction: validatorFunc,
                    validationOptions: options.validation || null,
                    resetField: handlers.resetField
                }
            };
        }, [fieldStates, mode, createFieldRef, initialFieldOptions]);

    /**
     * Read-only handle for a field that's already been registered by another
     * caller. Returns the same shape as `registerField` (so the caller can
     * spread `registerSmartFieldProps` onto an input, read `fieldState`, etc.)
     * but reuses the registrar's last-known options — no fresh handler creation,
     * no cache write, no overwrite of the registrar's event chain or
     * validators.
     *
     * Use case: `<SmartFormField>` slots displaying a field that the parent
     * form has already registered (e.g. a read-only detail
     * preview rendering inside the create form). Without this, the slot's
     * secondary `registerField` call would rebuild handlers from its own
     * (typically empty) options, silently dropping the registrar's
     * validators + onChange tracking.
     *
     * Returns `null` if the field isn't registered yet — the caller should
     * fall back to `registerField` in that case (slot-only flow, e.g. a
     * standalone detail page that mounts its own slots without a parent
     * registrar).
     */
    const getFieldHandle = useCallback(
        (name: string): registerFieldReturnType | null => {
            const isRegistered = !!fieldStates[name] || !!pendingRegistrationsRef.current[name];
            if (!isRegistered) return null;

            const lastOpts = lastOptionsRef.current[name];
            if (!lastOpts) return null;

            // Delegate to registerField with the registrar's last-seen
            // options — same hash → cached handlers reused → no overwrite.
            return registerField(name, lastOpts);
        },
        [fieldStates, registerField],
    );

    /**
     * Remove a field from the form state and ref registry.
     * Useful for dynamic forms where fields can be added/removed.
     *
     * @param name - The name of the field to unregister
     *
     * @example
     * ```typescript
     * // Remove a field when a component unmounts
     * useEffect(() => {
     *   return () => unregisterField('dynamicField');
     * }, []);
     * ```
     */
    const unregisterField = useCallback((name: string) => {
        setFieldStates(prev => {
            const newState = {...prev};
            delete newState[name];
            return newState;
        });

        // Clear from input refs map
        if (inputRefMap.current[name]) {
            const newRefs = {...inputRefMap.current};
            delete newRefs[name];
            inputRefMap.current = newRefs;
        }

        // Clear from pending registrations ref
        if (pendingRegistrationsRef.current[name]) {
            const newPending = {...pendingRegistrationsRef.current};
            delete newPending[name];
            pendingRegistrationsRef.current = newPending;
        }

        setInitialFieldOptions(prev => {
            const newInitial = {...prev};
            delete newInitial[name];
            return newInitial;
        });

        // Clean up handler cache
        if (handlerCacheRef.current[name]) {
            delete handlerCacheRef.current[name];
        }

        // Abort any in-flight async-validation probe and drop its runtime so
        // a late resolve can't write into an unregistered field.
        const asyncEntry = asyncValidationRuntimeRef.current.get(name);
        if (asyncEntry) {
            if (asyncEntry.timer) clearTimeout(asyncEntry.timer);
            if (asyncEntry.controller) asyncEntry.controller.abort();
            asyncEntry.token++;
            asyncValidationRuntimeRef.current.delete(name);
        }

        // Clean up value-store state (delete notifies subscribers; their
        // reads become undefined). Subscriber sets survive so a field
        // re-registered under the same name keeps notifying them.
        valueStore.delete(name);
        seedSourceRef.current.delete(name);
        delete composedEventHandlersRef.current[name];
        delete lastOptionsRef.current[name];
    }, []);

    // On form unmount, abort every in-flight async-validation probe so a
    // pending fetch can't resolve into a torn-down tree (no setState-after-
    // unmount, no dangling network work).
    useEffect(() => {
        const runtime = asyncValidationRuntimeRef.current;
        return () => {
            for (const entry of runtime.values()) {
                if (entry.timer) clearTimeout(entry.timer);
                if (entry.controller) entry.controller.abort();
                entry.token++;
            }
            runtime.clear();
        };
    }, []);

    // Hoist section/completion computation to a `useMemo` with structural equality:
    // the memo re-runs on every `fieldStates`/`sectionsVersion` change, but returns
    // the PREVIOUS object references when the output is structurally identical. This
    // prevents the `contextValue` useMemo in `<SmartForm>` from churning on every
    // keystroke — it only creates a new context value when section done-states or
    // completion numbers actually change.
    const prevSectionsRef = useRef<{ sections: ReturnType<typeof computeSectionsAndCompletion>['sections']; completion: ReturnType<typeof computeSectionsAndCompletion>['completion'] } | null>(null);
    const { sections: computedSections, completion: computedCompletion } = useMemo(
        () => {
            const next = computeSectionsAndCompletion(
                fieldStates,
                sectionsRef.current,
                fieldSectionMapRef.current,
            );
            const prev = prevSectionsRef.current;
            if (prev) {
                const sectionsUnchanged =
                    prev.sections.length === next.sections.length &&
                    prev.sections.every((s, i) =>
                        s.id === next.sections[i].id &&
                        s.done === next.sections[i].done &&
                        s.required === next.sections[i].required &&
                        s.label === next.sections[i].label &&
                        s.fieldIds.length === next.sections[i].fieldIds.length,
                    );
                const completionUnchanged =
                    prev.completion.pct === next.completion.pct &&
                    prev.completion.requiredDoneCount === next.completion.requiredDoneCount &&
                    prev.completion.doneCount === next.completion.doneCount &&
                    prev.completion.totalCount === next.completion.totalCount &&
                    prev.completion.isSubmittable === next.completion.isSubmittable &&
                    prev.completion.nextIncomplete?.id === next.completion.nextIncomplete?.id;
                if (sectionsUnchanged && completionUnchanged) {
                    return prev;
                }
            }
            prevSectionsRef.current = next;
            return next;
        },
        [fieldStates, sectionsVersion],
    );

    // Mirror the latest computed completion into the ref so the
    // navigation API closure picks up `nextIncomplete` changes without
    // having to re-create the API.
    completionRef.current = computedCompletion;

    // Mirror computed sections too — for plugin context's getSections().
    const computedSectionsRef = useRef<typeof computedSections>(computedSections);
    computedSectionsRef.current = computedSections;

    // ============================================================================================
    // PLUGIN RUNTIME
    // ============================================================================================
    //
    // The runtime has a chicken-and-egg between navigation and plugin
    // strategy: navigation needs strategy (predicates + flash defaults),
    // and strategy comes from plugin install results, but install needs
    // a context that includes navigation. Resolution: a navigation
    // "holder" object — install runs against a stub, real navigation
    // is swapped in before any hook fires. Plugins that called
    // navigation at install time (rare) get the stub; plugins that use
    // navigation in their hooks (the common case) see the real one.

    // Form-level message ref — for plugin context's setFormMessage call
    // path. Filled in below once `setFormMessage` exists.
    const formMessageSetterRef = useRef<((m: smartFormWarningType | null) => void) | null>(null);

    // Form name ref — plugin context uses this via a getter so that
    // events fired before / after `registerForm()` see the real name.
    const formNameRef = useRef<string>("");

    /**
     * Tracks whether the current registerForm call has opted out of
     * automatic error-response handling (legacy `handleErrorResponse: false`).
     * The default `handleErrorResponsePlugin` reads this via
     * `ctx.storage.get('handleErrorResponse:disabled')` and skips its
     * side-effects when true. The inline throw also gates on the
     * matching `options.handleErrorResponse !== false` check so a
     * disabled form doesn't trigger the error pipeline at all.
     */
    const handleErrorResponseDisabledRef = useRef<boolean>(false);

    // Notification setter refs — filled in inside registerForm so the
    // plugin context can call the SAME functions that user code does.
    const notificationSettersRef = useRef<{
        setFieldNotification: (n: string, notif: any, opts?: any) => void;
        setFieldNotifications: (m: Record<string, any>, opts?: any) => void;
        clearAllFieldNotifications: () => void;
    } | null>(null);

    /**
     * Side-channel for the `silent: true` flag on notification setters.
     * The diff-dispatch effect can only see field-state diffs, not the
     * caller's intent. When `setFieldNotification(name, n, { silent: true })`
     * runs, we add `name` here; the diff-dispatch checks + clears it
     * before firing `onFieldNotificationSet` so plugins observing the
     * event see the correct `silent` value.
     *
     * Cleared after each dispatch tick — entries don't persist across
     * commits (preventing accidental silence on subsequent changes).
     */
    const silentNotificationsRef = useRef<Set<string>>(new Set());

    /**
     * Side-channel for the `reason` carried on notification clears.
     * `setFieldNotification(name, null)` → `'manual'`,
     * `clearAllFieldNotifications()` → `'bulk-clear'`,
     * `auto-clear-on-change` is set inside the validator path. Same
     * mechanic as silentNotificationsRef.
     */
    const notificationClearReasonsRef = useRef<
        Map<string, "manual" | "auto-on-change" | "bulk-clear">
    >(new Map());

    // Imperative primitives the plugin context exposes. Defined at the
    // outer level (rather than inside `registerForm`) so plugins can
    // call them from `install` time onward.
    const triggerValidation = useCallback(
        async (name: string): Promise<void> => {
            const cached = handlerCacheRef.current[name];
            if (!cached?.handlers.validateValue) return;
            const inputEl = inputRefMap.current[name]?.current;
            // Mounted editor wins (it may expose a richer live value than
            // the store, e.g. async `get value()` handles); DOM-less /
            // unmounted fields validate their store value instead of "".
            const value = inputEl
                ? (inputEl.value ?? "")
                : (valueStore.has(name) ? valueStore.get(name) : "");
            // Synthesize a minimal change-event for the validator
            // (the validator only reads `event.target.value` /
            // `event.target.files`).
            const synthetic = {
                target: inputEl ?? document.createElement("input"),
                currentTarget: inputEl ?? document.createElement("input"),
            } as unknown as React.ChangeEvent<HTMLInputElement>;
            await cached.handlers.validateValue(synthetic, value);
        },
        [],
    );

    const setFieldValue = useCallback(
        (
            name: string,
            value: any,
            opts?: SetFieldValueOptions,
        ): void => {
            const inputEl = inputRefMap.current[name]?.current;
            // For race-prevention callers (autofill detection), skip
            // the write entirely if the field is no longer empty —
            // overwriting a user's mid-typing value would be a bug.
            // The store check comes first: captureValue writes it
            // SYNCHRONOUSLY on every keystroke, while fieldStatesRef
            // lags by up to one React commit — so the store closes the
            // sub-frame window where a just-typed value still reads as
            // "empty" from state. (Emptiness predicate matches the
            // isEmpty computation below: undefined / null / "".)
            if (opts?.onlyIfStillEmpty) {
                const storeValue = valueStore.get(name);
                if (storeValue !== undefined && storeValue !== null && storeValue !== "") return;
                const currState = fieldStatesRef.current[name];
                if (currState && !currState.isEmpty) return;
            }

            // 1. Store write + subscriber notify FIRST, so any user
            //    onChange / preview that reads getFieldValue during the
            //    side-effect pipeline below sees the new value.
            valueStore.set(name, value);

            // 2. Side-effect pipeline — split on mount state:
            //
            //    MOUNTED editor → write it imperatively and re-validate.
            //    The editor's own change pipeline stays authoritative
            //    for its chrome; we deliberately do NOT replay the
            //    registered onChange chain (components whose imperative
            //    `setValue` self-dispatches — e.g. FlatSelectOneInput —
            //    would double-fire the user's onChange). This is exactly
            //    the pre-store behavior, so autofill + plugin callers
            //    are unaffected.
            //
            //    UNMOUNTED / DOM-LESS field → replay the registered
            //    onChange event chain with a synthetic event. User
            //    onChange, isEmpty tracking, and mode-appropriate
            //    validation all run as if the user typed — this is what
            //    lets click-to-cycle ribbons / dropdown spec rows drive
            //    a field with no hidden-input bridge.
            if (inputEl) {
                if (typeof (inputEl as any).setValue === "function") {
                    try {
                        (inputEl as any).setValue(value);
                    } catch {
                        // Imperative handle rejected the write; the store
                        // still holds the value for unmounted readers.
                    }
                } else if ("value" in inputEl) {
                    try {
                        inputEl.value = value;
                    } catch {
                        // Getter-only handle (`get value()` without a
                        // setter); ignore — store remains authoritative
                        // for fallback reads.
                    }
                }
            } else if (!opts?.silent) {
                const chain = composedEventHandlersRef.current[name];
                if (chain?.onChange) {
                    // Minimal synthetic event. Chain handlers read
                    // `target.value` / `currentTarget.value`; `type` is
                    // intentionally NOT 'file'/'checkbox' so the generic
                    // value path runs (callers pass booleans as values
                    // directly — capture stores `value` verbatim).
                    const syntheticTarget = { name, value, type: "change" };
                    chain.onChange({
                        target: syntheticTarget,
                        currentTarget: syntheticTarget,
                        type: "change",
                    });
                }
            }

            const isEmpty = value === undefined || value === null || value === "";
            setFieldStates((prev) => {
                if (!prev[name]) return prev;
                // Race-prevention: if a concurrent setFieldStates
                // (e.g. user typing) flipped isEmpty to false between
                // the outer ref-check and this state commit, skip
                // the update so we don't overwrite the user's input.
                if (opts?.onlyIfStillEmpty && !prev[name].isEmpty) return prev;
                return {
                    ...prev,
                    [name]: { ...prev[name], isEmpty, isChanged: true },
                };
            });
            // Programmatic value change = content change: re-arm a
            // success-latched submission guard, same as a manual edit.
            submitGuardRef.current.releaseLatch();
            // Re-validate unless silent. For the unmounted path the chain
            // above already validated in onChange/onInput/all modes, but
            // triggerValidation is idempotent (pure validator + state
            // write) and covers the onBlur/onSubmit modes — matching the
            // pre-store guarantee that setFieldValue always re-validates.
            if (!opts?.silent) {
                // Defer to next tick so DOM value + React state settle
                queueMicrotask(() => { void triggerValidation(name); });
            }
        },
        [triggerValidation, valueStore],
    );

    /**
     * Plugin-callable: dispatch `onFieldAutofill` to observers. Wired
     * via `PluginContext.notifyAutofill` (see `plugins/types.ts`).
     * Currently only `autofill-detection` uses it; exposed so custom
     * autofill detectors can fire the canonical event.
     */
    const notifyAutofillFromPlugin = useCallback(
        (fieldName: string, value: any, detectedAtMs: number): void => {
            // Dispatch via the plugin runtime's own dispatcher. The
            // closure captures `pluginRuntime` from the useMemo below;
            // this callback is wired into `PluginContext.notifyAutofill`
            // after the runtime is built.
            const runtime = pluginRuntimeRef.current;
            if (!runtime) return;
            runtime.dispatcher.dispatch("onFieldAutofill", () => ({
                formName: runtime.ctx.formName || runtime.ctx.formId,
                formId: runtime.ctx.formId,
                timestamp: Date.now(),
                fieldName,
                value,
                detectedAtMs,
            }));
        },
        [],
    );

    /**
     * Mirror ref so `notifyAutofillFromPlugin` (declared BEFORE
     * pluginRuntime) can access the runtime once it's built.
     */
    const pluginRuntimeRef = useRef<{
        dispatcher: HookDispatcher;
        ctx: PluginContext;
        registry: PluginRegistry;
        strategy: SmartFormStrategy;
        slots: ResolvedRenderers;
    } | null>(null);

    // Stub navigation while plugins install — replaced below before
    // any hook fires.
    const stubNavigation: SmartFormNavigationAPI = useMemo(
        () => ({
            scrollToField: () => false,
            scrollToSection: () => false,
            scrollToFirstInvalid: () => false,
            scrollToNextIncomplete: () => false,
            scrollToNextIncompleteFromViewport: () => false,
            glowField: () => false,
            glowSection: () => false,
            glowAllInvalid: () => false,
            glowSectionPending: () => false,
            zoomToField: () => false,
            zoomToSection: () => false,
            zoomToFirstInvalid: () => false,
            zoomToNextIncomplete: () => false,
            zoomToNextIncompleteFromViewport: () => false,
            zoomToNextPendingField: () => false,
        }),
        [],
    );

    /**
     * Mutable navigation holder. Plugin context closures reference
     * this via a getter so they always see the latest navigation
     * (initially the stub, then the fully-built navigation after
     * setup).
     */
    const navigationHolderRef = useRef<{ current: SmartFormNavigationAPI }>({
        current: stubNavigation,
    });

    /**
     * Plugin context. Uses a getter for `navigation` so plugin
     * closures always see the latest reference, even if their install
     * captured one before navigation was built.
     */
    const pluginRuntime = useMemo(() => {
        // formMessage starts null; the setter is filled in below
        const setFormMessageStub = (m: smartFormWarningType | null): void => {
            formMessageSetterRef.current?.(m);
        };

        // Plugin context — built once per form mount.
        // We Object.defineProperty `navigation` so it's a getter
        // pointing into the holder ref. Same pattern for `formName`
        // (set by registerForm; getter so plugins see the latest).
        const ctxBase = {
            formId: formIdRef.current,
            getFieldStates: () => fieldStatesRef.current,
            getFieldOptions: (name: string) => initialOptionsRef.current[name],
            getSections: () => computedSectionsRef.current,
            getCompletion: () => completionRef.current,
            getFormState: () => computeFormState(
                fieldStatesRef.current,
                computedSectionsRef.current,
                completionRef.current,
                isSubmittingRef.current,
            ),
            getFieldValues: async () => {
                // Collected as entries + fromEntries (defines own props)
                // rather than `out[name] =` assignment — an exotic field
                // name like "__proto__" would hit the Object.prototype
                // setter under assignment and silently drop the value.
                const entries: Array<[string, any]> = [];
                for (const [name, ref] of Object.entries(inputRefMap.current)) {
                    const el = ref.current;
                    if (el) {
                        const v = el.value;
                        entries.push([
                            name,
                            v && typeof v === "object" && typeof (v as any).then === "function"
                                ? await v
                                : v,
                        ]);
                    } else if (valueStore.has(name)) {
                        // Unmounted / DOM-less field — the store carries
                        // its live value (same fallback as getFormValues).
                        entries.push([name, valueStore.get(name)]);
                    }
                }
                return Object.fromEntries(entries);
            },
            setFormMessage: setFormMessageStub,
            // Notification setters route through the ref filled in
            // inside `registerForm`. Until `registerForm` runs (first
            // render), these no-op silently. After registerForm runs,
            // calls flow through to the same setters user code uses.
            setFieldNotification: (
                name: string,
                notification: any,
                opts?: any,
            ) => {
                notificationSettersRef.current?.setFieldNotification(name, notification, opts);
            },
            setFieldNotifications: (
                map: Record<string, any>,
                opts?: any,
            ) => {
                notificationSettersRef.current?.setFieldNotifications(map, opts);
            },
            clearAllFieldNotifications: () => {
                notificationSettersRef.current?.clearAllFieldNotifications();
            },
            triggerValidation,
            setFieldValue,
            notifyAutofill: notifyAutofillFromPlugin,
            log: (level: "info" | "warn" | "error", ...args: any[]) => {
                if (process.env.NODE_ENV === "production") return;
                const fn = level === "info"
                    ? console.log
                    : level === "warn"
                    ? console.warn
                    : console.error;
                fn("[smart-form]", ...args);
            },
            storage: new Map<string, unknown>(),
        };

        // Apply navigation getter
        Object.defineProperty(ctxBase, "navigation", {
            get: () => navigationHolderRef.current.current,
            enumerable: true,
            configurable: true,
        });

        // Apply formName getter — set by registerForm; plugins see
        // the latest name even when their hook fires after the user
        // changes formName (rare but possible via re-registration).
        Object.defineProperty(ctxBase, "formName", {
            get: () => formNameRef.current,
            enumerable: true,
            configurable: true,
        });

        const ctx = ctxBase as unknown as PluginContext;

        // Default plugins install FIRST (in registration order at the
        // top of the array) so user plugins observe their effects.
        // Disable individual defaults via `disableDefaultPlugins`.
        const defaults = buildDefaultPlugins(disableDefaultPlugins ?? []);
        const allPlugins = [...defaults, ...(plugins ?? [])];

        // Install plugins
        const registry: PluginRegistry = buildPluginRegistry(allPlugins, ctx);

        // Merge strategies
        const strategy: SmartFormStrategy = mergeStrategies(
            registry.plugins.map((p) => p.instance),
        );

        // Resolve renderer slots
        const slots: ResolvedRenderers = resolveRendererSlots(registry);

        // Build hook dispatcher
        const dispatcher: HookDispatcher = createHookDispatcher(registry);

        const runtime = {
            ctx,
            registry,
            strategy,
            slots,
            dispatcher,
        };
        // Mirror into the ref so callbacks declared before this
        // useMemo (notifyAutofillFromPlugin) can reach the dispatcher.
        pluginRuntimeRef.current = runtime;
        return runtime;
        // Plugin list is locked at mount per design.
    }, []);

    // Build the navigation API. The factory closes over the deps'
    // getter functions, so each method-call reads fresh state from
    // the refs without triggering React renders.
    const navigation = useMemo<SmartFormNavigationAPI>(() => {
        const baseNav = createNavigationApi({
            inputRefs: inputRefMap.current,
            getFieldStates: () => fieldStatesRef.current,
            getSections: () => sectionsRef.current,
            getCompletion: () => completionRef.current,
            getSectionStates: () => computedSectionsRef.current,
            getFieldSectionMap: () => fieldSectionMapRef.current,
            isFieldErrored: pluginRuntime.strategy.navigation.isFieldErrored,
            isFieldPending: pluginRuntime.strategy.navigation.isFieldPending,
            glowDefaults: pluginRuntime.strategy.navigation.glowDefaults,
            flashAllOnSubmit: pluginRuntime.strategy.navigation.flashAllOnSubmit,
            flashPendingOnNext: pluginRuntime.strategy.navigation.flashPendingOnNext,
            scrollDefaults: {
                behavior: pluginRuntime.strategy.navigation.scrollBehavior,
                block: pluginRuntime.strategy.navigation.scrollBlock,
                offset: pluginRuntime.strategy.navigation.scrollOffset,
            },
            onNavigationStart: (kind, targetName, options, resolved) => {
                pluginRuntime.dispatcher.dispatch("onNavigationStart", () => ({
                    formName: pluginRuntime.ctx.formName || pluginRuntime.ctx.formId,
                    formId: pluginRuntime.ctx.formId,
                    timestamp: Date.now(),
                    kind: kind as any,
                    targetName,
                    options,
                    resolved,
                }));
            },
            onGlowStart: (info) => {
                pluginRuntime.dispatcher.dispatch("onGlowStart", () => ({
                    formName: pluginRuntime.ctx.formName || pluginRuntime.ctx.formId,
                    formId: pluginRuntime.ctx.formId,
                    timestamp: Date.now(),
                    targetElement: info.target,
                    color: info.color,
                    durationMs: info.durationMs,
                    iterations: info.iterations,
                }));
            },
            onGlowEnd: (info) => {
                pluginRuntime.dispatcher.dispatch("onGlowEnd", () => ({
                    formName: pluginRuntime.ctx.formName || pluginRuntime.ctx.formId,
                    formId: pluginRuntime.ctx.formId,
                    timestamp: Date.now(),
                    targetElement: info.target,
                    via: info.via,
                }));
            },
            attentionRenderer: pluginRuntime.slots.attention
                ? ({ target, color, durationMs, iterations }) => {
                    return pluginRuntime.slots.attention!({
                        target,
                        color,
                        durationMs,
                        iterations,
                    });
                }
                : undefined,
        });

        // Apply plugin navigation extensions on top of the base API
        const extendedNav = applyNavigationExtensions(
            pluginRuntime.registry,
            baseNav,
            {
                inputRefs: inputRefMap.current,
                getFieldStates: () => fieldStatesRef.current,
                getSections: () => sectionsRef.current,
                getCompletion: () => completionRef.current,
                getFieldSectionMap: () => fieldSectionMapRef.current,
            },
        );

        // Swap into the holder so plugin context closures see the
        // real navigation when their hooks fire.
        navigationHolderRef.current.current = extendedNav;

        return extendedNav;
        // Refs above are stable identities — empty deps is correct.
    }, [pluginRuntime]);

    // ============================================================================================
    // PUBLIC VALUE-STORE API — see `values/` for the design
    // ============================================================================================
    //
    // One stable object (identity never changes across renders — methods
    // close over the store + stable callbacks), returned from BOTH
    // `useSmartForm` and `registerForm` so it rides the `{...smartForm}`
    // spread into `<SmartForm>` and lands on the context, exactly like
    // `navigation`. Consumers use `useFieldValue` / `useFieldValues` /
    // `useSmartFormValues` rather than touching this directly.
    const valueStoreApi = useMemo<SmartFormValueStoreAPI>(() => ({
        getFieldValue: (name) => valueStore.get(name),
        hasFieldValue: (name) => valueStore.has(name),
        setFieldValue: (name, value, opts) => setFieldValue(name, value, opts),
        subscribeFieldValue: (name, cb) => valueStore.subscribe(name, cb),
        subscribeAllFieldValues: (cb) => valueStore.subscribeAll(cb),
        getFieldValueVersion: (name) => valueStore.getVersion(name),
        getGlobalValueVersion: () => valueStore.getGlobalVersion(),
        getAllFieldValues: () => valueStore.getAll(),
        captureFieldValue: (name, value) => valueStore.set(name, value),
        // `setFieldValue` is a stable useCallback([triggerValidation,
        // valueStore]) whose deps are themselves stable — empty deps here
        // is correct and keeps the API identity constant for context.
    }), []);

    // ============================================================================================
    // SUBMIT-SUCCESS SUBSCRIPTION — the non-plugin seam for "the save landed"
    // ============================================================================================
    //
    // The plugin dispatcher already emits `onSubmitSuccess`, but plugins are
    // LOCKED at `useSmartForm({ plugins })` time — a hook composed later
    // (e.g. a draft-persistence hook that must drop its saved draft once the
    // payload is safely on the server) has no way to install one. This
    // subscription is that seam: same moment in the pipeline as
    // `resetChangedOnSuccess` (after `postSubmit`, after the dirty-flag
    // reset, before the lock modal's success chrome), exposed as a plain
    // subscribe/unsubscribe pair.
    //
    // Ref-held subscriber set + empty-dep callbacks: identities never change,
    // so this rides `{...smartForm}` / `{...formProps}` into context without
    // churning the memoized context value.
    const submitSuccessSubscribersRef = useRef<Set<() => void>>(new Set());

    const subscribeSubmitSuccess = useCallback((callback: () => void): (() => void) => {
        submitSuccessSubscribersRef.current.add(callback);
        return () => {
            submitSuccessSubscribersRef.current.delete(callback);
        };
    }, []);

    /**
     * Fan out to submit-success subscribers. Snapshot before iterating (a
     * callback may unsubscribe itself mid-notify) and isolate throws — a
     * broken listener must never turn a successful submit into a failed one.
     */
    const notifySubmitSuccess = useCallback((): void => {
        const subs = submitSuccessSubscribersRef.current;
        if (subs.size === 0) return;
        for (const cb of Array.from(subs)) {
            try {
                cb();
            } catch (e) {
                if (process.env.NODE_ENV !== "production") {
                    console.error("[smart-form] submit-success subscriber threw:", e);
                }
            }
        }
    }, []);

    // ============================================================================================
    // PLUGIN DISPATCH WIRING — fires lifecycle events to plugins
    // ============================================================================================
    //
    // Most events are diff-dispatched: we keep a snapshot of the prior
    // fieldStates / sections / completion in refs and compare on each
    // render. Things that are explicit-call (submit, navigation) are
    // dispatched at the call site.

    // Form mount / unmount dispatch
    useEffect(() => {
        const ctx = pluginRuntime.ctx;

        // `registerForm(name, …)` runs during the parent's render
        // phase, so by the time this effect fires `formNameRef.current`
        // SHOULD be the user-supplied name. If it isn't (lazy form
        // mount, or the parent hasn't called registerForm yet), we
        // fall back to `formId` so the event payload is never an
        // empty string.
        const resolvedFormName = ctx.formName || ctx.formId;

        // Devtools registration FIRST — so the subsequent
        // onFormMount dispatch can record into the form's event log.
        // (`recordDevtoolEvent` looks up `forms.get(formName)` and
        // bails when missing.) Dev-only; no-op in production.
        registerFormForDevtools(
            resolvedFormName,
            ctx.formId,
            pluginRuntime.registry,
            pluginRuntime.strategy,
        );

        pluginRuntime.dispatcher.dispatch("onFormMount", () => ({
            formName: resolvedFormName,
            formId: ctx.formId,
            timestamp: Date.now(),
        }));

        return () => {
            const finalName = ctx.formName || ctx.formId;
            pluginRuntime.dispatcher.dispatch("onFormUnmount", () => ({
                formName: finalName,
                formId: ctx.formId,
                timestamp: Date.now(),
            }));
            // Flush any pending RAF-coalesced events before teardown
            pluginRuntime.dispatcher.flushPending();
            pluginRuntime.registry.teardown();
            unregisterFormFromDevtools(finalName);
        };
    }, []);

    // ─── DIFF-DISPATCH: field state transitions ────────────────────────
    // Keep a snapshot of prior state and compare on each commit. Fires
    // onFieldChange / onFieldValidationPass / onFieldValidationFail /
    // onFieldNotificationSet / onFieldNotificationCleared.
    const prevFieldStatesRef = useRef<Record<string, FieldState>>({});
    useEffect(() => {
        const prev = prevFieldStatesRef.current;
        const curr = fieldStates;

        for (const [name, currState] of Object.entries(curr)) {
            const prevState = prev[name];

            if (!prevState) {
                // Field just registered (no prior entry). The
                // `onFieldRegister` event is emitted in the
                // newly-registered loop below — we don't need to
                // dispatch any field-state transitions here.
                continue;
            }

            // Validation transitions
            if (prevState.isInputValid !== currState.isInputValid) {
                if (currState.isInputValid) {
                    pluginRuntime.dispatcher.dispatch("onFieldValidationPass", () => ({
                        formName: pluginRuntime.ctx.formName,
                        formId: pluginRuntime.ctx.formId,
                        timestamp: Date.now(),
                        fieldName: name,
                        value: inputRefMap.current[name]?.current?.value,
                    }));
                } else {
                    pluginRuntime.dispatcher.dispatch("onFieldValidationFail", () => ({
                        formName: pluginRuntime.ctx.formName,
                        formId: pluginRuntime.ctx.formId,
                        timestamp: Date.now(),
                        fieldName: name,
                        value: inputRefMap.current[name]?.current?.value,
                        warning: currState.validation ?? { message: "Invalid", type: "error" },
                    }));
                }
            }

            // Notification transitions. Consult the silent / clear-reason
            // side-channels so the dispatched event mirrors the caller's
            // original intent (the diff itself can't see opts.silent).
            if (prevState.notification !== currState.notification) {
                if (currState.notification) {
                    const wasSilent = silentNotificationsRef.current.has(name);
                    if (wasSilent) silentNotificationsRef.current.delete(name);
                    pluginRuntime.dispatcher.dispatch("onFieldNotificationSet", () => ({
                        formName: pluginRuntime.ctx.formName || pluginRuntime.ctx.formId,
                        formId: pluginRuntime.ctx.formId,
                        timestamp: Date.now(),
                        fieldName: name,
                        notification: currState.notification!,
                        silent: wasSilent,
                    }));
                } else if (prevState.notification) {
                    const reason =
                        notificationClearReasonsRef.current.get(name) ?? "manual";
                    notificationClearReasonsRef.current.delete(name);
                    pluginRuntime.dispatcher.dispatch("onFieldNotificationCleared", () => ({
                        formName: pluginRuntime.ctx.formName || pluginRuntime.ctx.formId,
                        formId: pluginRuntime.ctx.formId,
                        timestamp: Date.now(),
                        fieldName: name,
                        reason,
                        previousNotification: prevState.notification!,
                    }));
                }
            }

            // Value-change inference: isEmpty or isChanged transition
            if (
                prevState.isEmpty !== currState.isEmpty ||
                prevState.isChanged !== currState.isChanged
            ) {
                pluginRuntime.dispatcher.dispatch("onFieldChange", () => ({
                    formName: pluginRuntime.ctx.formName,
                    formId: pluginRuntime.ctx.formId,
                    timestamp: Date.now(),
                    fieldName: name,
                    value: inputRefMap.current[name]?.current?.value,
                    previousValue: undefined, // we don't track prior values
                }));
            }

            // Touch transition
            if (!prevState.isTouched && currState.isTouched) {
                pluginRuntime.dispatcher.dispatch("onFieldTouch", () => ({
                    formName: pluginRuntime.ctx.formName,
                    formId: pluginRuntime.ctx.formId,
                    timestamp: Date.now(),
                    fieldName: name,
                }));
            }
        }

        // Detect unregistered fields
        for (const name of Object.keys(prev)) {
            if (!curr[name]) {
                pluginRuntime.dispatcher.dispatch("onFieldUnregister", () => ({
                    formName: pluginRuntime.ctx.formName,
                    formId: pluginRuntime.ctx.formId,
                    timestamp: Date.now(),
                    fieldName: name,
                }));
            }
        }

        // Detect newly-registered fields
        for (const name of Object.keys(curr)) {
            if (!prev[name]) {
                pluginRuntime.dispatcher.dispatch("onFieldRegister", () => ({
                    formName: pluginRuntime.ctx.formName,
                    formId: pluginRuntime.ctx.formId,
                    timestamp: Date.now(),
                    fieldName: name,
                    options: initialOptionsRef.current[name] ?? {},
                }));
            }
        }

        prevFieldStatesRef.current = curr;
    }, [fieldStates, pluginRuntime]);

    // ─── DIFF-DISPATCH: completion / submittable / section-done transitions
    const prevCompletionRef = useRef<typeof computedCompletion | null>(null);
    const prevSubmittableRef = useRef<boolean | null>(null);
    const prevSectionsDoneRef = useRef<Map<string, boolean>>(new Map());
    useEffect(() => {
        const prev = prevCompletionRef.current;
        const curr = computedCompletion;

        // Per-section done transitions
        const currSections = computedSectionsRef.current;
        const prevDone = prevSectionsDoneRef.current;
        const nextDone = new Map<string, boolean>();
        for (const section of currSections) {
            nextDone.set(section.id, section.done);
            const wasDone = prevDone.get(section.id);
            if (wasDone !== undefined && wasDone !== section.done) {
                pluginRuntime.dispatcher.dispatch("onSectionDoneChange", () => ({
                    formName: pluginRuntime.ctx.formName || pluginRuntime.ctx.formId,
                    formId: pluginRuntime.ctx.formId,
                    timestamp: Date.now(),
                    sectionId: section.id,
                    done: section.done,
                    previousDone: wasDone,
                }));
            }
        }
        prevSectionsDoneRef.current = nextDone;

        if (prev) {
            // Any completion stat change
            if (
                prev.pct !== curr.pct ||
                prev.requiredDoneCount !== curr.requiredDoneCount ||
                prev.doneCount !== curr.doneCount
            ) {
                pluginRuntime.dispatcher.dispatch("onCompletionChange", () => ({
                    formName: pluginRuntime.ctx.formName,
                    formId: pluginRuntime.ctx.formId,
                    timestamp: Date.now(),
                    completion: curr,
                    previousCompletion: prev,
                }));
            }

            // Submittable transition
            if (prev.isSubmittable !== curr.isSubmittable) {
                pluginRuntime.dispatcher.dispatch("onSubmittableChange", () => ({
                    formName: pluginRuntime.ctx.formName,
                    formId: pluginRuntime.ctx.formId,
                    timestamp: Date.now(),
                    isSubmittable: curr.isSubmittable,
                    previousIsSubmittable: prev.isSubmittable,
                }));
            }

            // All required complete (transition false → true)
            if (
                !prev.isSubmittable &&
                curr.isSubmittable &&
                curr.requiredTotalCount > 0
            ) {
                pluginRuntime.dispatcher.dispatch("onAllRequiredComplete", () => ({
                    formName: pluginRuntime.ctx.formName,
                    formId: pluginRuntime.ctx.formId,
                    timestamp: Date.now(),
                    sectionCount: curr.requiredTotalCount,
                }));
            }

            // Next-incomplete identity change
            if (prev.nextIncomplete?.id !== curr.nextIncomplete?.id) {
                pluginRuntime.dispatcher.dispatch("onNextIncompleteChange", () => ({
                    formName: pluginRuntime.ctx.formName,
                    formId: pluginRuntime.ctx.formId,
                    timestamp: Date.now(),
                    nextIncomplete: curr.nextIncomplete,
                    previousNextIncomplete: prev.nextIncomplete,
                }));
            }
        }

        prevCompletionRef.current = curr;
        prevSubmittableRef.current = curr.isSubmittable;
    }, [computedCompletion, pluginRuntime]);

    /**
     * Register the form element and configure submission behavior.
     *
     * This function provides:
     * - Form element props (ref, onSubmit handler)
     * - Access to all input refs
     * - Helper functions for form submission and value retrieval
     *
     * Supports three submission modes:
     * 1. Custom submitFunc - full control over submission
     * 2. defaultFormBehavior - traditional form submission with page navigation
     * 3. Built-in fetch - modern API submission with JSON/form-encoded data
     *
     * @param name - Unique identifier for the form
     * @param options - Configuration including submission handlers, validation, and API endpoints
     * @returns Object with form props, refs, and helper functions
     *
     * @example
     * ```typescript
     * const { registerFormProps, getFormValues } = registerForm('loginForm', {
     *   action: '/api/login',
     *   method: 'POST',
     *   preSubmit: async (values) => {
     *     // Validation or transformation logic
     *     return [true, values]; // [shouldContinue, modifiedValues]
     *   },
     *   postSubmit: (response) => {
     *     if (response.success) router.push('/dashboard');
     *   }
     * });
     * ```
     */
    const registerForm = useCallback((
        name: string,
        options: registerFormOptions = {}
    ): registerFormReturnType => {
        // Update the form-name ref so the plugin context's `formName`
        // getter returns the latest. This is a side-effect during
        // `registerForm` evaluation, but `registerForm` is itself a
        // useCallback that fires on user invocation — fine.
        formNameRef.current = name;
        // Hook the form-message setter into the plugin context.
        formMessageSetterRef.current = setFormMessage;

        // Backward-compat: legacy `handleErrorResponse: false` must
        // disable BOTH the inline throw AND the
        // `handle-error-response` default plugin's side-effects. Set
        // a flag on the plugin context's shared storage so the plugin
        // can short-circuit. (Reading from `options.handleErrorResponse`
        // here at every registerForm call is intentional — the user
        // can theoretically toggle the flag across renders.)
        handleErrorResponseDisabledRef.current =
            options.handleErrorResponse === false;
        pluginRuntime.ctx.storage.set(
            "handleErrorResponse:disabled",
            handleErrorResponseDisabledRef.current,
        );

        /**
         * Gets all form field values, handling both synchronous and asynchronous value resolution.
         *
         * Some input fields (like file uploads, rich text editors, or custom components) might
         * process their values asynchronously. This function waits for all values to be ready
         * before returning the complete form data object.
         *
         * @returns A promise that resolves to an object mapping field names to their values
         *
         * @example
         * ```typescript
         * const values = await getFormValues();
         * // values = { username: "john", email: "john@example.com", avatar: File {...} }
         * ```
         */
        const getFormValues = useCallback(async (): Promise<Record<string, any>> => {
            // Create an array to store all value-fetching operations (both sync and async)
            const valuePromises = Object.entries(fieldStates).map(async ([fieldName, _]) => {
                // Get the reference to the actual input element
                const inputElement = inputRefMap.current[fieldName]?.current;

                // No mounted editor for this field — fall back to the
                // value store. This is what makes DOM-less editors (no
                // hidden-input bridge) and fields whose editor surface is
                // currently unmounted (twin-layout toggle) submit their
                // live value instead of silently dropping to undefined.
                if (!inputElement) {
                    return [
                        fieldName,
                        valueStore.has(fieldName) ? valueStore.get(fieldName) : undefined,
                    ] as const;
                }

                // Get the value from the input element
                const value = inputElement.value;

                // Check if the value is a promise (async value getter)
                // This handles custom components that might process data asynchronously
                // We check if it's an object with a 'then' method (promise-like)
                if (value != null && typeof value === 'object' && typeof (value as any).then === 'function') {
                    // Wait for the promise to resolve, then return the field name and resolved value
                    const resolvedValue = await value;
                    return [fieldName, resolvedValue] as const;
                }

                // For regular synchronous values, just return them directly
                return [fieldName, value] as const;
            });

            // Wait for all value-fetching operations to complete in parallel
            // This ensures both sync and async values are ready at the same time (faster than sequential)
            const resolvedEntries = await Promise.all(valuePromises);

            // Convert the array of [fieldName, value] pairs back into an object
            // Example: [["username", "john"], ["email", "john@example.com"]]
            //       -> { username: "john", email: "john@example.com" }
            return Object.fromEntries(resolvedEntries);
        }, [fieldStates]);

        /**
         * Flag to control whether to include credentials (cookies) in fetch requests.
         */
        const includeCredential = options.includeCredential !== false; // default to true

        /**
         * Flexible submission function that can send either JSON or form-encoded data.
         *
         * This is the built-in fetch handler used when no custom submitFunc is provided.
         * It automatically handles:
         * - Content-Type headers (JSON vs form-encoded)
         * - Credential inclusion for authentication
         * - Response parsing (JSON or HTML)
         *
         * @param formValue - Object containing all form field values
         * @param _ - Form ref (unused but kept for API consistency)
         * @returns Promise resolving to parsed response data or HTML content
         */
        const submitFunctionHelper = useCallback(async (formValue: Record<string, any>, _: React.RefObject<HTMLFormElement>) => {
            // Determine if we should use form encoding
            const useFormEncoding = options.useFormEncoding ?? false; // default to false (use JSON)

            let body;
            let headers: HeadersInit = {};

            if (useFormEncoding) {
                // Convert to form encoding
                const formBody = new URLSearchParams();
                Object.entries(formValue).forEach(([key, value]) => {
                    if (value !== undefined && value !== null) {
                        formBody.append(key, String(value));
                    }
                });
                body = formBody;
                headers['Content-Type'] = 'application/x-www-form-urlencoded';
            } else {
                // Use JSON (for modern APIs)
                body = JSON.stringify(formValue);
                headers['Content-Type'] = 'application/json';
            }

            // Allow the host to inject a fetch-compatible interceptor (e.g.
            // a re-authentication wrapper) for just the final POST — response
            // parsing and error handling stay intact. Defaults to the global
            // fetch.
            //
            // BOUNDED: the request goes through
            // `sendDefaultSubmit`, which aborts an exchange that has not
            // finished in time. A rejection — the deadline included — is caught
            // by the submit pipeline below, which shows its dismissible failure
            // modal and re-arms the guard, so a server that never answers no
            // longer leaves the undismissable processing lock up forever.
            const response = await sendDefaultSubmit({
                action: options.action || '',
                method: options.method,
                headers: headers,
                credentials: includeCredential ? 'include' : 'omit',
                body: body,
                fetchImpl: options.fetchImpl,
            });

            const contentType = response.headers.get('content-type');
            const isJson = contentType?.includes('application/json') ?? false;

            // Parse the body once — we need it whether the response is ok
            // (return it) or not (extract a message for the thrown error).
            // text() is the safest universal parse; we json-parse downstream
            // only if we know it's JSON.
            const rawText = await response.text();
            let parseError: SyntaxError | null = null;
            const parsed = isJson && rawText
                ? (() => {
                    try { return JSON.parse(rawText); }
                    catch (e) {
                        parseError = e instanceof SyntaxError ? e : new SyntaxError(String(e));
                        return null;
                    }
                  })()
                : null;

            // Non-2xx → throw so the outer submit pipeline's catch fires
            // ProcessingLockModalFailureContent and dispatches onSubmitError.
            // Without this, a 500 with body `{ message: "DB failed" }` (no
            // `success` field) silently rendered the success modal because
            // the downstream `success !== false` check passed on undefined.
            if (!response.ok) {
                const bodyMessage =
                    parsed?.error?.message ??
                    parsed?.message ??
                    (rawText && !isJson ? rawText : null);
                throw new Error(
                    bodyMessage ?? `Request failed: ${response.status} ${response.statusText}`,
                );
            }

            if (isJson) {
                // Malformed JSON on a 2xx response is a server bug — surface it
                // loudly rather than silently returning `{}` (which the prior
                // version of this code did once `response.text()` replaced
                // `response.json()`). The legacy `response.json()` semantics
                // were: parse-or-throw; restored here.
                if (parseError !== null) {
                    throw new Error(
                        `Server returned ${response.status} ${response.statusText} ` +
                        `with Content-Type application/json but the body did not parse: ` +
                        `${parseError.message}. First 200 chars: ${rawText.slice(0, 200)}`,
                    );
                }
                // Empty JSON body (`""` or whitespace only) is also malformed for
                // an `application/json` response — `response.json()` would throw
                // on `await response.json()` of an empty body too.
                if (rawText.trim().length === 0) {
                    throw new Error(
                        `Server returned ${response.status} ${response.statusText} ` +
                        `with Content-Type application/json but an empty body.`,
                    );
                }
                return parsed;
            }
            return {html: rawText, redirected: response.redirected, url: response.url};
        }, [includeCredential, options.action, options.method, options.useFormEncoding, options.fetchImpl]);

        /**
         * Main form submission handler that coordinates the entire submission flow.
         *
         * Flow:
         * 1. Prevent default browser submission and stop event propagation
         * 2. Get all form values (async)
         * 3. Run preSubmit hook (optional validation/transformation)
         * 4. Execute submission (custom, default, or fetch)
         * 5. Run postSubmit hook (handle response)
         *
         * @param event - Form submission event
         */
        const onSubmitFunc = async (event: React.FormEvent<HTMLFormElement>) => {
            event.preventDefault();
            // Stop propagation to prevent nested forms from triggering parent form submissions
            // This is important when forms are rendered in modals/portals within other forms
            event.stopPropagation();

            // ─── Re-entry guard (success latch) ─────────
            // Synchronous test-and-acquire, BEFORE any await. Blocks BOTH a
            // rapid second click while a submit is in flight (double-tap,
            // keyboard repeat) AND any click after a successful submit while
            // its `postSubmit` navigation is still rendering — the form is
            // success-latched until a field edit re-arms it (see
            // `releaseSubmitLatch`) or the component unmounts. The
            // state-driven `setIsSubmitting(true)` later in this function
            // still fires for UI consumers (NavigationGuard suppression,
            // disabled buttons), but happens after several awaits — which
            // is exactly the race window the synchronous guard closes.
            if (!submitGuardRef.current.tryAcquire()) return;

            const submitStartTime = Date.now();
            let formValues = await getFormValues();

            // ─── PLUGIN DISPATCH: onSubmitStart (async — plugins may flush) ───
            await pluginRuntime.dispatcher.dispatchAsync("onSubmitStart", () => ({
                formName: pluginRuntime.ctx.formName,
                formId: pluginRuntime.ctx.formId,
                timestamp: submitStartTime,
                values: formValues,
            }));

            // create a progress ref for the submit pipeline
            let progressRef: React.RefObject<ProcessingProgressHandle> | null = null;

            // Resolve user-facing progress labels. Defaults are plain English;
            // callers pass `options.progressStepLabels` to localize/override.
            const progressLabels = {
                verifying:           options.progressStepLabels?.verifying           ?? 'Verifying',
                submitting:          options.progressStepLabels?.submitting          ?? 'Submitting form',
                startingTitle:       options.progressStepLabels?.startingTitle       ?? 'Starting submission…',
                savedShortLabel:     options.progressStepLabels?.savedShortLabel     ?? 'Saved',
                defaultErrorMessage: options.progressStepLabels?.defaultErrorMessage ?? 'Form submission failed',
            };

            if (options.lockFormOnSubmit !== false) {
                showProcessingLockModal();

                // create and mount the progress UI early so we can update it during all stages
                progressRef = React.createRef<ProcessingProgressHandle>();
                setContent(<ProcessingLockModalProgressContent ref={progressRef} onClose={() => { /* no-op */ }} />, {autoHide: null});

                // small delay to allow ref to mount
                await new Promise(resolve => setTimeout(resolve, 0));

                const mainStepsForAll: ProgressStep[] = [
                    {key: 'verifying',  title: progressLabels.verifying},
                    {key: 'submitting', title: progressLabels.submitting},
                ];

                progressRef.current?.init(mainStepsForAll, {title: progressLabels.startingTitle});
            }

            // Flag the submit pipeline as in-flight. Cleared in the finally
            // branch below so a thrown error still re-enables guard logic.
            setIsSubmitting(true);

            // try the form submission process
            try {
                if (options.preSubmit) {
                    pluginRuntime.dispatcher.dispatch("onPreSubmit", () => ({
                        formName: pluginRuntime.ctx.formName,
                        formId: pluginRuntime.ctx.formId,
                        timestamp: Date.now(),
                        values: formValues,
                    }));
                    const result = await options.preSubmit(formValues, formRef);
                    const [continueForm, f] = result;
                    // if f is not null replace formObject with f
                    if (f) {
                        formValues = f;
                    }
                    if (!continueForm) {
                        pluginRuntime.dispatcher.dispatch("onPreSubmitCancel", () => ({
                            formName: pluginRuntime.ctx.formName,
                            formId: pluginRuntime.ctx.formId,
                            timestamp: Date.now(),
                            values: formValues,
                            transformedValues: f,
                        }));
                        // Dismiss the processing modal before bailing out to avoid a stuck state
                        if (options.lockFormOnSubmit !== false) {
                            clearContent();
                        }
                        return;
                    }
                }

                // ─── PLUGIN TRANSFORM: transformSubmitValues ──────────
                // Runs after preSubmit so plugins see the latest values.
                {
                    const transformCtx: TransformContext = {
                        formName: pluginRuntime.ctx.formName,
                        formId: pluginRuntime.ctx.formId,
                        getFieldStates: () => fieldStatesRef.current,
                        getCompletion: () => completionRef.current,
                        log: pluginRuntime.ctx.log,
                    };
                    formValues = await runTransformSubmitValues(
                        pluginRuntime.registry,
                        formValues,
                        transformCtx,
                    );
                }

                // before final submit, update main step to submitting
                progressRef?.current?.updateProgress({mainStepIndex: 1}); // submitting
                progressRef?.current?.updateProgress({stepIndex: -1, percent: 0.95});

                // ─── PLUGIN DISPATCH: onSubmitRequest ─────────────
                pluginRuntime.dispatcher.dispatch("onSubmitRequest", () => ({
                    formName: pluginRuntime.ctx.formName,
                    formId: pluginRuntime.ctx.formId,
                    timestamp: Date.now(),
                    values: formValues,
                    customSubmitFunc: !!options.submitFunc,
                }));

                // submit function
                let response: any;
                if (options.submitFunc) {
                    response = await options.submitFunc(formValues, formRef);
                } else if (options.defaultFormBehavior) {
                    // create a pseudo form and submit it
                    defaultFormBehavior({
                        formValues,
                        method: options.method,
                        action: options.action,
                    })
                } else {
                    response = await submitFunctionHelper(formValues, formRef);
                }

                // ─── PLUGIN TRANSFORM: transformResponse ──────────
                if (response !== undefined) {
                    const transformCtx: TransformContext = {
                        formName: pluginRuntime.ctx.formName,
                        formId: pluginRuntime.ctx.formId,
                        getFieldStates: () => fieldStatesRef.current,
                        getCompletion: () => completionRef.current,
                        log: pluginRuntime.ctx.log,
                    };
                    response = await runTransformResponse(
                        pluginRuntime.registry,
                        response,
                        transformCtx,
                    );
                }

                // ─── PLUGIN DISPATCH: onSubmitResponse ─────────────
                pluginRuntime.dispatcher.dispatch("onSubmitResponse", () => ({
                    formName: pluginRuntime.ctx.formName,
                    formId: pluginRuntime.ctx.formId,
                    timestamp: Date.now(),
                    response,
                    isErrorResponse: !!(response && response.success === false),
                }));

                // Automatic error response handling (enabled by default)
                // ─── SERVER `success: false` ERROR HANDLING ──────────
                //
                // The state-mutating side-effects (formMessage,
                // field notifications, dev-mode log) are handled by
                // the `handle-error-response` default plugin —
                // it observes `onSubmitResponse` (dispatched just
                // above) and runs synchronously before this code
                // runs. See `plugins/defaults/handleErrorResponse.ts`.
                //
                // The THROW stays inline because plugins can't
                // propagate exceptions through the dispatcher
                // (errors are caught + logged). The form's own
                // catch block on this try requires a real throw
                // to fire `ProcessingLockModalFailureContent` and
                // dispatch `onSubmitError`.
                //
                // Backward-compat: `handleErrorResponse: false` on
                // registerForm options still skips THIS throw. The
                // matching plugin auto-disable happens inside the
                // registerForm callback (see `disableDefaultPlugins`
                // wiring at the top of useSmartForm).
                if (options.handleErrorResponse !== false) {
                    if (response && !response.success) {
                        const errorMessage =
                            response.error?.message ?? response.message ?? 'An error occurred';
                        // Throw to trigger error handling flow
                        // (ProcessingLockModal + onSubmitError dispatch).
                        throw new Error(errorMessage);
                    }
                }

                if (options.postSubmit) {
                    pluginRuntime.dispatcher.dispatch("onPostSubmit", () => ({
                        formName: pluginRuntime.ctx.formName,
                        formId: pluginRuntime.ctx.formId,
                        timestamp: Date.now(),
                        response,
                    }));
                    options.postSubmit(response, formRef);
                }

                // ─── Reset dirty flags on success (opt-in) ───────────────
                // Mark the form pristine after a successful save so the
                // "unsaved changes" indicator + the unsaved-changes
                // NavigationGuard clear, and the success isn't masked by a
                // lingering dirty flag. The host's `router.refresh()` re-renders
                // server data but does NOT clear the client-side field state, so
                // without this a stay-on-page form stays "dirty" forever after
                // its very first successful save.
                if (options.resetChangedOnSuccess) {
                    setFieldStates(prev => {
                        let mutated = false;
                        const next: typeof prev = { ...prev };
                        for (const key of Object.keys(next)) {
                            if (next[key].isChanged) {
                                next[key] = { ...next[key], isChanged: false };
                                mutated = true;
                            }
                        }
                        return mutated ? next : prev;
                    });
                }

                // ─── Submit-success fan-out ──────────────────────────────
                // Same moment as the dirty-flag reset above, for consumers
                // that can't install a plugin (hooks composed after
                // `useSmartForm` ran), e.g. to drop a persisted draft — the
                // payload is on the server, so the recovery copy is now stale.
                notifySubmitSuccess();

                if (options.lockFormOnSubmit !== false) {
                    // showSuccess() replaced with setContent + helper
                    progressRef?.current?.complete(true, progressLabels.savedShortLabel, 800);
                    setContent(<ProcessingLockModalSuccessContent />, {autoHide: 1000});
                }

                // ─── PLUGIN DISPATCH: onSubmitSuccess + onSubmitEnd ──
                pluginRuntime.dispatcher.dispatch("onSubmitSuccess", () => ({
                    formName: pluginRuntime.ctx.formName,
                    formId: pluginRuntime.ctx.formId,
                    timestamp: Date.now(),
                    response,
                    totalDurationMs: Date.now() - submitStartTime,
                }));
                pluginRuntime.dispatcher.dispatch("onSubmitEnd", () => ({
                    formName: pluginRuntime.ctx.formName,
                    formId: pluginRuntime.ctx.formId,
                    timestamp: Date.now(),
                    success: true,
                    totalDurationMs: Date.now() - submitStartTime,
                }));

                // ─── Success latch ────────────────────────────────────────
                // The submit succeeded: latch the guard so the form cannot
                // re-submit the same accepted payload. Critically, this is
                // what closes the post-success window — `postSubmit` above
                // typically fires a router navigation, and until the new
                // route renders this form remains mounted and clickable.
                // The `finally` below deliberately does NOT undo this
                // (releaseOnFailure is a no-op once latched); the latch
                // clears on the next field edit or on unmount.
                //
                // A LOGICAL FAILURE MUST NOT LATCH. With the default
                // `handleErrorResponse: true` a `{ success: false }` response
                // throws above and never reaches this line — but a form that
                // opts into `handleErrorResponse: false` (and renders the
                // failure itself) resolves normally and used to fall through
                // to this latch. That treated "the server rejected this" as
                // "this was accepted": the retry click was silently swallowed
                // by `tryAcquire`, and unless the user happened to edit a
                // registered field (a transient NETWORK failure needs no edit
                // at all; a rejection may be corrected inside a custom input
                // whose internal edits don't ride the registered-field chain)
                // the submit button was permanently dead. The guard's own
                // contract is "success
                // latches, failure releases for retry" — so an explicit
                // `success: false` envelope takes the failure branch: skip the
                // latch and let the `finally`'s releaseOnFailure re-arm.
                const isErrorEnvelope = !!(response && (response as { success?: unknown }).success === false);
                if (!isErrorEnvelope) {
                    submitGuardRef.current.latchOnSuccess();
                }
            } catch (e) {
                // Resolve user-visible failure message — error's own message
                // wins; falls back to the overridable default. Localization
                // happens at the caller via `options.progressStepLabels`.
                let message = progressLabels.defaultErrorMessage;
                if (e instanceof Error) {
                    message = e.message;
                } else if (typeof e === 'string') {
                    message = e;
                }
                // replaced showFailure with setContent using the helper component
                progressRef?.current?.complete(false, message, null);
                setContent(<ProcessingLockModalFailureContent message={message} />, {autoHide: null, allowManualDismiss: true});

                // Auto-zoom to first invalid field. Opt-in via the
                // `zoomOnSubmitError` option; when true, we let any
                // `setFieldNotifications({...})` calls inside `submitFunc`
                // settle in React state, then jump to the first errored
                // field with a glow. `requestAnimationFrame` is enough —
                // we just need the new field state committed before
                // querying DOM.
                // ─── PLUGIN DISPATCH: onSubmitError + onSubmitEnd ─────
                {
                    const invalidFieldNames: string[] = [];
                    for (const [name, state] of Object.entries(fieldStatesRef.current)) {
                        if (!state.isInputValid) invalidFieldNames.push(name);
                    }
                    pluginRuntime.dispatcher.dispatch("onSubmitError", () => ({
                        formName: pluginRuntime.ctx.formName,
                        formId: pluginRuntime.ctx.formId,
                        timestamp: Date.now(),
                        error: e instanceof Error ? e : new Error(String(e)),
                        totalDurationMs: Date.now() - submitStartTime,
                        invalidFieldNames,
                    }));
                    pluginRuntime.dispatcher.dispatch("onSubmitEnd", () => ({
                        formName: pluginRuntime.ctx.formName,
                        formId: pluginRuntime.ctx.formId,
                        timestamp: Date.now(),
                        success: false,
                        totalDurationMs: Date.now() - submitStartTime,
                    }));
                }

                if (options?.zoomOnSubmitError) {
                    if (typeof window !== 'undefined') {
                        window.requestAnimationFrame(() => {
                            navigation.zoomToFirstInvalid({ color: 'error' });
                        });
                    }
                }
            } finally {
                // Always clear the in-flight flag, even when the submit
                // pipeline threw. NavigationGuard and any other consumer
                // of `formState.isSubmitting` re-enables guard logic here.
                setIsSubmitting(false);
                // Release the re-entry guard ONLY when the run did not
                // succeed (throw, handleErrorResponse rejection, preSubmit
                // early-return) so the user can retry. After a success this
                // is a no-op — `latchOnSuccess()` above already moved the
                // guard to `success-latched`, and it stays there until a
                // field edit (`releaseSubmitLatch`) or unmount. That no-op
                // is what closes the post-success double-submit window.
                submitGuardRef.current.releaseOnFailure();
            }
        };


        const formState = computeFormState(fieldStates, computedSections, computedCompletion, isSubmitting);

        return {
            registerFormProps: {
                name: name,
                ref: formRef,
                action: options?.action,
                method: options?.method,

                onSubmit: onSubmitFunc,
            },
            formState,

            formMessage: {
                value: formMessage,
                set: setFormMessage,
            },

            // Field notification APIs — guard against non-existent field names to prevent phantom state entries.
            //
            // Auto-glow on error: when an `error`-typed notification is set
            // on a field, we kick off a glow on the field's DOM element on
            // the next paint. The glow draws attention without scrolling
            // (callers that ALSO want to scroll should pair this with
            // `navigation.scrollToField` or use `zoomToField` directly).
            // Suppress with `{ silent: true }` for high-frequency setters
            // that don't want to flash every field.
            setFieldNotification: (
                fieldName: string,
                notification: FieldNotification | null,
                options?: { silent?: boolean },
            ) => {
                setFieldStates(prev => {
                    if (!prev[fieldName]) return prev;
                    return { ...prev, [fieldName]: { ...prev[fieldName], notification } };
                });
                if (
                    !options?.silent
                    && notification?.type === 'error'
                    && typeof window !== 'undefined'
                ) {
                    window.requestAnimationFrame(() => {
                        navigation.glowField(fieldName, { color: 'error' });
                    });
                }
            },
            clearFieldNotification: (fieldName: string) => {
                setFieldStates(prev => {
                    if (!prev[fieldName]) return prev;
                    return { ...prev, [fieldName]: { ...prev[fieldName], notification: null } };
                });
            },
            setFieldNotifications: (
                map: Record<string, FieldNotification>,
                options?: { silent?: boolean },
            ) => {
                setFieldStates(prev => {
                    const next = { ...prev };
                    for (const [fieldName, notification] of Object.entries(map)) {
                        if (next[fieldName]) {
                            next[fieldName] = { ...next[fieldName], notification };
                        }
                    }
                    return next;
                });
                if (!options?.silent && typeof window !== 'undefined') {
                    // Glow every error-typed notification. Multiple glows
                    // run in parallel — that's fine, each field's animation
                    // is independent and the eye lands on the topmost one
                    // (which scrollToFirstInvalid would also resolve to).
                    window.requestAnimationFrame(() => {
                        for (const [fieldName, notification] of Object.entries(map)) {
                            if (notification?.type === 'error') {
                                navigation.glowField(fieldName, { color: 'error' });
                            }
                        }
                    });
                }
            },
            clearAllFieldNotifications: () => {
                setFieldStates(prev => {
                    const next = { ...prev };
                    for (const key of Object.keys(next)) {
                        if (next[key].notification !== null) {
                            next[key] = { ...next[key], notification: null };
                        }
                    }
                    return next;
                });
            },

            inputRefs: inputRefMap.current,
            // Wire the notification setters into the plugin context
            // so plugin code (`ctx.setFieldNotification(...)`) calls
            // the SAME setters user code does — including the auto-glow
            // semantics. We mutate via the ref because the setter
            // identities are captured in the same closure.
            // Note: this assignment runs every time `registerForm` is
            // invoked. Idempotent — last write wins.
            ...(function attachPluginSetters() {
                // The plugin-context-bound versions of these setters
                // populate the silentNotifications + clearReasons
                // side-channels so the diff-dispatch fires events
                // with the caller's actual intent. They're functionally
                // identical to the user-facing return setters.
                notificationSettersRef.current = {
                    setFieldNotification: (n, notif, opts) => {
                        if (opts?.silent) silentNotificationsRef.current.add(n);
                        if (notif === null) notificationClearReasonsRef.current.set(n, "manual");
                        setFieldStates(prev => {
                            if (!prev[n]) return prev;
                            return { ...prev, [n]: { ...prev[n], notification: notif } };
                        });
                        // Auto-glow on error notifications stays inline
                        // for backward compat (see plugin runtime block).
                        if (
                            !opts?.silent
                            && notif?.type === 'error'
                            && typeof window !== 'undefined'
                        ) {
                            window.requestAnimationFrame(() => {
                                navigation.glowField(n, { color: 'error' });
                            });
                        }
                    },
                    setFieldNotifications: (m, opts) => {
                        for (const fn of Object.keys(m)) {
                            if (opts?.silent) silentNotificationsRef.current.add(fn);
                            if (m[fn] === null) notificationClearReasonsRef.current.set(fn, "manual");
                        }
                        setFieldStates(prev => {
                            const next = { ...prev };
                            for (const [fn, n] of Object.entries(m)) {
                                if (next[fn]) next[fn] = { ...next[fn], notification: n };
                            }
                            return next;
                        });
                        if (!opts?.silent && typeof window !== 'undefined') {
                            window.requestAnimationFrame(() => {
                                for (const [fn, n] of Object.entries(m)) {
                                    if (n?.type === 'error') navigation.glowField(fn, { color: 'error' });
                                }
                            });
                        }
                    },
                    clearAllFieldNotifications: () => {
                        setFieldStates(prev => {
                            const next = { ...prev };
                            for (const key of Object.keys(next)) {
                                if (next[key].notification !== null) {
                                    notificationClearReasonsRef.current.set(key, "bulk-clear");
                                    next[key] = { ...next[key], notification: null };
                                }
                            }
                            return next;
                        });
                    },
                };
                return {};
            })(),
            getFormValues: getFormValues,
            submitFunctionHelper: submitFunctionHelper,
            // The navigation API spreads onto `<SmartForm {...formProps}>`
            // so `<SmartForm>` can forward it to the context provider.
            // `useSmartFormNavigation()` then reads it from there.
            navigation,
            // Same ride for the value store — `useFieldValue` /
            // `useFieldValues` / `useSmartFormValues` read it from context.
            valueStore: valueStoreApi,
            // …and for the submit-success seam, so a hook inside `<SmartForm>`
            // can hear "the save landed" without the host wiring anything up
            // manually.
            subscribeSubmitSuccess,
        }
        // `sectionsVersion` bumps on every section/binding mutation. Including it in
        // deps ensures a new `registerForm` function identity after section state changes,
        // which matters for consumers that pass the return value to `React.memo`'d children.
        // `pluginRuntime` is added so dispatcher/registry references are captured.
        // `subscribeSubmitSuccess` / `notifySubmitSuccess` are empty-dep callbacks
        // (stable identity) — listed for completeness, they never re-trigger.
        // `isSubmitting` MUST be listed: the returned `formState` is computed
        // from it, and without it the memoised callback kept returning the
        // pre-submit `false` for the whole of a pending submit (unless an
        // unrelated dep happened to churn) — `StillWorkingHint`, "Saving…"
        // labels and disabled-while-saving buttons never engaged. The extra
        // identity change is two per submit (start + finally); a submit
        // already in flight keeps running in its own closure.
    }, [fieldStates, formMessage, sectionsVersion, navigation, pluginRuntime, subscribeSubmitSuccess, notifySubmitSuccess, isSubmitting]);

    const registerSection = useCallback((reg: SectionRegistration) => {
        const existing = sectionsRef.current[reg.id];
        // Upsert: keep same ref identities for isCompleteRef/customStateRef across renders so
        // downstream `computeSectionsAndCompletion` always reads the latest predicate/state.
        sectionsRef.current[reg.id] = reg;
        if (
            !existing
            || existing.label !== reg.label
            || existing.required !== reg.required
        ) {
            setSectionsVersion(v => v + 1);
            // Dispatch only on a NEW section (not label/required updates)
            if (!existing) {
                pluginRuntime.dispatcher.dispatch("onSectionRegister", () => ({
                    formName: pluginRuntime.ctx.formName,
                    formId: pluginRuntime.ctx.formId,
                    timestamp: Date.now(),
                    sectionId: reg.id,
                    label: reg.label,
                    required: reg.required,
                }));
            }
        }
    }, [pluginRuntime]);

    const unregisterSection = useCallback((id: string) => {
        if (!sectionsRef.current[id]) return;
        pluginRuntime.dispatcher.dispatch("onSectionUnregister", () => ({
            formName: pluginRuntime.ctx.formName,
            formId: pluginRuntime.ctx.formId,
            timestamp: Date.now(),
            sectionId: id,
        }));
        delete sectionsRef.current[id];
        // Strip bindings for fields that were in this section. They become orphans and
        // remain registered with the form — just no longer counted toward any section.
        const next: Record<string, string> = {};
        for (const [fieldName, sectionId] of Object.entries(fieldSectionMapRef.current)) {
            if (sectionId !== id) next[fieldName] = sectionId;
        }
        fieldSectionMapRef.current = next;
        setSectionsVersion(v => v + 1);
    }, [pluginRuntime]);

    const bindFieldToSection = useCallback((fieldName: string, sectionId: string) => {
        const current = fieldSectionMapRef.current[fieldName];
        if (current === sectionId) return;
        fieldSectionMapRef.current = {
            ...fieldSectionMapRef.current,
            [fieldName]: sectionId,
        };
        pluginRuntime.dispatcher.dispatch("onSectionFieldBind", () => ({
            formName: pluginRuntime.ctx.formName,
            formId: pluginRuntime.ctx.formId,
            timestamp: Date.now(),
            sectionId,
            fieldName,
        }));
        setSectionsVersion(v => v + 1);
    }, []);

    const unbindFieldFromSection = useCallback((fieldName: string) => {
        const sectionId = fieldSectionMapRef.current[fieldName];
        if (!sectionId) return;
        const { [fieldName]: _removed, ...rest } = fieldSectionMapRef.current;
        fieldSectionMapRef.current = rest;
        setSectionsVersion(v => v + 1);
        pluginRuntime.dispatcher.dispatch("onSectionFieldUnbind", () => ({
            formName: pluginRuntime.ctx.formName,
            formId: pluginRuntime.ctx.formId,
            timestamp: Date.now(),
            sectionId,
            fieldName,
        }));
    }, [pluginRuntime]);

    const notifySectionChanged = useCallback(() => {
        // Generic nudge: a section's customState changed (refs don't auto-trigger React
        // updates). Bumping forces `registerForm` to re-compute completion.
        setSectionsVersion(v => v + 1);
        // Dispatch — best-effort (we don't know which section changed,
        // but plugins can introspect via getSections()).
        pluginRuntime.dispatcher.dispatch("onSectionCustomStateChange", () => ({
            formName: pluginRuntime.ctx.formName,
            formId: pluginRuntime.ctx.formId,
            timestamp: Date.now(),
            sectionId: "*", // wildcard — caller didn't specify which section
        }));
    }, [pluginRuntime]);

    const onFieldRegister = useCallback((_cb: (fieldName: string) => void): (() => void) => {
        // Reserved for future use (e.g., custom section containers that don't want DOM
        // queries). Current `<FormSection>` uses DOM-query-based binding instead.
        return () => { /* no-op */ };
    }, []);

    // Spread-ready bundle for passing the section API into `<SmartForm {...sectionApi}>`.
    // Memoized so `<SmartForm>`'s `useMemo` for `contextValue` doesn't churn on every render.
    const sectionApi = useMemo(() => ({
        registerSection,
        unregisterSection,
        onFieldRegister,
        bindFieldToSection,
        unbindFieldFromSection,
        notifySectionChanged,
    }), [
        registerSection,
        unregisterSection,
        onFieldRegister,
        bindFieldToSection,
        unbindFieldFromSection,
        notifySectionChanged,
    ]);

    return {
        registerField,
        getFieldHandle,
        unregisterField,
        registerForm,
        registerSection,
        unregisterSection,
        onFieldRegister,
        bindFieldToSection,
        unbindFieldFromSection,
        notifySectionChanged,
        sectionApi,
        // Top-level access for consumers that don't want to thread
        // through `<SmartForm {...formProps}>` — e.g. effects in the
        // parent that call `navigation.zoomToFirstInvalid()` after an
        // async cross-form action. The same API is also reachable via
        // `useSmartFormNavigation()` from any child.
        navigation,
        // Value-store API — top-level twin of the context-served copy
        // (`useFieldValue` / `useSmartFormValues` from any child). The
        // parent can read/write field values imperatively, e.g.
        // `valueStore.setFieldValue('city', prefill.city)`.
        valueStore: valueStoreApi,
        // Submit-success seam — subscribe from the component that owns this
        // hook (it sits ABOVE the `<SmartForm>` provider, so context isn't
        // reachable there). Inside the form, prefer the context copy.
        subscribeSubmitSuccess,
    };
}