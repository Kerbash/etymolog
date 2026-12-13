/**
 * API Layer Type Definitions
 *
 * Standardized types for the virtual "backend" API layer.
 * All API operations return ApiResponse<T> for consistent error handling.
 */

// The word generator's persisted shape. The dependency runs THIS WAY ONLY: the
// db layer knows about `src/generator/`, and nothing under `src/generator/` may
// import the db (a ratchet test enforces it). The type is `import type` so the
// settings module carries no runtime weight for it; the DEFAULT is a value
// import, which is exactly what this file is for — it is where every default
// settings value lives.
import type { WordGeneratorSettings } from '../../generator/profile/types';
import { DEFAULT_WORD_GENERATOR_SETTINGS } from '../../generator/profile/defaults';

// =============================================================================
// API RESPONSE TYPES
// =============================================================================

/**
 * Standard API response wrapper for all operations.
 * Provides consistent success/error handling across the API layer.
 */
export interface ApiResponse<T> {
    success: boolean;
    data?: T;
    error?: ApiError;
}

/**
 * Standardized error object for API responses.
 */
export interface ApiError {
    code: ApiErrorCode;
    message: string;
    details?: Record<string, unknown>;
}

/**
 * Error codes for API operations.
 */
export type ApiErrorCode =
    | 'DB_NOT_INITIALIZED'
    | 'VALIDATION_ERROR'
    | 'NOT_FOUND'
    | 'CONSTRAINT_VIOLATION'
    | 'OPERATION_FAILED'
    | 'UNKNOWN_ERROR';

// =============================================================================
// CUSTOM CHART TYPES
// =============================================================================

interface CustomChartBase {
    id: string;
    name: string;
    createdAt: string;
}

export interface BasicChartDefinition extends CustomChartBase {
    type: 'basic';
    ipaCharacters: string[];
}

export interface SyllabaryChartDefinition extends CustomChartBase {
    type: 'syllabary';
    xAxis: string[];
    yAxis: string[];
}

export type CustomChartDefinition = BasicChartDefinition | SyllabaryChartDefinition;

// =============================================================================
// SETTINGS TYPES
// =============================================================================

/**
 * Configuration for a single punctuation mark.
 * Controls how word/sentence separators and punctuation are rendered.
 */
export interface PunctuationConfig {
    /**
     * Grapheme ID to use for this punctuation mark.
     * null means use the default virtual glyph (IPA character).
     */
    graphemeId: number | null;

    /**
     * When true, this punctuation mark is not rendered at all.
     * Takes precedence over graphemeId.
     */
    useNoGlyph: boolean;
}

/**
 * All punctuation settings for a conlang.
 * These define how separators and punctuation marks are rendered in translations.
 */
export interface PunctuationSettings {
    /** Word separator (space equivalent) */
    wordSeparator: PunctuationConfig;
    /** Sentence separator (period equivalent) */
    sentenceSeparator: PunctuationConfig;
    /** Comma */
    comma: PunctuationConfig;
    /** Question mark */
    questionMark: PunctuationConfig;
    /** Exclamation mark */
    exclamationMark: PunctuationConfig;
    /** Colon */
    colon: PunctuationConfig;
    /** Semicolon */
    semicolon: PunctuationConfig;
    /** Ellipsis */
    ellipsis: PunctuationConfig;
    /** Quotation marks (open) */
    quotationOpen: PunctuationConfig;
    /** Quotation marks (close) */
    quotationClose: PunctuationConfig;
}

/**
 * Which punctuation setting governs each character the tokenizer recognises.
 * `…` is what the tokenizer folds `...` into.
 */
export const PUNCTUATION_KEY_BY_CHARACTER: Readonly<Record<string, keyof PunctuationSettings>> = {
    '.': 'sentenceSeparator',
    ',': 'comma',
    '?': 'questionMark',
    '!': 'exclamationMark',
    ':': 'colon',
    ';': 'semicolon',
    '…': 'ellipsis',
    '"': 'quotationOpen',
    '“': 'quotationOpen',
    '”': 'quotationClose',
    '«': 'quotationOpen',
    '»': 'quotationClose',
};

