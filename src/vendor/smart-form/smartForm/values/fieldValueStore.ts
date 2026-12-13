/**
 * @fileoverview FieldValueStore — the per-form canonical store of CURRENT
 * field values.
 *
 * ## Why this exists
 *
 * SmartForm historically kept field VALUES only in whichever DOM input /
 * component-local state was currently mounted, reading them lazily via
 * refs at submit time. `FieldState` carries flags only (isEmpty /
 * isTouched / isChanged / isValid / validation / notification). That
 * design breaks down the moment a form renders the SAME field through
 * more than one surface — e.g. a page with twin "linear" / "inline WYSIWYG"
 * layouts:
 *
 *  - toggling layouts unmounts the active editor → the typed value
 *    evaporates; the other layout re-seeds from the REGISTRATION-time
 *    `defaultValue`,
 *  - DOM-less editors (click-to-cycle ribbons, dropdown spec rows) need
 *    hidden `<input display:none>` + native-setter + dispatchEvent hacks
 *    just so submit can read their value off a DOM node,
 *  - live previews need a hand-rolled parent `useState` mirror that
 *    re-renders the entire form on every keystroke.
 *
 * The store fixes all three: it is written on every change event (a
 * capture step in the standard event chain), seeded at registration,
 * readable synchronously anywhere, and subscribable per field so only
 * the components that care about a value re-render when it changes.
 *
 * ## What this is NOT
 *
 * - NOT the submit source of truth for MOUNTED editors. Submit-time
 *   collection stays ref-first (imperative `get value()` handles cover
 *   Files and async values); the store is the fallback for fields with
 *   no mounted DOM node.
 * - NOT React state. Plain refs + subscriber sets; React integration
 *   happens in `useFieldValue` / `useFieldValues` via
 *   `useSyncExternalStore`.
 * - NOT a baseline tracker. `isChanged` / reset semantics keep using
 *   registration-time `initialFieldOptions`; the store always holds the
 *   LIVE value.
 *
 * Values are stored as-is (strings, booleans, Files, arrays,
 * arbitrary objects) — no cloning, no serialization.
 */

// ============================================================================
// TYPES
// ============================================================================

/** Unsubscribe function returned by `subscribe` / `subscribeAll`. */
export type FieldValueUnsubscribe = () => void;

export interface FieldValueStore {
    /** Whether the store holds an entry for `name` (incl. explicit `null`). */
    has(name: string): boolean;
    /** Current value for `name`, or `undefined` when absent. */
    get(name: string): unknown;
    /**
     * Write + notify. Deduped via `Object.is` — writing the identical
     * value is a no-op (no version bump, no notification). This is what
     * makes the double onChange+onInput firing of a single keystroke
     * cost one notification, not two.
     */
    set(name: string, value: unknown): void;
    /**
     * Write WITHOUT notifying. Render-phase safe (mutating a ref during
     * render is fine; calling subscriber callbacks — which setState —
     * is not). Returns `true` when the stored value actually changed,
     * so callers can queue a deferred notification.
     */
    setSilent(name: string, value: unknown): boolean;
    /** Remove the entry and notify subscribers (value reads become `undefined`). */
    delete(name: string): void;
    /** Manually notify subscribers of `name` (flush after `setSilent`). */
    notify(name: string): void;
    /** Subscribe to changes of a single field. */
    subscribe(name: string, callback: () => void): FieldValueUnsubscribe;
    /** Subscribe to changes of ANY field. */
    subscribeAll(callback: () => void): FieldValueUnsubscribe;
    /**
     * Monotonic per-field version. Bumped on every effective write or
     * delete. `useFieldValues` uses these to build referentially-stable
     * snapshots without subscribing to values it doesn't read.
     */
    getVersion(name: string): number;
    /** Monotonic store-wide version (bumped whenever any field bumps). */
    getGlobalVersion(): number;
    /** Fresh shallow snapshot of all current values. */
    getAll(): Record<string, unknown>;
}

// ============================================================================
// FACTORY
// ============================================================================

export function createFieldValueStore(): FieldValueStore {
    const values = new Map<string, unknown>();
    const versions = new Map<string, number>();
    const subscribers = new Map<string, Set<() => void>>();
    const allSubscribers = new Set<() => void>();
    let globalVersion = 0;

    const bumpVersion = (name: string): void => {
        versions.set(name, (versions.get(name) ?? 0) + 1);
        globalVersion += 1;
    };

    const notify = (name: string): void => {
        // Snapshot before iterating — a callback may unsubscribe itself
        // (or others) mid-notify; iterating a live Set while mutating it
        // skips entries on some engines.
        const fieldSubs = subscribers.get(name);
        if (fieldSubs && fieldSubs.size > 0) {
            for (const cb of Array.from(fieldSubs)) {
                try {
                    cb();
                } catch (e) {
                    // A broken subscriber must never block other
                    // subscribers or the write itself.
                    if (process.env.NODE_ENV !== "production") {
                        console.error(
                            `[smart-form:values] subscriber for "${name}" threw:`,
                            e,
                        );
                    }
                }
            }
        }
        if (allSubscribers.size > 0) {
            for (const cb of Array.from(allSubscribers)) {
                try {
                    cb();
                } catch (e) {
                    if (process.env.NODE_ENV !== "production") {
                        console.error(
                            `[smart-form:values] subscribeAll subscriber threw (field "${name}"):`,
                            e,
                        );
                    }
                }
            }
        }
    };

    const setSilent = (name: string, value: unknown): boolean => {
        if (values.has(name) && Object.is(values.get(name), value)) {
            return false;
        }
        values.set(name, value);
        bumpVersion(name);
        return true;
    };

    return {
        has: (name) => values.has(name),
        get: (name) => values.get(name),

        set(name, value) {
            if (setSilent(name, value)) {
                notify(name);
            }
        },

        setSilent,

        delete(name) {
            if (!values.has(name)) return;
            values.delete(name);
            bumpVersion(name);
            notify(name);
            // Subscriber sets are kept — a re-registered field with the
            // same name should keep notifying existing subscribers.
        },

        notify,

        subscribe(name, callback) {
            let set = subscribers.get(name);
            if (!set) {
                set = new Set();
                subscribers.set(name, set);
            }
            set.add(callback);
            return () => {
                set!.delete(callback);
                // Only drop the map entry if it is still OUR set — a
                // double-called unsubscribe must not evict a successor
                // set created by a later subscribe (that would orphan
                // its callbacks: notify() looks sets up via the map).
                if (set!.size === 0 && subscribers.get(name) === set) {
                    subscribers.delete(name);
                }
            };
        },

        subscribeAll(callback) {
            allSubscribers.add(callback);
            return () => {
                allSubscribers.delete(callback);
            };
        },

        getVersion: (name) => versions.get(name) ?? 0,
        getGlobalVersion: () => globalVersion,
        getAll: () => Object.fromEntries(values),
    };
}
