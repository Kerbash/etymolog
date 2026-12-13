/**
 * @fileoverview Pure factory that turns SmartForm state refs into the
 * navigation API surface. Called once per form instance from
 * `useSmartForm`; the returned API closes over the refs and reads
 * fresh state on every method call.
 *
 * Pure-function design (no React) makes the API testable in isolation:
 * unit tests can pass stub refs and assert behavior without rendering
 * a form.
 */

import type {
    CompletionState,
    SectionRegistration,
    SectionState,
} from "../../types/smartForm.types";
import type { FieldState } from "../useSmartFormHelpers";
import type {
    GlowOptions,
    ScrollOptions,
    SmartFormGlowColor,
    SmartFormNavigationAPI,
    ZoomOptions,
} from "./types";
import { scrollToElement } from "./scrollHelpers";
import { glowElement } from "./glowHelpers";
import {
    findScrollportElement,
    getScrollportBounds,
    resolveSectionElement,
} from "./domHelpers";

/**
 * Lookup-style ref/state container. We accept refs (or already-current
 * objects) so the API closes over identities that live as long as the
 * form does — the API object itself is built once per form mount.
 */
export interface NavigationApiDeps {
    /**
     * Per-field DOM refs, keyed by field name. Same object identity as
     * `useSmartForm`'s internal `inputRefMap.current`.
     */
    inputRefs: Record<string, React.RefObject<HTMLInputElement | null>>;

    /** Per-field validation/notification state. */
    getFieldStates: () => Record<string, FieldState>;

    /** Per-section registry (id → SectionRegistration). */
    getSections: () => Record<string, SectionRegistration>;

    /** Aggregated completion state (drives `nextIncomplete`). */
    getCompletion: () => CompletionState;

    /**
     * Aggregated per-section state. Required by the
     * `*NextIncompleteFromViewport` family of methods so they can iterate
     * the full ordered list of incomplete required sections (the `nextIncomplete`
     * value alone only points to the first-from-the-top, which would
     * yank the user backwards if they're scrolled past it). When omitted
     * (legacy callers), the from-viewport methods fall back to the
     * `getCompletion().nextIncomplete` behaviour.
     */
    getSectionStates?: () => SectionState[];

    /**
     * Field name → section id map. Used by `glowSectionPending` to
     * find which fields belong to a section. When omitted (legacy
     * callers), section-pending operations resolve to no fields.
     */
    getFieldSectionMap?: () => Record<string, string>;

    /**
     * Predicate overrides — when supplied, replace the built-in
     * `isFieldErrored` and `isFieldPending` defaults. Plugins use
     * these to customize what counts as "errored" or "pending"
     * without forking the navigation API.
     *
     * Default `isErrored`: `state.validation !== null || state.notification?.type === 'error'`
     * Default `isPending`: `!state.isInputValid || state.isEmpty`
     */
    isFieldErrored?: (state: FieldState, name: string) => boolean;
    isFieldPending?: (state: FieldState, name: string) => boolean;

    /**
     * Strategy overrides. When provided, replace the built-in defaults
     * for `glowDefaults`, `flashAllOnSubmit`, `flashPendingOnNext`,
     * scroll behavior, etc.
     */
    glowDefaults?: {
        durationMs: number;
        color: SmartFormGlowColor;
        iterations: number;
    };
    flashAllOnSubmit?: boolean;
    flashPendingOnNext?: boolean;
    scrollDefaults?: {
        behavior: ScrollBehavior;
        block: "start" | "center" | "end";
        offset: number;
    };

    /**
     * Optional callback fired whenever a navigation method is invoked
     * (scroll/glow/zoom). Plugins use this to observe navigation events.
     * The runtime passes the kind, target name (if any), options, and
     * whether a target was found and the action proceeded.
     */
    onNavigationStart?: (
        kind: string,
        targetName: string | null,
        options: any,
        resolved: boolean,
    ) => void;

    /**
     * Optional callback fired the moment the glow attribute is set
     * on a target element. Plugins use this to observe glow lifecycle.
     */
    onGlowStart?: (info: {
        target: HTMLElement;
        color: SmartFormGlowColor;
        durationMs: number;
        iterations: number;
    }) => void;

