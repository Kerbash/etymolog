/**
 * @vitest-environment happy-dom
 *
 * @fileoverview parseNumberInput (pure, strict) and ValidatedNumberInput (message in a reserved line, string stays as typed).
 */

import { useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react-dom/test-utils';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { parseNumberInput } from '../parseNumberInput';
import ValidatedNumberInput from '../validatedNumberInput';

describe('parseNumberInput', () => {
    const int = { min: 1, max: 100 };
    it.each(['1', '100', ' 5 ', '007', '42'])('accepts %j', (text) => {
        expect(parseNumberInput(text, int)).toEqual({ ok: true, value: Number(text.trim()) });
    });
    it.each(['', '   ', 'e', '5e', '1e3', '+5', '-5', '1,5', '1.5', '.5', '5.', '0x10', 'Infinity', 'NaN', 'abc', '5 5'])(
        'rejects %j for a whole number',
        (text) => {
            expect(parseNumberInput(text, int).ok).toBe(false);
        },
    );
    it('enforces the bounds', () => {
        expect(parseNumberInput('0', int).ok).toBe(false);
        expect(parseNumberInput('101', int).ok).toBe(false);
        expect(parseNumberInput('99999999999999999999', int).ok).toBe(false);
    });
    it('decimals: one point, digits both sides, in range', () => {
        const dec = { min: 0, max: 1, integer: false };
        expect(parseNumberInput('0.25', dec)).toEqual({ ok: true, value: 0.25 });
        expect(parseNumberInput('1', dec)).toEqual({ ok: true, value: 1 });
        for (const bad of ['1.5', '0.', '.5', '1e-1', '0,5', '0.2.3', '-0.1']) {
            expect(parseNumberInput(bad, dec).ok).toBe(false);
        }
    });
    it('a leading minus is allowed only when min is negative', () => {
        expect(parseNumberInput('-3', { min: -5, max: 5 })).toEqual({ ok: true, value: -3 });
        expect(parseNumberInput('-6', { min: -5, max: 5 }).ok).toBe(false);
    });
    it('says what range it wants and uses custom wording', () => {
        const res = parseNumberInput('x', int);
        expect(res.ok === false && res.message).toContain('1 to 100');
        const custom = parseNumberInput('', int, { empty: () => 'E', range: () => 'R', notANumber: () => 'N' });
        expect(custom.ok === false && custom.message).toBe('E');
        const over = parseNumberInput('999', int, { empty: () => 'E', range: () => 'R', notANumber: () => 'N' });
        expect(over.ok === false && over.message).toBe('R');
    });
});

let container: HTMLDivElement;
let root: Root;
beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
});
afterEach(() => {
    act(() => root.unmount());
    container.remove();
});

function Harness({ initial, reserveLine }: { initial: string; reserveLine?: boolean }) {
    const [v, setV] = useState(initial);
    return <ValidatedNumberInput value={v} onChange={setV} min={1} max={10} testId="n" reserveLine={reserveLine} />;
}

function type(el: HTMLInputElement, text: string) {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    act(() => {
        setter.call(el, text);
        el.dispatchEvent(new Event('input', { bubbles: true }));
    });
}

describe('ValidatedNumberInput', () => {
    it('is a text input (no spinner or wheel); the message line is always rendered, empty when valid', () => {
        act(() => root.render(<Harness initial="5" />));
        const input = container.querySelector('input')!;
        expect(input.type).toBe('text');
        expect(input.getAttribute('inputmode')).toBe('numeric');
        const msg = container.querySelector('[data-testid="n-message"]')!;
        expect(msg.textContent).toBe('');
        expect(input.getAttribute('aria-invalid')).toBe('false');
    });
    it('keeps what was typed and shows the message in the same line element', () => {
        act(() => root.render(<Harness initial="5" />));
        const input = container.querySelector('input')!;
        const msg = container.querySelector('[data-testid="n-message"]')!;
        type(input, '5e');
        expect(input.value).toBe('5e');
        expect(msg.textContent).toContain('1 to 10');
        expect(msg.getAttribute('role')).toBe('alert');
        expect(input.getAttribute('aria-invalid')).toBe('true');
        expect(container.querySelector('[data-testid="n-message"]')).toBe(msg);
        type(input, '11');
        expect(msg.textContent).not.toBe('');
        type(input, '10');
        expect(msg.textContent).toBe('');
        expect(msg.getAttribute('role')).toBeNull();
    });
    it('overlay mode flags the wrapper', () => {
        act(() => root.render(<Harness initial="5" reserveLine={false} />));
        expect(container.querySelector('[data-reserve="overlay"]')).not.toBeNull();
    });
});
