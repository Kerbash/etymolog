/**
 * Public types and the default translation map for the {@link IpaPicker}.
 *
 * Kept in their own module so the component, its sub-components, its hooks and
 * its tests can all share one source of truth without import cycles.
 *
 * @module cyber-components/interactable/ipaPicker/types
 */

import type React from 'react';

// =============================================================================
// COMMANDS — what the picker asks the consumer to do to the text field
// =============================================================================

/**
 * A single edit the picker asks its consumer to apply. `fromKeyboard` is true
 * when the key was activated with Enter/Space (a click with `detail === 0`); the
 * consumer uses it to decide whether to steal focus back to the field (it must
 * NOT when the activation came from the keyboard, or roving-focus navigation
 * dies after the first insert).
 */
export type IpaPickerCommand =
    | { type: 'insert'; text: string; fromKeyboard: boolean }
    | { type: 'tie'; fromKeyboard: boolean }
    | { type: 'backspace'; fromKeyboard: boolean }
    | { type: 'space'; fromKeyboard: boolean };

// =============================================================================
// CHARTS — the consumer's custom charts ("Mine")
// =============================================================================

/**
 * A custom chart surfaced in the Mine section. `basic` is an editable flat set
 * of symbols; `grid` is a read-only syllabary whose every cell is
 * `rows[r] + columns[c]`.
 */
export type IpaPickerChart =
    | { id: string; name: string; type: 'basic'; symbols: string[] }
    | { id: string; name: string; type: 'grid'; rows: string[]; columns: string[] };

/** A `basic` chart (the only editable kind). */
export type IpaPickerBasicChart = Extract<IpaPickerChart, { type: 'basic' }>;

// =============================================================================
// SECTIONS & LAYOUT
// =============================================================================

/**
 * The fixed section order of the picker. Mine is first;
 * ABC — the plain Latin alphabet, lowercase and capitals — is last.
 */
export type IpaPickerSectionId = 'mine' | 'consonants' | 'vowels' | 'marks' | 'more' | 'latin';

export const IPA_PICKER_SECTIONS: readonly IpaPickerSectionId[] = [
    'mine',
    'consonants',
    'vowels',
    'marks',
    'more',
    'latin',
];

/**
 * `auto` picks wide / compact by the CONTAINER width (< 560px → compact). The
 * other two force a layout — used by consumers and by tests (jsdom / happy-dom
 * have no ResizeObserver, so `auto` falls back to wide there).
 */
export type IpaPickerLayout = 'auto' | 'wide' | 'compact';

/** The narrow-container threshold, in px, for `layout: 'auto'`. */
export const COMPACT_MAX_WIDTH = 560;

/** Whether friendly plain-word labels + hints are shown, or expert terms only. */
export type IpaPickerLabelMode = 'friendly' | 'expert';

// =============================================================================
// PARTS API
// =============================================================================

export type IpaPickerPartKey =
    | 'root'
    | 'header'
    | 'search'
    | 'tabs'
    | 'body'
    | 'strip'
    | 'keyRow';

/** Per-part prop overrides (merged via `mergeProps`: className concat, style merge, handlers chained). */
export type IpaPickerParts = Partial<Record<IpaPickerPartKey, Record<string, unknown>>>;

// =============================================================================
// TRANSLATION MAP
// =============================================================================

/**
 * Every user-facing string, with sensible English defaults. `%{…}` tokens are
 * filled by `translationMapHelper`. Place / manner HEADINGS come from the shared
 * chart data (`PLACES_OF_ARTICULATION` etc.); only the friendly plain-word
 * place subtitles live here.
 */
