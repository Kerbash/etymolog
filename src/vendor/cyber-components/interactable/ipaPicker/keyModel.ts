/**
 * Turn an {@link IpaSymbol} (or a raw inserted string) into the small view model
 * a key button needs: what to SHOW, what to INSERT (honouring the tie-bar
 * preference for affricates), the name for the aria-label and description strip,
 * and whether the symbol is a combining mark (so the strip previews it on the
 * cluster before the caret instead of just naming it).
 *
 * @module cyber-components/interactable/ipaPicker/keyModel
 */

import { IPA_SYMBOL_BY_IPA, isCombiningCodePoint, type IpaSymbol } from './data/ipaSymbols';
import { applyTiePreference, TIE_BAR_ABOVE, TIE_BAR_BELOW } from './textEdits';

export interface KeyModel {
    /** Canonical, tie-independent key used for chart membership + data-ipa. */
    ipa: string;
    /** What the key shows (dotted-circle for marks, tie preference for affricates). */
    display: string;
    /** What is inserted into the field (tie preference applied). */
    inserted: string;
    /** Human name for aria-label and the description strip. */
    name: string;
    soundsLike?: string;
    examples?: string[];
    /** True when the symbol is a single combining mark (strip previews it). */
    isMark: boolean;
}

/** True if `s` is exactly one combining code point. */
export function isLoneCombiningMark(s: string): boolean {
    const cps = Array.from(s);
    if (cps.length !== 1) return false;
    const cp = cps[0].codePointAt(0);
    return cp !== undefined && isCombiningCodePoint(cp);
}

function isTieable(ipa: string): boolean {
    return ipa.includes(TIE_BAR_ABOVE) || ipa.includes(TIE_BAR_BELOW);
}

/** Build the view model for an indexed symbol. */
export function modelForSymbol(sym: IpaSymbol, tie: boolean): KeyModel {
    const mark = sym.kind === 'diacritic' || isLoneCombiningMark(sym.ipa);
    if (isTieable(sym.ipa)) {
        const t = applyTiePreference(sym.ipa, tie);
        return { ipa: sym.ipa, display: t, inserted: t, name: sym.name, soundsLike: sym.soundsLike, examples: sym.examples, isMark: false };
    }
    return {
        ipa: sym.ipa,
        display: sym.display ?? sym.ipa,
        inserted: sym.ipa,
        name: sym.name,
        soundsLike: sym.soundsLike,
        examples: sym.examples,
        isMark: mark,
    };
}

/**
 * Build the view model for a raw inserted string (a custom-chart symbol, a
 * recent, an inventory entry). Looks the string up in the index for a name /
 * hint; falls back to the string itself when it is not a known IPA symbol.
 */
export function modelForRaw(raw: string, tie: boolean): KeyModel {
    const known = IPA_SYMBOL_BY_IPA.get(raw);
    if (known) return modelForSymbol(known, tie);
    const mark = isLoneCombiningMark(raw);
    return {
        ipa: raw,
        display: mark ? `◌${raw}` : raw,
        inserted: raw,
        name: raw,
        isMark: mark,
    };
}
