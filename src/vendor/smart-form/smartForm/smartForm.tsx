"use client";

import SmartFormNotificationBoard from "./smartFormNotificationBoard/smartFormNotificationBoard";
import classNames from "classnames";
import {flex} from "@vendor/utils-styles";
import {forwardRef, useImperativeHandle, useMemo} from "react";
import type {CSSProperties} from "react";
import type {
    registerFormReturnType,
    useSmartFormRef,
    registerFieldReturnType,
    fieldOptions,
    SectionRegistration,
} from "./useSmartFormType";
import {SmartFormProvider} from "./SmartFormContext";
import type {SmartFormContextValue} from "./SmartFormContext";
import {EMPTY_COMPLETION_STATE} from "./useSmartFormHelpers";
import type { SmartFormStylePreset } from "../types/smartFormPreset.types";
import {defaultPreset} from "../presets/defaultPreset";
import {useStyleSwitcherPreset} from "@vendor/style-switcher";
import { createNavigationApi, type SmartFormNavigationAPI } from "./navigation";
import { NOOP_VALUE_STORE_API, type SmartFormValueStoreAPI } from "./values";

/**
 * Stable no-op submit-success subscription for `<SmartForm>`s mounted
 * without the seam. Module-level so its identity never changes — an inline
 * arrow would churn the memoized context value on every render.
 */
const NOOP_SUBMIT_SUCCESS_SUBSCRIBE = (): (() => void) => () => { /* never fires */ };

interface SmartFormProps extends registerFormReturnType {
    as?: React.ElementType;
    children: React.ReactNode;
    className?: string;

    /**
     * Optional: registerField function to provide via context.
     * When provided, nested components can use useSmartFormContext() to access
     * registerField without prop drilling.
     *
     * @example
     * ```tsx
     * const { registerField, registerForm } = useSmartForm();
     * const formProps = registerForm('myForm', {});
     *
     * return (
     *   <SmartForm {...formProps} registerField={registerField}>
     *     <DynamicFieldComponent /> // Can use useSmartFormContext()
     *   </SmartForm>
     * );
     * ```
     */
    registerField?: (name: string, options?: fieldOptions) => registerFieldReturnType;

    /**
     * Optional: getFieldHandle function to provide via context.
     *
     * Allows `<SmartFormField>` slots to consume a field that's already been
     * registered (typically by the parent form's `useSmartForm` hook) without
     * the slot's own `registerField` call overwriting the registrar's event
     * chain + validators. Returns `null` if the field isn't registered yet.
     *
     * Sourced from the same `useSmartForm()` call that provides
     * `registerField`. Forwarding both is recommended.
     */
    getFieldHandle?: (name: string) => registerFieldReturnType | null;

    /**
     * Optional: unregisterField function to provide via context.
     * Allows nested components to clean up dynamic fields.
     */
    unregisterField?: (name: string) => void;

    /**
     * Section API — forwarded to the context so `<FormSection>` and
     * `useFormCompletion()` can participate. Typically sourced from the parent
     * `useSmartForm()` call. All or none — if any is omitted, the context won't
     * be provided.
     */
    registerSection?: (reg: SectionRegistration) => void;
    unregisterSection?: (id: string) => void;
    onFieldRegister?: (cb: (fieldName: string) => void) => () => void;
    bindFieldToSection?: (fieldName: string, sectionId: string) => void;
    unbindFieldFromSection?: (fieldName: string) => void;
    notifySectionChanged?: () => void;
    // `sections` and `completion` are sourced from `formState` (already spread via
    // {...registerForm(...)}); no need for separate props.

    /**
     * When true, fields rendered through `<SmartFormField>` are locked —
     * non-editable, no hover/focus chrome, no editing affordances. The
     * read view IS the edit view, just locked. Each field component owns
     * its own readOnly visual treatment.
     *
     * Existing forms wired with input components directly
     * (`<LabelShiftTextInput {...field}/>`) are unaffected.
     *
     * @default false
     */
    readOnly?: boolean;

    /**
     * Whether `<SmartFormField>` should run validation on fields that are
     * currently read-only. Set `false` to skip the validator chain on
     * read-only fields (perf win for read-heavy lists). Validation still
     * runs in editable mode regardless of this flag.
     *
     * @default true (backward-compatible — validation always runs)
     */
    validateInReadOnly?: boolean;

    /**
     * Style preset — registry mapping field-type strings to a single
     * component per type. Each component handles both editable and
     * read-only states internally. Apps export their own preset; passing
     * one in lets host apps swap visual treatments without changing
     * the DTO or layout.
     *
     * @default defaultPreset (empty fallback — apps must provide their own)
     */
    stylePreset?: SmartFormStylePreset;

