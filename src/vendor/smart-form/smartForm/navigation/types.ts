/**
 * @fileoverview Public types for the SmartForm navigation API.
 *
 * The navigation API exposes three primitive verbs (scroll, glow, zoom)
 * × four target kinds (field, section, firstInvalid, nextIncomplete).
 */

import type { warningMode } from "../../types/smartForm.types";

/**
 * Color theme for the glow animation. Maps directly to the `warningMode`
 * type already used throughout smart-form for notifications, so a glow
 * triggered from a notification can carry the notification's type
 * verbatim.
 */
export type SmartFormGlowColor = warningMode;

// ============================================================================
// SCROLL OPTIONS
// ============================================================================

export interface ScrollOptions {
    /**
     * Native `scrollTo({behavior})`. Default `'smooth'` — set `'auto'`
     * for instant scroll (e.g. if you're already animating something
     * else and don't want competing motion).
     */
    behavior?: ScrollBehavior;

    /**
     * Where the target lands relative to the scrollport.
     * - `'start'` (default): target's top aligns with viewport top
     * - `'center'`: target centered vertically in the scrollport
     * - `'end'`: target's bottom aligns with viewport bottom
     */
    block?: "start" | "center" | "end";

    /**
     * Extra padding (px) above the target after scrolling. Useful when
     * a sticky page header or sticky sub-nav would otherwise overlap
     * the target. Default `0`.
     */
    offset?: number;
}

// ============================================================================
// GLOW OPTIONS
// ============================================================================

export interface GlowOptions {
    /**
     * Animation duration in ms. Default `1500`. The animation is a
     * one-shot soft pulse; longer durations make it feel more emphatic
     * but compete with reading time.
     */
    durationMs?: number;

    /**
     * Glow color, mapped to the app's status palette via CSS variables.
     * Default `'warning'`. Use `'error'` when the trigger is an error
     * notification.
     */
    color?: SmartFormGlowColor;

    /**
     * Number of pulse iterations. Maps to CSS
     * `animation-iteration-count`. Default `1` (one-shot); use `2-3`
     * for "attention magnet" use cases like submit-failure feedback.
     *
     * Total visible animation time = `durationMs * iterations`.
     *
     * Ignored when {@link persistent} is set — a persistent glow loops
     * until dismissed.
     */
    iterations?: number;

    /**
     * Keep glowing until the user interacts. Instead of the one-shot
     * pulse, the target gets a slow breathing ring (infinite loop, own
     * CSS cadence) that's dismissed by the next `pointerdown` or
     * `keydown` anywhere in the document — "stay lit until the user
     * does something". `durationMs` / `iterations` are ignored in this
     * mode.
     *
     * Use for guidance cues that must survive the smooth-scroll travel
     * time and however long the user needs to re-orient — e.g. the
     * guided-submit "this input still needs filling" highlight.
     */
    persistent?: boolean;
}

// ============================================================================
// ZOOM OPTIONS (combined)
// ============================================================================

export interface ZoomOptions extends ScrollOptions, GlowOptions {
    /**
     * For `zoomToFirstInvalid`: glow EVERY invalid field, not just the
     * first. Defaults to the navigation strategy's `flashAllOnSubmit`
     * (which itself defaults to `true`).
     *
     * Pass `false` to opt out and only glow the first invalid.
     */
    flashAll?: boolean;

    /**
     * For `zoomToNextIncomplete`: glow every PENDING field inside the
     * target section (in addition to glowing the section itself).
     * Defaults to the navigation strategy's `flashPendingOnNext`
     * (which itself defaults to `true`).
     *
     * Pass `false` to opt out and only glow the section.
     */
    flashPending?: boolean;
}

// ============================================================================
// PUBLIC API
// ============================================================================

/**
 * Navigation primitives exposed via `useSmartFormNavigation()`.
 *
 * **Return values**: every method returns a `boolean` indicating whether
 * a target was successfully resolved (NOT whether the scroll/glow
 * completed). `false` means "no element to act on" (typo in field name,
 * section not registered, all sections complete, no errors found, etc.).
 * Methods are silent on `false` — they don't throw, log, or surface UI.
 *
 * **Options merging**: each method accepts options that are merged with
 * sensible defaults. Pass `undefined` (or omit) to use defaults.
 */
export interface SmartFormNavigationAPI {
    // ───────────────────────────────────────────────────────────────────
    // SCROLL ONLY
    // ───────────────────────────────────────────────────────────────────

    /**
     * Scroll to a registered field's input element by name.
     * Returns `false` if the field isn't registered or its DOM ref is
     * detached.
     */
    scrollToField(name: string, options?: ScrollOptions): boolean;

    /**
     * Scroll to a registered section by id (the `id` prop on
     * `<FormSection>`). Targets the section's first rendered element
     * (the `display: contents` wrapper has no box of its own).
     * Returns `false` if no section with that id is registered.
     */
    scrollToSection(id: string, options?: ScrollOptions): boolean;

