/**
 * @fileoverview Shared DOM walkers used by the navigation API and
 * `scrollToElement`. Extracted into a single source of truth so the
 * navigation target picker and the actual scroll all agree on what "the scrollport" and "this
 * section's element" mean.
 *
 * Why a dedicated file: previously each consumer kept its own copy of
 * `findScrollParent` / `resolveSectionElement`, with subtle criteria
 * differences (overflow-y vs both axes, `scrollHeight > clientHeight`
 * check vs not, body/documentElement stop vs not). Symptom: the
 * direction chevron could compute "down" against an inner `<main>`
 * while the actual `scrollToElement` walked past that main (because
 * its scrollHeight didn't exceed clientHeight) and scrolled `window`
 * — leaving the user with a misleading hint.
 *
 * All three consumers MUST go through these helpers from now on.
 */

// ============================================================================
// SCROLL PARENT
// ============================================================================

/**
 * Walk up the DOM until an ancestor is found that's actually scrolling.
 * "Actually scrolling" means:
 *
 *   - computed `overflow-y` is `auto`, `scroll`, or `overlay`, AND
 *   - `scrollHeight` strictly exceeds `clientHeight` — without this we'd
 *     misidentify a `<main overflow:auto>` whose content fits inside its
 *     box, and the chevron / target picker would compute against an
 *     element that the actual scroll API treats as not-scrollable.
 *
 * Stops at `body` / `documentElement` (the window-scroll fallback). Only
 * the vertical axis is checked — sticky bars and incomplete-section
 * navigation are vertical concerns; a horizontally-scrolling sidebar
 * shouldn't hijack the viewport math.
 *
 * Returns `null` when the document/window is the effective scrollport.
 */
export function findScrollportElement(el: Element): HTMLElement | null {
    if (typeof window === "undefined") return null;

    let parent: Element | null = el.parentElement;
    while (
        parent &&
        parent !== document.body &&
        parent !== document.documentElement
    ) {
        const style = window.getComputedStyle(parent);
        const overflowY = style.overflowY;
        const isScrollable =
            overflowY === "auto" ||
            overflowY === "scroll" ||
            overflowY === "overlay";
        if (
            isScrollable &&
            parent.scrollHeight > parent.clientHeight &&
            parent instanceof HTMLElement
        ) {
            return parent;
        }
        parent = parent.parentElement;
    }
    return null;
}

/**
 * Resolve the visible top/bottom of the relevant scrollport in
 * viewport-relative coordinates. When the scroll parent is `null`
 * (window scroll), return the full window viewport.
 */
export function getScrollportBounds(
    scrollParent: HTMLElement | null,
): { top: number; bottom: number } {
    if (!scrollParent) {
        return { top: 0, bottom: window.innerHeight };
    }
    const r = scrollParent.getBoundingClientRect();
    return { top: r.top, bottom: r.bottom };
}

// ============================================================================
// SECTION ELEMENT RESOLUTION
// ============================================================================

/**
 * Escape a section id for use inside an attribute selector. Prefers
 * `CSS.escape`; the manual fallback isn't bulletproof but covers the
 * common cases (`"` and `\`) on older browsers / SSR shims.
 */
function escapeSelectorValue(raw: string): string {
    if (typeof CSS !== "undefined" && typeof CSS.escape === "function") {
        return CSS.escape(raw);
    }
    return raw.replace(/["\\]/g, "\\$&");
}

/**
 * Locate the rendered DOM element for a registered SmartForm section id.
 *
 * Resolution order:
 *
 *  1. **Explicit anchor** — any element carrying
 *     `data-form-section-anchor="<id>"`. This exists for HEADLESS
 *     sections: a `<FormSection>` registered with no children (purely
 *     for completion tracking — e.g. a WYSIWYG inline form whose
 *     inputs live scattered through a preview layout). Such a
 *     section's `display: contents` wrapper has no rendering box, so
 *     scroll math and the box-shadow glow silently no-op against it.
 *     The anchor attribute lets the form author nominate the visible
 *     element (input wrapper, panel, gallery frame) that REPRESENTS
 *     the section — navigation scrolls to and glows that instead.
 *     When multiple elements claim the same id, the first in DOM
 *     order wins (same document-global assumption the wrapper query
 *     below already makes).
 *
 *  2. `<FormSection>`'s own `data-form-section={id}` wrapper. It uses
 *     `display: contents`, so the wrapper itself has no rendering box —
 *     we resolve to the first rendered element child so callers can use
 *     `getBoundingClientRect()` (and CSS box-shadow glow) on a real
 *     layout target.
 *
 * Returns `null` when:
 *  - `document` is undefined (SSR)
 *  - neither an anchor nor a `data-form-section="<id>"` wrapper exists
 */
export function resolveSectionElement(id: string): Element | null {
    if (typeof document === "undefined") return null;

    const safe = escapeSelectorValue(id);

    const anchor = document.querySelector(
        `[data-form-section-anchor="${safe}"]`,
    );
    if (anchor) return anchor;

    const wrapper = document.querySelector(`[data-form-section="${safe}"]`);
    if (!wrapper) return null;

    if (typeof window !== "undefined") {
        const cs = window.getComputedStyle(wrapper);
        if (cs.display === "contents" && wrapper.firstElementChild) {
            return wrapper.firstElementChild;
        }
    }
    return wrapper;
}
