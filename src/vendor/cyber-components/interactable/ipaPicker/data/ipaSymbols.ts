/**
 * Unified IPA symbol index for the IPA picker.
 *
 * ONE flat, searchable list of every symbol the picker can insert, with the
 * metadata the UI needs: the exact string to insert (`ipa`), what the key shows
 * (`display` — e.g. a diacritic on a dotted circle ◌̃), a lower-case name, the
 * kind, chart coordinates where applicable, friendly sound-alike hints, aliases
 * (lay spellings / nicknames), and case-sensitive X-SAMPA codes.
 *
 * The consonant / vowel / affricate / click / implosive entries are BUILT from
 * `ipaChart.ts` at module load so there is never a second copy of the chart.
 * Everything else (diacritics, suprasegmentals, tones, ejectives, other
 * consonants) is curated here, plus the enrichment maps (X-SAMPA, sound-alikes,
 * aliases) that are keyed by the inserted string.
 *
 * @module cyber-components/interactable/ipaPicker/data/ipaSymbols
 */

import { IPA_CHARACTERS } from '../../customKeyboard/ipaCharacters';
import {
    IPA_CONSONANT_CHART,
    IPA_VOWEL_CHART,
    IPA_AFFRICATES,
    IPA_CLICKS,
    IPA_IMPLOSIVES,
    MANNERS_OF_ARTICULATION,
    PLACES_OF_ARTICULATION,
    type PlaceOfArticulation,
    type MannerOfArticulation,
    type VowelHeight,
    type VowelBackness,
} from './ipaChart';

// =============================================================================
// TYPES
// =============================================================================

export type IpaSymbolKind =
    | 'consonant'
    | 'vowel'
    | 'affricate'
    | 'ejective'
    | 'implosive'
    | 'click'
    | 'other-consonant'
    | 'other-vowel'
    | 'diacritic'
    | 'suprasegmental'
    | 'tone'
    | 'tie';

export interface IpaSymbol {
    /** Exactly what is inserted into the field. */
    ipa: string;
    /** What the key shows if different from `ipa` (e.g. '◌' + a combining mark). */
    display?: string;
    /** Lower-case human name, e.g. "voiceless postalveolar fricative". */
    name: string;
    kind: IpaSymbolKind;
    // chart coordinates (consonants)
    place?: PlaceOfArticulation;
    manner?: MannerOfArticulation;
    voiced?: boolean;
    // chart coordinates (vowels)
    height?: VowelHeight;
    backness?: VowelBackness;
    rounded?: boolean;
    /** Sub-group key within the Marks / More panels. */
    group?: string;
    /** Example words, joined from `IPA_CHARACTERS` metadata when present. */
    examples?: string[];
    /** Friendly sound-alike hint, e.g. "sh in ship". */
    soundsLike?: string;
    /** Case-sensitive X-SAMPA codes (`S`=ʃ, `s`=s). */
    xsampa?: string[];
    /** Lay spellings / nicknames: "sh", "schwa", "rolled r". */
    aliases?: string[];
}

// =============================================================================
// DISPLAY HELPERS — dotted circle for combining marks
// =============================================================================

/** U+25CC DOTTED CIRCLE — the carrier a combining mark is shown on. */
export const DOTTED_CIRCLE = '◌';

const COMBINING_RANGES: ReadonlyArray<readonly [number, number]> = [
    [0x0300, 0x036f],
    [0x1ab0, 0x1aff],
    [0x1dc0, 0x1dff],
    [0x20d0, 0x20ff],
    [0xfe20, 0xfe2f],
];

/** True if the code point is a combining mark (the ranges the picker cares about). */
export function isCombiningCodePoint(cp: number): boolean {
    return COMBINING_RANGES.some(([lo, hi]) => cp >= lo && cp <= hi);
}

/** True if `s` is a single code point that is a combining mark. */
function isLoneCombiningMark(s: string): boolean {
    const cps = Array.from(s);
    if (cps.length !== 1) return false;
    const cp = cps[0].codePointAt(0);
    return cp !== undefined && isCombiningCodePoint(cp);
}

// =============================================================================
// ENRICHMENT MAPS (keyed by the inserted string)
// =============================================================================