    /**
     * Scroll to the first registered field whose validation has failed
     * (i.e. `validation !== null` OR `notification.type === 'error'`).
     * "First" means top-most in DOM order.
     * Returns `false` if no fields have errors.
     */
    scrollToFirstInvalid(options?: ScrollOptions): boolean;

    /**
     * Scroll to the first required section that isn't done
     * (`completion.nextIncomplete`).
     * Returns `false` if all required sections are complete OR if the
     * form has no sections registered.
     */
    scrollToNextIncomplete(options?: ScrollOptions): boolean;

    /**
     * Scroll to the next incomplete required section AFTER the user's
     * current viewport position. Wraps to the first incomplete (top of
     * the form) when nothing is below — circular navigation.
     *
     * Prefer this over `scrollToNextIncomplete` when wiring a "Next"
     * affordance on a sticky bar: always-from-top jumps yank the user
     * backwards if section 1 is still pending while they're scrolled
     * past it. From-viewport semantics respect "where am I now."
     *
     * Falls back to `scrollToNextIncomplete` when the form was created
     * before this feature shipped (no `getSectionStates` accessor).
     * Returns `false` if no required sections are incomplete or the
     * form has no DOM-mounted incomplete sections.
     */
    scrollToNextIncompleteFromViewport(options?: ScrollOptions): boolean;

    // ───────────────────────────────────────────────────────────────────
    // GLOW ONLY (no scroll)
    // ───────────────────────────────────────────────────────────────────

    /** Apply the glow animation to a registered field by name. */
    glowField(name: string, options?: GlowOptions): boolean;

    /** Apply the glow animation to a registered section by id. */
    glowSection(id: string, options?: GlowOptions): boolean;

    /**
     * Glow EVERY field that the navigation strategy considers errored
     * (default: `validation !== null` OR `notification.type === 'error'`).
     * Returns `true` if at least one field was glowed.
     *
     * Useful for "submit failed — here's everything that's wrong" UX.
     * Pair with `scrollToFirstInvalid` to scroll AND flash, or use
     * `zoomToFirstInvalid({ flashAll: true })` for the combined call.
     */
    glowAllInvalid(options?: GlowOptions): boolean;

    /**
     * Glow every field inside a section that the navigation strategy
     * considers pending (default: `!isInputValid` OR `isEmpty`).
     * Returns `true` if at least one field was glowed.
     *
     * Useful for "click 'Next' on the sticky bar — here's what's still
     * needed in this section" UX. Pair with `scrollToSection` or use
     * `zoomToNextIncomplete({ flashPending: true })` for the combined
     * call.
     */
    glowSectionPending(id: string, options?: GlowOptions): boolean;

    // ───────────────────────────────────────────────────────────────────
    // ZOOM = SCROLL + GLOW
    // ───────────────────────────────────────────────────────────────────

    /** Scroll to a field, then glow it. The headline UX for "fix this". */
    zoomToField(name: string, options?: ZoomOptions): boolean;

    /** Scroll to a section, then glow it. */
    zoomToSection(id: string, options?: ZoomOptions): boolean;

    /**
     * Convenience: scroll to + glow the first invalid field. Default
     * glow color is `'error'`. Used by the auto-zoom-on-submit-error
     * pipeline.
     */
    zoomToFirstInvalid(options?: ZoomOptions): boolean;

    /**
     * Convenience: scroll to + glow the next incomplete section.
     * Default glow color is `'warning'`. Used by sticky-bar click
     * handlers.
     */
    zoomToNextIncomplete(options?: ZoomOptions): boolean;

    /**
     * Convenience: scroll to + glow the next incomplete section AFTER
     * the user's current viewport. Same wrap-around semantics as
     * `scrollToNextIncompleteFromViewport`. Glow defaults match
     * `zoomToNextIncomplete` (warning color, optional pending-flash).
     *
     * Recommended over `zoomToNextIncomplete` for sticky-bar click
     * handlers — see that method's docstring for the rationale.
     */
    zoomToNextIncompleteFromViewport(options?: ZoomOptions): boolean;

    /**
     * Scroll to + glow + focus the next pending field. "Pending" uses
     * the same predicate the section-pending glow uses (default: empty
     * OR invalid). Anchors to the user's currently-focused pending
     * field when there is one, otherwise to the visible viewport top.
     * Wraps to the first pending field when nothing matches forward.
     *
     * Pass `fromSection` to restrict the search to one section's
     * fields — useful for "tab through THIS section's remaining
     * pending inputs" UX without jumping to a different section.
     *
     * Returns `false` when there are no pending fields (or none in the
     * requested section). Best-effort `focus()` is applied to the
     * landing element so the user can type immediately.
     */
    zoomToNextPendingField(
        options?: ZoomOptions & { fromSection?: string },
    ): boolean;
}

/**
 * Defaults applied when options are partially or fully omitted. Exposed
 * as a const so consumers / docs can reference the same values.
 */
export const NAVIGATION_DEFAULTS = {
    scroll: {
        behavior: "smooth" as ScrollBehavior,
        block: "start" as const,
        offset: 0,
    },
    glow: {
        durationMs: 1500,
        color: "warning" as SmartFormGlowColor,
        iterations: 1,
    },
} as const;
