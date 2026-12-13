"use client"

import { createContext, useContext, type ReactNode } from "react";
import type {
    registerFieldReturnType,
    fieldOptions,
    SectionRegistration,
    SectionState,
    CompletionState,
} from "../types/smartForm.types";
import type { SmartFormStylePreset } from "../types/smartFormPreset.types";
import type { SmartFormNavigationAPI } from "./navigation";
import type { SmartFormValueStoreAPI } from "./values";

/**
 * ============================================================================================
 * SMART FORM CONTEXT
 * ============================================================================================
 *
 * This context provides a way for nested components to access the form's `registerField`
 * and `unregisterField` functions without prop drilling.
 *
 * **Key Design Decision: Scoped per Form Instance**
 * Unlike a global context, this context is created PER FORM. Each `<SmartForm>` component
 * creates its own context provider, allowing multiple independent forms on the same page.
 *
 * **Usage Pattern:**
 * ```tsx
 * // In a custom input component that needs to register dynamic fields:
 * import { useSmartFormContext } from '@vendor/smart-form/smartForm/SmartFormContext';
 *
 * function DynamicFieldComponent() {
 *   const { registerField, unregisterField } = useSmartFormContext();
 *
 *   // Can now register fields dynamically without prop drilling
 *   const field = registerField('dynamicField', { ... });
 *
 *   useEffect(() => {
 *     return () => unregisterField('dynamicField');
 *   }, []);
 * }
 * ```
 *
 * **Why This Exists:**
 * Components like `PronunciationTableInput` need to register child fields for each row.
 * Previously, they either:
 * 1. Called `useSmartForm()` internally (WRONG - creates a new form, not connected to parent)
 * 2. Had to receive `registerField` as a prop (tedious prop drilling)
 *
 * With this context:
 * - The `<SmartForm>` wrapper provides the context
 * - Any nested component can access `registerField` via `useSmartFormContext()`
 * - Multiple forms on a page each have their own isolated context
 *
 * @module SmartFormContext
 */

/**
 * The shape of the SmartForm context value.
 */
export interface SmartFormContextValue {
    /**
     * Register a new field with the form.
     * Returns props to spread on the input element and field state accessors.
     */
    registerField: (name: string, options?: fieldOptions) => registerFieldReturnType;

    /**
     * Read-only handle for a field that's already been registered.
     *
     * Use this when a component (typically a `<SmartFormField>` slot) wants
     * to consume a field someone else has already registered — without
     * overwriting the registrar's event chain or validators. Reuses the
     * registrar's last-known options so handler cache stays intact.
     *
     * Returns `null` when the field hasn't been registered yet — callers
     * should fall back to `registerField` for the slot-only flow.
     */
    getFieldHandle: (name: string) => registerFieldReturnType | null;

    /**
     * Unregister a field from the form.
     * Should be called when a dynamic field is removed (e.g., in useEffect cleanup).
     */
    unregisterField: (name: string) => void;

    /**
     * Whether the entire form is currently valid.
     * True only if all registered fields pass validation.
     */
    isFormValid: boolean;

    /**
     * Whether a submit pipeline is currently in flight (from the moment
     * `onSubmitFunc` starts until the promise resolves — success OR
     * failure). Mirrors `formState.isSubmitting` so consumer components
     * reading the context (e.g. a guided submit button, an inline
     * spinner, a disable-while-submitting wrapper) can react without
     * the parent prop-drilling formState through.
     *
     * Defaults to `false` when no submit is in flight (and on the
     * initial render).
     */
    isSubmitting: boolean;

    /**
     * Whether ANY registered field is dirty — mirrors `formState.isChanged`.
     * Same prop-drilling-avoidance rationale as `isSubmitting`: consumers
     * that key off "the user has unsaved edits" (draft persistence, unsaved
     * -changes banners, leave guards rendered inside the form) read it here
     * instead of threading `formState` down.
     *
     * Defaults to `false` when no `formState` reached `<SmartForm>`.
     */
    isChanged: boolean;