/**
 * Standard X-SAMPA, keyed by IPA. Case-sensitive. Every chart consonant and
 * vowel plus the common marks is covered (the labiodental flap ⱱ is deliberately
 * omitted — it has no agreed X-SAMPA code). Extras (other consonants, the common
 * affricates/clicks/implosives/ejectives) are included where the code is
 * unambiguous. No two IPA symbols share a code (asserted in the tests).
 */
const XSAMPA: Readonly<Record<string, string>> = {
    // ---- pulmonic consonants ----
    p: 'p', b: 'b', t: 't', d: 'd', 'ʈ': 't`', 'ɖ': 'd`', c: 'c', 'ɟ': 'J\\',
    k: 'k', g: 'g', q: 'q', 'ɢ': 'G\\', 'ʔ': '?',
    m: 'm', 'ɱ': 'F', n: 'n', 'ɳ': 'n`', 'ɲ': 'J', 'ŋ': 'N', 'ɴ': 'N\\',
    'ʙ': 'B\\', r: 'r', 'ʀ': 'R\\',
    'ɾ': '4', 'ɽ': 'r`',
    'ɸ': 'p\\', 'β': 'B', f: 'f', v: 'v', 'θ': 'T', 'ð': 'D', s: 's', z: 'z',
    'ʃ': 'S', 'ʒ': 'Z', 'ʂ': 's`', 'ʐ': 'z`', 'ç': 'C', 'ʝ': 'j\\', x: 'x',
    'ɣ': 'G', 'χ': 'X', 'ʁ': 'R', 'ħ': 'X\\', 'ʕ': '?\\', h: 'h', 'ɦ': 'h\\',
    'ɬ': 'K', 'ɮ': 'K\\',
    'ʋ': 'v\\', 'ɹ': 'r\\', 'ɻ': 'r\\`', j: 'j', 'ɰ': 'M\\',
    l: 'l', 'ɭ': 'l`', 'ʎ': 'L', 'ʟ': 'L\\',
    // ---- vowels ----
    i: 'i', y: 'y', 'ɨ': '1', 'ʉ': '}', 'ɯ': 'M', u: 'u',
    'ɪ': 'I', 'ʏ': 'Y', 'ʊ': 'U',
    e: 'e', 'ø': '2', 'ɘ': '@\\', 'ɵ': '8', 'ɤ': '7', o: 'o',
    'ə': '@',
    'ɛ': 'E', 'œ': '9', 'ɜ': '3', 'ɞ': '3\\', 'ʌ': 'V', 'ɔ': 'O',
    'æ': '{', 'ɐ': '6',
    a: 'a', 'ɶ': '&', 'ɑ': 'A', 'ɒ': 'Q',
    // ---- common marks ----
    'ː': ':', 'ʰ': '_h', '̃': '~', '̩': '=', 'ˈ': '"', 'ˌ': '%',
    // ---- other consonants ----
    w: 'w', 'ʍ': 'W', 'ɥ': 'H', 'ɕ': 's\\', 'ʑ': 'z\\', 'ɧ': 'x\\',
    'ɺ': 'l\\', 'ʜ': 'H\\', 'ʢ': '<\\', 'ʡ': '>\\', 'ɫ': '5',
    // ---- other (r-coloured) vowels ----
    'ɚ': '@`', 'ɝ': '3`',
    // ---- affricates (unambiguous multi-char codes) ----
    't͡s': 'ts', 'd͡z': 'dz', 't͡ʃ': 'tS', 'd͡ʒ': 'dZ',
    't͡ɕ': 'ts\\', 'd͡ʑ': 'dz\\', 't͡ɬ': 'tK',
    // ---- clicks ----
    'ʘ': 'O\\', 'ǀ': '|\\', 'ǃ': '!\\', 'ǂ': '=\\', 'ǁ': '|\\|\\',
    // ---- implosives ----
    'ɓ': 'b_<', 'ɗ': 'd_<', 'ʄ': 'J\\_<', 'ɠ': 'g_<', 'ʛ': 'G\\_<',
    // ---- ejectives ----
    'ʼ': '_>', 'pʼ': 'p_>', 'tʼ': 't_>', 'kʼ': 'k_>', 'qʼ': 'q_>',
    'sʼ': 's_>', 't͡sʼ': 'ts_>', 't͡ʃʼ': 'tS_>',
};