/**
 * Default punctuation configuration (virtual glyph, not hidden).
 */
export const DEFAULT_PUNCTUATION_CONFIG: PunctuationConfig = {
    graphemeId: null,
    useNoGlyph: false,
};

/**
 * Default punctuation settings for all marks.
 */
export const DEFAULT_PUNCTUATION_SETTINGS: PunctuationSettings = {
    wordSeparator: { ...DEFAULT_PUNCTUATION_CONFIG },
    sentenceSeparator: { ...DEFAULT_PUNCTUATION_CONFIG },
    comma: { ...DEFAULT_PUNCTUATION_CONFIG },
    questionMark: { ...DEFAULT_PUNCTUATION_CONFIG },
    exclamationMark: { ...DEFAULT_PUNCTUATION_CONFIG },
    colon: { ...DEFAULT_PUNCTUATION_CONFIG },
    semicolon: { ...DEFAULT_PUNCTUATION_CONFIG },
    ellipsis: { ...DEFAULT_PUNCTUATION_CONFIG },
    quotationOpen: { ...DEFAULT_PUNCTUATION_CONFIG },
    quotationClose: { ...DEFAULT_PUNCTUATION_CONFIG },
};

/**
 * Application settings managed by the API layer.
 *
 * Settings are stored in two locations:
 * - Global settings (localStorage): App-wide preferences that persist across all conlangs
 * - Conlang settings (SQLite): Per-conlang settings that travel with the database file
 *
 * Currently all settings are stored in localStorage for simplicity,
 * but conlang-specific settings like autoManageGlyphs are designed to be
 * migrated to SQLite storage in the future.
 */
export interface EtymologSettings {
    /**
     * The name of the conlang.
     * Empty string means no conlang has been created yet (redirects to /new).
     */
    conlangName: string;

    /**
     * When true, uses a simplified script system mode.
     * This setting affects how graphemes and glyphs are displayed/managed.
     * Currently reserved for future use.
     */
    simpleScriptSystem: boolean;

    /**
     * Default view mode for galleries.
     */
    defaultGalleryView: 'compact' | 'detailed' | 'expanded';

    /**
     * When true, automatically manages orphaned glyphs.
     * Orphaned glyphs (not used by any grapheme) may be cleaned up automatically.
     * This is a conlang-specific setting.
     */
    autoManageGlyphs: boolean;

    /**
     * Punctuation settings for the conlang.
     * Controls how word separators, sentence endings, and punctuation marks are rendered.
     * This is a conlang-specific setting.
     */
    punctuation: PunctuationSettings;

    /**
     * Writing system settings for the conlang.
     * Controls directional flow of glyphs, words, and lines.
     * This is a conlang-specific setting.
     */
    writingSystem: WritingSystemSettings;

    /**
     * User-defined custom charts for organizing phoneme-grapheme mappings.
     */
    customCharts: CustomChartDefinition[];

    /**
     * The word generator's profile and the flavour the IPA chart paints.
     *
     * Lives in settings rather than in SQLite for the same reason
     * `customCharts` does: it is configuration, not conlang data, and adding it
     * needed no migration. It therefore travels with a JSON/PNG export and NOT
     * with a raw `.sqlite` export — the same documented limitation.
     */
    wordGenerator: WordGeneratorSettings;
}

// =============================================================================
// WRITING SYSTEM TYPES
// =============================================================================

/**
 * Directional flow value for writing system rules.
 */
export type DirectionValue = 'ltr' | 'rtl' | 'ttb' | 'btt';

