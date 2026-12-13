/**
 * Database Module Exports
 *
 * Re-exports all database-related functionality for easy importing.
 *
 * Architecture: Glyph → Grapheme → Phoneme
 * - Glyph: Atomic visual symbol (SVG drawing) - reusable
 * - Grapheme: Composition of glyphs - represents a written character
 * - Phoneme: Pronunciation associated with a grapheme
 *
 * Two-Layer Architecture:
 * - Frontend Layer: React components use EtymologContext via useEtymolog() hook
 * - Backend Layer: API layer wraps database services with standardized responses
 *
 * @example
 * // New recommended approach (via context)
 * import { useEtymolog, EtymologProvider } from '../db';
 * const { api, data, isLoading } = useEtymolog();
 *
 * // Service layer (direct imports) - used by tests and the API layer
 * import { initDatabase, createGlyph, createGrapheme } from '../db';
 */

// =============================================================================
// CONTEXT & API (Recommended - Two-Layer Architecture)
// =============================================================================
export {
    // Context Provider
    EtymologProvider,
    // Main hook
    useEtymolog,
    // Convenience hooks
    useEtymologApi,
    useEtymologData,
    useEtymologSettings,
    useEtymologStatus,
    // Non-throwing: the block scheme inside a provider, null outside one
    useOptionalBlockScheme,
    // Types
    type EtymologContextValue,
    type EtymologData,
} from './context';

export {
    // Full API object
    etymologApi,
    // Individual APIs
    glyphApi,
    graphemeApi,
    phonemeApi,
    settingsApi,
    databaseApi,
    // API Types
    type ApiResponse,
    type ApiError,
    type ApiErrorCode,
    type EtymologSettings,
    type EtymologApi,
    type GlyphApi,
    type GraphemeApi,
    type PhonemeApi,
    type SettingsApi,
    type DatabaseApi,
    // Punctuation types
    type PunctuationConfig,
    type PunctuationSettings,
    DEFAULT_PUNCTUATION_CONFIG,
    DEFAULT_PUNCTUATION_SETTINGS,
    // Custom chart types
    type BasicChartDefinition,
    type SyllabaryChartDefinition,
    type CustomChartDefinition,
    // Request/Response types
    type CreateGlyphRequest,
    type UpdateGlyphRequest,
    type CreateGraphemeRequest,
    type CreateGraphemeResult,
    type UpdateGraphemeRequest,
    type AddPhonemeRequest,
    type UpdatePhonemeRequest,
    type ReplacePhonemesRequest,
    type ReplacePhonemesResult,
    type DeleteGraphemeResult,
    // Constants
    DEFAULT_SETTINGS,
} from './api';

// =============================================================================
// DATABASE MANAGEMENT (Legacy - for backwards compatibility)
// =============================================================================
export {
    initDatabase,
    getDatabase,
    isDatabaseInitialized,
    persistDatabase,
    persistDatabaseNow,
    exportDatabaseBytes,
    exportDatabaseFile,
    importDatabaseFile,
    closeDatabase,
    clearDatabase,
    resetDatabase,
    getDatabaseHealth,
    createDetachedDatabase,
    type DatabaseHealth,
} from './database';

export {
    getPersistenceState,
    subscribePersistence,
    flushPersist,
    type PersistenceState,
    type PersistenceStatus,
    type PersistenceErrorCode,
    type StorageAdapterKind,
} from './persistence';

export { withTransaction, getTransactionDepth, TransactionRollbackFailed } from './utils/transaction';