/** Short, friendly sound-alike hints for the sounds a hobbyist meets most. */
const SOUNDS_LIKE: Readonly<Record<string, string>> = {
    p: 'p in spin', b: 'b in bat', t: 't in stop', d: 'd in dog',
    k: 'k in skill', g: 'g in go', 'ʔ': 'the catch in uh-oh',
    m: 'm in man', n: 'n in no', 'ŋ': 'ng in sing',
    'ɲ': 'ny in canyon (Spanish ñ)',
    f: 'f in fan', v: 'v in van', 'θ': 'th in think', 'ð': 'th in this',
    s: 's in see', z: 'z in zoo', 'ʃ': 'sh in ship', 'ʒ': 's in measure',
    'ç': "German ch in 'ich'", x: "German ch in 'Bach'",
    'ɣ': "soft g, Spanish g in 'lago'", 'χ': 'French/German harsh ch',
    'ʁ': "French r in 'rouge'", h: 'h in hat',
    'ɬ': "Welsh ll in 'llan'",
    l: 'l in let', 'ɹ': 'r in red (English)',
    r: "rolled r (Spanish 'perro')", 'ɾ': "the tt in American 'butter'",
    j: 'y in yes', w: 'w in wet', 'ʍ': "wh in 'which' (older English)",
    'β': 'Spanish b between vowels', 'ɸ': 'a blown-out f',
    'ɕ': "Mandarin x in 'xi'",
    't͡ʃ': 'ch in church', 'd͡ʒ': 'j in judge',
    't͡s': 'ts in cats', 'd͡z': "ds in 'adze'",
    i: 'ee in see', 'ɪ': 'i in sit', e: "Spanish e in 'mesa'",
    'ɛ': 'e in bed', 'æ': 'a in cat', a: "a in Spanish 'padre'",
    'ɑ': 'a in father', 'ɒ': "o in British 'lot'", 'ɔ': 'aw in thought',
    o: "Spanish o in 'no'", u: 'oo in boot', 'ʊ': 'oo in foot',
    'ʌ': 'u in cup', 'ə': "a in 'about' (schwa)",
    y: "French u in 'tu'", 'ø': "French eu in 'peu'", 'ɯ': 'an unrounded oo',
    'ɫ': "l at the end of 'feel'", 'ɚ': "er in American 'butter'", 'ɝ': "ur in American 'bird'",
};

/** Lay spellings / nicknames. Not required to be unique across symbols. */
const ALIASES: Readonly<Record<string, string[]>> = {
    'ŋ': ['ng'], 'ɲ': ['ny'], 'ʃ': ['sh'], 'ʒ': ['zh'],
    'θ': ['th'], 'ð': ['dh'], x: ['kh'], 'ɣ': ['gh'],
    'ə': ['schwa'], 'ʔ': ['glottal stop'],
    r: ['rolled r', 'trilled r'], 'ɾ': ['tapped r', 'flapped r'],
    'ː': ['long'], 'ˈ': ['stress', 'primary stress'],
    'ʰ': ['aspirated'], '̃': ['nasal', 'nasalized', 'nasalised'],
    'ɹ': ['english r'], j: ['y sound'],
    't͡ʃ': ['ch'], 'd͡ʒ': ['j sound', 'dj'],
    't͡s': ['ts'], 'd͡z': ['dz'],
};

/** Example words, keyed by inserted string, from `IPA_CHARACTERS` metadata. */
const EXAMPLES: Record<string, string[]> = {};
for (const ch of IPA_CHARACTERS) {
    const ex = ch.metadata?.examples;
    if (ex && ex.length && !EXAMPLES[ch.label]) EXAMPLES[ch.label] = ex;
}

// =============================================================================
// GROUP ORDERINGS
// =============================================================================

export interface IpaGroup {
    key: string;
    label: string;
}

