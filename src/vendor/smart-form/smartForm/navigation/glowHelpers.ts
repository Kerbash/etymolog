/**
 * @fileoverview Pure glow helpers for the SmartForm navigation API.
 *
 * The "glow" paints on TWO nodes:
 *
 *   - The TARGET gets `data-smart-form-glow="active"` (+ color /
 *     persistent attributes) — the stable public hook app CSS can key
 *     off, and what the reduced-motion tint paints with. It carries no
 *     ring/halo visuals of its own.
 *   - A dedicated OVERLAY node (`data-smart-form-glow-overlay`),
 *     appended to <body> and geometry-synced to the target, draws the
 *     actual visual: its 2px border IS the ring (floating 5px off the
 *     target), and its outer box-shadow is the halo. Outer shadows
 *     never paint inside their own border box, so the bloom radiates
 *     outward from the ring ONLY — the ring-gap and the target itself
 *     stay clean. (Painting the halo on the target can't achieve this:
 *     an element-attached outer shadow floods the gap at full strength
 *     by construction.) The overlay also serves replaced elements
 *     (inputs can't host children or pseudo-elements), escapes
 *     ancestor `overflow: hidden` clipping, and never disturbs the
 *     target's layout or stacking.
 *
 * The glow animations are plain CSS supplied by the host app; this module creates the
 * overlay, toggles attributes, keeps the overlay positioned (scroll /
 * resize / ResizeObserver, rAF-throttled), and cleans up on
 * `animationend` / safety-timeout / dismissing interaction. Teardown
 * is two-phase: the glow ends (attributes clear, `onGlowEnd` fires),
 * then the overlay plays an AnimatePresence-style exit fade before the
 * node is actually removed — see the teardown comment in
 * `glowElement` for the exact split.
 *
 * Why attribute-based and not className-based: attributes survive
 * className churn from CSS modules, app-specific class systems, and
 * other unrelated styling. The attribute name is namespaced
 * (`data-smart-form-glow`) so collisions are extremely unlikely.
 *
 * ## Custom glow override (consumer opt-out)
 *
 * Before applying the default attribute-driven glow, `glowElement`
 * dispatches a `smart-form-glow-request` CustomEvent on the target.
 * The event BUBBLES and is CANCELABLE.
 *
 * - If any listener calls `event.preventDefault()`, the default glow
 *   is skipped — the consumer signals "I'm handling the visual." The
 *   listener can read the requested color / duration / iterations
 *   from `event.detail` and apply its own animation.
 * - If no listener exists, or no listener calls `preventDefault()`,
 *   the default attribute-based glow runs exactly as before.
 *
 * This lets individual elements (cards with their own theme animation,
 * inputs with built-in error states, fancy chamfered surfaces that need
 * a custom paint pattern) override the glow without going through the
 * navigation API or a plugin. Listen for `GLOW_REQUEST_EVENT` to register a
 * handler.
 *
 * Example — an element handles its own glow:
 *
 * ```tsx
 * function FancyCard({ children }) {
 *     const ref = useRef<HTMLDivElement>(null);
 *     useGlowHandler(ref, (detail, event) => {
 *         event.preventDefault();              // tell glow-helper to skip default
 *         myCustomFlash({ color: detail.color, durationMs: detail.durationMs });
 *     });
 *     return <div ref={ref}>{children}</div>;
 * }
 * ```
 *
 * Example — a parent intercepts glow for all its children (event bubbles):
 *
 * ```tsx
 * function ThemedFormProvider({ children }) {
 *     const ref = useRef<HTMLDivElement>(null);
 *     useGlowHandler(ref, (detail, event) => {
 *         event.preventDefault();
 *         themeAwareGlow(event.target as HTMLElement, detail);
 *     });
 *     return <div ref={ref}>{children}</div>;
 * }
 * ```
 *
 * Notes:
 * - Listeners that DON'T call `preventDefault()` get a free "glow
 *   started" notification + the default still fires. Useful for
 *   analytics, parallel animations, etc.
 * - Listener errors are caught + logged in dev; default still runs.
 *   The custom event is best-effort, not load-bearing.
 */

