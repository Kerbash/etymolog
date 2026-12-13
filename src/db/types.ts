/**
 * Database Type Definitions
 *
 * TypeScript interfaces for the Glyph → Grapheme → Phoneme architecture.
 *
 * Architecture:
 * - Glyph: An atomic visual symbol (SVG drawing) - reusable across graphemes
 * - Grapheme: A composition of one or more glyphs in a specific order
 * - Phoneme: A pronunciation/sound associated with a grapheme
 *
 * Relationships:
 * - Glyph ←(N:M)→ Grapheme (via grapheme_glyphs junction table with position)
 * - Grapheme ←(1:N)→ Phoneme
 */

// =============================================================================
// GLYPH TYPES (Atomic Visual Unit)
// =============================================================================

/**
 * A glyph is an atomic visual symbol - the smallest drawable unit.
 * Glyphs are reusable and can be composed into multiple graphemes.
 */
export interface Glyph {
    id: number;
    name: string;
    svg_data: string;
    category: string | null;
    notes: string | null;
    /**
     * Nesting folder this glyph belongs to (schema v8), or null for the root /
     * unfiled level. ON DELETE SET NULL in the DB; the glyph folder service
     * reparents glyphs before a folder is deleted. Optional on the TYPE (not
     * the DB) so partial/mock glyphs built before v8 keep type-checking; treat
     * an absent value exactly like null (root level).
     */
    folder_id?: number | null;
    created_at: string;
    updated_at: string;
}

/**
 * Input for creating a new glyph.
 */
export interface CreateGlyphInput {
    name: string;
    svg_data: string;
    category?: string;
    notes?: string;
    /** Nesting folder id (schema v8), or null/undefined for the root level. */
    folder_id?: number | null;
}

/**
 * Input for updating an existing glyph.
 */
export interface UpdateGlyphInput {
    name?: string;
    svg_data?: string;
    category?: string | null;
    notes?: string | null;
}

/**
 * A reusable glyph PART the user saved from the editor palette ("My pieces",
 * schema v10). A piece is just a named 300-space `currentColor` SVG — the same
 * wire format a glyph uses — with no composition or usage relationships.
 */
export interface GlyphPiece {
    id: number;
    name: string;
    svg_data: string;
    created_at: string;
    updated_at: string;
}

export interface CreateGlyphPieceInput {
    name: string;
    svg_data: string;
}

export interface UpdateGlyphPieceInput {
    name?: string;
    svg_data?: string;
}

// =============================================================================
// GRAPHEME TYPES (Composition of Glyphs)
// =============================================================================

/**
 * A grapheme is a written unit composed of one or more glyphs.
 * It represents a meaningful character in the writing system.
 * The actual visual representation comes from its associated glyphs.
 */
export interface Grapheme {
    id: number;
    name: string;
    category: string | null;
    notes: string | null;
    /**
     * Nesting folder this grapheme belongs to (schema v8), or null for the
     * root / unfiled level. ON DELETE SET NULL in the DB; the grapheme folder
     * service reparents graphemes before a folder is deleted. Optional on the
     * TYPE (not the DB) so partial/mock graphemes built before v8 keep
     * type-checking; treat an absent value exactly like null (root level).
     */
    folder_id?: number | null;
    created_at: string;
    updated_at: string;
}

/**
 * Junction table entry linking a glyph to one VARIANT of a grapheme with
 * position. Position determines the order of glyphs within the variant.
 */
export interface GraphemeGlyph {
    id: number;
    /** Always equal to the variant's `grapheme_id` (kept for per-grapheme joins). */
    grapheme_id: number;
    /** The variant (visual form) this glyph row belongs to (schema v9). */
    variant_id: number;
    glyph_id: number;
    position: number;
    /** Reserved for future: transformation data (rotation, scale, offset) */
    transform: string | null;
}

// =============================================================================
// GRAPHEME VARIANT TYPES (schema v9)
// =============================================================================

/**
 * A script-level named bucket of variants ("head", "geometric", "prefix
 * form"…). A grapheme has at most one variant per group. Block-scheme
 * template slots name a group to pick the variant drawn in that slot.
 */
export interface VariantGroup {
    id: number;
    name: string;
    sort_order: number;
    created_at: string;
    updated_at: string;
}

/**
 * One visual form of a grapheme: an ordered glyph list. Same sound, different
 * look — phonemes stay on the grapheme. Exactly one variant per grapheme is
 * the default (`is_default`), and it is what `GraphemeComplete.glyphs` shows.
 */