/** Diacritic sub-groups for the Marks panel, in display order. */
export const MARK_GROUPS: readonly IpaGroup[] = [
    { key: 'phonation', label: 'Voicing & phonation' },
    { key: 'articulation', label: 'Place & articulation' },
    { key: 'release', label: 'Release' },
    { key: 'coarticulation', label: 'Co-articulation' },
    { key: 'syllabicity', label: 'Syllabicity' },
    { key: 'other', label: 'Nasal & other' },
];

/** Non-pulmonic / extra consonant sub-groups for the More panel, in order. */
export const MORE_GROUPS: readonly IpaGroup[] = [
    { key: 'affricate', label: 'Affricates' },
    { key: 'ejective', label: 'Ejectives' },
    { key: 'implosive', label: 'Implosives' },
    { key: 'click', label: 'Clicks' },
    { key: 'other-consonant', label: 'Other consonants' },
    { key: 'other-vowel', label: 'Other vowels' },
];

/** The handful of marks surfaced as a quick row above each chart. */
export const COMMON_MARKS: readonly string[] = ['ː', 'ʰ', '̃', '̩', 'ˈ', 'ˌ'];

// =============================================================================
// BUILD THE INDEX
// =============================================================================

const MANNER_NAMES: Record<MannerOfArticulation, string> = {
    plosive: 'plosive',
    nasal: 'nasal',
    trill: 'trill',
    tap: 'tap',
    fricative: 'fricative',
    lateral_fricative: 'lateral fricative',
    approximant: 'approximant',
    lateral_approximant: 'lateral approximant',
};

/** Attach the enrichment fields (examples, sound-alike, X-SAMPA, aliases). */
function enrich(sym: IpaSymbol): IpaSymbol {
    const examples = EXAMPLES[sym.ipa];
    if (examples) sym.examples = examples;
    const soundsLike = SOUNDS_LIKE[sym.ipa];
    if (soundsLike) sym.soundsLike = soundsLike;
    const xsampa = XSAMPA[sym.ipa];
    if (xsampa) sym.xsampa = [xsampa];
    const aliases = ALIASES[sym.ipa];
    if (aliases) sym.aliases = aliases;
    // Dotted-circle display for diacritics and any lone combining mark.
    if (!sym.display && (sym.kind === 'diacritic' || isLoneCombiningMark(sym.ipa))) {
        sym.display = DOTTED_CIRCLE + sym.ipa;
    }
    return sym;
}

const symbols: IpaSymbol[] = [];

// ---- 1. pulmonic consonants (chart order: manner → place) ----
for (const manner of MANNERS_OF_ARTICULATION) {
    const m = manner.key as MannerOfArticulation;
    for (const place of PLACES_OF_ARTICULATION) {
        const p = place.key as PlaceOfArticulation;
        const cell = IPA_CONSONANT_CHART[m][p];
        if (cell.voiceless) {
            symbols.push(enrich({
                ipa: cell.voiceless,
                name: `voiceless ${p} ${MANNER_NAMES[m]}`,
                kind: 'consonant',
                place: p,
                manner: m,
                voiced: false,
            }));
        }
        if (cell.voiced) {
            symbols.push(enrich({
                ipa: cell.voiced,
                name: `voiced ${p} ${MANNER_NAMES[m]}`,
                kind: 'consonant',
                place: p,
                manner: m,
                voiced: true,
            }));
        }
    }
}

// ---- 2. vowels (chart order) ----
for (const v of IPA_VOWEL_CHART) {
    symbols.push(enrich({
        ipa: v.ipa,
        name: v.name.toLowerCase(),
        kind: 'vowel',
        height: v.height,
        backness: v.backness,
        rounded: v.rounded,
    }));
}

// ---- 3. affricates (precomposed, from the chart's affricate table) ----
for (const a of IPA_AFFRICATES) {
    symbols.push(enrich({
        ipa: a.ipa,
        name: a.description.toLowerCase(),
        kind: 'affricate',
        voiced: !a.voiceless,
        group: 'affricate',
    }));
}

