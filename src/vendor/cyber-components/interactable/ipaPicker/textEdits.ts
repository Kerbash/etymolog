/**
 * Pure, code-point-safe text edits for the IPA picker.
 *
 * Operates over a {@link TextState} of UTF-16 indices (what the DOM's
 * `selectionStart` / `selectionEnd` give you) and returns a new state. Never
 * uses `.split('')`: it walks by code point so surrogate pairs and combining
 * marks are handled correctly. A combining mark can be deleted on its own
 * (removing a stray mark without its base), and the tie bar (U+0361) is placed
 * BETWEEN two base clusters, exactly where t͡ʃ needs it.
 *
 * @module cyber-components/interactable/ipaPicker/textEdits
 */

import { isCombiningCodePoint } from './data/ipaSymbols';

/** The combining tie bars (above / below) used for affricates & co-articulation. */
export const TIE_BAR_ABOVE = '͡';
export const TIE_BAR_BELOW = '͜';

/** A text field's value and selection, in UTF-16 indices (DOM semantics). */
export interface TextState {
    value: string;
    start: number;
    end: number;
}

export interface TieResult {
    state: TextState;
    ok: boolean;
    reason?: 'need-two-sounds';
}

/** True if the code point is a combining mark (delegates to the symbol index). */
export function isCombiningMark(cp: number): boolean {
    return isCombiningCodePoint(cp);
}

/**
 * UTF-16 length of the code point ending just before `idx` (1, 2 for a surrogate
 * pair, or 0 at the start of the string).
 */
function prevCodePointLength(value: string, idx: number): number {
    if (idx <= 0) return 0;
    const low = value.charCodeAt(idx - 1);
    if (low >= 0xdc00 && low <= 0xdfff && idx >= 2) {
        const high = value.charCodeAt(idx - 2);
        if (high >= 0xd800 && high <= 0xdbff) return 2;
    }
    return 1;
}

/** The code point ending just before `idx`, or undefined at the start. */
function prevCodePoint(value: string, idx: number): number | undefined {
    const len = prevCodePointLength(value, idx);
    if (len === 0) return undefined;
    return value.codePointAt(idx - len);
}

/**
 * Spacing modifier letters that FOLLOW and belong to the sound before them:
 * aspiration ʰ, labialisation ʷ, palatalisation ʲ, length ː ˑ, ejective ʼ,
 * rhoticity ˞, superscript letters (ⁿ ˡ ᵊ …). They are separate code points
 * (not combining marks) but part of the previous sound, so `aː` + `t` is two
 * sounds, not three. Stress ˈ ˌ are spacing modifiers too but PRECEDE a
 * syllable, so they are boundaries, not attachments.
 */
function isAttachingModifier(cp: number): boolean {
    if (cp === 0x02c8 || cp === 0x02cc) return false; // ˈ ˌ
    return (cp >= 0x02b0 && cp <= 0x02ff)
        || (cp >= 0x1d2c && cp <= 0x1d6a)
        || (cp >= 0x1d9b && cp <= 0x1dbf)
        || cp === 0x2071 || cp === 0x207f;
}

/**
 * Code points that separate sounds rather than being one: whitespace, stress,
 * syllable / foot / intonation boundaries, linking. A tie can never cross one,
 * and a mark preview never treats one as its base.
 */
function isBoundary(cp: number): boolean {
    return /\s/u.test(String.fromCodePoint(cp))
        || cp === 0x02c8 || cp === 0x02cc // ˈ ˌ
        || cp === 0x2e // .
        || cp === 0x7c || cp === 0x2016 // | ‖
        || cp === 0x203f; // ‿
}

/** Walk back from `idx` over combining marks and attaching modifiers. */
function skipAttachments(value: string, idx: number): number {
    let i = idx;
    for (;;) {
        const cp = prevCodePoint(value, i);
        if (cp === undefined || !(isCombiningMark(cp) || isAttachingModifier(cp))) return i;
        i -= prevCodePointLength(value, i);
    }
}

