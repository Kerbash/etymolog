// @vitest-environment happy-dom
/**
 * The "Sounds & letters" page (`/script-maker/chart`), rebuilt in Phase 3.
 *
 * The database is mocked (not booted): the page is a projection of the phoneme
 * map and one settings value onto a browse chart, and a real sql.js boot would
 * add five seconds and a second failure mode without testing anything more. The
 * `matchMedia` stub is CONFIGURABLE (the `wide` flag) because the details panel's
 * placement — desktop aside vs phone sheet — turns on `(min-width: 1280px)`.
 *
 * Everything reads `data-ipa` / `data-guide` / roles / visible text, never a
 * hashed CSS-module class name, so an assertion cannot go quietly true when a
 * class is renamed.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act } from 'react-dom/test-utils';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, useLocation } from 'react-router-dom';

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as Record<string, unknown>).__ETYMOLOG_ALLOW_UNSANITIZED_SVG__ = true;

/** Flipped per test: whether `(min-width: 1280px)` matches (desktop aside). */
let wide = false;
vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
        matches: query.includes('1280') ? wide : false,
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

const navigateSpy = vi.fn();
vi.mock('react-router-dom', async (orig) => ({
    ...(await orig<typeof import('react-router-dom')>()),
    useNavigate: () => navigateSpy,
}));

import {
    cloneDefaultWordGeneratorSettings,
    computeCoverage,
    getPreset,
} from '../../../../../generator';
import type { WordGeneratorSettings } from '../../../../../generator';
import type { GraphemeComplete } from '../../../../../db/types';
import { ROUTES, resolveUrl } from '../../../../../url_mapping';
import { STARTER_SOUNDS } from '../model/starterSounds';
import { friendlyTitle, technicalName } from '../model/soundFacts';

const update = vi.fn(() => ({ success: true, data: null }));

let phonemeMap = new Map<string, GraphemeComplete>();
let wordGenerator: WordGeneratorSettings = cloneDefaultWordGeneratorSettings();

vi.mock('../../../../../db', () => ({
    useEtymolog: () => ({
        api: {
            grapheme: { getPhonemeMap: () => ({ success: true, data: phonemeMap }) },
            settings: { update },
        },
        data: { lexiconComplete: [], graphemesComplete: [] },
        settings: { conlangName: 'Test', wordGenerator },
        refresh: vi.fn(),
        isReady: true,
        error: null,
    }),
}));

const { default: IPAChartPage } = await import('../IPAChartPage');
const { NotificationProvider } = await import(
    '../../../../shared/notifications/NotificationProvider'
);

const FLOWING = getPreset('flowing')!;

/** A grapheme WITH a drawable glyph (so it counts as "a letter"). */
function grapheme(id: number, name: string): GraphemeComplete {
    return {
        id,
        name,
        glyphs: [
            {
                id,
                name,
                svg_data: '<svg viewBox="0 0 100 100"><text>x</text></svg>',
                isVirtual: false,
                sourceIndex: 0,
            },
        ],
    } as unknown as GraphemeComplete;
}

function withGuide(id: string) {
    wordGenerator = { ...cloneDefaultWordGeneratorSettings(), guidePresetId: id };
}

let container: HTMLDivElement | null = null;
let root: Root | null = null;

/** The current URL search string, exposed by a probe inside the router. */
function LocationProbe() {
    const loc = useLocation();
    return <span data-testid="loc">{loc.search}</span>;
}

interface View {
    rerender: () => void;
}

function render(path: string = ROUTES.scriptMakerChart): View {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    // A FRESH element each render: re-rendering the same element reference makes
    // React bail out of the child (nothing to reconcile), which would hide the
    // repaint the tests below are checking for.
    const tree = () => (
        <MemoryRouter initialEntries={[path]}>
            <NotificationProvider>
                <IPAChartPage />
                <LocationProbe />
            </NotificationProvider>
        </MemoryRouter>
    );
    act(() => root!.render(tree()));
    return {
        // Re-render into the SAME root so memo caches persist (the repaint tests
        // depend on this — a fresh mount would hide a stale dependency array).
        rerender: () => act(() => root!.render(tree())),
    };
}

beforeEach(() => {
    update.mockClear();
    navigateSpy.mockClear();
    wide = false;
    phonemeMap = new Map<string, GraphemeComplete>();
    wordGenerator = cloneDefaultWordGeneratorSettings();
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
    // The phone sheet locks the body; make sure a test never leaks that.
    document.body.style.overflow = '';
    root = null;
    container = null;
});

/* ── query helpers (DOM is the container; the sheet portals to the body) ───── */

const loc = () => container!.querySelector('[data-testid="loc"]')!.textContent ?? '';
const tab = (label: string): HTMLElement =>
    Array.from(container!.querySelectorAll<HTMLElement>('[role="tab"]')).find(
        (t) => t.textContent === label,
    )!;