// ---- 4. ejectives (curated; includes the bare ʼ mark) ----
const EJECTIVES: ReadonlyArray<{ ipa: string; name: string }> = [
    { ipa: 'ʼ', name: 'ejective mark' },
    { ipa: 'pʼ', name: 'voiceless bilabial ejective' },
    { ipa: 'tʼ', name: 'voiceless alveolar ejective' },
    { ipa: 'kʼ', name: 'voiceless velar ejective' },
    { ipa: 'qʼ', name: 'voiceless uvular ejective' },
    { ipa: 'sʼ', name: 'alveolar ejective fricative' },
    { ipa: 't͡sʼ', name: 'alveolar ejective affricate' },
    { ipa: 't͡ʃʼ', name: 'postalveolar ejective affricate' },
];
for (const e of EJECTIVES) {
    symbols.push(enrich({ ipa: e.ipa, name: e.name, kind: 'ejective', group: 'ejective' }));
}

// ---- 5. implosives (from the chart's implosive table) ----
for (const im of IPA_IMPLOSIVES) {
    symbols.push(enrich({
        ipa: im.ipa,
        name: im.description.toLowerCase(),
        kind: 'implosive',
        group: 'implosive',
    }));
}

// ---- 6. clicks (from the chart's click table) ----
for (const cl of IPA_CLICKS) {
    symbols.push(enrich({
        ipa: cl.ipa,
        name: cl.description.toLowerCase(),
        kind: 'click',
        group: 'click',
    }));
}

// ---- 7. other consonants (not in the pulmonic grid; ⱱ lives in the chart) ----
const OTHER_CONSONANTS: ReadonlyArray<{ ipa: string; name: string }> = [
    { ipa: 'w', name: 'voiced labial-velar approximant' },
    { ipa: 'ʍ', name: 'voiceless labial-velar fricative' },
    { ipa: 'ɥ', name: 'voiced labial-palatal approximant' },
    { ipa: 'ɕ', name: 'voiceless alveolo-palatal fricative' },
    { ipa: 'ʑ', name: 'voiced alveolo-palatal fricative' },
    { ipa: 'ɧ', name: 'voiceless postalveolar-velar fricative' },
    { ipa: 'ɺ', name: 'voiced alveolar lateral flap' },
    { ipa: 'ʜ', name: 'voiceless epiglottal fricative' },
    { ipa: 'ʢ', name: 'voiced epiglottal fricative' },
    { ipa: 'ʡ', name: 'epiglottal plosive' },
    { ipa: 'ɫ', name: 'velarized alveolar lateral approximant (dark l)' },
    { ipa: 'ɹ̠', name: 'retracted alveolar approximant (English r)' },
];
for (const oc of OTHER_CONSONANTS) {
    symbols.push(enrich({ ipa: oc.ipa, name: oc.name, kind: 'other-consonant', group: 'other-consonant' }));
}

// ---- 7b. other (r-coloured) vowels (not in the cardinal trapezoid) ----
const OTHER_VOWELS: ReadonlyArray<{ ipa: string; name: string }> = [
    { ipa: 'ɚ', name: 'r-coloured schwa' },
    { ipa: 'ɝ', name: 'stressed r-coloured schwa' },
];
for (const ov of OTHER_VOWELS) {
    symbols.push(enrich({ ipa: ov.ipa, name: ov.name, kind: 'other-vowel', group: 'other-vowel' }));
}

