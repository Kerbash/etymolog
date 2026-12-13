// @vitest-environment happy-dom
/**
 * ChartPageLayout — the two new optional props (`aboveChart`, `frame`) and the
 * guarantee the other chart pages are unaffected.
 *
 * The regression smoke covers SyllabaryChartPage, CustomChartsPage AND
 * PunctuationPage: all three render with the lightweight mock below (Punctuation
 * guards a missing `settings.punctuation`), and each must keep the DEFAULT boxed
 * `.chartArea` — none may pick up the new `chartAreaPlain` variant.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import type { ReactNode } from 'react';
import { act } from 'react-dom/test-utils';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
    })),
);
vi.stubGlobal(
    'ResizeObserver',
    class {
        observe() {}
        unobserve() {}
        disconnect() {}
    },
);

import type { GraphemeComplete } from '../../../../../db/types';
import { DEFAULT_PUNCTUATION_SETTINGS } from '../../../../../db/api/types';

const update = vi.fn(() => ({ success: true, data: null }));
const PHONEMES = new Map<string, GraphemeComplete>();

vi.mock('../../../../../db', () => ({
    useEtymolog: () => ({
        api: {
            grapheme: { getPhonemeMap: () => ({ success: true, data: PHONEMES }) },
            settings: { update },
        },
        data: { lexiconComplete: [], graphemesComplete: [] },
        settings: {
            conlangName: 'Test',
            wordGenerator: {},
            customCharts: [],
            punctuation: DEFAULT_PUNCTUATION_SETTINGS,
        },
        refresh: vi.fn(),
        isReady: true,
        error: null,
    }),
}));

const { default: ChartPageLayout } = await import('../ChartPageLayout');
const { default: SyllabaryChartPage } = await import(
    '../../syllabaryChart/SyllabaryChartPage'
);
const { default: CustomChartsPage } = await import('../../customCharts/CustomChartsPage');
const { default: PunctuationPage } = await import('../../punctuation/PunctuationPage');
const { NotificationProvider, ConfirmDialogProvider } = await import('../../../../shared');

let container: HTMLDivElement | null = null;
let root: Root | null = null;

function render(node: ReactNode): HTMLDivElement {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => {
        root!.render(
            <MemoryRouter>
                <NotificationProvider>
                    <ConfirmDialogProvider>{node}</ConfirmDialogProvider>
                </NotificationProvider>
            </MemoryRouter>,
        );
    });
    return container;
}

const back = { to: '/x', label: 'Back' };

function chartArea(el: HTMLElement): HTMLElement | null {
    return el.querySelector<HTMLElement>('[class*="chartArea"]');
}
const isPlain = (el: HTMLElement | null) =>
    Boolean(el && el.className.includes('chartAreaPlain'));

beforeEach(() => {
    update.mockClear();
});

afterEach(() => {
    if (root) {
        try {
            act(() => root!.unmount());
        } catch {
            /* already unmounted */
        }
    }
    container?.parentNode?.removeChild(container);
    root = null;
    container = null;
});

describe('ChartPageLayout — frame and aboveChart', () => {
    it('defaults to the boxed chart area with no aboveChart', () => {
        const el = render(
            <ChartPageLayout title="T" back={back}>
                <div data-testid="chart">chart</div>
            </ChartPageLayout>,
        );
        const area = chartArea(el);
        expect(area).not.toBeNull();
        expect(isPlain(area)).toBe(false);
    });

    it('renders the plain variant with frame="plain"', () => {
        const el = render(
            <ChartPageLayout title="T" back={back} frame="plain">
                <div>chart</div>
            </ChartPageLayout>,
        );
        expect(isPlain(chartArea(el))).toBe(true);
    });

    it('renders aboveChart between the facts and the chart', () => {
        const el = render(
            <ChartPageLayout
                title="T"
                back={back}
                facts={[{ label: 'Count', value: 1, big: true }]}
                aboveChart={<div data-testid="above">above</div>}
            >
                <div data-testid="chart">chart</div>
            </ChartPageLayout>,
        );
        const above = el.querySelector('[data-testid="above"]')!;
        const chart = el.querySelector('[data-testid="chart"]')!;
        expect(above).not.toBeNull();
        // aboveChart precedes the chart in document order.
        expect(
            above.compareDocumentPosition(chart) & Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy();
    });

    it('hides aboveChart while loading', () => {
        const el = render(
            <ChartPageLayout
                title="T"
                back={back}
                isReady={false}
                aboveChart={<div data-testid="above">above</div>}
            >
                <div>chart</div>
            </ChartPageLayout>,
        );
        expect(el.querySelector('[data-testid="above"]')).toBeNull();
    });

    it('hides aboveChart on error', () => {
        const el = render(
            <ChartPageLayout
                title="T"
                back={back}
                error={new Error('boom')}
                onRetry={() => {}}
                aboveChart={<div data-testid="above">above</div>}
            >
                <div>chart</div>
            </ChartPageLayout>,
        );
        expect(el.querySelector('[data-testid="above"]')).toBeNull();
    });
});

describe('ChartPageLayout — the other chart pages are unaffected', () => {
    it.each([
        ['SyllabaryChartPage', <SyllabaryChartPage key="s" />],
        ['CustomChartsPage', <CustomChartsPage key="c" />],
        ['PunctuationPage', <PunctuationPage key="p" />],
    ])('%s keeps the default boxed chart area', (_name, page) => {
        const el = render(page);
        const area = chartArea(el);
        expect(area).not.toBeNull();
        expect(isPlain(area)).toBe(false);
    });
});