export interface GraphemeVariant {
    id: number;
    grapheme_id: number;
    /** Variant group, or null when ungrouped (also after its group is deleted). */
    group_id: number | null;
    name: string;
    is_default: boolean;
    sort_order: number;
    created_at: string;
    updated_at: string;
}

/** A variant with its glyphs in position order. */
export interface GraphemeVariantWithGlyphs extends GraphemeVariant {
    glyphs: Glyph[];
}

/** Input for creating a (non-default) variant of a grapheme. */
export interface CreateGraphemeVariantInput {
    name: string;
    group_id?: number | null;
    /** Ordered glyphs; at least one is required. */
    glyphs: CreateGraphemeGlyphInput[];
    sort_order?: number;
}

/** Input for renaming / regrouping a variant (its glyphs have `setVariantGlyphs`). */
export interface UpdateGraphemeVariantInput {
    name?: string;
    group_id?: number | null;
    sort_order?: number;
}

/** Input for creating a variant group. */
export interface CreateVariantGroupInput {
    name: string;
    sort_order?: number;
}

/** Input for renaming / reordering a variant group. */
export interface UpdateVariantGroupInput {
    name?: string;
    sort_order?: number;
}

/**
 * Input for linking a glyph to a grapheme.
 */
export interface CreateGraphemeGlyphInput {
    glyph_id: number;
    position: number;
    transform?: string;
}

/**
 * Input for creating a new grapheme with its glyph composition.
 */
export interface CreateGraphemeInput {
    name: string;
    category?: string;
    notes?: string;
    /** Ordered array of glyph references — the DEFAULT variant's glyphs. */
    glyphs: CreateGraphemeGlyphInput[];
    /** Optional phonemes to create with the grapheme */
    phonemes?: CreatePhonemeInput[];
    /** Nesting folder id (schema v8), or null/undefined for the root level. */
    folder_id?: number | null;
    /** Additional (non-default) variants to create with the grapheme (schema v9). */
    variants?: CreateGraphemeVariantInput[];
}

/**
 * Input for updating a grapheme (not its glyph composition).
 */
export interface UpdateGraphemeInput {
    name?: string;
    category?: string | null;
    notes?: string | null;
}

/**
 * A grapheme with its ordered glyph composition.
 */
export interface GraphemeWithGlyphs extends Grapheme {
    /** The DEFAULT variant's glyphs in order (sorted by position) */
    glyphs: Glyph[];
    /**
     * Every variant, default first then by `sort_order` (schema v9). Optional
     * on the TYPE so hand-built literals keep type-checking; the service
     * always populates it. Absent ⇒ treat as "default variant only".
     */
    variants?: GraphemeVariantWithGlyphs[];
}

/**
 * A grapheme with all its phonemes.
 */
export interface GraphemeWithPhonemes extends Grapheme {
    phonemes: Phoneme[];
}

/**
 * Complete grapheme with both glyphs and phonemes.
 * This is the full representation for display purposes.
 */
export interface GraphemeComplete extends Grapheme {
    /**
     * The DEFAULT variant's glyphs in order (sorted by position). Its meaning
     * never changed with schema v9 — renderers and the auto-speller rely on it.
     */
    glyphs: Glyph[];
    phonemes: Phoneme[];
    /**
     * Every variant, default first then by `sort_order` (schema v9). Optional
     * on the TYPE (like `folder_id` after v8) so the many fixtures that build
     * `GraphemeComplete` literals keep type-checking; the service always
     * populates it. Absent ⇒ treat as "default variant only".
     */
    variants?: GraphemeVariantWithGlyphs[];
}

// =============================================================================
// PHONEME TYPES (Pronunciation)
// =============================================================================

/**
 * A phoneme represents a sound/pronunciation associated with a grapheme.
 * In the UI, this is called a "pronunciation".
 */
export interface Phoneme {
    id: number;
    grapheme_id: number;
    phoneme: string;
    use_in_auto_spelling: boolean;
    context: string | null;
}

/**
 * Input for creating a new phoneme.
 */
export interface CreatePhonemeInput {
    phoneme: string;
    use_in_auto_spelling?: boolean;
    context?: string;
}

/**
 * Input for updating a phoneme.
 */
export interface UpdatePhonemeInput {
    phoneme?: string;
    use_in_auto_spelling?: boolean;
    context?: string | null;
}