// ---- 8. diacritics (31 combining/modifier marks, grouped) ----
const DIACRITICS: ReadonlyArray<{ ipa: string; name: string; group: string }> = [
    // phonation
    { ipa: '̥', name: 'voiceless', group: 'phonation' },
    { ipa: '̬', name: 'voiced', group: 'phonation' },
    { ipa: 'ʰ', name: 'aspirated', group: 'phonation' },
    { ipa: '̤', name: 'breathy voiced', group: 'phonation' },
    { ipa: '̰', name: 'creaky voiced', group: 'phonation' },
    // place / articulation
    { ipa: '̪', name: 'dental', group: 'articulation' },
    { ipa: '̺', name: 'apical', group: 'articulation' },
    { ipa: '̻', name: 'laminal', group: 'articulation' },
    { ipa: '̼', name: 'linguolabial', group: 'articulation' },
    { ipa: '̟', name: 'advanced', group: 'articulation' },
    { ipa: '̠', name: 'retracted', group: 'articulation' },
    { ipa: '̈', name: 'centralized', group: 'articulation' },
    { ipa: '̽', name: 'mid-centralized', group: 'articulation' },
    { ipa: '̝', name: 'raised', group: 'articulation' },
    { ipa: '̞', name: 'lowered', group: 'articulation' },
    { ipa: '̘', name: 'advanced tongue root', group: 'articulation' },
    { ipa: '̙', name: 'retracted tongue root', group: 'articulation' },
    { ipa: '̹', name: 'more rounded', group: 'articulation' },
    { ipa: '̜', name: 'less rounded', group: 'articulation' },
    // release
    { ipa: 'ⁿ', name: 'nasal release', group: 'release' },
    { ipa: 'ˡ', name: 'lateral release', group: 'release' },
    { ipa: '̚', name: 'no audible release', group: 'release' },
    // co-articulation (secondary articulation)
    { ipa: 'ʷ', name: 'labialized', group: 'coarticulation' },
    { ipa: 'ʲ', name: 'palatalized', group: 'coarticulation' },
    { ipa: 'ˠ', name: 'velarized', group: 'coarticulation' },
    { ipa: 'ˤ', name: 'pharyngealized', group: 'coarticulation' },
    { ipa: '̴', name: 'velarized or pharyngealized', group: 'coarticulation' },
    { ipa: '˞', name: 'rhoticity', group: 'coarticulation' },
    // syllabicity
    { ipa: '̩', name: 'syllabic', group: 'syllabicity' },
    { ipa: '̯', name: 'non-syllabic', group: 'syllabicity' },
    // nasal / other
    { ipa: '̃', name: 'nasalized', group: 'other' },
];
for (const d of DIACRITICS) {
    symbols.push(enrich({ ipa: d.ipa, name: d.name, kind: 'diacritic', group: d.group }));
}

// ---- 9. suprasegmentals ----
const SUPRASEGMENTALS: ReadonlyArray<{ ipa: string; name: string }> = [
    { ipa: 'ˈ', name: 'primary stress' },
    { ipa: 'ˌ', name: 'secondary stress' },
    { ipa: 'ː', name: 'long' },
    { ipa: 'ˑ', name: 'half-long' },
    { ipa: '̆', name: 'extra-short' },
    { ipa: '.', name: 'syllable break' },
    { ipa: '|', name: 'minor (foot) break' },
    { ipa: '‖', name: 'major (intonation) break' },
    { ipa: '‿', name: 'linking (no break)' },
];
for (const sg of SUPRASEGMENTALS) {
    symbols.push(enrich({ ipa: sg.ipa, name: sg.name, kind: 'suprasegmental', group: 'suprasegmental' }));
}

// ---- 10. tones (5 Chao letters + 7 tone diacritics + up/down step) ----
const TONES: ReadonlyArray<{ ipa: string; name: string }> = [
    { ipa: '˥', name: 'extra-high tone' },
    { ipa: '˦', name: 'high tone' },
    { ipa: '˧', name: 'mid tone' },
    { ipa: '˨', name: 'low tone' },
    { ipa: '˩', name: 'extra-low tone' },
    { ipa: '̋', name: 'extra-high tone (diacritic)' },
    { ipa: '́', name: 'high tone (diacritic)' },
    { ipa: '̄', name: 'mid tone (diacritic)' },
    { ipa: '̀', name: 'low tone (diacritic)' },
    { ipa: '̏', name: 'extra-low tone (diacritic)' },
    { ipa: '̌', name: 'rising tone (diacritic)' },
    { ipa: '̂', name: 'falling tone (diacritic)' },
    { ipa: 'ꜛ', name: 'upstep' },
    { ipa: 'ꜜ', name: 'downstep' },
];
for (const tn of TONES) {
    symbols.push(enrich({ ipa: tn.ipa, name: tn.name, kind: 'tone', group: 'tone' }));
}

// =============================================================================
// EXPORTS
// =============================================================================

export const IPA_SYMBOLS: readonly IpaSymbol[] = symbols;

const byIpa = new Map<string, IpaSymbol>();
for (const s of symbols) byIpa.set(s.ipa, s);
export const IPA_SYMBOL_BY_IPA: ReadonlyMap<string, IpaSymbol> = byIpa;
