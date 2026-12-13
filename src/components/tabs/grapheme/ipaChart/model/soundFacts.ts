/**
 * Plain-English text builders for one IPA symbol — the words the details panel,
 * the hover strip and the key captions read from.
 *
 * Pure functions of `IPA_SYMBOL_BY_IPA` and the picker's own friendly
 * translation defaults (so the wording never drifts from the picker's). Nothing
 * here touches React, the db or the DOM.
 *
 * @module ipaChart/model/soundFacts
 */

import {
    IPA_SYMBOL_BY_IPA,
    defaultTranslationMap,
    PLACE_SUB_KEY,
    MANNER_SUB_KEY,
    HEIGHT_SUB_KEY,
    BACKNESS_SUB_KEY,
} from '@vendor/cyber-components/interactable/ipaPicker';

import { describePhoneme, describePhonemeLabel } from '../../../../../generator';

/** Capitalise the first letter only; leave the rest untouched. */
function sentenceCase(text: string): string {
    if (!text) return text;
    return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Look a friendly sub-word up out of the picker's translation defaults. */
function subWord(
    map: Record<string, keyof typeof defaultTranslationMap>,
    key: string | undefined,
): string | undefined {
    if (!key) return undefined;
    const token = map[key];
    return token ? defaultTranslationMap[token] : undefined;
}

/**
 * A friendly, human title for a sound — the heading of the details panel.
 *
 *   `ʃ`   → `“sh” as in ship`          (from the `soundsLike` hint)
 *   `ɡ`   → `“g” as in go`
 *   a symbol with a name but no hint → the name, sentence-cased
 *   a sound the chart does not know  → its technical label, sentence-cased,
 *                                      or `A sound of your own` when even that
 *                                      cannot classify it.
 */
export function friendlyTitle(ipa: string): string {
    const symbol = IPA_SYMBOL_BY_IPA.get(ipa);
    const hint = symbol?.soundsLike;
    if (hint) {
        const marker = hint.indexOf(' in ');
        if (marker !== -1) {
            // Only a short SPELLING reads well quoted ("sh" as in ship, "the tt"
            // → "tt"). A phrase before " in " ("the catch in uh-oh", "German ch
            // in 'ich'") is already a sentence — quoting it reads wrong.
            const spelling = hint.slice(0, marker).trim().replace(/^the\s+/i, '');
            const example = hint.slice(marker + ' in '.length).trim();
            if (example && /^[a-z']{1,4}$/i.test(spelling)) return `“${spelling}” as in ${example}`;
        }
        return sentenceCase(hint);
    }
    if (symbol) return sentenceCase(symbol.name);

    const label = describePhonemeLabel(ipa);
    if (label === 'unrecognised sound') return 'A sound of your own';
    return sentenceCase(label);
}

/**
 * The technical name of a sound — `voiceless postalveolar fricative`. The chart
 * name when there is one, otherwise the generator's own label (which handles
 * `pʰ`, `tʃ`, … and falls back to `unrecognised sound`).
 */
export function technicalName(ipa: string): string {
    return IPA_SYMBOL_BY_IPA.get(ipa)?.name ?? describePhonemeLabel(ipa);
}

/**
 * A one-line plain explanation built from the chart coordinates, joined with
 * ` · ` and sentence-cased:
 *
 *   `ʃ` → `Behind ridge · a hiss · no voice`
 *   `i` → `Mouth almost closed · tongue forward · lips relaxed`
 *
 * Returns `null` for anything that is not a plain pulmonic consonant or a vowel
 * (affricates, clicks, marks, multi-sound keys), where a place/manner line would
 * be misleading.
 */
export function plainExplanation(ipa: string): string | null {
    const symbol = IPA_SYMBOL_BY_IPA.get(ipa);
    if (!symbol) return null;

    let parts: (string | undefined)[];
    if (symbol.kind === 'consonant') {
        parts = [
            subWord(PLACE_SUB_KEY, symbol.place),
            subWord(MANNER_SUB_KEY, symbol.manner),
            symbol.voiced ? defaultTranslationMap.voicedWord : defaultTranslationMap.voicelessWord,
        ];
    } else if (symbol.kind === 'vowel') {
        parts = [
            subWord(HEIGHT_SUB_KEY, symbol.height),
            subWord(BACKNESS_SUB_KEY, symbol.backness),
            symbol.rounded ? 'lips rounded' : 'lips relaxed',
        ];
    } else {
        return null;
    }

    const line = parts.filter((part): part is string => Boolean(part)).join(' · ');
    return line ? sentenceCase(line) : null;
}

/**
 * Which "Your letters" group a raw phoneme key belongs in. The chart index kind
 * decides first (so `ɚ` lands in Vowels and an affricate in Consonants); for a
 * key the chart does not index (a mark-bearing `pʰ`, an alternative spelling
 * `tʃ`) the generator's classifier decides; anything that is neither (a
 * multi-sound key like `ka`, a cluster, an unknown) is "other".
 */
export function classifyForLetters(ipa: string): 'consonant' | 'vowel' | 'other' {
    const symbol = IPA_SYMBOL_BY_IPA.get(ipa);
    if (symbol) {
        switch (symbol.kind) {
            case 'consonant':
            case 'affricate':
            case 'ejective':
            case 'implosive':
            case 'click':
            case 'other-consonant':
                return 'consonant';
            case 'vowel':
            case 'other-vowel':
                return 'vowel';
            default:
                break;
        }
    }
    const kind = describePhoneme(ipa)?.kind;
    if (kind === 'consonant') return 'consonant';
    if (kind === 'vowel') return 'vowel';
    return 'other';
}