// =============================================================================
// FORM DATA TYPES (UI ↔ DB Bridge)
// =============================================================================

/**
 * Form data for creating a new glyph (from the drawing form).
 */
export interface GlyphFormData {
    glyphSvg: string;
    glyphName: string;
    category?: string;
    notes?: string;
}

/**
 * Form data for creating a grapheme with glyph selection and pronunciations.
 */
export interface GraphemeFormData {
    graphemeName: string;
    category?: string;
    notes?: string;
    /** Selected glyph IDs in order */
    glyphIds: number[];
    pronunciations: PronunciationFormRow[];
}

/**
 * A single pronunciation row from the form.
 */
export interface PronunciationFormRow {
    pronunciation: string;
    useInAutoSpelling: boolean;
}

// =============================================================================
// COMPOSITE/DISPLAY TYPES
// =============================================================================

/**
 * For displaying a glyph with usage statistics.
 */
export interface GlyphWithUsage extends Glyph {
    /** Number of graphemes using this glyph */
    usageCount: number;
}

/**
 * Lightweight reference for glyph selection UI.
 */
export interface GlyphReference {
    id: number;
    name: string;
    svg_data: string;
}

// =============================================================================
// LEXICON TYPES (Vocabulary Entries)
// =============================================================================

/**
 * A lexicon entry represents a word or vocabulary item in the conlang.
 * It connects pronunciation, meaning, spelling (via graphemes), and etymology.
 *
 * Two-List Architecture:
 * - glyph_order: JSON array storing the true ordered spelling (source of truth)
 * - lexicon_spelling: Junction table for relational queries only
 */
export interface Lexicon {
    id: number;
    /** Citation form / searchable name */
    lemma: string;
    /** IPA pronunciation (nullable for external reference words) */
    pronunciation: string | null;
    /** Whether this word is native to the conlang (false = external reference) */
    is_native: boolean;
    /** Whether to auto-generate spelling from pronunciation */
    auto_spell: boolean;
    /** Word definition/gloss */
    meaning: string | null;
    /** Part of speech (freeform until PoS table exists) */
    part_of_speech: string | null;
    /** Additional notes */
    notes: string | null;
    /**
     * JSON array storing the true ordered spelling.
     * Entries can be:
     * - Grapheme references: "grapheme-{id}" (e.g., "grapheme-123")
     * - IPA characters: Stored as-is (e.g., "ə", "ʃ")
     */
    glyph_order: string;
    /**
     * Flag indicating this entry needs manual review.
     * Set to true when:
     * - A grapheme used in spelling is deleted (for non-auto_spell entries)
     * - Auto-respelling fails
     */
    needs_attention: boolean;
    /**
     * Nesting folder this word belongs to (schema v7), or null for the root /
     * unfiled level. ON DELETE SET NULL in the DB; the folder service reparents
     * words before a folder is deleted, so this only becomes null when the word
     * is explicitly moved to root.
     *
     * Optional on the TYPE (not the DB, where the column always exists and
     * `mapLexiconRecord` always fills it) so partial/mock lexicon objects built
     * before v7 continue to type-check; a reader should treat an absent value
     * exactly like null (root level).
     */
    folder_id?: number | null;
    created_at: string;
    updated_at: string;
}

/**
 * A nested folder record (schema v7 for lexicon; schema v8 for glyphs and
 * graphemes). Adjacency list: `parent_id` is null at the root level. All three
 * domains share this identical row shape — they differ only in the table and
 * item column the folder engine (`createFolderDomain`) is bound to.
 */
export interface FolderRecord {
    id: number;
    name: string;
    parent_id: number | null;
    position: number;
    created_at: string;
    updated_at: string;
}

/**
 * Input for creating a folder (any domain).
 */
export interface CreateFolderInput {
    name: string;
    parent_id?: number | null;
    position?: number;
}

/**
 * Input for updating a folder (rename / reorder). Moving between parents is a
 * separate operation (`moveFolder`) because it is cycle-checked.
 */
export interface UpdateFolderInput {
    name?: string;
    position?: number;
}

/**
 * A nested folder for organising lexicon entries (schema v7).
 *
 * Historical alias of {@link FolderRecord} — structural, so every existing
 * import keeps compiling. Prefer `FolderRecord` in new code.
 */
export type LexiconFolder = FolderRecord;