import type { GlowOptions, SmartFormGlowColor } from "./types";
import { NAVIGATION_DEFAULTS } from "./types";

// ============================================================================
// CONSTANTS
// ============================================================================

const GLOW_ATTR = "data-smart-form-glow";
const GLOW_COLOR_ATTR = "data-smart-form-glow-color";

/**
 * The name of the CustomEvent dispatched on the target BEFORE the
 * default attribute-driven glow is applied. Listeners can call
 * `preventDefault()` to opt out of the default and handle the glow
 * themselves. See file header for the full contract.
 */
export const GLOW_REQUEST_EVENT = "smart-form-glow-request" as const;

/**
 * Detail payload of the {@link GLOW_REQUEST_EVENT} CustomEvent. Mirrors
 * the resolved (post-default, post-clamp) options that would have been
 * applied to the default glow — so custom handlers honour the same
 * caller intent without re-deriving values.
 */
export interface GlowRequestEventDetail {
    /** Resolved color name (mapped to a `--status-*` token in CSS). */
    color: SmartFormGlowColor;
    /** Resolved duration in milliseconds (post-default fill-in). */
    durationMs: number;
    /** Resolved iterations count (post-clamp to [1, 10], NaN-safe). */
    iterations: number;
    /**
     * Caller asked for the stay-lit-until-interaction mode (see
     * `GlowOptions.persistent`). Custom handlers should mirror the
     * dismissal semantics: keep their visual alive until the next
     * pointerdown / keydown.
     */
    persistent: boolean;
}

/**
 * Typed alias for the CustomEvent. Use this to type listeners outside
 * the module (TS resolves the right `detail` shape via the global
 * `HTMLElementEventMap` augmentation below).
 */
export type GlowRequestEvent = CustomEvent<GlowRequestEventDetail>;

// Augment the global event map so `addEventListener('smart-form-glow-request', ...)`
// returns a typed CustomEvent. This works in both Window-scoped and
// HTMLElement-scoped contexts; only HTMLElement is needed for this API
// but adding to both keeps `.dispatchEvent` calls in tests/probes
// strongly typed.
declare global {
    interface HTMLElementEventMap {
        [GLOW_REQUEST_EVENT]: GlowRequestEvent;
    }
}

/**
 * The CSS variable the animation reads for its duration. Set on the
 * overlay node per-call — keeps the keyframes in CSS while letting JS
 * override the duration.
 */
const GLOW_DURATION_VAR = "--smart-form-glow-duration";

/**
 * The CSS variable the animation reads for iteration count. Maps to
 * `animation-iteration-count`. Default 1 (one-shot pulse).
 */
const GLOW_ITERATIONS_VAR = "--smart-form-glow-iterations";

/**
 * Marker attribute for the persistent (stay-lit-until-interaction)
 * mode. CSS switches the overlay from the one-shot pulse to the
 * infinite breathing loop when this is present.
 */
const GLOW_PERSISTENT_ATTR = "data-smart-form-glow-persistent";

/**
 * Marker attribute of the body-appended overlay node that paints the
 * ring + halo (see file header). Apps can style against it (e.g. raise
 * its z-index) the same way they can style the target attribute.
 */
const GLOW_OVERLAY_ATTR = "data-smart-form-glow-overlay";

/** Gap between the target's edge and the ring's inner edge (px). */
const GLOW_GAP_PX = 5;

/**
 * Ring thickness (px). Keep in sync with the overlay `border-width`
 * in the host app's glow CSS — the ring is painted there; JS only
 * derives the overlay's inflation from it.
 */
const GLOW_RING_PX = 2;

/** Total per-side inflation of the overlay box relative to the target. */
const GLOW_OVERLAY_INFLATE_PX = GLOW_GAP_PX + GLOW_RING_PX;

/**
 * Duration of the exit fade (the AnimatePresence-style fade-out the
 * overlay plays before being removed). Keep in sync with the
 * `smart-form-glow-ring-exit` animation duration in
 * the host app's glow CSS — CSS plays the fade; this constant only
 * sizes the JS safety timeout that removes the node if `animationend`
 * never arrives (e.g. reduced-motion disables the fade).
 */
const GLOW_EXIT_DURATION_MS = 600;