    /**
     * Navigation API — the imperative scroll/glow/zoom primitives. Built
     * by `useSmartForm` and forwarded via `{...formProps}`. When omitted
     * (e.g. legacy callers without the latest useSmartForm), a no-op
     * fallback is generated locally so children of `<SmartForm>` can
     * still call `useSmartFormNavigation()` without crashing — every
     * method just returns `false`.
     */
    navigation?: SmartFormNavigationAPI;

    /**
     * Reactive field-value store API — built by `useSmartForm` and
     * forwarded via `{...formProps}`, exactly like `navigation`. When
     * omitted (legacy callers assembling props by hand), a no-op store
     * is provided so `useFieldValue` / `useSmartFormValues` consumers
     * don't crash — reads yield `undefined`, writes warn in dev.
     *
     * See `smartForm/values/fieldValueStore.ts` for the design.
     */
    valueStore?: SmartFormValueStoreAPI;

    /**
     * Submit-success subscription — built by `useSmartForm` and forwarded
     * via `{...formProps}`, exactly like `navigation` / `valueStore`. When
     * omitted, a no-op subscription is provided so context consumers
     * (e.g. a draft hook) degrade to "never hears about submits" instead of
     * crashing.
     */
    subscribeSubmitSuccess?: (callback: () => void) => () => void;

    [key: string]: any; // For other props
}