/** Historical alias of {@link CreateFolderInput}. */
export type CreateLexiconFolderInput = CreateFolderInput;

/** Historical alias of {@link UpdateFolderInput}. */
export type UpdateLexiconFolderInput = UpdateFolderInput;

/**
 * Junction table entry linking a grapheme to a lexicon entry for spelling.
 * Position determines the order of graphemes in the word's written form.
 */
export interface LexiconSpelling {
    id: number;
    lexicon_id: number;
    grapheme_id: number;
    position: number;
}

/**
 * Junction table entry for etymological relationships between words.
 * Links a child word to its ancestor/parent word(s).
 */
export interface LexiconAncestry {
    id: number;
    /** The child/derived word */
    lexicon_id: number;
    /** The parent/source word */
    ancestor_id: number;
    /** Order for compound words (root1 + root2) */
    position: number;
    /** Type of etymological relationship */
    ancestry_type: AncestryType;
}

/**
 * Types of etymological relationships.
 */
export type AncestryType = 'derived' | 'borrowed' | 'compound' | 'blend' | 'calque' | 'other';

/**
 * Input for creating a new lexicon entry.
 */
export interface CreateLexiconInput {
    lemma?: string;
    pronunciation?: string;
    is_native?: boolean;
    auto_spell?: boolean;
    /** @deprecated Use meanings array instead. Single meaning for backward compatibility. */
    meaning?: string;
    part_of_speech?: string;
    notes?: string;
    /** Array of meanings (replaces single meaning field) */
    meanings?: CreateLexiconMeaningInput[];
    /**
     * Ordered spelling in glyph_order format.
     * Array of strings where each entry is either:
     * - Grapheme reference: "grapheme-{id}"
     * - IPA character: The character as-is
     */
    glyph_order?: string[];
    /**
     * @deprecated Use glyph_order instead.
     * Ordered array of grapheme IDs for spelling (legacy support).
     */
    spelling?: CreateLexiconSpellingInput[];
    /** Array of ancestor references */
    ancestry?: CreateLexiconAncestryInput[];
    /** Nesting folder id (schema v7), or null/undefined for the root level. */
    folder_id?: number | null;
    /**
     * Whole-word symbol (Phase 3, UC-B1). When present AND no explicit
     * `glyph_order`/`spelling` is given, the composite `lexicon.create`
     * creates a backing logogram glyph + grapheme in the SAME transaction as
     * the word and sets `glyph_order` to that one grapheme — so a failure
     * anywhere rolls back the symbol too (no orphan glyph/grapheme). `name`
     * defaults to the word's display name (pronunciation or first meaning).
     * Handled entirely at the api layer; the lexicon service ignores it.
     */
    symbol?: { name?: string; svgData?: string; glyphId?: number };
}

/**
 * Input for linking a grapheme to a lexicon entry for spelling.
 */
export interface CreateLexiconSpellingInput {
    grapheme_id: number;
    position: number;
}

/**
 * Input for adding an ancestor to a lexicon entry.
 */
export interface CreateLexiconAncestryInput {
    ancestor_id: number;
    position: number;
    ancestry_type?: AncestryType;
}

/**
 * Input for updating a lexicon entry.
 */
export interface UpdateLexiconInput {
    lemma?: string;
    pronunciation?: string | null;
    is_native?: boolean;
    auto_spell?: boolean;
    /** @deprecated Use meanings array instead. Single meaning for backward compatibility. */
    meaning?: string | null;
    part_of_speech?: string | null;
    notes?: string | null;
    /** Array of meanings (replaces single meaning field) */
    meanings?: CreateLexiconMeaningInput[];
    /** Update glyph_order directly */
    glyph_order?: string[];
    /** Mark/unmark entry as needing attention */
    needs_attention?: boolean;
    /** Move to a folder (schema v7); null clears to the root level. */
    folder_id?: number | null;
}

/**
 * A lexicon entry with its spelling (ordered graphemes).
 */
export interface LexiconWithSpelling extends Lexicon {
    /** Graphemes in order (sorted by position) */
    spelling: Grapheme[];
}

/**
 * A lexicon entry with its direct ancestors.
 */
export interface LexiconWithAncestry extends Lexicon {
    /** Direct ancestor words with relationship metadata */
    ancestors: LexiconAncestorEntry[];
}

/**
 * An ancestor entry with relationship metadata.
 */