function collapsed(state: TextState, caret: number): TextState {
    return { value: state.value, start: caret, end: caret };
}

/** Replace the current selection (or insert at the caret) with `text`. */
export function insertText(state: TextState, text: string): TextState {
    const { value, start, end } = state;
    const next = value.slice(0, start) + text + value.slice(end);
    const caret = start + text.length;
    return { value: next, start: caret, end: caret };
}

/**
 * Delete backward: a non-empty selection is removed; otherwise the previous
 * single code point is removed (so a stray combining mark comes off alone,
 * leaving its base). A no-op at position 0 with no selection.
 */
export function deleteBackward(state: TextState): TextState {
    const { value, start, end } = state;
    if (start !== end) {
        const lo = Math.min(start, end);
        const hi = Math.max(start, end);
        return { value: value.slice(0, lo) + value.slice(hi), start: lo, end: lo };
    }
    if (start === 0) return state;
    const len = prevCodePointLength(value, start);
    const next = value.slice(0, start - len) + value.slice(start);
    return collapsed({ value: next, start, end }, start - len);
}

/**
 * The cluster (one base + its following combining marks and attaching
 * modifiers such as ʰ ː) immediately before the caret, or '' if there is no
 * base there (empty, only stray marks, or a boundary such as a space or ˈ).
 */
export function clusterBeforeCaret(state: TextState): string {
    const { value, start } = state;
    const i = skipAttachments(value, start);
    const baseCp = prevCodePoint(value, i);
    if (baseCp === undefined || isBoundary(baseCp)) return '';
    return value.slice(i - prevCodePointLength(value, i), start);
}

/**
 * Find the start index of the base cluster ending just before `idx` (walking
 * back over combining marks / attaching modifiers, then one base). Returns
 * `idx` unchanged if there is no base or the "base" is a boundary.
 */
function baseClusterStart(value: string, idx: number): number {
    const i = skipAttachments(value, idx);
    const baseCp = prevCodePoint(value, i);
    if (baseCp === undefined || isBoundary(baseCp)) return idx; // no sound here
    return i - prevCodePointLength(value, i);
}

/**
 * Insert a tie bar between the last two base clusters before the caret
 * (producing t͡ʃ from t, ʃ). If fewer than two bases precede the caret it is a
 * no-op with `ok: false, reason: 'need-two-sounds'`. If a tie already sits
 * between them it is a no-op with `ok: true`.
 */
export function tieLastTwo(state: TextState): TieResult {
    const { value, start } = state;
    // base2 = the cluster ending at the caret. Its start < start iff a base exists.
    const base2Start = baseClusterStart(value, start);
    if (base2Start >= start) return { state, ok: false, reason: 'need-two-sounds' };

    // base1 = the cluster ending where base2 begins.
    const base1Start = baseClusterStart(value, base2Start);
    if (base1Start >= base2Start) return { state, ok: false, reason: 'need-two-sounds' };

    // Already tied? (the code point right before base2 is a tie bar)
    const before = prevCodePoint(value, base2Start);
    if (before === TIE_BAR_ABOVE.codePointAt(0) || before === TIE_BAR_BELOW.codePointAt(0)) {
        return { state, ok: true };
    }

    const next = value.slice(0, base2Start) + TIE_BAR_ABOVE + value.slice(base2Start);
    // The tie sits before the caret, so the caret shifts right by one.
    return { state: { value: next, start: start + 1, end: state.end + 1 }, ok: true };
}

/**
 * Normalise an affricate / tied cluster to the viewer's tie preference. With
 * `withTie` false the tie bars (U+0361 / U+035C) are stripped (t͡ʃ → tʃ); with
 * `withTie` true the string is returned unchanged.
 */
export function applyTiePreference(ipa: string, withTie: boolean): string {
    if (withTie) return ipa;
    return Array.from(ipa)
        .filter((ch) => ch !== TIE_BAR_ABOVE && ch !== TIE_BAR_BELOW)
        .join('');
}
