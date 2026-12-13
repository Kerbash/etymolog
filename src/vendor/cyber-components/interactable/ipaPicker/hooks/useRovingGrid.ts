/**
 * Roving-tabindex keyboard navigation for a key grid.
 *
 * Exactly one key in a grid is tabbable at a time. Left/Right move linearly in
 * DOM order (previous / next key). Up/Down move **geometrically**: among the
 * grid's keys whose centre is above (Up) / below (Down) the current key, the one
 * with the smallest vertical distance wins, ties broken by the smallest
 * horizontal distance — so a key moves to the nearest key in the same column of
 * the previous / next row, skipping empty slots and impossible cells, and stays
 * put when there is no key in that direction. Home/End jump to the ends.
 *
 * The hook is DOM-driven: it reads the real focused element out of the container
 * on each keystroke (via a `[data-roving-item]` marker), so it does not need a
 * parallel array of refs and copes with keys appearing / disappearing between
 * renders.
 *
 * Geometry uses `getBoundingClientRect`. In jsdom / happy-dom every rect is zero,
 * so the geometric step cannot tell rows apart; when **every** key rect is zero
 * the hook falls back to the old linear Up/Down (previous / next key) so those
 * environments keep a usable, deterministic behaviour.
 *
 * @module cyber-components/interactable/ipaPicker/hooks/useRovingGrid
 */

import { useCallback, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';

/** The centre of an element's rect, plus whether that rect is all-zero. */
function centreOf(el: HTMLElement): { cx: number; cy: number; zero: boolean } {
    const r = el.getBoundingClientRect();
    const zero = r.width === 0 && r.height === 0 && r.left === 0 && r.top === 0;
    return { cx: (r.left + r.right) / 2, cy: (r.top + r.bottom) / 2, zero };
}

/**
 * The index to move to for ArrowDown/Up from `from`.
 *
 * Geometric: among the items whose centre is below (down) / above (up) the
 * current item's centre, pick the one with the smallest vertical gap, ties
 * broken by the smallest horizontal gap. If none lie in that direction, stay
 * (`from`). When every item rect is all-zero (jsdom / happy-dom), geometry is
 * useless, so fall back to the linear previous / next key.
 */
function verticalTarget(items: HTMLElement[], from: number, dir: 'up' | 'down'): number {
    const centres = items.map(centreOf);
    if (centres.every((c) => c.zero)) {
        // Linear fallback (keeps the non-layout test environments deterministic).
        return dir === 'down'
            ? Math.min(items.length - 1, from + 1)
            : Math.max(0, from - 1);
    }

    const cur = centres[from];
    let best = from;
    let bestV = Infinity;
    let bestH = Infinity;
    const EPS = 0.5;

    for (let j = 0; j < centres.length; j++) {
        if (j === from) continue;
        const dy = centres[j].cy - cur.cy;
        const inDir = dir === 'down' ? dy > EPS : dy < -EPS;
        if (!inDir) continue;
        const v = Math.abs(dy);
        const h = Math.abs(centres[j].cx - cur.cx);
        if (v < bestV - EPS || (Math.abs(v - bestV) <= EPS && h < bestH)) {
            best = j;
            bestV = v;
            bestH = h;
        }
    }
    return best;
}

export interface RovingGrid {
    /** Attach to the grid wrapper element (its `ref` and `onKeyDown`). */
    containerRef: React.RefObject<HTMLDivElement>;
    onKeyDown: (e: ReactKeyboardEvent) => void;
    /** tabIndex for the key at `index` (0 for the active one, else -1). */
    tabIndexFor: (index: number) => number;
    /** Mark attribute to put on every key so the hook can find it. */
    itemProps: { 'data-roving-item': '' };
}

export function useRovingGrid(): RovingGrid {
    const containerRef = useRef<HTMLDivElement>(null);
    const [active, setActive] = useState(0);

    const onKeyDown = useCallback((e: ReactKeyboardEvent) => {
        const container = containerRef.current;
        if (!container) return;
        const items = Array.from(
            container.querySelectorAll<HTMLElement>('[data-roving-item]'),
        );
        if (!items.length) return;

        const current = items.indexOf(document.activeElement as HTMLElement);
        const from = current >= 0 ? current : 0;
        let idx = from;

        switch (e.key) {
            case 'ArrowRight':
                idx = Math.min(items.length - 1, from + 1);
                break;
            case 'ArrowLeft':
                idx = Math.max(0, from - 1);
                break;
            case 'ArrowDown':
                idx = verticalTarget(items, from, 'down');
                break;
            case 'ArrowUp':
                idx = verticalTarget(items, from, 'up');
                break;
            case 'Home':
                idx = 0;
                break;
            case 'End':
                idx = items.length - 1;
                break;
            default:
                return;
        }
        e.preventDefault();
        setActive(idx);
        items[idx]?.focus();
    }, []);

    const tabIndexFor = useCallback((index: number) => (index === active ? 0 : -1), [active]);

    return {
        containerRef,
        onKeyDown,
        tabIndexFor,
        itemProps: { 'data-roving-item': '' },
    };
}