export interface LexiconAncestorEntry {
    /** The ancestor lexicon entry */
    ancestor: Lexicon;
    /** Position in compound words */
    position: number;
    /** Type of etymological relationship */
    ancestry_type: AncestryType;
}

/**
 * A lexicon entry with its descendants (words derived from this word).
 */
export interface LexiconWithDescendants extends Lexicon {
    /** Words derived from this word */
    descendants: LexiconDescendantEntry[];
}

/**
 * A descendant entry with relationship metadata.
 */
export interface LexiconDescendantEntry {
    /** The descendant lexicon entry */
    descendant: Lexicon;
    /** Type of etymological relationship */
    ancestry_type: AncestryType;
}

/**
 * Parsed glyph_order entry for display purposes.
 */
/**
 * Structural role of a synthesised spelling entry. Absent on ordinary letters.
 * The layout engine splits words/lines on these instead of on index arrays.
 *
 * `word-break` is an INVISIBLE, zero-size word boundary: it is emitted in place
 * of a hidden word separator (`punctuation.wordSeparator.useNoGlyph`), so the
 * block segmenter still closes the run there (words never merge into one block)
 * and the composed layout places the next word touching. It draws nothing and,
 * outside the composed strategy, is removed before layout so it takes no room.
 */
export type SpellingRole = 'word-separator' | 'line-break' | 'punctuation' | 'word-break';

export interface SpellingDisplayEntry {
    /** Type of entry */
    type: 'grapheme' | 'ipa';
    /** Position in the spelling */
    position: number;
    /** Grapheme data (only for grapheme type) */
    grapheme?: Grapheme;
    /** IPA character (only for ipa type) */
    ipaCharacter?: string;
    /** Separator / line-break / punctuation marker (translator output only) */
    role?: SpellingRole;
    /**
     * Pinned variant (grapheme entries only): the spelling said
     * `grapheme-<id>@<variantId>`. Absent = choose automatically.
     */
    variantId?: number;
}

/**
 * Complete lexicon entry with spelling, ancestors, descendants, and meanings.
 * This is the full representation for display purposes.
 */
export interface LexiconComplete extends Lexicon {
    /**
     * Parsed spelling entries for display.
     * Includes both resolved graphemes and IPA fallback characters.
     */
    spellingDisplay: SpellingDisplayEntry[];
    /**
     * @deprecated Use spellingDisplay for full spelling.
     * Graphemes only (sorted by position, excludes IPA fallbacks).
     */
    spelling: Grapheme[];
    /** Direct ancestor words */
    ancestors: LexiconAncestorEntry[];
    /** Words derived from this word */
    descendants: LexiconDescendantEntry[];
    /** Whether the spelling contains IPA fallback characters */
    hasIpaFallbacks: boolean;
    /** Multiple meanings for this lexicon entry */
    meanings: LexiconMeaning[];
}

/**
 * Recursive ancestry tree node for full etymology visualization.
 */
export interface LexiconAncestryNode {
    /** The lexicon entry */
    entry: Lexicon;
    /** Relationship type to the child (null for the root/queried word) */
    ancestry_type: AncestryType | null;
    /** Position in the child's compound (null for the root) */
    position: number | null;
    /** Recursive ancestors */
    ancestors: LexiconAncestryNode[];
    /** True when the subtree was cut by maxDepth (or a cycle guard) — not a real root. */
    truncated?: boolean;
}

/**
 * For displaying a lexicon entry with usage statistics.
 */
export interface LexiconWithUsage extends Lexicon {
    /** Number of words that have this word as an ancestor */
    descendantCount: number;
    /** Multiple meanings for this lexicon entry */
    meanings: LexiconMeaning[];
}

/**
 * Lightweight reference for lexicon selection UI.
 */
export interface LexiconReference {
    id: number;
    lemma: string;
    pronunciation: string | null;
    meaning: string | null;
    meanings?: Pick<LexiconMeaning, 'meaning'>[];
}

// =============================================================================
// LEXICON MEANINGS TYPES
// =============================================================================

/**
 * A single meaning for a lexicon entry.
 * Stores multiple definitions, parts of speech, and usage notes for each word.
 */
export interface LexiconMeaning {
    id: number;
    lexicon_id: number;
    meaning: string;
    part_of_speech: string | null;
    usage_notes: string | null;
    definition_order: number;
}

/**
 * Input for creating a new lexicon meaning.
 */
export interface CreateLexiconMeaningInput {
    meaning: string;
    part_of_speech?: string;
    usage_notes?: string;
    definition_order?: number;
}