// =============================================================================
// TYPE DEFINITIONS
// =============================================================================
export type {
    // Glyph types
    Glyph,
    CreateGlyphInput,
    UpdateGlyphInput,
    GlyphWithUsage,
    GlyphReference,
    // Grapheme types
    Grapheme,
    CreateGraphemeInput,
    UpdateGraphemeInput,
    GraphemeGlyph,
    CreateGraphemeGlyphInput,
    GraphemeWithGlyphs,
    GraphemeWithPhonemes,
    GraphemeComplete,
    // Grapheme variant types (schema v9)
    VariantGroup,
    GraphemeVariant,
    GraphemeVariantWithGlyphs,
    CreateGraphemeVariantInput,
    UpdateGraphemeVariantInput,
    CreateVariantGroupInput,
    UpdateVariantGroupInput,
    // Phoneme types
    Phoneme,
    CreatePhonemeInput,
    UpdatePhonemeInput,
    // Lexicon types
    Lexicon,
    LexiconSpelling,
    LexiconAncestry,
    LexiconWithSpelling,
    LexiconWithAncestry,
    LexiconWithDescendants,
    LexiconComplete,
    LexiconAncestorEntry,
    LexiconDescendantEntry,
    LexiconAncestryNode,
    LexiconWithUsage,
    LexiconReference,
    CreateLexiconInput,
    UpdateLexiconInput,
    CreateLexiconSpellingInput,
    CreateLexiconAncestryInput,
    AncestryType,
    SpellingDisplayEntry,
    // Form types
    GlyphFormData,
    GraphemeFormData,
    PronunciationFormRow,
    LexiconFormData,
    LexiconAncestorFormRow
} from './types';

// =============================================================================
// GLYPH CRUD OPERATIONS
// =============================================================================
export {
    createGlyph,
    getGlyphById,
    getAllGlyphs,
    getAllGlyphsWithUsage,
    getGlyphReferences,
    searchGlyphsByName,
    updateGlyph,
    deleteGlyph,
    forceDeleteGlyph,
    getGlyphCount,
    glyphNameExists,
    cleanupOrphanedGlyphs
} from './glyphService';

// =============================================================================
// GLYPH PIECE CRUD OPERATIONS (saved reusable parts, schema v10)
// =============================================================================
export {
    createGlyphPiece,
    getGlyphPieceById,
    getAllGlyphPieces,
    updateGlyphPiece,
    deleteGlyphPiece,
    getGlyphPieceCount,
} from './pieceService';

// =============================================================================
// GRAPHEME CRUD OPERATIONS
// =============================================================================
export {
    createGrapheme,
    getGraphemeById,
    getGraphemeWithGlyphs,
    getGraphemeWithPhonemes,
    getGraphemeComplete,
    getAllGraphemes,
    getAllGraphemesWithGlyphs,
    getAllGraphemesWithPhonemes,
    getAllGraphemesComplete,
    searchGraphemesByName,
    updateGrapheme,
    deleteGrapheme,
    getGraphemeCount,
    // Grapheme-Glyph relationships
    getGlyphsByGraphemeId,
    getGraphemeGlyphEntries,
    addGlyphToGrapheme,
    removeGlyphFromGrapheme,
    setGraphemeGlyphs,
    reorderGraphemeGlyphs
} from './graphemeService';

// =============================================================================
// GRAPHEME VARIANTS + VARIANT GROUPS (schema v9)
// =============================================================================
export {
    DEFAULT_VARIANT_NAME,
    createVariantGroup,
    updateVariantGroup,
    deleteVariantGroup,
    getVariantGroupById,
    getAllVariantGroups,
    getVariantGroupUsageCount,
    getVariantById,
    getVariantsByGraphemeId,
    getDefaultVariantId,
    loadVariantsByGrapheme,
    getVariantPinUsageCount,
    createVariant,
    updateVariant,
    setVariantGlyphs,
    setDefaultVariant,
    deleteVariant,
    type VariantGroupDeletionResult,
    type VariantDeletionResult
} from './variantService';

// =============================================================================
// BLOCK SCHEME (schema v9)
// =============================================================================
export {
    BLOCK_SCHEME_ROW_ID,
    getBlockScheme,
    saveBlockScheme,
    parseBlockSchemeDefinition,
    serializeBlockScheme,
    formatSchemeIssues
} from './blockSchemeService';