export const defaultTranslationMap = {
    // chrome
    searchPlaceholder: 'Search sounds',
    searchAriaLabel: 'Search IPA sounds',
    sectionsAriaLabel: 'Sections',
    optionsAriaLabel: 'Options',
    descriptionStripLabel: 'Selected sound',
    // sections
    section_mine: 'Mine',
    section_consonants: 'Consonants',
    section_vowels: 'Vowels',
    section_marks: 'Marks',
    section_more: 'More',
    section_latin: 'ABC',
    // ABC (Latin alphabet) section
    latinLowercase: 'Lowercase',
    latinCapitals: 'Capitals',
    latinPunctuation: 'Punctuation',
    latinSmallName: 'Latin small letter %{letter}',
    latinCapitalName: 'Latin capital letter %{letter}',
    latinApostrophe: 'apostrophe',
    latinHyphen: 'hyphen',
    latinFullStop: 'full stop',
    latinComma: 'comma',
    latinQuestionMark: 'question mark',
    latinExclamationMark: 'exclamation mark',
    // bottom row
    space: 'Space',
    spaceAriaLabel: 'Insert a space',
    backspace: 'Delete',
    backspaceAriaLabel: 'Delete the previous character',
    done: 'Done',
    doneAriaLabel: 'Close the picker',
    // options menu
    labelModeOption: 'Plain-word labels',
    tieBarOption: 'Affricates with tie bar',
    // mine
    inThisConlang: 'In this conlang',
    recent: 'Recent',
    newChart: 'New chart',
    createChart: 'Create',
    creatingChart: 'Creating…',
    newChartNameLabel: 'Chart name',
    newChartDefaultName: 'My sounds',
    manageCharts: 'Manage charts',
    edit: 'Edit',
    editExit: 'Stop editing',
    editingBanner: 'Adding to “%{name}” — tap sounds to add or remove',
    saving: 'Saving…',
    saveFailed: 'Couldn’t save “%{name}”. Your last change wasn’t kept — try again.',
    createFailed: 'Couldn’t create the chart. %{error}',
    mineEmptyTitle: 'No sounds yet',
    mineEmptyBody: 'Build a chart of just the sounds you need.',
    mineEmptyHint: 'Or browse Consonants and Vowels to get started.',
    gridChartHint: 'Edit this chart on the Custom charts page.',
    stripIdle: 'Point at a sound (or press and hold on touch) to see what it is.',
    emptyChart: 'No sounds yet. Press Edit, then pick sounds from any section.',
    emptyChartEditing: 'Pick sounds from Consonants, Vowels, Marks or More — they appear here.',
    emptyChartReadOnly: 'This chart has no sounds yet.',
    // charts / search
    commonMarks: 'Common marks',
    consonantLegend: 'voiceless · voiced',
    noResults:
        'No sound matches “%{query}”. Try a name like ‘retroflex’ or a spelling like ‘sh’.',
    mannersAriaLabel: 'Manner of articulation',
    // marks
    markPreviewNoBase: 'Put the cursor after a sound to add this mark.',
    stressLengthTone: 'Stress, length & tone',
    joinLastTwo: 'Join last two',
    joinLastTwoAriaLabel: 'Join the last two sounds with a tie bar',
    tieNeedTwo: 'Type two sounds first, then join them.',
    // key aria label: "ʃ, voiceless postalveolar fricative"
    keyAriaLabel: '%{symbol}, %{name}',
    // friendly plain-word place subtitles
    placeSub_bilabial: 'lips',
    placeSub_labiodental: 'lip + teeth',
    placeSub_dental: 'teeth',
    placeSub_alveolar: 'ridge',
    placeSub_postalveolar: 'behind ridge',
    placeSub_retroflex: 'tongue curled',
    placeSub_palatal: 'hard palate',
    placeSub_velar: 'soft palate',
    placeSub_uvular: 'uvula',
    placeSub_pharyngeal: 'throat',
    placeSub_glottal: 'voice box',
    // friendly plain-word manner subtitles (browse `plainFirst` mode)
    mannerSub_plosive: 'air blocked, then let go',
    mannerSub_nasal: 'through the nose',
    mannerSub_trill: 'rolled',
    mannerSub_tap: 'one quick tap',
    mannerSub_fricative: 'a hiss',
    mannerSub_lateral_fricative: 'a hiss round the tongue',
    mannerSub_approximant: 'a glide',
    mannerSub_lateral_approximant: 'an l-sound',
    // friendly plain-word vowel-height subtitles
    heightSub_close: 'mouth almost closed',
    'heightSub_near-close': 'nearly closed',
    'heightSub_close-mid': 'half closed',
    heightSub_mid: 'half way',
    'heightSub_open-mid': 'half open',
    'heightSub_near-open': 'nearly open',
    heightSub_open: 'mouth wide open',
    // friendly plain-word vowel-backness subtitles
    backnessSub_front: 'tongue forward',
    backnessSub_central: 'tongue in the middle',
    backnessSub_back: 'tongue back',
    // voicing plain words (browse details / plainFirst)
    voicedWord: 'voiced',
    voicelessWord: 'no voice',
};

export type IpaPickerTranslationMap = Partial<typeof defaultTranslationMap>;
export type IpaPickerTranslationKey = keyof typeof defaultTranslationMap;

/** The signature of the `t` helper returned by `translationMapHelper`. */
export type Translate = (key: IpaPickerTranslationKey, vars?: Record<string, string | number>) => string;

// =============================================================================
// COMPONENT PROPS
// =============================================================================

export interface IpaPickerProps {
    /** Apply one edit to the text field. REQUIRED. */
    onCommand: (cmd: IpaPickerCommand) => void;
    /** The picker's Done button / second-Escape. */
    onDone?: () => void;
    /**
     * The text before the caret, read LIVE at the moment it is needed (mark
     * preview, tie pre-check). Never cached — call it on hover / focus /
     * activation.
     */
    getTextBeforeCaret?: () => string;
    /** Sounds the conlang's graphemes use ("In this conlang"). */
    inventory?: string[];
    /** The viewer's custom charts, shown first in Mine. */
    charts?: IpaPickerChart[];
    /** Create a new basic chart; resolves with the new chart's id. Enables New chart. */
    onCreateChart?: (name: string) => Promise<string>;
    /** Persist an edited basic chart. Enables Edit on basic charts. */
    onChartChange?: (chart: IpaPickerBasicChart) => Promise<void>;
    /** Open the full Custom charts page. */
    onManageCharts?: () => void;
    /** localStorage namespace for per-viewer prefs (recent, labels, tie, section). */
    storageKeyPrefix?: string;
    /** `auto` (by container width), or force `wide` / `compact`. */
    layout?: IpaPickerLayout;
    className?: string;
    parts?: IpaPickerParts;
    translationMap?: IpaPickerTranslationMap;
    /** Escape hatch for a root style (height cap is the consumer's job). */
    style?: React.CSSProperties;
}