    /**
     * Optional callback fired when the glow ends (via `animationend`,
     * the safety timeout fallback, or — for persistent glows — the
     * user's dismissing interaction).
     */
    onGlowEnd?: (info: {
        target: HTMLElement;
        via: "animationend" | "timeout" | "interaction";
    }) => void;

    /**
     * Optional renderer override for the "attention" visual. When set,
     * `glow*` methods call this instead of (or in addition to) the
     * built-in box-shadow glow. Plugins can replace the default visual
     * with tooltips, ripples, etc.
     */
    attentionRenderer?: (props: {
        target: HTMLElement;
        color: SmartFormGlowColor;
        durationMs: number;
        iterations: number;
    }) => void | (() => void);
}

// ============================================================================
// HELPERS
// ============================================================================

/**
 * Resolve a field name to its registered DOM input element (or `null`
 * if the field isn't registered or its ref hasn't been attached).
 */
function getFieldElement(
    deps: NavigationApiDeps,
    name: string,
): HTMLInputElement | null {
    const ref = deps.inputRefs[name];
    if (!ref) return null;
    return ref.current ?? null;
}

/**
 * Resolve a section id to its rendered DOM element. Thin re-export so
 * call sites keep their old name; the canonical implementation lives in
 * `domHelpers.ts` (shared with the completion-direction hook).
 */
const getSectionElement = resolveSectionElement;

/**
 * Walk the input-ref map in DOM order. Returns the first field whose
 * predicate matches AND whose ref is attached. Used by `firstInvalid`
 * lookups.
 *
 * "DOM order" here means top-most by `getBoundingClientRect().top`.
 * That matches the user's mental model of "first error" when scanning
 * a form top-down — even if registration order differs (e.g. a
 * dynamically-added field that registered late but renders early).
 */
function findFirstByPredicate(
    deps: NavigationApiDeps,
    predicate: (state: FieldState, name: string) => boolean,
): { element: HTMLElement; name: string } | null {
    const states = deps.getFieldStates();
    const candidates: { element: HTMLElement; name: string; top: number }[] = [];

    for (const [name, state] of Object.entries(states)) {
        if (!predicate(state, name)) continue;
        const el = getFieldElement(deps, name);
        if (!el || !el.isConnected) continue;
        candidates.push({
            element: el,
            name,
            top: el.getBoundingClientRect().top,
        });
    }

    if (candidates.length === 0) return null;
    candidates.sort((a, b) => a.top - b.top);
    return { element: candidates[0].element, name: candidates[0].name };
}

/**
 * Find the next required-and-incomplete section relative to the user's
 * current scroll position. Walks the section list in DOM order, picks
 * the first whose top lies BELOW the visible scrollport's top, and
 * wraps to the first incomplete (above the viewport) when nothing
 * matches forward.
 *
 * Returns `null` when:
 *  - `getSectionStates` wasn't supplied (legacy caller path)
 *  - no required sections are incomplete
 *  - none of the candidates have rendered DOM elements yet
 *
 * The "in-view" tolerance is the same one the completion-direction logic uses, so that
 * a section the user can already see counts as "currently here, give
 * me the NEXT one after it" — otherwise clicking the bar while looking
 * at section 02 would no-op when section 02 is the next incomplete.
 */
function findNextIncompleteFromViewport(
    deps: NavigationApiDeps,
): { id: string; element: Element } | null {
    if (typeof document === "undefined") return null;
    if (!deps.getSectionStates) return null;

    const sectionStates = deps.getSectionStates();
    const candidates = sectionStates
        .filter((s) => s.required && !s.done)
        .map((s) => ({ section: s, element: getSectionElement(s.id) }))
        .filter((c): c is { section: SectionState; element: Element } => c.element !== null);

    if (candidates.length === 0) return null;

    // Anchor scrollport to the first candidate's scroll parent — all
    // sections share the same form, so they all live in the same
    // scrollport.
    const scrollParent = findScrollportElement(candidates[0].element);
    const port = getScrollportBounds(scrollParent);

    // Tolerance band — matches `useNextIncompleteDirection`. A section
    // whose bottom is just past the viewport bottom counts as "in
    // view"; we want the section AFTER it.
    const tolerance = 4;

    // Sort by DOM y-position so the iteration is order-independent of
    // registration order (matches what the user visually sees).
    const ordered = candidates
        .map((c) => ({ ...c, top: c.element.getBoundingClientRect().top }))
        .sort((a, b) => a.top - b.top);

    // Walk forward: first incomplete whose TOP is past the viewport
    // bottom (true "below me, scroll down to reach"), OR the first one
    // strictly after the user's current viewport bottom.
    const next = ordered.find((c) => c.top > port.bottom - tolerance);
    if (next) return { id: next.section.id, element: next.element };

    // Wrap-around: nothing below the viewport, so jump to the first
    // incomplete from the top. This makes the navigation "circular" —
    // helpful when the user has scrolled past everything pending.
    const first = ordered[0];
    return { id: first.section.id, element: first.element };
}

