export type KeyboardCharacterDisplayType = "text" | "svg" | "image";

export interface KeyboardCharacter {
    id: string;
    /**
     * What gets rendered on the key (for text displayType).
     * Also used as fallback for SVG/image if displayData is missing.
     */
    label: string;
    /**
     * What gets inserted into the input field when selected.
     * Defaults to `label` if not provided.
     */
    value?: string;
    category?: string;
    tags?: string[];

    /**
     * Reserved for later phases.
     * For MVP we still allow passing it through and search it (via label/tags).
     */
    displayType?: KeyboardCharacterDisplayType;
    displayData?: string;

    metadata?: {
        unicode?: string;
        description?: string;
        examples?: string[];
        pronunciation?: string;
    };

    /** Optional override for accessibility. */
    ariaLabel?: string;
}

/**
 * New (WIP): map-based layout format.
 *
 * Example:
 * {
 *   "Logograms": {
 *     "A": { glyph: "ꩰ", tags: ["a"] },
 *     "B": { glyph: "ꩱ", tags: ["b"] }
 *   },
 *   "Punctuation": {
 *     "dot": { glyph: "·", tags: ["dot"] }
 *   }
 * }
 */
export type CustomKeyboardLayoutMap = Record<string, Record<string, CustomKeyboardGlyph>>;

export interface CustomKeyboardGlyph {
    /** What is shown on the key. Can be a string or any ReactNode (svg, image, etc.). */
    glyph: React.ReactNode;
    /** Optional string inserted into the input (defaults to glyph if glyph is string). */
    value?: string;
    tags?: string[];
    ariaLabel?: string;
    metadata?: KeyboardCharacter["metadata"];
}

export type CustomKeyboardGroupBy = "category" | "none";

/** Keys of the keyboard's `translationMap`. */
export type CustomKeyboardTranslationKey =
    | "searchPlaceholder"
    | "searchAriaLabel"
    | "categoriesAriaLabel"
    | "characterListAriaLabel"
    | "insertAriaLabel"
    | "space"
    | "spaceAriaLabel"
    | "backspace"
    | "backspaceAriaLabel";

export interface CustomKeyboardProps {
    /**
     * MVP input format: flat array.
     * Mutually exclusive with layoutMap (future).
     */
    characters: KeyboardCharacter[];

    onSelect: (character: KeyboardCharacter) => void;

    /** Show a search input. */
    searchable?: boolean;

    /**
     * How characters are grouped.
     * - category: show tabs derived from character.category
     * - none: single grid
     */
    groupBy?: CustomKeyboardGroupBy;

    /** Override the default search implementation. */
    filterFunction?: (character: KeyboardCharacter, query: string) => boolean;

    className?: string;
    style?: React.CSSProperties;

    /**
     * Grid height (e.g. "260px"). Without `fill` it is the grid's fixed height
     * and the grid scrolls; with `fill` it caps the grid instead (max-height).
     */
    height?: string;

    /**
     * Fill the parent's height (the parent must be a height-constrained flex
     * column, e.g. a bottom panel with a max-height). Search, tabs and the key
     * row keep their size; the character grid takes the rest and is the ONLY
     * scroll area, so never nest this keyboard inside another scroller.
     * @default false
     */
    fill?: boolean;

    /** Text displayed when no characters match. */
    emptyStateText?: string;

    /**
     * Rich content displayed when there are no characters to show (e.g. a
     * message with a call-to-action button). Takes precedence over `emptyStateText`.
     */
    emptyState?: React.ReactNode;

    /**
     * Called by the space bar. When provided, a wide Space key is shown in the
     * bottom key row. The keyboard inserts nothing itself: the consumer decides
     * what a space means (a " " in a text field, a word-separator glyph in a script).
     */
    onSpace?: () => void;

    /**
     * Called by the Backspace key. When provided, a Backspace key is shown in
     * the bottom key row.
     */
    onBackspace?: () => void;

    /** Overrides for the keyboard's user-facing strings (see `defaultTranslationMap`). */
    translationMap?: Partial<Record<CustomKeyboardTranslationKey, string>>;

    /**
     * Future: category->glyphMap format (requested).
     * Not wired into the component yet.
     */
    layoutMap?: CustomKeyboardLayoutMap;

    /**
     * Future: per-category grid distribution (e.g. { Logograms: 3, Punctuation: 1 }).
     * Not wired into the component yet.
     */
    classDistribution?: Record<string, number>;

    /**
     * Custom renderer for character buttons.
     * If provided, overrides the default rendering logic.
     */
    renderCharacter?: (character: KeyboardCharacter) => React.ReactNode;
}