/**
 * Conlang-wide letter spacing: how far apart consecutive letters / abugida
 * blocks sit within a word. `auto` keeps each view's own preset `spacing`
 * (the look before this setting existed); every other value overrides it with
 * a fraction of the glyph CELL (see {@link LETTER_SPACING_FRACTIONS}).
 */
export type LetterSpacingValue = 'auto' | 'none' | 'tight' | 'normal' | 'wide' | 'extra-wide';

/**
 * Letter spacing as a fraction of the glyph CELL width/height. THE single place
 * these numbers live — components read `spacing = cellWidth × fraction` from
 * here. `auto` is absent on purpose: it means "leave the preset alone", not a
 * number.
 */
export const LETTER_SPACING_FRACTIONS: Readonly<Record<Exclude<LetterSpacingValue, 'auto'>, number>> = {
    none: 0,
    tight: 0.05,
    normal: 0.15,
    wide: 0.3,
    'extra-wide': 0.5,
};

/**
 * Writing system settings that define how the script flows directionally.
 * Controls glyph arrangement within words, word ordering, and line wrapping.
 */
export interface WritingSystemSettings {
    /** How glyphs flow within a word */
    glyphDirection: DirectionValue;
    /** How words flow in a sentence/line */
    wordOrder: DirectionValue;
    /** Where new lines go when wrapping */
    lineProgression: DirectionValue;
    /** Wrapping behavior */
    wordWrap: 'word' | 'glyph' | 'none';
    /** Glyph alignment within a line */
    baselineAlignment: 'top' | 'center' | 'bottom';
    /** How far apart consecutive letters / blocks sit within a word. */
    letterSpacing: LetterSpacingValue;
}

/**
 * Default writing system settings (standard LTR horizontal script).
 */
export const DEFAULT_WRITING_SYSTEM_SETTINGS: WritingSystemSettings = {
    glyphDirection: 'ltr',
    wordOrder: 'ltr',
    lineProgression: 'ttb',
    wordWrap: 'word',
    baselineAlignment: 'bottom',
    letterSpacing: 'auto',
};

/**
 * Default settings values.
 */
export const DEFAULT_SETTINGS: EtymologSettings = {
    conlangName: '',
    simpleScriptSystem: false,
    defaultGalleryView: 'compact',
    autoManageGlyphs: false,
    punctuation: { ...DEFAULT_PUNCTUATION_SETTINGS },
    writingSystem: { ...DEFAULT_WRITING_SYSTEM_SETTINGS },
    customCharts: [],
    // Deep-cloned: the generator default is nested (a profile with an array of
    // templates), and a shallow copy would let one conlang's edit reach back
    // into the module constant.
    wordGenerator: structuredClone(DEFAULT_WORD_GENERATOR_SETTINGS),
};

/**
 * Input for updating settings (partial update).
 */
export type UpdateSettingsInput = Partial<EtymologSettings>;

// =============================================================================
// GLYPH API TYPES
// =============================================================================

/**
 * Input for creating a new glyph via API.
 */
export interface CreateGlyphRequest {
    name: string;
    svg_data: string;
    category?: string;
    notes?: string;
    /** Nesting folder id (schema v8); validated at the API layer. */
    folder_id?: number | null;
}

/**
 * Input for updating a glyph via API.
 */
export interface UpdateGlyphRequest {
    name?: string;
    svg_data?: string;
    category?: string;
    notes?: string | null;
}

/**
 * Response for glyph list operations.
 */
export interface GlyphListResponse {
    glyphs: import('../types').Glyph[];
    total: number;
}

/**
 * Response for glyphs with usage data.
 */
export interface GlyphWithUsageListResponse {
    glyphs: import('../types').GlyphWithUsage[];
    total: number;
}

// =============================================================================
// GRAPHEME API TYPES
// =============================================================================

/**
 * Input for creating a new grapheme via API.
 */
