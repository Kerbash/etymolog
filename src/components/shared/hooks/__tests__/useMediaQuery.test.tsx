// @vitest-environment happy-dom
import { describe, it, expect, afterEach, vi } from 'vitest';
import { act } from 'react-dom/test-utils';
import { createRoot, type Root } from 'react-dom/client';
import { useEffect } from 'react';

import { useMediaQuery } from '../useMediaQuery';

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;

afterEach(() => {
    if (root) {
        try {
            act(() => root!.unmount());
        } catch {
            /* already unmounted */
        }
        root = null;
    }
    vi.unstubAllGlobals();
});

function run(query: string): () => boolean {
    const capture = { current: false };
    function Probe() {
        const value = useMediaQuery(query);
        useEffect(() => {
            capture.current = value;
        });
        return null;
    }
    const container = document.createElement('div');
    root = createRoot(container);
    act(() => root!.render(<Probe />));
    return () => capture.current;
}

/** A matchMedia stub whose single listener can be driven by the test. */
function stubMatchMedia(initial: boolean) {
    const listeners = new Set<() => void>();
    const state = { matches: initial };
    const fire = (next: boolean) => {
        state.matches = next;
        act(() => listeners.forEach((listener) => listener()));
    };
    vi.stubGlobal(
        'matchMedia',
        vi.fn((media: string) => ({
            get matches() {
                return state.matches;
            },
            media,
            onchange: null,
            addEventListener: (_: string, cb: () => void) => listeners.add(cb),
            removeEventListener: (_: string, cb: () => void) => listeners.delete(cb),
            addListener: (cb: () => void) => listeners.add(cb),
            removeListener: (cb: () => void) => listeners.delete(cb),
            dispatchEvent: () => true,
        })),
    );
    return { fire };
}

describe('useMediaQuery', () => {
    it('reads the initial match', () => {
        stubMatchMedia(true);
        expect(run('(min-width: 900px)')()).toBe(true);
    });

    it('reads a non-match', () => {
        stubMatchMedia(false);
        expect(run('(min-width: 900px)')()).toBe(false);
    });

    it('updates on a change event', () => {
        const { fire } = stubMatchMedia(false);
        const get = run('(min-width: 900px)');
        expect(get()).toBe(false);
        fire(true);
        expect(get()).toBe(true);
    });

    it('returns false when matchMedia is missing', () => {
        vi.stubGlobal('matchMedia', undefined);
        expect(run('(min-width: 900px)')()).toBe(false);
    });
});
