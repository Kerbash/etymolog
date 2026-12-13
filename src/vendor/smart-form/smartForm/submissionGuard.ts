/**
 * @fileoverview Submission re-entry guard — double-submit protection for the
 * SmartForm submit pipeline.
 *
 * ## The problem this closes
 *
 * Form submission has TWO double-submit windows:
 *
 * 1. **The in-flight race** — a rapid second click (double-tap, keyboard
 *    repeat) entering the pipeline while the first request is still running.
 *    A plain boolean latch closes this.
 *
 * 2. **The post-success window** — the subtle one. A form whose `postSubmit`
 *    navigates away (`router.push(...)`) stays MOUNTED and INTERACTIVE until
 *    the destination route renders. If the guard is released as soon as the
 *    response arrives (the natural `finally` instinct), every click in that
 *    window re-runs the whole pipeline and re-POSTs: a second request that
 *    fails (e.g. a uniqueness conflict) and puts a bogus error modal over the
 *    *successfully created* entity. In dev (slow route compile) the window is
 *    seconds wide; in prod it is smaller but real.
 *
 * ## The state machine
 *
 * ```
 *            tryAcquire()                latchOnSuccess()
 *   idle ───────────────────► in-flight ─────────────────► success-latched
 *    ▲                            │                              │
 *    │     releaseOnFailure()     │                              │
 *    ├────────────────────────────┘         releaseLatch()       │
 *    └───────────────────────────────────────────────────────────┘
 * ```
 *
 * - `tryAcquire()` — synchronous test-and-set, called as the FIRST statement
 *   of the submit handler (before any `await`). Returns `false` when a submit
 *   is in flight OR the form is success-latched; the caller must bail.
 * - `latchOnSuccess()` — called once the submit succeeded (after `postSubmit`
 *   ran). The guard does NOT return to `idle`: re-submitting an unchanged,
 *   already-accepted payload is by definition a duplicate. For redirect-on-
 *   success forms the component unmounts and the guard dies with it.
 * - `releaseOnFailure()` — called from the pipeline's `finally`. Only acts
 *   when still `in-flight` (failed/early-returned submit → user may retry);
 *   it is a deliberate NO-OP when `success-latched`, which is what lets the
 *   same `finally` serve both outcomes.
 * - `releaseLatch()` — re-arms a success-latched form. Wired by the engine to
 *   every field edit (`onChange`/`onInput` of registered fields and
 *   programmatic `setFieldValue`): new content = new intent = a legitimate
 *   new submission. A NO-OP while `in-flight` so typing during a pending
 *   submit cannot unlock a parallel one.
 *
 * ## Stay-on-page forms
 *
 * Forms that submit repeatedly without navigating (settings panels, "save"
 * forms) keep working: the user must change *something* before saving again,
 * and the first edit releases the latch. Clicking "save" twice with zero
 * changes is treated as the duplicate it is. Forms that programmatically
 * reset-and-resubmit identical payloads (rare; e.g. "submit another
 * identical entry" actions) can call `releaseLatch()` explicitly via
 * `formState`-adjacent APIs or simply not use the form-event pipeline.
 *
 * ## Scope
 *
 * The guard protects the canonical `<SmartForm>` submit pipeline (the form's
 * `onSubmit` event handler in `useSmartForm.registerForm`). It deliberately
 * does NOT wrap `submitFunctionHelper` (the raw fetch executor exposed on
 * `registerFormReturnType`) — that is a low-level escape hatch with no app
 * callers; if you call it directly you own your own re-entry protection.
 *
 * Pure TypeScript, no React/DOM dependencies — unit-testable in isolation.
 */

/** Discriminated guard state — see the state machine diagram above. */
export type SubmissionGuardState = "idle" | "in-flight" | "success-latched";

export interface SubmissionGuard {
    /** Current state — exposed for diagnostics and tests. */
    state(): SubmissionGuardState;

    /**
     * Synchronous test-and-acquire. MUST be the first statement of a submit
     * handler (before any `await` — the whole point is closing the window
     * that async state updates leave open).
     *
     * @returns `true` when the caller may proceed (state was `idle`, now
     * `in-flight`); `false` when a submit is already in flight or the form
     * is success-latched — the caller must return immediately.
     */
    tryAcquire(): boolean;

    /**
     * Release after a FAILED or aborted submit so the user can retry.
     * Call from `finally`: it only acts when still `in-flight`, and is a
     * deliberate no-op once `latchOnSuccess()` has run.
     */
    releaseOnFailure(): void;

    /**
     * Latch after a SUCCESSFUL submit. The form stays non-resubmittable
     * until a field edit calls `releaseLatch()` or the component unmounts.
     * No-op unless currently `in-flight` (success implies an acquired run).
     */
    latchOnSuccess(): void;

    /**
     * Re-arm a success-latched form (field edit, programmatic value change,
     * or an explicit caller decision). No-op while `in-flight` — editing a
     * field during a pending submit must not enable a parallel one.
     */
    releaseLatch(): void;
}

/**
 * Create an independent submission guard. One guard per form lifecycle —
 * the engine holds it in a ref so it survives re-renders and is discarded
 * on unmount.
 */
export function createSubmissionGuard(): SubmissionGuard {
    let state: SubmissionGuardState = "idle";

    return {
        state: () => state,

        tryAcquire: () => {
            if (state !== "idle") return false;
            state = "in-flight";
            return true;
        },

        releaseOnFailure: () => {
            if (state === "in-flight") state = "idle";
        },

        latchOnSuccess: () => {
            if (state === "in-flight") state = "success-latched";
        },

        releaseLatch: () => {
            if (state === "success-latched") state = "idle";
        },
    };
}
