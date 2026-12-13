/**
 * @vitest-environment happy-dom
 *
 * @fileoverview The glyph editor's polygon-sides field (todo 2743): a validated text
 * field, not a raw `type="number"`. Typing "e" or an out-of-range count never reaches the
 * editor (it used to be silently coerced to 3), the message appears, and a valid count is
 * passed on.
 */

import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react-dom/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import GlyphOptionsBar, {
    type GlyphOptionsBarProps,
} from '@vendor/cyber-components/interactable/canvas/glyphEditor/components/GlyphOptionsBar';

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

function props(onSides: (n: number) => void): GlyphOptionsBarProps {
    const noop = () => {};
    return {
        disabled: false,
        showWidth: false,
        showFill: false,
        showSides: true,
        showBrush: false,
        hasSelection: false,
        multiSelection: false,
        strokeWidth: 2,
        fill: false,
        sides: 5,
        brushSize: 4,
        eraserMode: 'stroke' as GlyphOptionsBarProps['eraserMode'],
        canSavePiece: false,
        snapGrid: false,
        snapGuides: false,
        snapPoints: false,
        onWidth: noop,
        onFill: noop,
        onSides,
        onBrush: noop,
        onEraserMode: noop,
        onSaveAsPiece: noop,
        onSnapGrid: noop,
        onSnapGuides: noop,
        onSnapPoints: noop,
        onFlipH: noop,
        onFlipV: noop,
        onRotateCW: noop,
        onRotateCCW: noop,
        onBringForward: noop,
        onSendBackward: noop,
        onDuplicate: noop,
        onOutline: noop,
        onBoolean: noop,
    };
}

function type(el: HTMLInputElement, text: string) {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    act(() => {
        setter.call(el, text);
        el.dispatchEvent(new Event('input', { bubbles: true }));
    });
}

describe('polygon sides field', () => {
    it('is a text field and only valid counts reach the editor', () => {
        const onSides = vi.fn();
        act(() => root.render(<GlyphOptionsBar {...props(onSides)} />));
        const input = container.querySelector<HTMLInputElement>('input[aria-label="Polygon sides"]')!;
        expect(input.type).toBe('text');
        expect(input.value).toBe('5');

        type(input, '7');
        expect(onSides).toHaveBeenLastCalledWith(7);

        onSides.mockClear();
        type(input, '7e');
        type(input, '99');
        type(input, '');
        type(input, '2');
        expect(onSides).not.toHaveBeenCalled();
        expect(input.getAttribute('aria-invalid')).toBe('true');
        expect(container.querySelector('[role="alert"]')!.textContent).toContain('3 to 12');
        // what was typed stays as typed
        expect(input.value).toBe('2');

        type(input, '12');
        expect(onSides).toHaveBeenLastCalledWith(12);
        expect(container.querySelector('[role="alert"]')).toBeNull();
    });
});
