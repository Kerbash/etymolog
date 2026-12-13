/**
 * @fileoverview `parseNumberInput` — the ONE strict check for a typed number (todo 2743).
 *
 * PURE. Used by `ValidatedNumberInput` for its inline message AND by every submit handler for the value it sends, so the
 * screen and the request can never disagree. The text is checked, never coerced: `Number("")` is 0, `Number("1e3")` is 1000 and
 * `Number("0x10")` is 16, which is exactly how a raw `type="number"` field corrupts a value. Accepted: plain digits (with
 * one `.` and digits after it when `integer` is false), surrounding spaces, leading zeros, and a leading `-` only when
 * `min` is below zero. Rejected: blank, `e`, `+5`, `1,5`, `.5`, `5.`, `0x10`, `Infinity`, anything out of range or beyond
 * the safe-integer range.
 */

export interface NumberInputRules {
    readonly min: number;
    readonly max: number;
    /** Whole numbers only (default true). false allows one decimal point. */
    readonly integer?: boolean;
}

export type NumberInputResult =
    | { readonly ok: true; readonly value: number }
    | { readonly ok: false; readonly message: string };

/** The wording; override it through a component's `translationMap`. */
export interface NumberInputMessages {
    /** Blank: "Enter a whole number from 1 to 100." */
    empty: (rules: Required<NumberInputRules>) => string;
    /** Out of range (or beyond the safe-integer range): "Enter a whole number from 1 to 100." */
    range: (rules: Required<NumberInputRules>) => string;
    /** Not a number at all (letters, "e", signs, commas): "Digits only: enter ...". */
    notANumber: (rules: Required<NumberInputRules>) => string;
}

export const defaultNumberInputMessages: NumberInputMessages = {
    empty: ({ min, max, integer }) => `Enter ${integer ? 'a whole number' : 'a number'} from ${min} to ${max}.`,
    range: ({ min, max, integer }) => `Enter ${integer ? 'a whole number' : 'a number'} from ${min} to ${max}.`,
    notANumber: ({ min, max, integer }) =>
        `Digits only: enter ${integer ? 'a whole number' : 'a number'} from ${min} to ${max}.`,
};

export function parseNumberInput(
    text: string,
    rules: NumberInputRules,
    messages: NumberInputMessages = defaultNumberInputMessages,
): NumberInputResult {
    const full: Required<NumberInputRules> = { min: rules.min, max: rules.max, integer: rules.integer ?? true };
    const trimmed = text.trim();
    if (trimmed.length === 0) return { ok: false, message: messages.empty(full) };

    const sign = full.min < 0 ? '-?' : '';
    const pattern = full.integer ? new RegExp(`^${sign}\\d+$`, 'u') : new RegExp(`^${sign}\\d+(\\.\\d+)?$`, 'u');
    if (!pattern.test(trimmed)) return { ok: false, message: messages.notANumber(full) };

    const value = Number(trimmed);
    if (!Number.isFinite(value) || (full.integer && !Number.isSafeInteger(value))) {
        return { ok: false, message: messages.range(full) };
    }
    if (value < full.min || value > full.max) return { ok: false, message: messages.range(full) };
    return { ok: true, value };
}