/**
 * A meaning row from the form (without ID/lexicon_id).
 */
export interface LexiconMeaningFormRow {
    meaning: string;
    part_of_speech?: string;
    usage_notes?: string;
}

// =============================================================================
// LEXICON FORM DATA TYPES (UI ↔ DB Bridge)
// =============================================================================

/**
 * Form data for creating a lexicon entry.
 */
export interface LexiconFormData {
    lemma: string;
    pronunciation?: string;
    isNative: boolean;
    autoSpell: boolean;
    /** @deprecated Use meanings array instead */
    meaning?: string;
    partOfSpeech?: string;
    notes?: string;
    /** Multiple meanings for this word */
    meanings?: LexiconMeaningFormRow[];
    /** Selected grapheme IDs in order for spelling */
    spellingGraphemeIds: number[];
    /** Ancestor entries */
    ancestors: LexiconAncestorFormRow[];
}

/**
 * A single ancestor row from the form.
 */
export interface LexiconAncestorFormRow {
    ancestorId: number;
    ancestryType: AncestryType;
}

// =============================================================================
// AUTO-SPELL EXTENDED TYPES (Virtual Glyph Support)
// =============================================================================

/**
 * Extended auto-spell result that supports virtual IPA glyph fallbacks.
 * Used when auto-spell cannot match all pronunciation characters to graphemes.
 */
export interface AutoSpellResultExtended {
    success: boolean;
    /** Ordered spelling entries (may include virtual glyphs) */
    spelling: AutoSpellEntry[];
    /** Phoneme segments matched (for debugging/display) */
    segments: string[];
    /** Any unmatched portions (empty when using fallback) */
    unmatchedParts: string[];
    /** Error message if not successful */
    error?: string;
    /** Whether the result includes virtual IPA fallback glyphs */
    hasVirtualGlyphs: boolean;
}

/**
 * A single entry in the extended auto-spell result.
 * Can represent either a real grapheme or a virtual IPA fallback.
 */
export interface AutoSpellEntry {
    /** Grapheme ID (positive for real, negative for virtual) */
    grapheme_id: number;
    /** Position in the spelling sequence */
    position: number;
    /** Whether this is a virtual IPA fallback glyph */
    isVirtual: boolean;
    /** The IPA character (only present for virtual glyphs) */
    ipaCharacter?: string;
}

// =============================================================================
// PHRASE TRANSLATION TYPES (Ephemeral Translation)
// =============================================================================

/**
 * Represents a single word from an input phrase.
 */
export interface PhraseWord {
    /** Original word from input phrase */
    originalWord: string;
    /** Normalized word (lowercase, trimmed) */
    normalizedWord: string;
    /** Position in the phrase (0-indexed) */
    position: number;
    /** What the token is; older callers that only produced words may omit it (= 'word'). */
    kind?: 'word' | 'punctuation' | 'line-break';
    /**
     * For punctuation tokens: which punctuation setting governs the mark.
     * Resolved by the tokenizer because a straight quote is an opening quote
     * at the start of a word and a closing quote at its end.
     */
    punctuationKey?: keyof import('./api/types').PunctuationSettings;
}

/**
 * Translation result for a single word in a phrase.
 */
export interface PhraseWordTranslation {
    /** Original word */
    word: PhraseWord;
    /** Translation result type */
    type: 'lexicon' | 'autospell';
    /** Lexicon entry if found */
    lexiconEntry?: LexiconComplete;
    /** Spelling display entries */
    spellingDisplay: SpellingDisplayEntry[];
    /** Whether uses virtual glyphs */
    hasVirtualGlyphs: boolean;
}

/**
 * Complete result of translating an English phrase to conlang.
 * This is ephemeral - computed on-demand, not persisted to database.
 */
export interface PhraseTranslationResult {
    /** Original input phrase */
    originalPhrase: string;
    /** Normalized phrase */
    normalizedPhrase: string;
    /** Individual word translations */
    wordTranslations: PhraseWordTranslation[];
    /** Combined spelling for display (includes word separators) */
    combinedSpelling: SpellingDisplayEntry[];
    /** Whether any word uses virtual glyphs */
    hasVirtualGlyphs: boolean;
    /** Translation timestamp */
    timestamp: string;
}

// Re-export punctuation types for convenience
export type { PunctuationConfig, PunctuationSettings } from './api/types';