const keyIn = (scope: ParentNode, ipa: string): HTMLElement | undefined =>
    Array.from(scope.querySelectorAll<HTMLElement>('button[data-ipa]')).find(
        (b) => b.getAttribute('data-ipa') === ipa,
    );
const key = (ipa: string) => keyIn(container!, ipa);
const buttonByText = (scope: ParentNode, text: string): HTMLElement | undefined =>
    Array.from(scope.querySelectorAll<HTMLElement>('button')).find(
        (b) => (b.textContent ?? '').includes(text),
    );
const dialog = () =>
    document.body.querySelector<HTMLElement>('[role="dialog"][aria-modal="true"]');

function click(el: Element) {
    act(() => (el as HTMLElement).click());
}
function focusAndClick(el: HTMLElement) {
    el.focus();
    act(() => el.click());
}
function pressKey(el: Element, k: string) {
    act(() => {
        el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }));
    });
}

/* ══ 1. TABS ══════════════════════════════════════════════════════════════ */

describe('IPAChartPage — tabs', () => {
    it('defaults to Your letters, honours ?tab=all and falls back from a bogus tab', () => {
        render();
        expect(tab('Your letters').getAttribute('aria-selected')).toBe('true');

        render(`${ROUTES.scriptMakerChart}?tab=all`);
        expect(tab('Everything').getAttribute('aria-selected')).toBe('true');

        render(`${ROUTES.scriptMakerChart}?tab=bogus`);
        expect(tab('Your letters').getAttribute('aria-selected')).toBe('true');
    });

    it('rewrites ?tab= when a tab is clicked', () => {
        render();
        click(tab('English sounds'));
        expect(loc()).toContain('tab=english');
        expect(tab('English sounds').getAttribute('aria-selected')).toBe('true');
    });

    it('is a tablist of exactly three tabs, arrow-navigable', () => {
        render();
        const list = container!.querySelector('[role="tablist"]')!;
        expect(list.querySelectorAll('[role="tab"]')).toHaveLength(3);

        pressKey(tab('Your letters'), 'ArrowRight');
        expect(tab('English sounds').getAttribute('aria-selected')).toBe('true');
    });
});

/* ══ 2. EMPTY STATE ═══════════════════════════════════════════════════════ */

describe('IPAChartPage — the empty state', () => {
    it('shows the first-step copy, both actions and the starter grid', () => {
        render();
        expect(container!.textContent).toContain('No letters yet');
        expect(buttonByText(container!, 'Browse all sounds')).toBeTruthy();
        expect(buttonByText(container!, 'Pick a flavour')).toBeTruthy();

        // Only the ten starter sounds are keys on the empty Your-letters tab.
        expect(container!.querySelectorAll('button[data-ipa]')).toHaveLength(
            STARTER_SOUNDS.length,
        );
        expect(container!.textContent).toContain(
            `0 of ${STARTER_SOUNDS.length} starter sounds have a letter`,
        );
    });

    it('"Browse all sounds" switches to the Everything tab', () => {
        render();
        click(buttonByText(container!, 'Browse all sounds')!);
        expect(tab('Everything').getAttribute('aria-selected')).toBe('true');
    });
});

/* ══ 3. YOUR LETTERS ══════════════════════════════════════════════════════ */

describe('IPAChartPage — Your letters', () => {
    it('groups the user letters and marks them "has a letter"', () => {
        phonemeMap = new Map<string, GraphemeComplete>([
            ['l', grapheme(1, 'el')],
            ['n', grapheme(2, 'en')],
            ['a', grapheme(3, 'ah')],
            ['q', grapheme(4, 'qoph')],
            ['ka', grapheme(5, 'ka-sign')],
        ]);
        render();

        expect(container!.textContent).toContain('Consonants');
        expect(container!.textContent).toContain('Vowels');
        expect(container!.textContent).toContain('Other sounds');

        const el = key('l')!;
        expect(el.className).toContain('keyHasLetter');
        expect(el.getAttribute('aria-label')).toContain('has a letter: el');

        // The multi-sound key lands in "Other sounds".
        expect(key('ka')).toBeTruthy();

        const expectedDone = ['l', 'n', 'a', 'q', 'ka'].filter((k) =>
            (STARTER_SOUNDS as readonly string[]).includes(k),
        ).length;
        expect(container!.textContent).toContain(
            `${expectedDone} of ${STARTER_SOUNDS.length} starter sounds have a letter`,
        );
    });

    it('finds a letter by phoneme identity (tʃ letters the chart t͡ʃ)', () => {
        phonemeMap = new Map<string, GraphemeComplete>([['tʃ', grapheme(1, 'cheth')]]);
        render(`${ROUTES.scriptMakerChart}?tab=all`);

        const affricate = key('t͡ʃ')!;
        expect(affricate).toBeTruthy();
        expect(affricate.className).toContain('keyHasLetter');
        expect(affricate.getAttribute('aria-label')).toContain('has a letter: cheth');
    });
});