// ============================================================================
// GLOW APPLICATION
// ============================================================================

/**
 * Optional lifecycle observers for the glow. Plugins consume these
 * via the navigation API's `onGlowStart` / `onGlowEnd` callbacks
 * passed in by the smart-form runtime.
 */
export interface GlowLifecycleCallbacks {
    /**
     * Fires the moment the glow attribute lands on the element
     * (after attribute set, before the next paint).
     */
    onGlowStart?: (info: {
        target: HTMLElement;
        color: string;
        durationMs: number;
        iterations: number;
    }) => void;

    /**
     * Fires when the glow ends — via `animationend` (normal one-shot
     * path), the safety `setTimeout` (fallback for animations cancelled
     * mid-flight), or `interaction` (persistent glow dismissed by the
     * user's next pointerdown/keydown). The `via` discriminator tells
     * you which.
     */
    onGlowEnd?: (info: {
        target: HTMLElement;
        via: "animationend" | "timeout" | "interaction";
    }) => void;
}

/**
 * Apply the glow animation to an element. Idempotent — re-applying
 * while a glow is already running cancels the old animation and
 * restarts (via the standard "force reflow" trick: read offsetWidth
 * after removing the attribute).
 *
 * - Returns `true` on success, `false` if `el` is null / detached / SSR.
 * - Listens for `animationend` once → removes attributes.
 * - Falls back gracefully on browsers that don't fire `animationend`
 *   (rare today): a `setTimeout` with the same duration cleans up.
 * - Optionally fires lifecycle callbacks (start / end) so the plugin
 *   dispatcher can emit `onGlowStart` / `onGlowEnd` events.
 *
 * Reduced motion: handled by CSS (`prefers-reduced-motion: reduce`
 * substitutes a static fade for the box-shadow pulse).
 */
