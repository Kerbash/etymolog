/**
 * @fileoverview Pure scroll helpers for the SmartForm navigation API.
 *
 * Kept local (a small copy of a sticky-nav scroll-positioning helper) so
 * smart-form has no dependency on the UI components and stays theme-agnostic.
 *
 * Why `scrollTo` instead of native `scrollIntoView`:
 * `scrollIntoView({behavior: 'smooth'})` is unreliable inside an inner
 * scrollport (e.g. a `<main>` with `overflow: auto` under a fixed
 * header — common pattern). The browser either silently fails or only
 * partially scrolls. By walking up to find the real scrolling ancestor
 * and calling `scrollTo()` on it directly with a manually-computed
 * delta, we get deterministic behavior across browsers and across
 * the legacy/inner-scrollport split.
 */

import type { ScrollOptions } from "./types";
import { NAVIGATION_DEFAULTS } from "./types";
import { findScrollportElement } from "./domHelpers";

// ============================================================================
// SCROLL CONTAINER RESOLUTION
// ============================================================================

/**
 * Per-target cache of the resolved scroll container. The DOM rarely
 * reorganises between successive scroll calls on the same target, and
 * walking up + reading `getComputedStyle()` per ancestor is the
 * dominant cost — caching by target gives every repeat call a
 * constant-time lookup.
 *
 * `WeakMap` keys don't pin detached targets, so route changes that
 * unmount the old form's section nodes can GC naturally without leak.
 */
const SCROLL_CONTAINER_WINDOW = "window" as const;
const scrollContainerCache = new WeakMap<
    Element,
    HTMLElement | typeof SCROLL_CONTAINER_WINDOW
>();

/**
 * Cached version of `findScrollportElement` (from `domHelpers.ts`).
 * The DOM rarely reorganises between successive scroll calls on the
 * same target, and walking up + reading `getComputedStyle()` per
 * ancestor is the dominant cost — the WeakMap gives every repeat call
 * a constant-time lookup. Detached targets get GC'd naturally because
 * the WeakMap doesn't pin keys.
 *
 * Exported for tests; consumers should go through `scrollToElement`.
 */
export function findScrollContainer(el: Element): HTMLElement | null {
    if (typeof window === "undefined") return null;

    const cached = scrollContainerCache.get(el);
    if (cached !== undefined) {
        return cached === SCROLL_CONTAINER_WINDOW ? null : cached;
    }

    const found = findScrollportElement(el);
    scrollContainerCache.set(el, found ?? SCROLL_CONTAINER_WINDOW);
    return found;
}

// ============================================================================
// SCROLL TO ELEMENT
// ============================================================================

/**
 * Resolve a scroll target's effective bounding box. Most elements just
 * use `getBoundingClientRect()`. Special case for `display: contents`
 * wrappers (e.g. `<FormSection>`'s root): they have no rendering box
 * of their own, so we fall back to the first rendered descendant.
 *
 * Walks up to one descendant level to avoid surprising behavior on
 * deeply-nested headless wrappers.
 */
function resolveScrollTarget(el: Element): Element {
    if (typeof window === "undefined") return el;
    const cs = window.getComputedStyle(el);
    if (cs.display === "contents" && el.firstElementChild) {
        return el.firstElementChild;
    }
    return el;
}

/**
 * Scroll `el` into view of its nearest scrolling ancestor.
 *
 * - Walks up to find the real scrollport (handles inner overflow:auto
 *   wrappers correctly).
 * - Computes the desired scrollTop manually based on `block` alignment
 *   and `offset`, then calls `scrollTo({top, behavior})`.
 * - Returns `true` on success, `false` if `el` is null / detached /
 *   we're SSR'ing.
 *
 * `block: 'start'` / `'center'` / `'end'` mirror the same option in
 * native `scrollIntoView`, but evaluated against the resolved
 * scrollport (not the visual viewport, which may differ when the
 * scrollport is an inner element).
 */
