/**
 * Observe a container's width with a ResizeObserver, so the picker can switch
 * between its wide (table) and compact (chips) consonant layouts by how much
 * room it actually has — not the viewport. Where ResizeObserver is unavailable
 * (jsdom / happy-dom, SSR) the hook returns `null`; the caller then treats the
 * layout as wide unless the `layout` prop forces one.
 *
 * @module cyber-components/interactable/ipaPicker/hooks/useContainerWidth
 */

import { useEffect, useState, type RefObject } from 'react';

export function useContainerWidth(ref: RefObject<HTMLElement | null>): number | null {
    const [width, setWidth] = useState<number | null>(null);

    useEffect(() => {
        const el = ref.current;
        if (!el) return;
        if (typeof ResizeObserver === 'undefined') return; // jsdom / happy-dom / SSR

        // Seed immediately so the first paint is already correct.
        setWidth(el.getBoundingClientRect().width);

        const ro = new ResizeObserver((entries) => {
            for (const entry of entries) {
                const w = entry.contentBoxSize?.[0]?.inlineSize ?? entry.contentRect.width;
                setWidth(w);
            }
        });
        ro.observe(el);
        return () => ro.disconnect();
    }, [ref]);

    return width;
}