export function glowElement(
    el: Element | null,
    options: GlowOptions = {},
    lifecycle?: GlowLifecycleCallbacks,
): boolean {
    if (typeof window === "undefined") return false;
    if (!el) return false;
    if (!el.isConnected) return false;
    if (!(el instanceof HTMLElement)) return false;

    // Unpaintable targets (display:none bridge inputs, display:contents
    // headless-section wrappers) accept the attribute but have no box —
    // the box-shadow/filter animation paints NOTHING and the failure is
    // invisible. Warn in dev so the author discovers it instead of
    // shipping a glow that "works" but never shows. Fix by nominating a
    // visible stand-in via `data-form-section-anchor` (sections) or
    // targeting a rendered input (fields).
    if (process.env.NODE_ENV !== "production") {
        const display = window.getComputedStyle(el).display;
        if (display === "none" || display === "contents") {
            console.warn(
                `[smart-form:glow] target <${el.tagName.toLowerCase()}> has display:${display} — ` +
                "no box to paint, the glow will be invisible. Point navigation at a " +
                "visible element (e.g. via data-form-section-anchor) instead.",
            );
        }
    }

    const {
        durationMs = NAVIGATION_DEFAULTS.glow.durationMs,
        color = NAVIGATION_DEFAULTS.glow.color,
        iterations = 1,
        persistent = false,
    } = options;
    // Clamp to a sane range — too many iterations becomes annoying,
    // and 0 would be a confusing no-op. NaN/non-finite (a buggy
    // caller passing `Number(badInput)`) falls back to default 1
    // rather than producing the literal CSS string "NaN" which
    // browsers reject silently.
    const safeIterations = Number.isFinite(iterations)
        ? Math.max(1, Math.min(10, Math.round(iterations)))
        : 1;

    // ─── Custom-glow opt-out hook ────────────────────────────────────
    // Dispatch a cancelable, bubbling CustomEvent on the target BEFORE
    // we apply the default attribute-driven glow. If any listener (the
    // target itself, an ancestor, anyone in the bubble path) calls
    // `preventDefault()`, we skip our default and trust the consumer
    // to paint the visual.
    //
    // This is the "universal + forgiving" extension point: a card
    // with its own theme animation, an input with built-in error
    // states, or a chamfered surface that needs a custom paint
    // pattern can override the glow without going through the
    // navigation API or a plugin.
    //
    // We dispatch BEFORE the cancel-existing-glow reflow trick so a
    // consumer handling glow themselves doesn't see our previous
    // attribute lingering, and BEFORE setting our own attributes so a
    // consumer that calls preventDefault doesn't accidentally have to
    // clean up state we set up "speculatively."
    //
    // If the listener throws, the catch swallows it and the default
    // still runs — the custom-glow path is best-effort, not load-
    // bearing. Dev warning makes the bug discoverable.
    let consumerHandled = false;
    if (typeof CustomEvent === "function") {
        try {
            const event: GlowRequestEvent = new CustomEvent(GLOW_REQUEST_EVENT, {
                bubbles: true,
                cancelable: true,
                detail: {
                    color,
                    durationMs,
                    iterations: safeIterations,
                    persistent,
                },
            });
            // dispatchEvent returns false if any listener called
            // preventDefault — that's our "consumer handled it" signal.
            consumerHandled = !el.dispatchEvent(event);
        } catch (e) {
            // A listener throw bubbles back out of dispatchEvent in
            // some environments. Catch, log in dev, fall through to
            // default — never let the failure become a silent visual
            // regression.
            consumerHandled = false;
            if (process.env.NODE_ENV !== "production") {
                console.error(
                    "[smart-form:glow] glow-request listener threw — falling back to default:",
                    e,
                );
            }
        }
    }

    if (consumerHandled) {
        // Clear any IN-FLIGHT default glow before letting the consumer
        // take over. Walk-through of the bug this fixes:
        //   t=0   : no listener registered yet → default glow runs,
        //           attributes painted on the element
        //   t=200 : listener gets registered (e.g. a late-mounting
        //           decorator) and this call comes in → preventDefault
        //           fires → we'd return early without touching the
        //           t=0 default attributes, leaving them animating
        //           UNDER the consumer's custom paint until the
        //           default's own animationend cleans up at t=1500
        // Result without this fix: two glows overlapping for ~1.3s.
        // Not a leak (default cleans itself up), just a visual
        // artifact during the transition. Clearing here makes the
        // consumer's takeover atomic.
        const inFlightOverlay = activeGlowOverlay.get(el);
        if (inFlightOverlay) {
            inFlightOverlay.remove();
            activeGlowOverlay.delete(el);
        }
        if (el.getAttribute(GLOW_ATTR) === "active") {
            el.removeAttribute(GLOW_ATTR);
            el.removeAttribute(GLOW_COLOR_ATTR);
            el.removeAttribute(GLOW_PERSISTENT_ATTR);
        }

        // Consumer is painting the glow themselves. Still fire
        // onGlowStart so plugins observing glow lifecycle see the
        // event — they don't care which path painted it.
        //
        // We do NOT schedule onGlowEnd here because we don't know
        // when the consumer's animation completes (it could be
        // backed by anything — Framer, GSAP, a setInterval, a
        // worklet). Consumers that want symmetric lifecycle should
        // fire their own observability or pair their handler with
        // the plugin API. Documented in the file header.
        try {
            lifecycle?.onGlowStart?.({
                target: el,
                color,
                durationMs,
                iterations: safeIterations,
            });
        } catch (e) {
            if (process.env.NODE_ENV !== "production") {
                console.error(
                    "[smart-form:glow] onGlowStart callback threw (consumer-handled path):",
                    e,
                );
            }
        }
        return true;
    }

    // ─── Default overlay-driven glow ─────────────────────────────────
    // "Second call wins": if a glow is already running on this element,
    // drop its overlay synchronously so two rings never stack. The
    // superseded call's own cleanup is token-guarded (below) and
    // removing an already-detached node is a no-op, so its stale
    // timeout / listeners stay harmless. A fresh overlay node also
    // means a fresh animation — no force-reflow restart trick needed.
    activeGlowOverlay.get(el)?.remove();

    // The TARGET carries the public attributes only (app CSS hooks +
    // the reduced-motion tint). Set persistent explicitly both ways so
    // a one-shot re-apply over a persistent glow drops the stale marker.
    if (persistent) {
        el.setAttribute(GLOW_PERSISTENT_ATTR, "true");
    } else {
        el.removeAttribute(GLOW_PERSISTENT_ATTR);
    }
    el.setAttribute(GLOW_COLOR_ATTR, color);
    el.setAttribute(GLOW_ATTR, "active");

    // The OVERLAY carries the visual (ring border + halo shadow — see
    // file header for why it can't live on the target).
    const overlay = document.createElement("div");
    overlay.setAttribute(GLOW_OVERLAY_ATTR, "true");
    overlay.setAttribute(GLOW_COLOR_ATTR, color);
    overlay.setAttribute("aria-hidden", "true");
    if (persistent) {
        // Persistent mode: the breathing loop's cadence lives entirely
        // in CSS (`smart-form-glow-ring-breathe`, infinite) — the
        // duration / iteration vars drive the ONE-SHOT keyframes and
        // would fight the loop, so they're intentionally not set here.
        overlay.setAttribute(GLOW_PERSISTENT_ATTR, "true");
    } else {
        overlay.style.setProperty(GLOW_DURATION_VAR, `${durationMs}ms`);
        overlay.style.setProperty(GLOW_ITERATIONS_VAR, String(safeIterations));
    }
    positionGlowOverlay(el, overlay);
    document.body.appendChild(overlay);
    activeGlowOverlay.set(el, overlay);

    // Ownership token. Cleanup paths from SUPERSEDED calls (a stale
    // safety-timeout, a late animationend, an old interaction listener)
    // must not strip the attributes a NEWER call painted — checking
    // `getAttribute === "active"` can't tell calls apart. Concrete bug
    // without this: an auto-glow's 1.7s timeout fires after a
    // persistent guidance glow replaced it on the same element, and
    // the "stay lit until the user clicks" glow vanishes on a timer.
    const token = Symbol("smart-form-glow");
    activeGlowToken.set(el, token);

    // Fire start lifecycle BEFORE we set up cleanup listeners so
    // observers see the start event before any potential end event.
    try {
        lifecycle?.onGlowStart?.({
            target: el,
            color,
            durationMs,
            iterations: safeIterations,
        });
    } catch (e) {
        if (process.env.NODE_ENV !== "production") {
            console.error("[smart-form:glow] onGlowStart callback threw:", e);
        }
    }

    // ─── Position tracking ───────────────────────────────────────────
    // The overlay lives in <body>, so it must follow the target through
    // scrolling (including INNER scrollports — hence the capture-phase
    // document listener), viewport resizes, and reflow. ResizeObserver
    // on the target catches its own size changes; observing <body>
    // catches document reflows that MOVE the target without resizing it
    // (e.g. content above it growing). rAF-throttled: at most one
    // re-measure per frame, and zero work while nothing fires.
    // (`cleanup` is declared below; the closure only runs from async
    // callbacks, well after initialization.)
    let repositionRaf = 0;
    const reposition = () => {
        if (repositionRaf) return;
        repositionRaf = window.requestAnimationFrame(() => {
            repositionRaf = 0;
            if (!el.isConnected) {
                // Target unmounted mid-glow — nothing left to ring.
                // Reuses the "timeout" discriminator rather than
                // widening the public GlowEndEvent union for an edge
                // observers can't act on differently anyway.
                cleanup("timeout");
                return;
            }
            positionGlowOverlay(el, overlay);
        });
    };
    document.addEventListener("scroll", reposition, { capture: true, passive: true });
    window.addEventListener("resize", reposition);
    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
        resizeObserver = new ResizeObserver(reposition);
        resizeObserver.observe(el);
        resizeObserver.observe(document.body);
    }

    // Teardown is TWO-PHASE (AnimatePresence-style):
    //
    //   cleanup(via) — the glow semantically ENDS: re-trigger surfaces
    //                  (the enter animationend listener, the dismissal
    //                  listeners) detach, the target's attributes are
    //                  stripped (token-guarded), and `onGlowEnd` fires.
    //                  The overlay is NOT removed yet — it enters the
    //                  CSS exit fade. Position tracking deliberately
    //                  stays alive so the fading ring keeps following
    //                  the target if the user scrolls.
    //   finalize()   — after the exit fade (its animationend, or a
    //                  safety timeout if that never fires — reduced
    //                  motion sets `animation: none`): the overlay is
    //                  removed, tracking listeners/observers detach,
    //                  and the per-element overlay map entry clears.
    //
    // One-shot mode reaches cleanup via `animationend` (enter pulse
    // completed — it already ended transparent, so the exit fade is
    // SKIPPED and we finalize immediately) or via the safety
    // `setTimeout`. Persistent mode reaches it via the next user
    // interaction.
    let cleaned = false;
    let finalized = false;
    const finalize = () => {
        if (finalized) return;
        finalized = true;
        if (repositionRaf) window.cancelAnimationFrame(repositionRaf);
        resizeObserver?.disconnect();
        document.removeEventListener("scroll", reposition, true);
        window.removeEventListener("resize", reposition);
        overlay.removeEventListener("animationend", onExitAnimationEnd);
        // The overlay node is exclusively this call's — remove it
        // unconditionally (no-op if a newer call already dropped it).
        overlay.remove();
        // The map entry may already point at a NEWER call's overlay —
        // only clear our own.
        if (activeGlowOverlay.get(el) === overlay) {
            activeGlowOverlay.delete(el);
        }
    };
    const cleanup = (via: "animationend" | "timeout" | "interaction") => {
        if (cleaned) return;
        cleaned = true;
        // Detach everything that could re-trigger teardown NOW — a
        // second interaction during the exit fade must be a no-op.
        overlay.removeEventListener("animationend", onAnimationEnd);
        document.removeEventListener("pointerdown", onInteraction, true);
        document.removeEventListener("keydown", onInteraction, true);
        // The TARGET's attributes may already belong to a NEWER call —
        // strip only while we still own them (see ownership token
        // above). They clear at exit-START: the glow is semantically
        // over (app CSS hooks release; the reduced-motion tint fades
        // out via its own transition).
        if (activeGlowToken.get(el) === token) {
            activeGlowToken.delete(el);
            el.removeAttribute(GLOW_ATTR);
            el.removeAttribute(GLOW_COLOR_ATTR);
            el.removeAttribute(GLOW_PERSISTENT_ATTR);
        }
        try {
            lifecycle?.onGlowEnd?.({ target: el, via });
        } catch (e) {
            if (process.env.NODE_ENV !== "production") {
                console.error("[smart-form:glow] onGlowEnd callback threw:", e);
            }
        }

        // ─── Exit fade ───────────────────────────────────────────────
        // Skip when there's nothing to fade: a completed one-shot pulse
        // already ended transparent (its keyframes close fully faded),
        // and a detached target/overlay has nothing to ring.
        if (via === "animationend" || !el.isConnected || !overlay.isConnected) {
            finalize();
            return;
        }
        // Freeze the CURRENT animated paint inline — the breathe loop
        // may be anywhere between half and full strength — so the CSS
        // exit animation fades the node's opacity from exactly this
        // state instead of snapping to a keyframe.
        const frozen = window.getComputedStyle(overlay);
        overlay.style.borderColor = frozen.borderColor;
        overlay.style.boxShadow = frozen.boxShadow;
        // Strip the persistent marker FIRST — its two-attribute CSS
        // selector out-specifies the exit rule and would keep the
        // breathe loop running over the fade.
        overlay.removeAttribute(GLOW_PERSISTENT_ATTR);
        overlay.setAttribute(GLOW_OVERLAY_ATTR, "exiting");
        overlay.addEventListener("animationend", onExitAnimationEnd);
        window.setTimeout(finalize, GLOW_EXIT_DURATION_MS + 200);
    };
    const onAnimationEnd = (e: AnimationEvent) => {
        // Only respond to OUR overlay's animation — the target's (or
        // anyone else's) animations must not end the glow.
        if (e.target !== overlay) return;
        cleanup("animationend");
    };
    const onExitAnimationEnd = (e: AnimationEvent) => {
        if (e.target !== overlay) return;
        finalize();
    };
    const onInteraction = () => cleanup("interaction");

    if (persistent) {
        // Dismiss on the NEXT user interaction anywhere in the document
        // — "stay lit until the user does something". Capture phase so
        // widgets that stopPropagation can't strand the glow. The
        // interaction that TRIGGERED this glow can't self-dismiss: its
        // pointerdown / keydown happened before the click handler that
        // called us, and we only listen from now on. No safety timeout
        // — never interacting again is a valid way to keep the cue.
        document.addEventListener("pointerdown", onInteraction, true);
        document.addEventListener("keydown", onInteraction, true);
    } else {
        overlay.addEventListener("animationend", onAnimationEnd);
        // Generous safety margin (200ms) — animationend usually fires
        // promptly, but reduced-motion media query disables the
        // animation entirely (static ring), which never fires it.
        // Iterations multiply the total animation time linearly.
        window.setTimeout(() => cleanup("timeout"), durationMs * safeIterations + 200);
    }

    return true;
}

