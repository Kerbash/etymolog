/**
 * The ~38 sounds an English speaker already knows how to make, as two curated
 * lists (consonants, vowels) plus the helper that turns a `soundsLike` hint into
 * the single example word shown under each key.
 *
 * Every symbol here exists in `IPA_SYMBOL_BY_IPA` and carries a `soundsLike`
 * hint (a test proves both), so the "English sounds" tab can always show an
 * "as in …" example.
 *
 * @module ipaChart/model/englishSounds
 */

export const ENGLISH_CONSONANTS = [
    'p', 'b', 't', 'd', 'k', 'g', 'm', 'n', 'ŋ', 'f', 'v', 'θ', 'ð', 's', 'z',
    'ʃ', 'ʒ', 'h', 't͡ʃ', 'd͡ʒ', 'l', 'ɹ', 'j', 'w',
] as const;

export const ENGLISH_VOWELS = [
    'i', 'ɪ', 'e', 'ɛ', 'æ', 'ɑ', 'ɒ', 'ɔ', 'o', 'ʊ', 'u', 'ʌ', 'ə', 'ɚ',
] as const;

/**
 * The example word out of a `soundsLike` hint — the bit after " in ".
 *
 *   `'sh in ship'`                  → `'ship'`
 *   `"the tt in American 'butter'"` → `'butter'`   (the quoted word wins)
 *   `'g in go'`                     → `'go'`
 *   a hint with no " in "           → `undefined`
 *
 * When the remainder names a language plus a quoted word ("American 'butter'")
 * the quoted word is the example; otherwise the last word of the remainder is,
 * stripped of surrounding punctuation.
 */
export function exampleWordOf(soundsLike: string | undefined): string | undefined {
    if (!soundsLike) return undefined;
    const marker = soundsLike.indexOf(' in ');
    if (marker === -1) return undefined;
    const rest = soundsLike.slice(marker + ' in '.length).trim();
    if (!rest) return undefined;

    const quoted = rest.match(/['"]([^'"]+)['"]/);
    if (quoted) return quoted[1];

    const lastWord = rest.split(/\s+/).pop() ?? rest;
    return lastWord.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '') || undefined;
}