export function scrollToElement(
    el: Element | null,
    options: ScrollOptions = {},
): boolean {
    if (typeof window === "undefined") return false;
    if (!el) return false;
    if (!el.isConnected) return false;

    const target = resolveScrollTarget(el);
    const targetRect = target.getBoundingClientRect();

    const {
        behavior = NAVIGATION_DEFAULTS.scroll.behavior,
        block = NAVIGATION_DEFAULTS.scroll.block,
        offset = NAVIGATION_DEFAULTS.scroll.offset,
    } = options;

    const scrollContainer = findScrollContainer(target);

    // Compute the *desired* viewport-coord top of the target after
    // scrolling, based on the alignment.
    let desiredTop: number;
    if (scrollContainer) {
        const containerRect = scrollContainer.getBoundingClientRect();
        switch (block) {
            case "center":
                desiredTop =
                    containerRect.top
                    + (containerRect.height - targetRect.height) / 2;
                break;
            case "end":
                desiredTop =
                    containerRect.top
                    + containerRect.height
                    - targetRect.height;
                break;
            case "start":
            default:
                desiredTop = containerRect.top + offset;
                break;
        }
    } else {
        // Window scroll: viewport coords are absolute.
        switch (block) {
            case "center":
                desiredTop = (window.innerHeight - targetRect.height) / 2;
                break;
            case "end":
                desiredTop = window.innerHeight - targetRect.height;
                break;
            case "start":
            default:
                desiredTop = offset;
                break;
        }
    }

    const delta = targetRect.top - desiredTop;

    if (scrollContainer) {
        const newTop = Math.max(0, scrollContainer.scrollTop + delta);
        const before = scrollContainer.scrollTop;
        const noScrollNeeded = Math.abs(newTop - before) < 1;
        scrollContainer.scrollTo({ top: newTop, behavior });

        // Smooth-scroll fallback: some Chromium versions silently no-op
        // `scrollTo({behavior:'smooth'})` on inner scrollports (notably
        // `<main>` elements inside a body with `overflow:hidden`). When that
        // happens, the scrollTop
        // stays unchanged across the whole animation window, so the
        // user sees no scroll at all. Detect by sampling over ~3
        // frames (~50ms): a real smooth scroll always nudges the
        // scrollTop within that window, even on slow hardware. Only
        // fall back to instant if the position hasn't budged AND we
        // actually wanted to scroll — a no-scroll-needed call is
        // legitimately allowed to leave scrollTop unchanged.
        if (behavior === "smooth" && !noScrollNeeded) {
            scheduleSmoothScrollFallback(scrollContainer, before, newTop);
        }
    } else {
        const newTop = Math.max(0, window.scrollY + delta);
        window.scrollTo({ top: newTop, behavior });
    }

    return true;
}

/**
 * Helper for `scrollToElement`: probe the scrollport across ~3 frames
 * and fall back to instant scroll if the smooth scroll never moved.
 *
 * Why a multi-frame probe instead of single-frame: smooth scrolls in
 * Chromium can sit at `scrollTop === before` for the very first frame
 * before the animator ticks. Sampling once at frame 1 would
 * false-trigger the fallback during a real smooth scroll, jolting the
 * page to the destination instantly while the smooth animation is
 * about to begin. Three frames (~50ms at 60Hz) is enough for any real
 * smooth scroll to register at least 1px of motion.
 *
 * Aborts early as soon as we observe motion — that means smooth scroll
 * is working and the fallback is unnecessary.
 */
function scheduleSmoothScrollFallback(
    container: HTMLElement,
    before: number,
    target: number,
): void {
    let frames = 0;
    const PROBE_FRAMES = 3;
    const probe = () => {
        frames++;
        if (container.scrollTop !== before) {
            // Scroll started moving — smooth scroll is working, exit.
            return;
        }
        if (frames < PROBE_FRAMES) {
            requestAnimationFrame(probe);
            return;
        }
        // 3 frames passed with no motion — smooth was no-op'd. Fall
        // back to instant scroll so the user lands at the target.
        container.scrollTo({ top: target, behavior: "auto" });
    };
    requestAnimationFrame(probe);
}