// ============================================================================
// OVERLAY GEOMETRY
// ============================================================================

/**
 * Radius properties copied (inflated) from the target to the overlay so
 * the ring's curve runs concentric with the target's corners.
 */
const RADIUS_PROPS = [
    "borderTopLeftRadius",
    "borderTopRightRadius",
    "borderBottomRightRadius",
    "borderBottomLeftRadius",
] as const;

/**
 * Size + place the overlay over the target: the target's border box
 * inflated by `GLOW_OVERLAY_INFLATE_PX` per side, in page coordinates
 * (rect + scroll offsets — the overlay is absolutely positioned in
 * <body>). Inner scrollports and transformed ancestors are already
 * baked into `getBoundingClientRect`, so this is correct wherever the
 * target renders; the tracking listeners re-invoke it whenever the
 * target can have moved.
 */
function positionGlowOverlay(target: HTMLElement, overlay: HTMLElement): void {
    const rect = target.getBoundingClientRect();
    const style = overlay.style;
    // Also declared in navigation.css — duplicated inline so the
    // overlay's geometry is self-contained even before the stylesheet
    // applies (and in DOM environments that don't load CSS at all).
    style.position = "absolute";
    style.top = `${rect.top + window.scrollY - GLOW_OVERLAY_INFLATE_PX}px`;
    style.left = `${rect.left + window.scrollX - GLOW_OVERLAY_INFLATE_PX}px`;
    style.width = `${rect.width + GLOW_OVERLAY_INFLATE_PX * 2}px`;
    style.height = `${rect.height + GLOW_OVERLAY_INFLATE_PX * 2}px`;

    // Concentric corners: a ring at distance d around a corner of
    // radius r curves with radius r + d. Square corners (0) stay
    // square — matching how the old `outline-offset` ring rendered.
    const computed = window.getComputedStyle(target);
    for (const prop of RADIUS_PROPS) {
        style[prop] = inflateRadius(computed[prop]);
    }
}