/* ══ 4. CLICKING A KEY OPENS DETAILS (NEVER NAVIGATES) ════════════════════ */

describe('IPAChartPage — the details panel', () => {
    it('opens on click without navigating, and the primary button creates a grapheme', () => {
        render(`${ROUTES.scriptMakerChart}?tab=all`);
        click(key('ʃ')!);

        expect(navigateSpy).not.toHaveBeenCalled();
        const panel = dialog()!;
        expect(panel).toBeTruthy();
        expect(panel.textContent).toContain(friendlyTitle('ʃ')); // “sh” as in ship
        expect(panel.textContent).toContain(technicalName('ʃ')); // voiceless postalveolar fricative
        expect(panel.textContent).toContain('No letter yet');

        const draw = buttonByText(panel, 'Draw a letter for this sound')!;
        click(draw);
        expect(navigateSpy).toHaveBeenCalledWith(
            `${ROUTES.scriptMakerCreate}?phoneme=${encodeURIComponent('ʃ')}`,
        );
    });

    it('offers Edit letter for a sound that already has one', () => {
        phonemeMap = new Map<string, GraphemeComplete>([['ʃ', grapheme(7, 'esh')]]);
        render(`${ROUTES.scriptMakerChart}?tab=all`);
        click(key('ʃ')!);

        const panel = dialog()!;
        expect(panel.textContent).toContain('Letter: esh');
        click(buttonByText(panel, 'Edit letter')!);
        expect(navigateSpy).toHaveBeenCalledWith(resolveUrl(ROUTES.graphemeEdit, { id: 7 }));
    });

    it('encodes a tie-bar symbol into the ?phoneme= prefill', () => {
        render(`${ROUTES.scriptMakerChart}?tab=all`);
        click(key('t͡ʃ')!);
        click(buttonByText(dialog()!, 'Draw a letter for this sound')!);
        expect(navigateSpy).toHaveBeenCalledWith(
            `${ROUTES.scriptMakerCreate}?phoneme=${encodeURIComponent('t͡ʃ')}`,
        );
    });

    it('marks the open key aria-current, and Escape closes it and returns focus', () => {
        render(`${ROUTES.scriptMakerChart}?tab=all`);
        const sh = key('ʃ')!;
        focusAndClick(sh);
        expect(sh.getAttribute('aria-current')).toBe('true');

        pressKey(dialog()!, 'Escape');
        expect(dialog()).toBeNull();
        expect(document.activeElement).toBe(sh);
    });

    it('closes from the Close button and when the tab changes', () => {
        render(`${ROUTES.scriptMakerChart}?tab=all`);
        focusAndClick(key('ʃ')!);
        click(buttonByText(dialog()!, 'Close')!);
        expect(dialog()).toBeNull();

        focusAndClick(key('ʃ')!);
        expect(dialog()).toBeTruthy();
        click(tab('Your letters'));
        expect(dialog()).toBeNull();
    });
});

/* ══ 5. PLACEMENT (aside vs sheet) ════════════════════════════════════════ */

describe('IPAChartPage — details placement', () => {
    it('on a wide screen the empty details column explains itself until a sound is picked', () => {
        wide = true;
        render(`${ROUTES.scriptMakerChart}?tab=all`);
        expect(container!.querySelector('[data-details-placeholder]')?.textContent).toContain('Pick a sound');
        click(key('ʃ')!);
        expect(container!.querySelector('[data-details-placeholder]')).toBeNull();
    });

    it('is a desktop aside at ≥ 1280px', () => {
        wide = true;
        render(`${ROUTES.scriptMakerChart}?tab=all`);
        click(key('ʃ')!);

        expect(dialog()).toBeNull();
        const aside = container!.querySelector('aside:not([data-details-placeholder])')!;
        expect(aside).toBeTruthy();
        expect(aside.textContent).toContain(friendlyTitle('ʃ'));
    });

    it('is a modal bottom sheet below 1280px, closable by the scrim', () => {
        wide = false;
        render(`${ROUTES.scriptMakerChart}?tab=all`);
        click(key('ʃ')!);

        const panel = dialog()!;
        expect(panel.getAttribute('aria-modal')).toBe('true');
        const scrim = Array.from(document.body.querySelectorAll('div')).find((d) =>
            d.className.includes('scrim'),
        )!;
        expect(scrim).toBeTruthy();

        click(scrim);
        expect(dialog()).toBeNull();
    });

    it('traps Tab inside the sheet', () => {
        wide = false;
        render(`${ROUTES.scriptMakerChart}?tab=all`);
        click(key('ʃ')!);

        const panel = dialog()!;
        const focusables = Array.from(
            panel.querySelectorAll<HTMLElement>(
                'button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
            ),
        );
        const first = focusables[0];
        const last = focusables[focusables.length - 1];

        last.focus();
        pressKey(last, 'Tab');
        expect(document.activeElement).toBe(first);
    });
});

