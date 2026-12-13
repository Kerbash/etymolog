/**
 * @fileoverview Default strategy values. These are the "if no plugin
 * and no user override specifies, this is what we use" baseline.
 *
 * Behavior changes here are breaking — every form using SmartForm
 * inherits these defaults. Treat them as a public API contract.
 */

import type { FieldState } from "../../useSmartFormHelpers";
import type {
    SmartFormNavigationStrategy,
    SmartFormValidationStrategy,
    SmartFormCompletionStrategy,
    SmartFormSubmitStrategy,
    SmartFormStrategy,
} from "./types";

// ============================================================================
// PREDICATES (pure functions — used as defaults; plugins can replace)
// ============================================================================

/**
 * Default predicate for "is this field errored?". A field is errored if:
 *   1. Its validator returned a warning (`validation !== null`), OR
 *   2. An external `error`-typed notification is set
 *
 * Used by `glowAllInvalid`, `zoomToFirstInvalid`, etc.
 */
export const defaultIsFieldErrored = (state: FieldState): boolean => {
    if (state.validation !== null) return true;
    if (state.notification?.type === "error") return true;
    return false;
};

/**
 * Default predicate for "is this field pending?" (blocking section
 * completion). A field is pending if:
 *   1. Its validator failed (`!isInputValid`), OR
 *   2. It's empty (no value yet)
 *
 * The OR is generous — empty fields without a validator still get
 * highlighted as "needs attention" inside a focused section. If your
 * form has empty optional fields you don't want highlighted, override
 * this predicate via a plugin or user strategy.
 */
export const defaultIsFieldPending = (state: FieldState): boolean => {
    if (!state.isInputValid) return true;
    if (state.isEmpty) return true;
    return false;
};

// ============================================================================
// DEFAULTS
// ============================================================================

export const DEFAULT_NAVIGATION_STRATEGY: SmartFormNavigationStrategy = {
    isFieldErrored: defaultIsFieldErrored,
    isFieldPending: defaultIsFieldPending,
    glowDefaults: {
        durationMs: 1500,
        color: "warning",
        iterations: 1,
    },
    flashAllOnSubmit: true,
    flashPendingOnNext: true,
    scrollBehavior: "smooth",
    scrollBlock: "start",
    scrollOffset: 0,
};

export const DEFAULT_VALIDATION_STRATEGY: SmartFormValidationStrategy = {
    showWarningOnInitial: false,
    asyncValidationStrategy: "parallel",
    autoClearNotificationOnChange: true,
};

export const DEFAULT_COMPLETION_STRATEGY: SmartFormCompletionStrategy = {
    submittableMode: "sections-required",
    includeOptionalInPercent: false,
};

export const DEFAULT_SUBMIT_STRATEGY: SmartFormSubmitStrategy = {
    lockFormOnSubmit: true,
    handleErrorResponse: true,
    includeCredential: true,
    zoomOnSubmitError: false,
};

export const DEFAULT_STRATEGY: SmartFormStrategy = {
    navigation: DEFAULT_NAVIGATION_STRATEGY,
    validation: DEFAULT_VALIDATION_STRATEGY,
    completion: DEFAULT_COMPLETION_STRATEGY,
    submit: DEFAULT_SUBMIT_STRATEGY,
};
