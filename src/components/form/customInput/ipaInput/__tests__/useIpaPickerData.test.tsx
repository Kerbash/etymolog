// @vitest-environment happy-dom
/**
 * `useIpaPickerData` — the etymolog ↔ IpaPicker bridge.
 *
 * Proven here (the DOM-level wiring lives in `IpaTextInput.integration.test.tsx`):
 *  - the inventory is the phoneme-map keys, ordered by IPA_SYMBOLS chart order
 *    first then `localeCompare`, and recomputes when the graphemes change;
 *  - custom charts map to the picker's wire shape (basic → symbols, syllabary →
 *    grid rows/columns);
 *  - `onCreateChart` writes a new empty basic chart through `api.settings.update`
 *    reading the CURRENT charts at call time, resolves the new id, and — No
 *    Silent Failures — rejects with the server message on `success:false` and
 *    on a thrown update;
 *  - `onChartChange` replaces a basic chart by id, preserving id/name/createdAt,
 *    never touching a syllabary chart, with the same error contract;
 *  - `onManageCharts` navigates to the Custom charts route.
 *
 * The `useEtymolog` mock is a STABLE, hoisted object (a fresh one per call has
 * caused worker-killing render loops in this repo — plan pitfall #11).
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react-dom/test-utils';
import { createRoot, type Root } from 'react-dom/client';
import { useEffect } from 'react';
import { MemoryRouter, useLocation } from 'react-router-dom';

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

import { IPA_SYMBOLS } from '@vendor/cyber-components/interactable/ipaPicker';
import type { IpaPickerBasicChart } from '@vendor/cyber-components/interactable/ipaPicker';

const harness = vi.hoisted(() => {
    const state = {
        phonemeKeys: [] as string[],
        customCharts: [] as Array<Record<string, unknown>>,
        graphemes: [] as unknown[],
        isReady: true,
        updateReturn: { success: true, data: {} } as { success: boolean; data?: unknown; error?: { message: string } },
        updateThrows: false,
    };
    const updateCalls: Array<Record<string, unknown>> = [];
    const getCalls = { n: 0 };
    const api = {
        grapheme: {
            getPhonemeMap: () => ({
                success: true,
                data: new Map(state.phonemeKeys.map((k) => [k, { id: k }])),
            }),
        },
        settings: {
            get: () => {
                getCalls.n += 1;
                return { success: true, data: { customCharts: state.customCharts } };
            },
            update: (input: Record<string, unknown>) => {
                updateCalls.push(input);
                if (state.updateThrows) throw new Error('update exploded');
                return state.updateReturn;
            },
        },
    };
    // A STABLE object. Only its nested fields are swapped between tests.
    const value = {
        api,
        data: { graphemesComplete: state.graphemes },
        settings: { customCharts: state.customCharts },
        isReady: state.isReady,
        error: null as Error | null,
    };
    const sync = () => {
        value.data = { graphemesComplete: state.graphemes };
        value.settings = { customCharts: state.customCharts };
        value.isReady = state.isReady;
    };
    return { state, updateCalls, getCalls, value, sync };
});

vi.mock('../../../../../db', () => ({ useEtymolog: () => harness.value }));

import { useIpaPickerData, type IpaPickerData } from '..';

let container: HTMLDivElement;
let root: Root;
let captured: IpaPickerData | null = null;
let lastPath = '';

function Capture() {
    const value = useIpaPickerData();
    const pathname = useLocation().pathname;
    useEffect(() => {
        captured = value;
        lastPath = pathname;
    });
    return null;
}

function mount(initialPath = '/lexicon/create') {
    harness.sync();
    act(() => {
        root.render(
            <MemoryRouter initialEntries={[initialPath]}>
                <Capture />
            </MemoryRouter>,
        );
    });
}

function rerender(initialPath = '/lexicon/create') {
    // The same MemoryRouter instance would keep its own location; a fresh render
    // with the current harness state is enough to re-run the hook.
    harness.sync();
    act(() => {
        root.render(
            <MemoryRouter initialEntries={[initialPath]}>
                <Capture />
            </MemoryRouter>,
        );
    });
}

beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    captured = null;
    lastPath = '';
    harness.state.phonemeKeys = [];
    harness.state.customCharts = [];
    harness.state.graphemes = [];
    harness.state.isReady = true;
    harness.state.updateReturn = { success: true, data: {} };
    harness.state.updateThrows = false;
    harness.updateCalls.length = 0;
    harness.getCalls.n = 0;
});

afterEach(() => {
    act(() => root.unmount());
    container.remove();
});

// =============================================================================
// Inventory
// =============================================================================

describe('useIpaPickerData — inventory', () => {
    it('orders chart symbols by IPA_SYMBOLS order, then the rest by localeCompare', () => {
        // 'p' and 'a' are in IPA_SYMBOLS; 'zzz' / 'mmm' are not.
        harness.state.phonemeKeys = ['zzz', 'a', 'mmm', 'p'];
        mount();

        const inv = captured!.inventory;
        const idxP = inv.indexOf('p');
        const idxA = inv.indexOf('a');
        const idxM = inv.indexOf('mmm');
        const idxZ = inv.indexOf('zzz');

        // Known symbols come before unknown ones.
        expect(Math.max(idxP, idxA)).toBeLessThan(Math.min(idxM, idxZ));
        // Unknown symbols follow in localeCompare order.
        expect(idxM).toBeLessThan(idxZ);
        // Known symbols keep IPA_SYMBOLS chart order.
        const orderP = IPA_SYMBOLS.findIndex((s) => s.ipa === 'p');
        const orderA = IPA_SYMBOLS.findIndex((s) => s.ipa === 'a');
        expect(idxP < idxA).toBe(orderP < orderA);
    });

    it('is empty until the db is ready', () => {
        harness.state.isReady = false;
        harness.state.phonemeKeys = ['p', 'a'];
        mount();
        expect(captured!.inventory).toEqual([]);
    });

    it('recomputes when the graphemes change', () => {
        harness.state.phonemeKeys = ['p'];
        harness.state.graphemes = [{ id: 1 }];
        mount();
        expect(captured!.inventory).toEqual(['p']);

        // A grapheme mutation: new phoneme set AND a fresh graphemesComplete ref.
        harness.state.phonemeKeys = ['p', 'a'];
        harness.state.graphemes = [{ id: 1 }, { id: 2 }];
        rerender();
        expect(captured!.inventory).toContain('a');
        expect(captured!.inventory).toContain('p');
    });
});

// =============================================================================
// Charts mapping
// =============================================================================

describe('useIpaPickerData — charts', () => {
    it('maps basic and syllabary charts to the picker wire shape', () => {
        harness.state.customCharts = [
            { id: 'b1', name: 'Set', createdAt: 'x', type: 'basic', ipaCharacters: ['p', 'b'] },
            { id: 's1', name: 'CV', createdAt: 'y', type: 'syllabary', xAxis: ['a', 'i'], yAxis: ['k', 't'] },
        ];
        mount();

        expect(captured!.charts).toEqual([
            { id: 'b1', name: 'Set', type: 'basic', symbols: ['p', 'b'] },
            { id: 's1', name: 'CV', type: 'grid', rows: ['k', 't'], columns: ['a', 'i'] },
        ]);
    });
});

// =============================================================================
// onCreateChart
// =============================================================================

describe('useIpaPickerData — onCreateChart', () => {
    it('writes a new empty basic chart from the CURRENT charts and resolves the id', async () => {
        harness.state.customCharts = [
            { id: 'existing', name: 'Old', createdAt: 'x', type: 'basic', ipaCharacters: ['z'] },
        ];
        mount();

        let newId = '';
        await act(async () => {
            newId = await captured!.onCreateChart('My set');
        });

        expect(harness.getCalls.n).toBeGreaterThan(0); // read fresh at call time
        expect(harness.updateCalls).toHaveLength(1);
        const written = harness.updateCalls[0].customCharts as Array<Record<string, unknown>>;
        expect(written).toHaveLength(2);
        expect(written[0].id).toBe('existing'); // existing preserved
        expect(written[1]).toMatchObject({ id: newId, name: 'My set', type: 'basic', ipaCharacters: [] });
        expect(typeof written[1].createdAt).toBe('string');
        expect(newId).toBeTruthy();
    });

    it('defaults a blank name to "My sounds"', async () => {
        mount();
        await act(async () => {
            await captured!.onCreateChart('   ');
        });
        const written = harness.updateCalls[0].customCharts as Array<Record<string, unknown>>;
        expect(written[0].name).toBe('My sounds');
    });

    it('rejects with the server message on success:false (No Silent Failures)', async () => {
        harness.state.updateReturn = { success: false, error: { message: 'Storage is full' } };
        mount();
        await expect(captured!.onCreateChart('x')).rejects.toThrow('Storage is full');
    });

    it('rejects when update throws', async () => {
        harness.state.updateThrows = true;
        mount();
        await expect(captured!.onCreateChart('x')).rejects.toThrow('update exploded');
    });
});

// =============================================================================
// onChartChange
// =============================================================================

describe('useIpaPickerData — onChartChange', () => {
    it('replaces a basic chart by id, preserving id/name/createdAt', async () => {
        harness.state.customCharts = [
            { id: 'b1', name: 'Set', createdAt: 'MADE', type: 'basic', ipaCharacters: ['p'] },
        ];
        mount();

        const edited: IpaPickerBasicChart = { id: 'b1', name: 'Set', type: 'basic', symbols: ['p', 'b', 't'] };
        await act(async () => {
            await captured!.onChartChange(edited);
        });

        const written = harness.updateCalls[0].customCharts as Array<Record<string, unknown>>;
        expect(written[0]).toEqual({
            id: 'b1',
            name: 'Set',
            createdAt: 'MADE',
            type: 'basic',
            ipaCharacters: ['p', 'b', 't'],
        });
    });

    it('never mutates a syllabary chart that shares the id', async () => {
        const syllabary = { id: 'dup', name: 'CV', createdAt: 'z', type: 'syllabary', xAxis: ['a'], yAxis: ['k'] };
        harness.state.customCharts = [syllabary];
        mount();

        await act(async () => {
            await captured!.onChartChange({ id: 'dup', name: 'CV', type: 'basic', symbols: ['p'] });
        });

        const written = harness.updateCalls[0].customCharts as Array<Record<string, unknown>>;
        expect(written[0]).toEqual(syllabary);
    });

    it('rejects with the server message on success:false', async () => {
        harness.state.customCharts = [
            { id: 'b1', name: 'Set', createdAt: 'x', type: 'basic', ipaCharacters: [] },
        ];
        harness.state.updateReturn = { success: false, error: { message: 'nope' } };
        mount();
        await expect(
            captured!.onChartChange({ id: 'b1', name: 'Set', type: 'basic', symbols: ['p'] }),
        ).rejects.toThrow('nope');
    });
});

// =============================================================================
// onManageCharts
// =============================================================================

describe('useIpaPickerData — onManageCharts', () => {
    it('navigates to the Custom charts page', () => {
        mount('/lexicon/create');
        expect(lastPath).toBe('/lexicon/create');
        act(() => captured!.onManageCharts());
        expect(lastPath).toBe('/script-maker/custom-charts');
    });
});