// =============================================================================
// PHONEME CRUD OPERATIONS
// =============================================================================
export {
    addPhoneme,
    getPhonemeById,
    getPhonemesByGraphemeId,
    updatePhoneme,
    deletePhoneme,
    deleteAllPhonemesForGrapheme,
    setGraphemePhonemes,
    getAutoSpellingPhonemes
} from './graphemeService';

// =============================================================================
// LEXICON CRUD OPERATIONS
// =============================================================================
export {
    createLexicon,
    getLexiconById,
    getLexiconWithSpelling,
    getLexiconWithAncestry,
    getLexiconWithDescendants,
    getLexiconComplete,
    getAllLexicon,
    getAllLexiconWithSpelling,
    getAllLexiconComplete,
    getAllLexiconWithUsage,
    searchLexicon,
    getLexiconByNative,
    updateLexicon,
    deleteLexicon,
    getLexiconCount,
    // Spelling operations
    getSpellingByLexiconId,
    getLexiconSpellingEntries,
    addSpellingToLexicon,
    setLexiconSpelling,
    clearLexiconSpelling,
    syncLexiconSpellingFromGlyphOrder,
    buildSpellingDisplay,
    setLexiconGlyphOrder,
    // Ancestry operations
    getAncestorsByLexiconId,
    getDescendantsByLexiconId,
    getLexiconAncestryEntries,
    addAncestorToLexicon,
    setLexiconAncestry,
    removeAncestorFromLexicon,
    clearLexiconAncestry,
    // Recursive ancestry
    getFullAncestryTree,
    getAllAncestorIds,
    getAllDescendantIds,
    wouldCreateCycle,
    // Grapheme deletion handling
    getLexiconEntriesUsingGrapheme,
    getAutoSpelledLexiconMentioning,
    handleGraphemeDeletion,
    handleVariantDeletion,
    getLexiconEntriesPinningVariant,
    getLexiconEntriesNeedingAttention,
    clearNeedsAttention
} from './lexiconService';

// =============================================================================
// RESPELL SERVICE (auto-spelled words follow the script)
// =============================================================================
export {
    respellAutoSpelledWords,
    phonemePatterns,
    EMPTY_RESPELL_REPORT,
    type RespellReport
} from './respellService';

// =============================================================================
// SPELLING UTILITIES
// =============================================================================
export {
    GRAPHEME_PREFIX,
    GRAPHEME_ENTRY_RE,
    isGraphemeEntry,
    extractGraphemeId,
    extractVariantId,
    createGraphemeEntry,
    parseSpellingEntry,
    parseGlyphOrder,
    extractGraphemeIds,
    toGlyphOrder,
    fromGlyphOrder,
    legacyToGlyphOrder,
    validateGlyphOrder,
    spellingContainsGrapheme,
    replaceGraphemeWithIpa,
    removeGraphemeFromSpelling,
    stripVariantPins,
    serializeGlyphOrder,
    deserializeGlyphOrder,
    type SpellingEntry,
    type ParsedSpellingEntry,
    type ExtractedGraphemeIds
} from './utils/spellingUtils';

// =============================================================================
// AUTO-SPELL SERVICE
// =============================================================================
export {
    generateSpellingFromPronunciation,
    generateSpellingWithFallback,
    previewAutoSpelling,
    getAvailablePhonemeMap,
    buildAutoSpellMappings,
    type AutoSpellResult,
    type PhonemeMapping
} from './autoSpellService';

// =============================================================================
// FORM HANDLERS
// =============================================================================
export {
    // Glyph form
    transformGlyphFormToInput,
    saveGlyph,
    validateGlyphForm,
    // Grapheme form
    transformGraphemeFormToInput,
    saveGrapheme,
    validateGraphemeForm,
    // Combined workflow (most common)
    saveGlyphAndGrapheme,
    validateCombinedForm,
    // Legacy support
    transformFormToGraphemeInput
} from './formHandler';

export type { CombinedGlyphGraphemeFormData } from './formHandler';