export interface CreateGraphemeRequest {
    name: string;
    category?: string;
    notes?: string;
    glyphs: Array<{
        glyph_id: number;
        position: number;
        transform?: string;
    }>;
    phonemes?: Array<{
        phoneme: string;
        use_in_auto_spelling?: boolean;
        context?: string;
    }>;
    /** Nesting folder id (schema v8); validated at the API layer. */
    folder_id?: number | null;
    /**
     * Additional (non-default) visual forms (schema v9). `glyphs` above is the
     * DEFAULT form. Each needs a name and at least one glyph; at most one form
     * per variant group.
     */
    variants?: CreateVariantRequest[];
}

// =============================================================================
// VARIANT + VARIANT GROUP API TYPES (schema v9)
// =============================================================================

/** Ordered glyph references of one variant (same shape as a grapheme's). */
export type VariantGlyphsRequest = Array<{
    glyph_id: number;
    position: number;
    transform?: string;
}>;

/** Input for creating a variant (also used inside `CreateGraphemeRequest.variants`). */
export interface CreateVariantRequest {
    name: string;
    group_id?: number | null;
    glyphs: VariantGlyphsRequest;
    sort_order?: number;
}

/** Input for renaming / regrouping / reordering a variant. */
export interface UpdateVariantRequest {
    name?: string;
    group_id?: number | null;
    sort_order?: number;
}

export interface CreateVariantGroupRequest {
    name: string;
    sort_order?: number;
}

export interface UpdateVariantGroupRequest {
    name?: string;
    sort_order?: number;
}

export interface VariantGroupListResponse {
    groups: import('../types').VariantGroup[];
    total: number;
}

export interface DeleteVariantGroupResult {
    /** Variants that were in the group; they survive, ungrouped. */
    variantsDetached: number;
}

export interface DeleteVariantResult {
    /** Words whose `@<id>` pins were stripped (they fall back to the automatic form). */
    affectedLexiconIds: number[];
}

export interface VariantGroupApi {
    create(request: CreateVariantGroupRequest): ApiResponse<import('../types').VariantGroup>;
    update(id: number, request: UpdateVariantGroupRequest): ApiResponse<import('../types').VariantGroup>;
    /** Delete a group; its variants keep existing with no group. */
    delete(id: number): ApiResponse<DeleteVariantGroupResult>;
    getAll(): ApiResponse<VariantGroupListResponse>;
    /** Number of variants in the group (for the delete confirm). */
    getUsageCount(id: number): ApiResponse<number>;
}

export interface VariantApi {
    /** A grapheme's variants with glyphs, default first. */
    getByGrapheme(graphemeId: number): ApiResponse<import('../types').GraphemeVariantWithGlyphs[]>;
    create(graphemeId: number, request: CreateVariantRequest): ApiResponse<import('../types').GraphemeVariantWithGlyphs>;
    update(id: number, request: UpdateVariantRequest): ApiResponse<import('../types').GraphemeVariant>;
    setGlyphs(id: number, glyphs: VariantGlyphsRequest): ApiResponse<void>;
    setDefault(graphemeId: number, variantId: number): ApiResponse<void>;
    /** Delete a non-default variant, stripping every word's pin on it first. */
    delete(id: number): ApiResponse<DeleteVariantResult>;
    /** Number of words whose spelling pins the variant (for the delete confirm). */
    getPinUsageCount(id: number): ApiResponse<number>;
}

/**
 * Result of `blockScheme.save` / `blockScheme.validate`: the validated scheme
 * (what is — or would be — stored) and every correction the validator made,
 * as `path: message` lines. Empty `issues` means the document was stored as
 * sent.
 */
export interface BlockSchemeSaveResult {
    scheme: import('../../blocks/types').BlockScheme;
    issues: string[];
}