    /**
     * Subscribe to SUCCESSFUL submits — see
     * `registerFormReturnType.subscribeSubmitSuccess` for the contract.
     * Returns an unsubscribe function. Falls back to a no-op subscription
     * when this `<SmartForm>` wasn't given the seam (hand-assembled props).
     */
    subscribeSubmitSuccess: (callback: () => void) => () => void;

    /**
     * ============================================================================================
     * SECTION API — consumed by section containers
     * ============================================================================================
     * These are wired into the context from `useSmartForm`. Unless you're implementing a
     * custom section container, you will not call these directly.
     */

    /** Register or upsert a section in the form. Safe to call during render. */
    registerSection: (reg: SectionRegistration) => void;

    /** Remove a section (and clear its field bindings). */
    unregisterSection: (id: string) => void;

    /**
     * Subscribe to field-registration events. `<FormSection>` uses this to auto-bind
     * fields that register while it is the innermost mounted section.
     * Returns an unsubscribe function.
     */
    onFieldRegister: (cb: (fieldName: string) => void) => () => void;

    /** Associate a field with a section. Last-writer-wins if called repeatedly. */
    bindFieldToSection: (fieldName: string, sectionId: string) => void;

    /** Remove a field's section binding (e.g., when a section unmounts). */
    unbindFieldFromSection: (fieldName: string) => void;

    /**
     * Signal that a section's completion-affecting state has changed.
     * `<FormSection>` calls this when its `customState` prop changes (refs hold the
     * value so React doesn't see it change; this nudges the form to re-compute).
     */
    notifySectionChanged: () => void;

    /** Aggregated per-section state. Empty array when no FormSection is rendered. */
    sections: SectionState[];

    /** Form-wide completion aggregate. Required-only denominator for `pct`. */
    completion: CompletionState;

    /**
     * The COMPOSITE submit gate — mirrors `formState.isSubmittable` exactly:
     * sectionless forms require valid && !empty; sectioned forms additionally
     * require every required section done. This is the value submit-gating
     * consumers must read — `completion.isSubmittable` alone counts ONLY
     * required sections and ignores field validity in optional sections (or
     * outside sections), which could let invalid payloads through.
     */
    isSubmittable: boolean;

    /**
     * ============================================================================================
     * READ-ONLY + STYLE PRESET
     * ============================================================================================
     */

    /**
     * When true, fields rendered through `<SmartFormField>` are locked —
     * non-editable, no hover/focus chrome, no editing affordances. The
     * read view IS the edit view, just locked. Each field component owns
     * its own readOnly visual treatment.
     *
     * Plain forms (validation-stacked, sectioned) are a SEPARATE
     * concern — built ad-hoc with `useSmartForm` + manual JSX, not via
     * the slot abstraction.
     *
     * @default false
     */
    readOnly: boolean;

    /**
     * Whether `<SmartFormField>` should run validation on fields that are
     * currently in read-only state.
     *
     * Default `true`: validation always runs. Useful when a read-only view
     * needs to surface "this record is incomplete" warnings without
     * unlocking editing.
     *
     * Set `false` to skip the validation chain when a field is read-only.
     * Useful for read-heavy lists (50+ cards on screen) where the validator
     * setup is wasted CPU. The field still registers — only `validation`
     * is stripped from its options.
     *
     * @default true
     */
    validateInReadOnly: boolean;

    /**
     * Style preset — registry mapping field-type strings to a single
     * component per type. Each component handles both editable and
     * read-only states internally via the `readOnly` prop.
     *
     * Apps export their own preset (cyberpunk, botanical, etc.)
     * and pass it via `<SmartForm stylePreset={preset}>`.
     */
    stylePreset: SmartFormStylePreset;

    /**
     * ============================================================================================
     * NAVIGATION
     * ============================================================================================
     *
     * Imperative API for guiding the user to specific fields/sections:
     * scroll, glow (one-shot soft pulse), and zoom (scroll + glow).
     * Built once per form mount; closes over field refs + section
     * registry + completion state via stable refs, so each method-call
     * reads fresh state without API-identity churn.
     *
     * Consumers should access this via `useSmartFormNavigation()` /
     * `useSmartFormNavigationOptional()` rather than reading the
     * context directly — the hook surface is the documented public
     * API.
     */
    navigation: SmartFormNavigationAPI;