export const SmartForm = forwardRef<useSmartFormRef, SmartFormProps>(
    ({
         registerFormProps,
         formMessage,
         inputRefs,
         formState, // destructure to prevent spreading onto DOM <form> element
         getFormValues = null, // just grab it to avoid passing it down
         submitFunctionHelper = null, // just grab it to avoid passing it down
         setFieldNotification, // destructure to prevent spreading onto DOM
         clearFieldNotification, // destructure to prevent spreading onto DOM
         setFieldNotifications, // destructure to prevent spreading onto DOM
         clearAllFieldNotifications, // destructure to prevent spreading onto DOM
         as: Component = "form",
         children,
         className = "",
         registerField,
         getFieldHandle,
         unregisterField,
         registerSection,
         unregisterSection,
         onFieldRegister,
         bindFieldToSection,
         unbindFieldFromSection,
         notifySectionChanged,
         readOnly = false,
         validateInReadOnly = true,
         stylePreset: stylePresetProp,
         navigation: navigationProp,
         valueStore: valueStoreProp,
         subscribeSubmitSuccess: subscribeSubmitSuccessProp,
         ...props
     }, ref) => {

        // Resolve preset: explicit prop > StyleSwitcher context > package default.
        // This lets a parent <StyleSwitcher> theme nested SmartForms without
        // every SmartForm needing its own stylePreset prop.
        const switcherPreset = useStyleSwitcherPreset();
        const stylePreset: SmartFormStylePreset =
            stylePresetProp ?? switcherPreset ?? defaultPreset;

        // Navigation API — forwarded from `useSmartForm` via `{...formProps}`.
        // For legacy callers that don't supply it, build a no-op API tied to
        // empty refs so child components calling `useSmartFormNavigation()`
        // don't crash — every method just returns `false` (no target found).
        const navigation: SmartFormNavigationAPI = useMemo(
            () => navigationProp ?? createNavigationApi({
                inputRefs: inputRefs ?? {},
                getFieldStates: () => ({}),
                getSections: () => ({}),
                getCompletion: () => EMPTY_COMPLETION_STATE,
            }),
            [navigationProp, inputRefs],
        );

        // Value-store API — same forwarding contract as navigation. The
        // no-op fallback keeps `useFieldValue` / `useSmartFormValues`
        // consumers safe inside legacy forms (reads return undefined,
        // writes warn in dev).
        const valueStore: SmartFormValueStoreAPI = valueStoreProp ?? NOOP_VALUE_STORE_API;

        // Submit-success seam — same forwarding contract. The fallback is a
        // subscription that never fires, so a draft hook inside a legacy
        // form simply never auto-clears rather than throwing.
        const subscribeSubmitSuccess = subscribeSubmitSuccessProp ?? NOOP_SUBMIT_SUCCESS_SUBSCRIBE;

        // Build inline style for the form root from the preset's CSS vars.
        // Components inside cascade these via `var(--smart-form-...)` in their
        // SCSS. When a parent <StyleSwitcher> already applied them, this is a
        // harmless re-application (CSS cascade handles it).
        const cssVarStyle = useMemo<CSSProperties | undefined>(() => {
            const cssVars = stylePreset.theme?.cssVars;
            if (!cssVars || Object.keys(cssVars).length === 0) return undefined;
            return cssVars as CSSProperties;
        }, [stylePreset.theme?.cssVars]);

        // Use the passed ref for the imperative handle
        useImperativeHandle(ref, () => ({
            get value() {
                // iterate over the inputRefs and return their values;
                // unmounted / DOM-less fields fall back to the value store
                // (same rule as getFormValues). Entries + fromEntries
                // (defines own props) instead of `values[key] =` — an
                // exotic field name like "__proto__" would hit the
                // Object.prototype setter under assignment.
                const entries: Array<[string, any]> = [];
                for (const key in inputRefs) {
                    if (inputRefs.hasOwnProperty(key)) {
                        const inputRef = inputRefs[key];
                        if (inputRef.current) {
                            entries.push([key, inputRef.current.value]);
                        } else if (valueStore.hasFieldValue(key)) {
                            entries.push([key, valueStore.getFieldValue(key)]);
                        }
                    }
                }
                return Object.fromEntries(entries);
            }
        }));

        // Memoize context value to prevent unnecessary re-renders
        const contextValue = useMemo<SmartFormContextValue | null>(() => {
            // Only provide context if the full SmartForm API is available.
            // The section API props default to no-op stubs if the caller didn't forward
            // them from useSmartForm — this keeps forms without FormSection working,
            // while still providing the context for `useSmartFormContext()` consumers.
            if (!registerField || !unregisterField) {
                return null;
            }
            return {
                registerField,
                // Fall back to a null-returning stub so consumers can still
                // call `getFieldHandle` even when this SmartForm wasn't fed
                // one (e.g. an older app code-path) — they'll just always
                // fall through to `registerField`.
                getFieldHandle: getFieldHandle ?? (() => null),
                unregisterField,
                isFormValid: formState?.isValid ?? true,
                isSubmitting: formState?.isSubmitting ?? false,
                isChanged: formState?.isChanged ?? false,
                subscribeSubmitSuccess,
                registerSection: registerSection ?? (() => { /* no-op */ }),
                unregisterSection: unregisterSection ?? (() => { /* no-op */ }),
                onFieldRegister: onFieldRegister ?? (() => () => { /* no-op */ }),
                bindFieldToSection: bindFieldToSection ?? (() => { /* no-op */ }),
                unbindFieldFromSection: unbindFieldFromSection ?? (() => { /* no-op */ }),
                notifySectionChanged: notifySectionChanged ?? (() => { /* no-op */ }),
                sections: formState?.sections ?? [],
                completion: formState?.completion ?? EMPTY_COMPLETION_STATE,
                // Composite gate (see SmartFormContextValue.isSubmittable).
                // `?? true` preserves the degenerate no-formState path, where
                // guidance historically treated the form as ready.
                isSubmittable: formState?.isSubmittable ?? true,
                readOnly,
                validateInReadOnly,
                stylePreset,
                navigation,
                valueStore,
            };
        }, [
            registerField,
            getFieldHandle,
            unregisterField,
            formState?.isValid,
            formState?.isSubmitting,
            formState?.isChanged,
            formState?.isSubmittable,
            subscribeSubmitSuccess,
            formState?.sections,
            formState?.completion,
            registerSection,
            unregisterSection,
            onFieldRegister,
            bindFieldToSection,
            unbindFieldFromSection,
            notifySectionChanged,
            readOnly,
            validateInReadOnly,
            stylePreset,
            navigation,
            valueStore,
        ]);

        // Render the form content. Inline style merges incoming props.style with
        // the preset's CSS vars (preset wins on conflicting keys).
        const mergedStyle: CSSProperties | undefined = (cssVarStyle || (props as any).style)
            ? { ...((props as any).style ?? {}), ...(cssVarStyle ?? {}) }
            : undefined;

        const formContent = (
            <Component
                className={classNames("smart-form", flex.flexColumn, flex.flexGapS, className)}
                {...registerFormProps}
                {...props}
                style={mergedStyle}
                data-style-preset={stylePreset.name}
            >
                {formMessage?.value && (
                    <SmartFormNotificationBoard mode={formMessage.value.type}>
                        {formMessage.value.message}
                    </SmartFormNotificationBoard>
                )}
                {children}
            </Component>
        );

        // Wrap with context provider only if context is available
        if (contextValue) {
            return (
                <SmartFormProvider value={contextValue}>
                    {formContent}
                </SmartFormProvider>
            );
        }

        return formContent;
    }
);

SmartForm.displayName = "SmartForm";
export default SmartForm;