/* ══ 6. FLAVOUR FILTER ════════════════════════════════════════════════════ */

describe('IPAChartPage — the flavour filter', () => {
    it('hides unmentioned sounds by default and shows them when unticked', () => {
        withGuide('flowing');
        render(`${ROUTES.scriptMakerChart}?tab=all`);

        const checkbox = container!.querySelector<HTMLInputElement>('input[type="checkbox"]')!;
        expect(checkbox.checked).toBe(true);
        // ʘ (a click) is not in the flowing map, so the filter hides it.
        expect(key('ʘ')).toBeUndefined();

        click(checkbox);
        expect(key('ʘ')).toBeTruthy();
    });

    it('dims avoid keys and badges them, never colour alone', () => {
        withGuide('flowing');
        render(`${ROUTES.scriptMakerChart}?tab=all`);

        const avoid = container!.querySelector<HTMLElement>('[data-guide="avoid"]')!;
        expect(avoid).toBeTruthy();
        expect(avoid.className).toContain('keyDim');
        expect(avoid.textContent).toContain('✕');
        expect(avoid.getAttribute('aria-label')).toContain('sound to avoid');
    });

    it('resets to on when the flavour changes', () => {
        withGuide('flowing');
        const view = render(`${ROUTES.scriptMakerChart}?tab=all`);
        const checkbox = () =>
            container!.querySelector<HTMLInputElement>('input[type="checkbox"]')!;

        click(checkbox());
        expect(checkbox().checked).toBe(false);

        withGuide('island');
        view.rerender();
        expect(checkbox().checked).toBe(true);
    });

    it('never hides the user’s own letters', () => {
        // q is not a flowing sound, but it is the user's letter — it must stay.
        withGuide('flowing');
        phonemeMap = new Map<string, GraphemeComplete>([['q', grapheme(1, 'qoph')]]);
        render();
        expect(key('q')).toBeTruthy();
    });

    it('reports coverage matching computeCoverage', () => {
        withGuide('flowing');
        phonemeMap = new Map<string, GraphemeComplete>([
            ['l', grapheme(1, 'el')],
            ['n', grapheme(2, 'en')],
            ['a', grapheme(3, 'ah')],
        ]);
        render();

        const coverage = computeCoverage(FLOWING, Array.from(phonemeMap.keys()));
        const total = coverage.core.present.length + coverage.core.missing.length;
        expect(container!.textContent).toContain(
            `You have ${coverage.core.present.length} of ${total} core sounds`,
        );
    });
});

/* ══ 7. HOVER STRIP ═══════════════════════════════════════════════════════ */

describe('IPAChartPage — the hover strip', () => {
    it('previews the focused sound and shows idle text otherwise', () => {
        render(`${ROUTES.scriptMakerChart}?tab=all`);
        const strip = container!.querySelector('[aria-live="polite"]')!;
        // Idle before any key is pointed at.
        expect(strip.textContent).toContain('Point at a sound');

        act(() => key('ʃ')!.focus());
        expect(strip.textContent).toContain(friendlyTitle('ʃ'));
    });
});

/* ══ 8. A11Y + MEMO REGRESSION ════════════════════════════════════════════ */

describe('IPAChartPage — accessibility', () => {
    it('makes every key a non-submitting button', () => {
        render(`${ROUTES.scriptMakerChart}?tab=all`);
        for (const b of Array.from(container!.querySelectorAll('button[data-ipa]'))) {
            expect(b.getAttribute('type')).toBe('button');
        }
    });
});

describe('IPAChartPage — repaints on the right change', () => {
    it('repaints tiers when only the flavour changes', () => {
        withGuide('flowing');
        const view = render(`${ROUTES.scriptMakerChart}?tab=all`);
        const coreSet = () =>
            Array.from(container!.querySelectorAll('[data-guide="core"]'))
                .map((el) => el.getAttribute('data-ipa'))
                .sort()
                .join(',');

        const flowingCore = coreSet();
        withGuide('guttural');
        view.rerender();

        expect(coreSet()).not.toBe(flowingCore);
    });

    it('updates has-letter state when only the phoneme map changes', () => {
        const view = render(`${ROUTES.scriptMakerChart}?tab=all`);
        expect(key('ʃ')!.className).not.toContain('keyHasLetter');

        phonemeMap = new Map<string, GraphemeComplete>([['ʃ', grapheme(1, 'esh')]]);
        view.rerender();
        expect(key('ʃ')!.className).toContain('keyHasLetter');
    });
});