    /**
     * ============================================================================================
     * FIELD VALUE STORE — see `values/fieldValueStore.ts`
     * ============================================================================================
     *
     * Reactive store of CURRENT field values: seeded at registration,
     * written on every change event from any editor surface, readable
     * synchronously, subscribable per field. The piece that makes
     * twin-layout forms (linear + inline WYSIWYG over one field set)
     * keep their values across layout toggles, and that lets DOM-less
     * editors drive fields without hidden-input bridges.
     *
     * Consumers should use `useFieldValue(name)` / `useFieldValues(names)`
     * / `useSmartFormValues()` rather than reading this directly — the
     * hook surface is the documented public API.
     *
     * Always present on the context; forms mounted without a forwarded
     * `valueStore` prop get the no-op fallback (reads return undefined,
     * writes warn in dev).
     */
    valueStore: SmartFormValueStoreAPI;
}

/**
 * The SmartForm context.
 *
 * Default value is null - this is intentional to detect when a component
 * tries to use the context outside of a SmartForm provider.
 */
const SmartFormContext = createContext<SmartFormContextValue | null>(null);

/**
 * Provider component that wraps form content and provides context.
 *
 * This is used internally by the `<SmartForm>` component - you don't need
 * to use this directly in most cases.
 */
export interface SmartFormProviderProps {
    children: ReactNode;
    value: SmartFormContextValue;
}

export function SmartFormProvider({ children, value }: SmartFormProviderProps) {
    return (
        <SmartFormContext.Provider value={value}>
            {children}
        </SmartFormContext.Provider>
    );
}

/**
 * Hook to access the SmartForm context from nested components.
 *
 * **IMPORTANT:** This hook will throw an error if used outside of a `<SmartForm>` component.
 * This is intentional - it ensures developers know they need to wrap their component
 * in a SmartForm for the dynamic field registration to work.
 *
 * @returns The SmartForm context value with registerField, unregisterField, and isFormValid
 * @throws Error if used outside of a SmartForm provider
 *
 * @example
 * ```tsx
 * function MyDynamicInput() {
 *   const { registerField, unregisterField } = useSmartFormContext();
 *   const [fields, setFields] = useState(['field1']);
 *
 *   const addField = () => {
 *     const newName = `field${fields.length + 1}`;
 *     setFields(prev => [...prev, newName]);
 *   };
 *
 *   return (
 *     <div>
 *       {fields.map(name => {
 *         const { registerSmartFieldProps } = registerField(name, {});
 *         return <input key={name} {...registerSmartFieldProps} />;
 *       })}
 *       <button onClick={addField}>Add Field</button>
 *     </div>
 *   );
 * }
 * ```
 */
export function useSmartFormContext(): SmartFormContextValue {
    const context = useContext(SmartFormContext);

    if (context === null) {
        throw new Error(
            'useSmartFormContext must be used within a SmartForm component. ' +
            'Wrap your component tree with <SmartForm> or pass registerField as a prop.'
        );
    }

    return context;
}

/**
 * Optional hook that returns null instead of throwing if used outside a SmartForm.
 *
 * Use this when you want to optionally use the context if available,
 * but also support being used outside of a form context.
 *
 * @returns The SmartForm context value, or null if not in a SmartForm
 *
 * @example
 * ```tsx
 * function FlexibleInput({ registerFieldProp }) {
 *   const context = useSmartFormContextOptional();
 *
 *   // Use prop if provided, fall back to context, or handle neither case
 *   const registerField = registerFieldProp ?? context?.registerField;
 *
 *   if (!registerField) {
 *     return <input type="text" />; // Uncontrolled fallback
 *   }
 *
 *   const { registerSmartFieldProps } = registerField('myField', {});
 *   return <input {...registerSmartFieldProps} />;
 * }
 * ```
 */
export function useSmartFormContextOptional(): SmartFormContextValue | null {
    return useContext(SmartFormContext);
}

export default SmartFormContext;
