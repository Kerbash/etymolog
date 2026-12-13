// @vitest-environment happy-dom
import { describe, it, expect, afterEach } from 'vitest';
import { act } from 'react-dom/test-utils';
import { createRoot, type Root } from 'react-dom/client';
import { useEffect } from 'react';
import { MemoryRouter, useLocation } from 'react-router-dom';

import { useChartTab } from '../useChartTab';
import type { ChartTabId } from '../chartTabs';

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
});

interface Captured {
    tab: ChartTabId;
    setTab: (next: ChartTabId) => void;
    search: string;
}

function mountAt(path: string): () => Captured {
    const capture: { current: Captured | null } = { current: null };
    function Probe() {
        const [tab, setTab] = useChartTab();
        const location = useLocation();
        const search = location.search;
        useEffect(() => {
            capture.current = { tab, setTab, search };
        });
        return null;
    }
    const container = document.createElement('div');
    root = createRoot(container);
    act(() =>
        root!.render(
            <MemoryRouter initialEntries={[path]}>
                <Probe />
            </MemoryRouter>,
        ),
    );
    return () => capture.current!;
}

describe('useChartTab', () => {
    it('defaults to letters', () => {
        const get = mountAt('/script-maker/chart');
        expect(get().tab).toBe('letters');
    });

    it('reads a valid tab from the URL', () => {
        const get = mountAt('/script-maker/chart?tab=all');
        expect(get().tab).toBe('all');
    });

    it('falls back to letters for an unknown tab', () => {
        const get = mountAt('/script-maker/chart?tab=bogus');
        expect(get().tab).toBe('letters');
    });

    it('writes the tab and preserves other params', () => {
        const get = mountAt('/script-maker/chart?x=1');
        act(() => get().setTab('english'));
        const params = new URLSearchParams(get().search);
        expect(params.get('tab')).toBe('english');
        expect(params.get('x')).toBe('1');
        expect(get().tab).toBe('english');
    });
});