/**
 * Find the next pending field relative to the user's current scroll
 * position, with optional restriction to a specific section. "Pending"
 * uses the same predicate the section-pending glow uses (default: empty
 * OR invalid).
 *
 * Walk pattern is identical to `findNextIncompleteFromViewport` but at
 * field granularity — useful when a section has multiple inputs and the
 * user wants to tab through "what's next to fill in here" without
 * jumping all the way to a different section.
 *
 * Returns `null` when:
 *  - no pending fields exist (or none in the requested section)
 *  - none of the candidates have rendered DOM elements
 */
function findNextPendingFieldFromViewport(
    deps: NavigationApiDeps,
    isPending: (state: FieldState, name: string) => boolean,
    fromSection?: string,
): { name: string; element: HTMLElement } | null {
    if (typeof document === "undefined") return null;

    const states = deps.getFieldStates();
    const fieldSectionMap = deps.getFieldSectionMap?.() ?? {};

    const candidates: { name: string; element: HTMLElement; top: number }[] = [];
    for (const [name, state] of Object.entries(states)) {
        if (!isPending(state, name)) continue;
        if (fromSection && fieldSectionMap[name] !== fromSection) continue;
        const el = getFieldElement(deps, name);
        if (!el || !el.isConnected) continue;
        candidates.push({
            name,
            element: el,
            top: el.getBoundingClientRect().top,
        });
    }

    if (candidates.length === 0) return null;

    const scrollParent = findScrollportElement(candidates[0].element);
    const port = getScrollportBounds(scrollParent);
    candidates.sort((a, b) => a.top - b.top);

    const tolerance = 4;

    // Anchor: if the user is currently focused on one of the pending
    // fields, the next pending is the next one in DOM order after it.
    // Otherwise anchor to the viewport's TOP — pick the first pending
    // whose top is below the viewport top (so the user moves down into
    // unfilled territory).
    const focused =
        typeof document !== "undefined" ? document.activeElement : null;
    const focusedIdx = focused
        ? candidates.findIndex((c) => c.element === focused || c.element.contains(focused))
        : -1;

    if (focusedIdx >= 0 && focusedIdx < candidates.length - 1) {
        const next = candidates[focusedIdx + 1];
        return { name: next.name, element: next.element };
    }

    const next = candidates.find((c) => c.top > port.top + tolerance);
    if (next) return { name: next.name, element: next.element };

    // Wrap to the first pending field at the top.
    return { name: candidates[0].name, element: candidates[0].element };
}

/**
 * Field-error predicate: true when the field has a validation failure
 * OR an externally-set error notification. Mirrors what an end-user
 * would visually identify as "the field that's wrong."
 *
 * Plugins can override this via `deps.isFieldErrored` — the
 * function below is the default fallback when no override is given.
 */
function defaultIsFieldErrored(state: FieldState): boolean {
    if (state.validation !== null) return true;
    if (state.notification?.type === "error") return true;
    return false;
}

/**
 * Field-pending predicate: true when the field is empty OR invalid.
 * "Pending" means "this field is currently blocking section
 * completion and should be flagged inside a focused section."
 *
 * Plugins can override via `deps.isFieldPending`.
 */
function defaultIsFieldPending(state: FieldState): boolean {
    if (!state.isInputValid) return true;
    if (state.isEmpty) return true;
    return false;
}

// ============================================================================
// FACTORY
// ============================================================================