/** The script's block scheme (schema v9; one per script). */
export interface BlockSchemeApi {
    /** The stored scheme, corrected; the empty (disabled) scheme when none was saved. */
    get(): ApiResponse<import('../../blocks/types').BlockScheme>;
    /**
     * Validate and store the whole scheme (single-row UPSERT). Lenient: the
     * CORRECTED document is stored and returned alongside what was corrected.
     */
    save(scheme: unknown): ApiResponse<BlockSchemeSaveResult>;
    /** Validate without storing (the designer's inline check). */
    validate(scheme: unknown): ApiResponse<BlockSchemeSaveResult>;
}

/**
 * Input for updating a grapheme via API.
 */
export interface UpdateGraphemeRequest {
    name?: string;
    category?: string;
    notes?: string | null;
}

/**
 * Input for updating grapheme's glyph composition.
 */
export interface UpdateGraphemeGlyphsRequest {
    glyphs: Array<{
        glyph_id: number;
        position: number;
        transform?: string;
    }>;
}

/**
 * Response for grapheme list operations.
 */
export interface GraphemeListResponse {
    graphemes: import('../types').Grapheme[];
    total: number;
}

/**
 * Response for complete grapheme list operations.
 */
export interface GraphemeCompleteListResponse {
    graphemes: import('../types').GraphemeComplete[];
    total: number;
}

// =============================================================================
// PHONEME API TYPES
// =============================================================================

/**
 * Input for adding a phoneme to a grapheme.
 */
export interface AddPhonemeRequest {
    grapheme_id: number;
    phoneme: string;
    use_in_auto_spelling?: boolean;
    context?: string;
}

/**
 * Input for updating a phoneme.
 */
export interface UpdatePhonemeRequest {
    phoneme?: string;
    use_in_auto_spelling?: boolean;
    context?: string | null;
}

/** One phoneme row in a `replaceAll` request. */
export interface PhonemeRowRequest {
    phoneme: string;
    use_in_auto_spelling?: boolean;
    context?: string;
}

/**
 * Input for replacing every phoneme of a grapheme at once.
 */
export interface ReplacePhonemesRequest {
    grapheme_id: number;
    phonemes: PhonemeRowRequest[];
}

/**
 * What `phoneme.replaceAll` did: the phonemes now on the grapheme, and how
 * many auto-spelled words were respelled because of the change.
 */
export interface ReplacePhonemesResult {
    phonemes: import('../types').Phoneme[];
    lexiconRespelled: number;
}

/**
 * What `grapheme.create` returns: the new grapheme, plus how many auto-spelled
 * words were respelled now that its phonemes exist.
 */
export type CreateGraphemeResult = import('../types').GraphemeComplete & {
    lexiconRespelled: number;
};

// =============================================================================
// WORD SYMBOL API TYPES
// =============================================================================

/** The backing glyph + grapheme ids a word symbol resolves to. */
export type WordSymbolRefs = import('../wordSymbolService').WordSymbolRefs;

/**
 * Create a whole-word symbol (a logogram grapheme). Exactly one source: a new
 * drawing (`svgData`, backed by a new glyph) or an existing glyph (`glyphId`).
 */
export interface CreateWordSymbolRequest {
    /** Symbol name; defaults, at the composite-create layer, to the display name. */
    name: string;
    /** The symbol SVG — a drawing or an imported image. */
    svgData?: string;
    /** An existing glyph to use as the logogram (reuses its logogram grapheme). */
    glyphId?: number;
}

/** Replace the drawing of an existing word symbol grapheme. */
export interface UpdateWordSymbolDrawingRequest {
    graphemeId: number;
    svgData: string;
}

// =============================================================================
// DATABASE API TYPES
// =============================================================================

/**
 * Database status information.
 */
export interface DatabaseStatus {
    initialized: boolean;
    glyphCount: number;
    graphemeCount: number;
    /** `PRAGMA user_version` of the live database (0 until initialized). */
    schemaVersion: number;
    lastPersisted?: string;
}

/**
 * Export format options.
 */
export type ExportFormat = 'sqlite' | 'json';

// =============================================================================
// API INTERFACE DEFINITIONS
// =============================================================================

