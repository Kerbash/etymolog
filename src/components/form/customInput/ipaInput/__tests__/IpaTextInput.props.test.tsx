// @vitest-environment happy-dom
/**
 * `IpaTextInput` — the props it fixes on the underlying smart-form keyboard input.
 *
 * The full DOM wiring is proven in `IpaTextInput.integration.test.tsx`; this
 * isolates the two values this component owns so a regression (e.g. the audit's
 * `popoverMaxWidth={900}` being dropped, which would reintroduce the sideways
 * scroll on the 11-column consonant chart) is caught directly. The smart-form
 * input and the data hook are mocked so nothing else has to resolve.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react-dom/test-utils';
import { createRoot, type Root } from 'react-dom/client';

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

const captured: { props: Record<string, unknown> | null } = { props: null };

// Capture the props handed to the smart-form keyboard input.
vi.mock('@vendor/smart-form/input/fancy/redditStyle/labelShiftTextCustomKeyboardInput', () => ({
    __esModule: true,
    default: (props: Record<string, unknown>) => {
        captured.props = props;
        return null;
    },
}));

// The data hook is irrelevant to the prop assertions — stub it out.
vi.mock('../useIpaPickerData', () => ({
    useIpaPickerData: () => ({
        inventory: [],
        charts: [],
        onCreateChart: vi.fn(),
        onChartChange: vi.fn(),
        onManageCharts: vi.fn(),
    }),
}));

import { IpaTextInput } from '../IpaTextInput';

// The underlying smart-form input is mocked away, so the SmartForm field wiring
// (registerSmartFieldProps / fieldState / utils) is never read — a typed stub
// just satisfies the required prop shape.
const fieldStub = {
    registerSmartFieldProps: {},
    fieldState: {},
    utils: {},
} as unknown as {
    registerSmartFieldProps: never;
    fieldState: never;
    utils: never;
};

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    captured.props = null;
});

afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.clearAllMocks();
});

describe('IpaTextInput — fixed keyboard props', () => {
    it('passes popoverMaxWidth 900 and keyboardPlacement "auto"', () => {
        act(() => root.render(<IpaTextInput displayName="Pronunciation" {...fieldStub} />));
        expect(captured.props).not.toBeNull();
        expect(captured.props!.popoverMaxWidth).toBe(900);
        expect(captured.props!.keyboardPlacement).toBe('auto');
        // The picker carries its own data, so no `characters` prop is forwarded.
        expect(captured.props!.characters).toBeUndefined();
        expect(typeof captured.props!.renderKeyboard).toBe('function');
    });

    it('forwards the caller\'s own props through to the input', () => {
        act(() => root.render(<IpaTextInput displayName="Pronunciation" className="my-field" {...fieldStub} />));
        expect(captured.props!.displayName).toBe('Pronunciation');
        expect(captured.props!.className).toBe('my-field');
    });
});