export function createNavigationApi(
    deps: NavigationApiDeps,
): SmartFormNavigationAPI {
    // Resolve predicates — plugin overrides win, otherwise built-in defaults.
    const isErrored = deps.isFieldErrored ?? defaultIsFieldErrored;
    const isPending = deps.isFieldPending ?? defaultIsFieldPending;

    // Resolve glow defaults — plugin strategy wins, otherwise types defaults.
    const glowDefaults = deps.glowDefaults;

    // Helper: merge plugin glow defaults into a glow options object.
    // Fields WITHOUT a strategy-default counterpart (persistent) must be
    // forwarded verbatim — rebuilding the object from the three default
    // slots silently dropped them (the bug where a persistent guidance
    // glow degraded to a one-shot pulse).
    const mergeGlowOpts = (opts?: GlowOptions): GlowOptions => {
        if (!glowDefaults) return opts ?? {};
        return {
            ...opts,
            durationMs: opts?.durationMs ?? glowDefaults.durationMs,
            color: opts?.color ?? glowDefaults.color,
            iterations: opts?.iterations ?? glowDefaults.iterations,
        };
    };

    // Helper: merge plugin scroll defaults into a scroll options object.
    const mergeScrollOpts = (opts?: ScrollOptions): ScrollOptions => {
        if (!deps.scrollDefaults) return opts ?? {};
        return {
            behavior: opts?.behavior ?? deps.scrollDefaults.behavior,
            block: opts?.block ?? deps.scrollDefaults.block,
            offset: opts?.offset ?? deps.scrollDefaults.offset,
        };
    };

    // Helper: notify the plugin dispatcher about a navigation start.
    const notifyNav = (
        kind: string,
        targetName: string | null,
        options: any,
        resolved: boolean,
    ): void => {
        deps.onNavigationStart?.(kind, targetName, options, resolved);
    };

    // Helper: glow with attention-renderer override support.
    const glowWithRenderer = (
        target: HTMLElement | Element | null,
        options?: GlowOptions,
    ): boolean => {
        if (!target) return false;

        // If a plugin provided an attention renderer, use it instead
        // of the built-in box-shadow glow. The renderer manages its
        // own cleanup (we don't track its return value here).
        if (deps.attentionRenderer && target instanceof HTMLElement) {
            const merged = mergeGlowOpts(options);
            try {
                deps.attentionRenderer({
                    target,
                    color: merged.color ?? "warning",
                    durationMs: merged.durationMs ?? 1500,
                    iterations: merged.iterations ?? 1,
                });
            } catch (e) {
                if (process.env.NODE_ENV !== "production") {
                    console.error(
                        "[smart-form:navigation] attentionRenderer threw — falling back to glow:",
                        e,
                    );
                }
                return glowElement(target, mergeGlowOpts(options));
            }
            return true;
        }

        const merged = mergeGlowOpts(options);
        return glowElement(target, merged, {
            onGlowStart: deps.onGlowStart
                ? (info) => deps.onGlowStart!({
                    ...info,
                    color: info.color as SmartFormGlowColor,
                })
                : undefined,
            onGlowEnd: deps.onGlowEnd,
        });
    };

    // ───────────────────────────────────────────────────────────────────
    // SCROLL
    // ───────────────────────────────────────────────────────────────────

    const scrollToField = (name: string, options?: ScrollOptions): boolean => {
        const el = getFieldElement(deps, name);
        const resolved = scrollToElement(el, mergeScrollOpts(options));
        notifyNav("scrollToField", name, options, resolved);
        return resolved;
    };

    const scrollToSection = (id: string, options?: ScrollOptions): boolean => {
        const sections = deps.getSections();
        if (!sections[id]) {
            notifyNav("scrollToSection", id, options, false);
            return false;
        }
        const el = getSectionElement(id);
        const resolved = scrollToElement(el, mergeScrollOpts(options));
        notifyNav("scrollToSection", id, options, resolved);
        return resolved;
    };

    const scrollToFirstInvalid = (options?: ScrollOptions): boolean => {
        const found = findFirstByPredicate(deps, isErrored);
        if (!found) {
            notifyNav("scrollToFirstInvalid", null, options, false);
            return false;
        }
        const resolved = scrollToElement(found.element, mergeScrollOpts(options));
        notifyNav("scrollToFirstInvalid", found.name, options, resolved);
        return resolved;
    };

    const scrollToNextIncomplete = (options?: ScrollOptions): boolean => {
        const next = deps.getCompletion().nextIncomplete;
        if (!next) {
            notifyNav("scrollToNextIncomplete", null, options, false);
            return false;
        }
        const el = getSectionElement(next.id);
        const resolved = scrollToElement(el, mergeScrollOpts(options));
        notifyNav("scrollToNextIncomplete", next.id, options, resolved);
        return resolved;
    };

    /**
     * Like `scrollToNextIncomplete` but picks the next incomplete
     * section AFTER the user's current viewport position (with circular
     * wrap to the top when nothing is below). Always-from-top behaviour
     * yanks the user backwards when they've scrolled past section 1
     * but it's still pending; this variant respects "where am I now,
     * what's the next thing I should look at."
     *
     * Falls back to `scrollToNextIncomplete` when `getSectionStates`
     * isn't supplied to the navigation factory.
     */
    const scrollToNextIncompleteFromViewport = (
        options?: ScrollOptions,
    ): boolean => {
        if (!deps.getSectionStates) {
            return scrollToNextIncomplete(options);
        }
        const found = findNextIncompleteFromViewport(deps);
        if (!found) {
            notifyNav("scrollToNextIncompleteFromViewport", null, options, false);
            return false;
        }
        const resolved = scrollToElement(found.element, mergeScrollOpts(options));
        notifyNav(
            "scrollToNextIncompleteFromViewport",
            found.id,
            options,
            resolved,
        );
        return resolved;
    };

    // ───────────────────────────────────────────────────────────────────
    // GLOW
    // ───────────────────────────────────────────────────────────────────

    const glowField = (name: string, options?: GlowOptions): boolean => {
        const el = getFieldElement(deps, name);
        const resolved = glowWithRenderer(el, options);
        notifyNav("glowField", name, options, resolved);
        return resolved;
    };

    const glowSection = (id: string, options?: GlowOptions): boolean => {
        const sections = deps.getSections();
        if (!sections[id]) {
            notifyNav("glowSection", id, options, false);
            return false;
        }
        const el = getSectionElement(id);
        const resolved = glowWithRenderer(el, options);
        notifyNav("glowSection", id, options, resolved);
        return resolved;
    };

    /**
     * Glow every field that the resolved `isErrored` predicate flags.
     * Returns `true` if at least one field was glowed.
     *
     * Implementation note: each field's glow runs independently via
     * its own animation. They start in the same frame so the user's
     * eye sees a coordinated pulse across the form.
     */
    const glowAllInvalid = (options?: GlowOptions): boolean => {
        const states = deps.getFieldStates();
        let glowed = 0;
        for (const [name, state] of Object.entries(states)) {
            if (!isErrored(state, name)) continue;
            const el = getFieldElement(deps, name);
            if (!el || !el.isConnected) continue;
            // Default to 'error' color for invalid bulk-flash.
            const merged: GlowOptions = { color: "error", ...options };
            if (glowWithRenderer(el, merged)) glowed++;
        }
        const resolved = glowed > 0;
        notifyNav("glowAllInvalid", null, options, resolved);
        return resolved;
    };

    /**
     * Glow every PENDING field inside a registered section. Pending =
     * `isPending(state)` predicate (default: not-valid OR empty).
     *
     * Returns `true` if the section was registered AND at least one
     * pending field was glowed. Returns `false` if the section isn't
     * registered, the field-section map isn't available, or every
     * field in the section is satisfied.
     */
    const glowSectionPending = (id: string, options?: GlowOptions): boolean => {
        const sections = deps.getSections();
        if (!sections[id]) {
            notifyNav("glowSectionPending", id, options, false);
            return false;
        }
        const fieldSectionMap = deps.getFieldSectionMap?.() ?? {};
        const states = deps.getFieldStates();
        let glowed = 0;
        for (const [fieldName, sectionId] of Object.entries(fieldSectionMap)) {
            if (sectionId !== id) continue;
            const state = states[fieldName];
            if (!state) continue;
            if (!isPending(state, fieldName)) continue;
            const el = getFieldElement(deps, fieldName);
            if (!el || !el.isConnected) continue;
            // Default to 'warning' color — section-pending is "incomplete
            // but not broken" semantics.
            const merged: GlowOptions = { color: "warning", ...options };
            if (glowWithRenderer(el, merged)) glowed++;
        }
        const resolved = glowed > 0;
        notifyNav("glowSectionPending", id, options, resolved);
        return resolved;
    };

    // ───────────────────────────────────────────────────────────────────
    // ZOOM = SCROLL + GLOW (+ optional bulk flash)
    // ───────────────────────────────────────────────────────────────────
    //
    // Zoom calls compose scroll + glow. Glow is applied AFTER scroll so
    // the user's eye lands on the moving ring rather than chasing a
    // glow that started off-screen. We don't wait for the smooth
    // scroll to finish — modern browsers paint the glow during the
    // scroll animation, which feels more responsive than waiting.

    /**
     * Walk the registered field list to find the next pending field
     * (default predicate: empty OR invalid). When the user is currently
     * focused on a pending field, picks the next-in-DOM-order pending
     * sibling. Otherwise, anchors to the visible viewport and finds the
     * first pending field below it. Wraps to the first pending field
     * when nothing matches forward.
     *
     * The optional `fromSection` restricts the search to one section's
     * fields — useful for "tab through the rest of THIS section's
     * pending fields" UX.
     *
     * Returns `false` if no pending fields remain (or the section has
     * none) and the navigation is a no-op.
     */
    const zoomToNextPendingField = (
        options?: ZoomOptions & { fromSection?: string },
    ): boolean => {
        const found = findNextPendingFieldFromViewport(
            deps,
            isPending,
            options?.fromSection,
        );
        if (!found) {
            notifyNav("zoomToNextPendingField", null, options, false);
            return false;
        }
        scrollToElement(found.element, mergeScrollOpts(options));
        // Default to 'warning' color for pending — same semantics as
        // section-pending glow.
        glowWithRenderer(found.element, { color: "warning", ...options });
        // Best-effort focus so the user can immediately type. Defer to
        // the next frame so the smooth-scroll animation has a chance to
        // start before the focus call: some inputs trigger a native
        // "scroll into view" on focus that fights the smooth scroll
        // when both fire on the same frame, producing a visible jump.
        // `preventScroll: true` further suppresses native scrolling on
        // browsers that respect it. Wrap in try/catch — focus() can
        // throw on detached elements or in rare iframe scenarios.
        if (typeof requestAnimationFrame !== "undefined") {
            requestAnimationFrame(() => {
                if (!found.element.isConnected) return;
                try {
                    found.element.focus({ preventScroll: true });
                } catch {
                    /* noop */
                }
            });
        }
        notifyNav("zoomToNextPendingField", found.name, options, true);
        return true;
    };

    const zoomToField = (name: string, options?: ZoomOptions): boolean => {
        const el = getFieldElement(deps, name);
        if (!el) {
            notifyNav("zoomToField", name, options, false);
            return false;
        }
        scrollToElement(el, mergeScrollOpts(options));
        glowWithRenderer(el, options);
        notifyNav("zoomToField", name, options, true);
        return true;
    };

    const zoomToSection = (id: string, options?: ZoomOptions): boolean => {
        const sections = deps.getSections();
        if (!sections[id]) {
            notifyNav("zoomToSection", id, options, false);
            return false;
        }
        const el = getSectionElement(id);
        if (!el) {
            notifyNav("zoomToSection", id, options, false);
            return false;
        }
        scrollToElement(el, mergeScrollOpts(options));
        glowWithRenderer(el, options);
        notifyNav("zoomToSection", id, options, true);
        return true;
    };

    /**
     * Scroll to the first invalid field + glow it. When `flashAll`
     * (or strategy `flashAllOnSubmit`) is true, ALSO glow every other
     * invalid field at the same time — gives the user a complete
     * picture of what's wrong.
     */
    const zoomToFirstInvalid = (options?: ZoomOptions): boolean => {
        const found = findFirstByPredicate(deps, isErrored);
        if (!found) {
            notifyNav("zoomToFirstInvalid", null, options, false);
            return false;
        }
        // Default the glow color to 'error' for this convenience method —
        // the trigger is by definition an error context.
        const merged: ZoomOptions = { color: "error", ...options };
        scrollToElement(found.element, mergeScrollOpts(merged));
        glowWithRenderer(found.element, merged);

        // Bulk-flash all other invalid fields if enabled (default true).
        const shouldFlashAll =
            options?.flashAll ?? deps.flashAllOnSubmit ?? true;
        if (shouldFlashAll) {
            const states = deps.getFieldStates();
            for (const [name, state] of Object.entries(states)) {
                if (name === found.name) continue; // already glowed
                if (!isErrored(state, name)) continue;
                const el = getFieldElement(deps, name);
                if (!el || !el.isConnected) continue;
                glowWithRenderer(el, merged);
            }
        }

        notifyNav("zoomToFirstInvalid", found.name, options, true);
        return true;
    };

    /**
     * Like `zoomToNextIncomplete` but picks the next incomplete
     * section AFTER the user's current viewport position (with circular
     * wrap). Glow + scroll behaviour is identical; the only difference
     * is target selection — see `scrollToNextIncompleteFromViewport`
     * for the full rationale.
     *
     * Falls back to `zoomToNextIncomplete` when `getSectionStates`
     * isn't supplied to the navigation factory.
     */
    const zoomToNextIncompleteFromViewport = (
        options?: ZoomOptions,
    ): boolean => {
        if (!deps.getSectionStates) {
            return zoomToNextIncomplete(options);
        }
        const found = findNextIncompleteFromViewport(deps);
        if (!found) {
            notifyNav("zoomToNextIncompleteFromViewport", null, options, false);
            return false;
        }
        scrollToElement(found.element, mergeScrollOpts(options));
        glowWithRenderer(found.element, options);

        // Bulk-flash pending fields in the target section, mirroring
        // `zoomToNextIncomplete`. We compute the same field-level glow
        // because the user's intent is the same — "show me what's
        // missing here" — regardless of whether the target was picked
        // by registration order or viewport position.
        const shouldFlashPending =
            options?.flashPending ?? deps.flashPendingOnNext ?? true;
        if (shouldFlashPending) {
            const fieldSectionMap = deps.getFieldSectionMap?.() ?? {};
            const states = deps.getFieldStates();
            for (const [fieldName, sectionId] of Object.entries(fieldSectionMap)) {
                if (sectionId !== found.id) continue;
                const state = states[fieldName];
                if (!state) continue;
                if (!isPending(state, fieldName)) continue;
                const fieldEl = getFieldElement(deps, fieldName);
                if (!fieldEl || !fieldEl.isConnected) continue;
                glowWithRenderer(fieldEl, { color: "warning", ...options });
            }
        }

        notifyNav(
            "zoomToNextIncompleteFromViewport",
            found.id,
            options,
            true,
        );
        return true;
    };

    /**
     * Scroll to the next incomplete section + glow it. When
     * `flashPending` (or strategy `flashPendingOnNext`) is true,
     * ALSO glow every pending field inside that section — shows the
     * user exactly what's missing.
     */
    const zoomToNextIncomplete = (options?: ZoomOptions): boolean => {
        const next = deps.getCompletion().nextIncomplete;
        if (!next) {
            notifyNav("zoomToNextIncomplete", null, options, false);
            return false;
        }
        const el = getSectionElement(next.id);
        if (!el) {
            notifyNav("zoomToNextIncomplete", next.id, options, false);
            return false;
        }
        // Default glow color is 'warning' (the type-default), which fits
        // "incomplete-but-not-broken" — keep it.
        scrollToElement(el, mergeScrollOpts(options));
        glowWithRenderer(el, options);

        // Bulk-flash pending fields inside the section if enabled
        // (default true).
        const shouldFlashPending =
            options?.flashPending ?? deps.flashPendingOnNext ?? true;
        if (shouldFlashPending) {
            // Reuse glowSectionPending but bypass its own
            // notification (we already fired ours).
            const fieldSectionMap = deps.getFieldSectionMap?.() ?? {};
            const states = deps.getFieldStates();
            for (const [fieldName, sectionId] of Object.entries(fieldSectionMap)) {
                if (sectionId !== next.id) continue;
                const state = states[fieldName];
                if (!state) continue;
                if (!isPending(state, fieldName)) continue;
                const fieldEl = getFieldElement(deps, fieldName);
                if (!fieldEl || !fieldEl.isConnected) continue;
                glowWithRenderer(fieldEl, { color: "warning", ...options });
            }
        }

        notifyNav("zoomToNextIncomplete", next.id, options, true);
        return true;
    };

    return {
        scrollToField,
        scrollToSection,
        scrollToFirstInvalid,
        scrollToNextIncomplete,
        scrollToNextIncompleteFromViewport,
        glowField,
        glowSection,
        glowAllInvalid,
        glowSectionPending,
        zoomToField,
        zoomToSection,
        zoomToFirstInvalid,
        zoomToNextIncomplete,
        zoomToNextIncompleteFromViewport,
        zoomToNextPendingField,
    };
}