/**
 * Glyph API interface - all glyph-related operations.
 */
export interface GlyphApi {
    create(request: CreateGlyphRequest): ApiResponse<import('../types').Glyph>;
    getById(id: number): ApiResponse<import('../types').Glyph>;
    getAll(): ApiResponse<GlyphListResponse>;
    getAllWithUsage(): ApiResponse<GlyphWithUsageListResponse>;
    search(query: string): ApiResponse<GlyphListResponse>;
    update(id: number, request: UpdateGlyphRequest): ApiResponse<import('../types').Glyph>;
    delete(id: number): ApiResponse<void>;
    forceDelete(id: number): ApiResponse<void>;
    cascadeDelete(id: number): ApiResponse<void>;
    checkNameExists(name: string, excludeId?: number): ApiResponse<boolean>;
}

/**
 * Grapheme API interface - all grapheme-related operations.
 */
export interface GraphemeApi {
    /**
     * Create a grapheme. Auto-spelled words whose pronunciation mentions one
     * of its auto-spelling phonemes are respelled (`lexiconRespelled`).
     */
    create(request: CreateGraphemeRequest): ApiResponse<CreateGraphemeResult>;
    getById(id: number): ApiResponse<import('../types').Grapheme>;
    getByIdComplete(id: number): ApiResponse<import('../types').GraphemeComplete>;
    getAll(): ApiResponse<GraphemeListResponse>;
    getAllComplete(): ApiResponse<GraphemeCompleteListResponse>;
    search(query: string): ApiResponse<GraphemeListResponse>;
    update(id: number, request: UpdateGraphemeRequest): ApiResponse<import('../types').Grapheme>;
    updateGlyphs(id: number, request: UpdateGraphemeGlyphsRequest): ApiResponse<void>;
    /**
     * Delete a grapheme. Fails with CONSTRAINT_VIOLATION when words spell
     * with it unless `respellLexicon` is set, in which case those words are
     * rewritten first (auto-spelled words are regenerated from their
     * pronunciation against the remaining graphemes — or, without one, get
     * the grapheme's primary phoneme; manual ones are flagged for review).
     */
    delete(id: number, options?: DeleteGraphemeOptions): ApiResponse<DeleteGraphemeResult>;
    /** Words whose spelling uses this grapheme. */
    getLexiconUsage(id: number): ApiResponse<import('../types').Lexicon[]>;
    /** Get a grapheme by its associated phoneme (IPA character) */
    getByPhoneme(phoneme: string): ApiResponse<import('../types').GraphemeComplete | null>;
    /** Get a mapping of all phonemes to their associated graphemes */
    getPhonemeMap(): ApiResponse<Map<string, import('../types').GraphemeComplete>>;
}

export interface DeleteGraphemeOptions {
    /** Rewrite words that use the grapheme instead of refusing. */
    respellLexicon?: boolean;
}

export interface DeleteGraphemeResult {
    /**
     * Auto-spelled words rewritten: regenerated from their pronunciation
     * against the graphemes that remain, or — for a word with no
     * pronunciation — with the fallback phoneme in the grapheme's place.
     */
    lexiconRespelled: number;
    /** Manually spelled words flagged `needs_attention`. */
    lexiconMarked: number;
    /** Glyphs removed by `autoManageGlyphs` after the delete. */
    orphanGlyphsRemoved: number;
}

/**
 * Phoneme API interface - all phoneme-related operations.
 *
 * Every write here changes what the auto-speller can produce, so every write
 * respells the auto-spelled words whose pronunciation mentions the phoneme(s)
 * involved (see `respellService`). Prefer `replaceAll` when editing a
 * grapheme's whole list: one transaction, one respell pass.
 */
