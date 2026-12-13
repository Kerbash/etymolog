/**
 * @fileoverview Strategy types — the configurable decision points that
 * plugins can override and users can override directly.
 *
 * Strategies are NOT renderers; they're the predicates and defaults
 * that drive smart-form behavior. They're shallow-merged in install
 * order, with user-supplied options on `registerForm` always winning.
 *
 * Mental model:
 *   built-in defaults  →  plugin 1 strategy  →  plugin 2 strategy  →  user options
 *                                              (later wins)             (most specific wins)
 */

import type { FieldState } from "../../useSmartFormHelpers";
import type { SmartFormGlowColor } from "../../navigation/types";

// ============================================================================
// NAVIGATION STRATEGY
// ============================================================================

/**
 * Decisions and defaults for the navigation API. Plugins can override
 * any subset — anything left out falls through to the built-in default.
 */
export interface SmartFormNavigationStrategy {
    /**
     * Predicate for "is this field errored?" — used by `glowAllInvalid`,
     * `zoomToFirstInvalid`, etc.
     *
     * Default: `state.validation !== null || state.notification?.type === 'error'`.
     */
    isFieldErrored: (state: FieldState, name: string) => boolean;

    /**
     * Predicate for "is this field pending?" (i.e. blocking section
     * completion). Used by `glowSectionPending`,
     * `zoomToNextIncomplete({ flashPending: true })`.
     *
     * Default: `!state.isInputValid || state.isEmpty`.
     */
    isFieldPending: (state: FieldState, name: string) => boolean;

    /**
     * Default options for the glow animation.
     */
    glowDefaults: {
        durationMs: number;
        color: SmartFormGlowColor;
        /**
         * Number of pulse iterations. CSS `animation-iteration-count`.
         * Default 1 (one-shot); 2-3 for "attention magnet" use cases.
         */
        iterations: number;
    };

    /**
     * Whether `zoomToFirstInvalid` defaults to flashing ALL invalid
     * fields (not just scrolling to the first). When `false`, only the
     * first invalid is glowed.
     *
     * Default: `true`.
     */
    flashAllOnSubmit: boolean;

    /**
     * Whether `zoomToNextIncomplete` defaults to flashing all PENDING
     * fields inside the target section (not just the section header).
     *
     * Default: `true`.
     */
    flashPendingOnNext: boolean;

    /**
     * Default scroll behavior. `'smooth'` for animated; `'auto'` for
     * instant (e.g. when racing other animations).
     *
     * Default: `'smooth'`.
     */
    scrollBehavior: ScrollBehavior;

    /**
     * Default scroll alignment.
     *
     * Default: `'start'`.
     */
    scrollBlock: "start" | "center" | "end";

    /**
     * Default scroll offset (px) — useful when a sticky header would
     * overlap the target.
     *
     * Default: `0`.
     */
    scrollOffset: number;
}

// ============================================================================
// VALIDATION STRATEGY
// ============================================================================

/**
 * Decisions about validation behavior. Mostly affects when and how
 * validation runs.
 */
export interface SmartFormValidationStrategy {
    /**
     * Whether to suppress initial validation warnings on field
     * registration (matches `fieldOptions.showWarningOnInitial`).
     *
     * If a field doesn't specify `showWarningOnInitial`, this default
     * applies.
     *
     * Default: `false` (suppress until interaction).
     */
    showWarningOnInitial: boolean;

    /**
     * Whether to run async server-side validation transforms in
     * parallel (`Promise.all`) or sequentially. Sequential is safer
     * (preserves order) but slower for forms with many independent
     * validators.
     *
     * Default: `'parallel'`.
     */
    asyncValidationStrategy: "parallel" | "sequential";

    /**
     * Whether to clear notifications automatically when the field's
     * value changes. Per-notification `removeOnChange: false` overrides
     * this default.
     *
     * Default: `true`.
     */
    autoClearNotificationOnChange: boolean;
}

// ============================================================================
// COMPLETION STRATEGY
// ============================================================================

/**
 * Decisions about how completion is computed.
 */
export interface SmartFormCompletionStrategy {
    /**
     * Whether `isSubmittable` requires ALL required sections done, or
     * just zero invalid fields.
     *
     * Default: `'sections-required'` — require both no-invalid AND
     * all-required-sections-done.
     */
    submittableMode: "field-only" | "sections-required";

    /**
     * Whether to count optional sections in the percentage denominator.
     *
     * Default: `false` — `pct` denominator is required-only.
     */
    includeOptionalInPercent: boolean;
}

// ============================================================================
// SUBMIT STRATEGY
// ============================================================================

/**
 * Decisions about submit pipeline behavior.
 */
export interface SmartFormSubmitStrategy {
    /**
     * Whether to show the processing-lock modal during submission.
     * User-supplied `lockFormOnSubmit` always wins.
     *
     * Default: `true`.
     */
    lockFormOnSubmit: boolean;

    /**
     * Whether to auto-handle `success: false` server responses (set
     * field notifications, throw to trigger error path).
     *
     * Default: `true`.
     */
    handleErrorResponse: boolean;

    /**
     * Whether to include credentials (cookies) in fetch requests.
     *
     * Default: `true`.
     */
    includeCredential: boolean;

    /**
     * Whether to auto-zoom to the first invalid field on submit
     * failure. Implemented internally as a built-in plugin.
     *
     * Default: `false` (preserves backward compat — explicit opt-in
     * via `registerForm` `zoomOnSubmitError` option).
     */
    zoomOnSubmitError: boolean;
}

// ============================================================================
// MERGED STRATEGY (the resolved type after plugin + user merge)
// ============================================================================

/**
 * The fully-merged strategy after applying defaults → plugins → user.
 * All fields required (no `Partial`) — the merger fills in defaults
 * for anything plugins/users didn't specify.
 */
export interface SmartFormStrategy {
    navigation: SmartFormNavigationStrategy;
    validation: SmartFormValidationStrategy;
    completion: SmartFormCompletionStrategy;
    submit: SmartFormSubmitStrategy;
}
