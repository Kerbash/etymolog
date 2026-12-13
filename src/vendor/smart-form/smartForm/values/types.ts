/**
 * @fileoverview Public types for the SmartForm field value store.
 * See `fieldValueStore.ts` for the design rationale.
 */

/** Options accepted by `setFieldValue`. */
export interface SetFieldValueOptions {
    /**
     * Skip the side-effect pipeline (event chain / validation). The store
     * still updates and subscribers are still notified — `silent` means
     * "don't behave like user input", not "hide the write".
     */
    silent?: boolean;
    /**
     * Race-prevention guard for autofill-style writers: skip the entire
     * write when the field is no longer empty (the user started typing
     * between the caller's check and this call).
     */
    onlyIfStillEmpty?: boolean;
}

/**
 * The public value-store surface, exposed from `useSmartForm()` /
 * `registerForm()` returns and via SmartForm context (`useFieldValue`,
 * `useFieldValues`, `useSmartFormValues` are the ergonomic wrappers).
 */
export interface SmartFormValueStoreAPI {
    /** Synchronous read of a field's current value (`undefined` when absent). */
    getFieldValue(name: string): unknown;
    /** Whether the store holds an entry for the field (incl. `null` values). */
    hasFieldValue(name: string): boolean;
    /**
     * Programmatic write that behaves like user input.
     *
     * Semantics depend on whether the field currently has a mounted editor:
     * - **Mounted** (a DOM node or imperative handle carries the field's
     *   ref): the editor is written imperatively (its `setValue()` when
     *   exposed, else `.value =`) and validation re-runs. The editor's own
     *   change pipeline stays authoritative — exactly the pre-store
     *   `setFieldValue` behavior, so autofill and plugin callers see no
     *   change.
     * - **Unmounted / DOM-less**: the field's full registered onChange
     *   event chain runs with a synthetic event — user `onChange`,
     *   isEmpty tracking, and mode-appropriate validation all fire as if
     *   the user typed. This is what lets click-to-cycle ribbons and
     *   dropdown spec rows drive a field without hidden-input bridges.
     */
    setFieldValue(name: string, value: unknown, opts?: SetFieldValueOptions): void;
    /** Subscribe to one field's value changes. Returns an unsubscribe fn. */
    subscribeFieldValue(name: string, callback: () => void): () => void;
    /** Subscribe to ANY field's value changes. Returns an unsubscribe fn. */
    subscribeAllFieldValues(callback: () => void): () => void;
    /** Monotonic per-field version (bumped on every effective write/delete). */
    getFieldValueVersion(name: string): number;
    /** Monotonic store-wide version. */
    getGlobalValueVersion(): number;
    /** Fresh shallow snapshot of all current values. */
    getAllFieldValues(): Record<string, unknown>;
    /**
     * INTERNAL — store-only write + subscriber notify. No fieldState
     * writes, no event chain, no validation. For smart-form input
     * components that already manage their own fieldState (e.g. a
     * gallery input) and only need to mirror their current value into
     * the store. App code should use `setFieldValue`.
     */
    captureFieldValue(name: string, value: unknown): void;
}

/**
 * No-op fallback used when a `<SmartForm>` is mounted without a
 * `valueStore` (legacy callers that hand-assemble props instead of
 * spreading the `registerForm(...)` return). Reads return `undefined`,
 * writes are dropped with a dev warning, subscriptions never fire.
 */
export const NOOP_VALUE_STORE_API: SmartFormValueStoreAPI = {
    getFieldValue: () => undefined,
    hasFieldValue: () => false,
    setFieldValue: (name) => {
        if (process.env.NODE_ENV !== "production") {
            console.warn(
                `[smart-form:values] setFieldValue("${name}") ignored — this <SmartForm> `
                + `has no value store. Spread the full registerForm(...) return onto `
                + `<SmartForm {...smartForm}> so the store reaches the context.`,
            );
        }
    },
    subscribeFieldValue: () => () => {},
    subscribeAllFieldValues: () => () => {},
    getFieldValueVersion: () => 0,
    getGlobalValueVersion: () => 0,
    getAllFieldValues: () => ({}),
    captureFieldValue: () => {},
};