/**
 * Inflate one corner's computed `border-radius` value by the overlay
 * inflation. Handles the computed shapes browsers actually produce:
 * `"0px"`, `"10px"`, elliptical `"10px 20px"` (each axis inflates),
 * and percentage / exotic units (passed through — on a box only 7px
 * larger per side the same relative radius lands within a hair of
 * concentric, which is plenty for a glow).
 */
function inflateRadius(value: string): string {
    if (!value) return "0px";
    return value
        .split(" ")
        .map((part) => {
            if (part.endsWith("px")) {
                const px = parseFloat(part);
                if (Number.isFinite(px)) {
                    return px > 0 ? `${px + GLOW_OVERLAY_INFLATE_PX}px` : "0px";
                }
            }
            return part;
        })
        .join(" ");
}

/**
 * Element → token of the glow call that currently owns its attributes.
 * See the ownership-token comment inside `glowElement`. WeakMap so
 * unmounted elements don't pin memory.
 */
const activeGlowToken = new WeakMap<HTMLElement, symbol>();

/**
 * Element → its CURRENT glow overlay node (the visual ring + halo).
 * Lets a re-apply (and the consumer-handled takeover path) drop the
 * predecessor's overlay synchronously so two rings never stack on the
 * same target. WeakMap keyed by the target so unmounted elements don't
 * pin either node.
 */
const activeGlowOverlay = new WeakMap<HTMLElement, HTMLElement>();