export interface PhonemeApi {
    add(request: AddPhonemeRequest): ApiResponse<import('../types').Phoneme>;
    getById(id: number): ApiResponse<import('../types').Phoneme>;
    getByGraphemeId(graphemeId: number): ApiResponse<import('../types').Phoneme[]>;
    update(id: number, request: UpdatePhonemeRequest): ApiResponse<import('../types').Phoneme>;
    delete(id: number): ApiResponse<void>;
    deleteAllForGrapheme(graphemeId: number): ApiResponse<number>;
    /** Replace a grapheme's phonemes wholesale, atomically. */
    replaceAll(request: ReplacePhonemesRequest): ApiResponse<ReplacePhonemesResult>;
    getAutoSpelling(): ApiResponse<import('../types').Phoneme[]>;
}

/**
 * Word Symbol API interface (Phase 3, UC-B1).
 *
 * A word symbol is a whole-word logograph — one drawn/imported symbol backed by
 * a single-glyph `'logogram'` grapheme. `create` makes that glyph + grapheme in
 * one transaction; the composite `lexicon.create` uses the SAME primitive from
 * inside its own transaction so a failed word insert rolls the symbol back.
 * `updateDrawing` re-draws an existing symbol's glyph.
 */
export interface WordSymbolApi {
    create(request: CreateWordSymbolRequest): ApiResponse<WordSymbolRefs>;
    updateDrawing(request: UpdateWordSymbolDrawingRequest): ApiResponse<WordSymbolRefs>;
}

/**
 * Settings API interface - application settings management.
 */
export interface SettingsImportResult {
    settings: EtymologSettings;
    /** Corrections applied to malformed values (empty when the input was clean). */
    warnings: string[];
}

export interface SettingsApi {
    get(): ApiResponse<EtymologSettings>;
    /** Partial update; rejects with VALIDATION_ERROR when any value is invalid. */
    update(settings: UpdateSettingsInput): ApiResponse<EtymologSettings>;
    reset(): ApiResponse<EtymologSettings>;
    /** Replace all settings from an untrusted source (import); malformed values are corrected. */
    import(raw: unknown): ApiResponse<SettingsImportResult>;
}

/**
 * Database API interface - database management operations.
 */
export interface DatabaseApi {
    getStatus(): ApiResponse<DatabaseStatus>;
    export(format?: ExportFormat): ApiResponse<Blob>;
    import(file: File): Promise<ApiResponse<void>>;
    clear(): ApiResponse<void>;
    reset(): ApiResponse<void>;
    /**
     * Prune orphaned rows, rewrite dangling `glyph_order` references and
     * rebuild the closure table (see `migrations/repair.ts`). Runs in one
     * transaction; the report's `total` is 0 when nothing needed fixing.
     */
    repair(): ApiResponse<import('../migrations/repair').RepairReport>;
}

/**
 * Complete Etymolog API interface.
 * This is the main interface exposed to the frontend through the context.
 */
export interface EtymologApi {
    glyph: GlyphApi;
    grapheme: GraphemeApi;
    phoneme: PhonemeApi;
    settings: SettingsApi;
    database: DatabaseApi;
    lexicon: import('./lexiconApi').LexiconApi;
    phrase: import('./phraseApi').PhraseApi;
    wordSymbol: WordSymbolApi;
    /** Lexicon folders (carries the historical `setLexiconFolder` alias). */
    folder: import('./folderApi').LexiconFolderApi;
    /** Glyph folders (schema v8). */
    glyphFolder: import('./folderApi').FolderApi;
    /** Grapheme folders (schema v8). */
    graphemeFolder: import('./folderApi').FolderApi;
    /** Variant groups — script-level named buckets of forms (schema v9). */
    variantGroup: VariantGroupApi;
    /** Grapheme variants — alternative visual forms (schema v9). */
    variant: VariantApi;
    /** The block-script scheme — roles + templates (schema v9). */
    blockScheme: BlockSchemeApi;
    /** Saved reusable glyph parts — "My pieces" (schema v10). */
    piece: import('./pieceApi').PieceApi;
}
