// @vitest-environment happy-dom
/**
 * `IpaTextInput` — end-to-end wiring through a real pronunciation form.
 *
 * Renders the real {@link PronunciationTableInput} (which now uses
 * `IpaTextInput`) inside a SmartForm + Router, opens the picker by tapping the
 * field, and proves the integration the unit tests cannot:
 *  - the picker opens from the field and shows **Mine** first;
 *  - tapping keys inserts into the SmartForm field AND the bubbling `input`
 *    event reaches the table's `<td onInput>` row-sync (the sound hint appears);
 *  - a chart-create failure surfaces its message IN the picker (No Silent
 *    Failures): etymolog's `onCreateChart` rejects with the server message and
 *    the picker shows it.
 *
 * `matchMedia` is mocked to `false` so the picker uses the bottom sheet (no
 * floating-ui positioning to resolve in happy-dom). The `useEtymolog` mock is a
 * STABLE, hoisted object (plan pitfall #11).
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react-dom/test-utils';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

const harness = vi.hoisted(() => {
    const state = {
        updateReturn: { success: true, data: { customCharts: [] } } as {
            success: boolean;
            data?: unknown;
            error?: { message: string };
        },
    };
    const updateCalls: Array<Record<string, unknown>> = [];
    const value = {
        api: {
            grapheme: { getPhonemeMap: () => ({ success: true, data: new Map() }) },
            settings: {
                get: () => ({ success: true, data: { customCharts: [] } }),
                update: (input: Record<string, unknown>) => {
                    updateCalls.push(input);
                    return state.updateReturn;
                },
            },
        },
        data: { graphemesComplete: [] as unknown[] },
        settings: { customCharts: [] as unknown[] },
        isReady: true,
        error: null as Error | null,
    };
    return { state, updateCalls, value };
});

vi.mock('../../../../../db', () => ({ useEtymolog: () => harness.value }));

import { SmartForm, useSmartForm } from '@vendor/smart-form/smartForm';
import { PronunciationTableInput, type PronunciationRowValue } from '../../pronunciationTableInput';

let container: HTMLDivElement;
let root: Root;

function Host({ rows }: { rows: PronunciationRowValue[] }) {
    const { registerField, unregisterField, registerForm } = useSmartForm({ mode: 'onChange' });
    const formProps = registerForm('ipaIntegrationForm', {
        submitFunc: async () => ({ success: true }),
        lockFormOnSubmit: false,
    });
    return (
        <MemoryRouter>
            <SmartForm {...formProps} registerField={registerField} unregisterField={unregisterField}>
                <PronunciationTableInput {...registerField('pronunciations', {})} defaultValue={rows} />
            </SmartForm>
        </MemoryRouter>
    );
}

function mount(rows: PronunciationRowValue[] = []) {
    act(() => root.render(<Host rows={rows} />));
}

const fieldInput = () => container.querySelector<HTMLInputElement>('tbody td:first-child input')!;

function openPicker() {
    const input = fieldInput();
    act(() => {
        input.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: 5, clientY: 5 }));
        input.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: 5, clientY: 5 }));
    });
}

const tabs = () => Array.from(document.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
function tab(name: string) {
    return tabs().find((t) => t.textContent?.trim() === name);
}
function keyByIpa(ipa: string): HTMLButtonElement | null {
    return (
        Array.from(document.querySelectorAll<HTMLButtonElement>('button[data-ipa]')).find(
            (b) => b.getAttribute('data-ipa') === ipa,
        ) ?? null
    );
}
function buttonByText(text: string) {
    return Array.from(document.querySelectorAll<HTMLButtonElement>('button')).find(
        (b) => b.textContent?.trim() === text,
    );
}
// A real mouse click (happy-dom's .click() synthesises detail 0 → keyboard).
function clickMouse(el: Element) {
    act(() => el.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 })));
}

function mockMatchMedia(matches: boolean) {
    (window as unknown as { matchMedia: (q: string) => MediaQueryList }).matchMedia = () =>
        ({
            matches,
            media: '',
            onchange: null,
            addEventListener: () => {},
            removeEventListener: () => {},
            addListener: () => {},
            removeListener: () => {},
            dispatchEvent: () => true,
        }) as unknown as MediaQueryList;
}

beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    (globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = class {
        observe() {}
        unobserve() {}
        disconnect() {}
    };
    mockMatchMedia(false);
    harness.state.updateReturn = { success: true, data: { customCharts: [] } };
    harness.updateCalls.length = 0;
    try {
        localStorage.clear();
    } catch {
        /* ignore */
    }
});

afterEach(() => {
    act(() => root.unmount());
    container.remove();
    document.body.style.paddingBottom = '';
    document.documentElement.style.scrollPaddingBottom = '';
    vi.restoreAllMocks();
});

describe('IpaTextInput — opening & inserting', () => {
    it('opens the picker from the pronunciation field with Mine selected first', () => {
        mount();
        openPicker();
        expect(tabs().map((t) => t.textContent?.trim())).toEqual([
            'Mine',
            'Consonants',
            'Vowels',
            'Marks',
            'More',
            'ABC',
        ]);
        expect(tab('Mine')?.getAttribute('aria-selected')).toBe('true');
    });

    it('inserting keys updates the field value and the row sound hint (onInput bubbling)', () => {
        mount();
        openPicker();

        act(() => tab('Consonants')!.click());
        clickMouse(keyByIpa('p')!);
        clickMouse(keyByIpa('k')!);

        // The SmartForm field value reflects the inserts…
        expect(fieldInput().value).toBe('pk');
        // …and the table's <td onInput> row-sync saw the bubbling input events,
        // so the sound hint under the row rendered.
        const hint = container.querySelector('[data-sound-hint]');
        expect(hint?.textContent).toContain('pk reads as two sounds (p, k)');
    });
});

describe('IpaTextInput — chart create failure (No Silent Failures)', () => {
    it('surfaces the server error message inside the picker', async () => {
        harness.state.updateReturn = { success: false, error: { message: 'disk full' } };
        mount();
        openPicker();

        // Mine is empty → the empty state offers "New chart".
        act(() => buttonByText('New chart')!.click());
        await act(async () => {
            buttonByText('Create')!.click();
            await Promise.resolve();
        });
        // Let the rejected promise settle and the banner render.
        await act(async () => {
            await new Promise((r) => setTimeout(r, 0));
        });

        expect(harness.updateCalls).toHaveLength(1);
        expect(document.body.textContent).toContain('disk full');
    });
});
