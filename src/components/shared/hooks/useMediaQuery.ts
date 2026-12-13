/**
 * `useMediaQuery(query)` — a boolean that tracks a CSS media query.
 *
 * Guards a missing `matchMedia` (returns `false` — the server / a test
 * environment that has not stubbed it) and subscribes with the modern
 * `addEventListener('change')`, falling back to the deprecated `addListener` for
 * older engines, unsubscribing the same way on cleanup.
 *
 * @module shared/hooks/useMediaQuery
 */

import { useCallback, useSyncExternalStore } from 'react';

function hasMatchMedia(): boolean {
    return typeof window !== 'undefined' && typeof window.matchMedia === 'function';
}

export function useMediaQuery(query: string): boolean {
    // External-store subscription: no effect-driven setState, and the server /
    // no-matchMedia snapshot stays `false` as before.
    const subscribe = useCallback(
        (onChange: () => void) => {
            if (!hasMatchMedia()) return () => {};
            const mql = window.matchMedia(query);
            if (typeof mql.addEventListener === 'function') {
                mql.addEventListener('change', onChange);
                return () => mql.removeEventListener('change', onChange);
            }
            // Deprecated API for engines without addEventListener on MediaQueryList.
            mql.addListener(onChange);
            return () => mql.removeListener(onChange);
        },
        [query],
    );
    const getSnapshot = useCallback(
        () => (hasMatchMedia() ? window.matchMedia(query).matches : false),
        [query],
    );
    return useSyncExternalStore(subscribe, getSnapshot, () => false);
}
