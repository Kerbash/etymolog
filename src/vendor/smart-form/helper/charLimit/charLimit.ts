/**
 * @fileoverview Shared character-limit utilities for SmartForm text inputs.
 *
 * `FancyTextInput` (native `<input>`/`<textarea>`) and rich-text editors
 * show a "count / max" readout and cap
 * input. The plumbing used to be copy-pasted in each; this module is the single
 * home for it so the complex parts (especially the contenteditable cap, which
 * has no native `maxLength`) are written and tested once.
 *
 * What's shared here:
 *  - {@link resolveMaxLength} — explicit prop vs validator `htmlAttrs` fallback.
 *  - {@link formatCharCount} / {@link charCountAriaLabel} — counter text + a11y.
 *  - {@link createCharLimitEditorProps} — ProseMirror `editorProps` that cap a
 *    rich editor's VISIBLE length, *truncating* over-long input instead of
 *    rejecting it.
 *
 * The COUNT itself isn't computed here — each input reads it from its own
 * source (a native input's `value.length` vs a ProseMirror `doc.textContent`),
 * which genuinely differ — and the LOOK stays caller-owned (each input passes
 * its own `.wordCounter` class). This module unifies the logic, not the style.
 */

/** Minimal structural shape of the `utils` SmartForm hands each field. */
interface MaxLengthUtils {
    validationOptions?: {
        htmlAttrs?: { maxLength?: number };
    } | null;
}

/**
 * Resolve the effective character cap: an explicit `maxLength` prop wins,
 * otherwise fall back to the field validator's `htmlAttrs.maxLength`. Returns
 * `undefined` when neither is set (uncapped).
 */
export function resolveMaxLength(
    maxLength: number | undefined,
    utils: MaxLengthUtils | null | undefined,
): number | undefined {
    return maxLength ?? utils?.validationOptions?.htmlAttrs?.maxLength ?? undefined;
}

/** Counter readout: `"<count> / <max>"`, or `"<count> / ∞"` when uncapped. */
export function formatCharCount(count: number, maxLength?: number): string {
    return `${count} / ${maxLength ?? '∞'}`;
}

/** Accessible label for the counter, e.g. `"Character count: 12 of 64"`. */
export function charCountAriaLabel(count: number, maxLength?: number): string {
    return `Character count: ${count} of ${maxLength ?? 'unlimited'}`;
}

// ── Visible-length counting (grapheme-aware) ──────────────────────────────
//
// A "character" the user sees — a grapheme cluster — is NOT a UTF-16 code unit.
// An emoji like 😊 is 2 code units; a flag 🇺🇸 or skin-toned 👍🏽 is several. If the
// cap counted code units, a 2-unit emoji couldn't fit in the last 1 unit and
// the field would jam one short of the limit. Counting grapheme clusters makes
// "64 characters" mean 64 *visible* characters — emoji included.
//
// Any server-side cap should count the same way, so the editor, the
// counter, and the save validation all agree — keep them in sync.

const graphemeSegmenter =
    typeof Intl !== 'undefined' && 'Segmenter' in Intl
        ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
        : null;

/** Split into grapheme clusters (falls back to code points pre-Segmenter). */
function graphemes(text: string): string[] {
    if (graphemeSegmenter) return Array.from(graphemeSegmenter.segment(text), (s) => s.segment);
    return Array.from(text); // code-point fallback (still treats a basic emoji as 1)
}

/** Count of visible characters (grapheme clusters), e.g. `"a😊b"` → 3. */
export function visibleLength(text: string): number {
    return graphemes(text).length;
}

/** First `n` visible characters, never splitting a grapheme cluster. */
function truncateVisible(text: string, n: number): string {
    return graphemes(text).slice(0, n).join('');
}

/**
 * Build ProseMirror `editorProps` handlers that cap a contenteditable editor's
 * VISIBLE text length (`doc.textContent.length`, markup excluded).
 *
 * Unlike a native `<input maxLength>` (which the browser enforces for free),
 * a TipTap/ProseMirror editor has no built-in cap — so this replicates that
 * behaviour: input that would push the field past the cap is **truncated to
 * fit** rather than rejected wholesale. Deletions and selection-replacements
 * that stay within the cap pass straight through.
 *
 * `getLimit` is read live on every event, so the cap can change at runtime
 * without tearing down + recreating the editor (which would reset content).
 *
 * Handlers covered: typing/IME (`handleTextInput`), paste (`handlePaste`), and
 * external drop (`handleDrop`). Internal drag-moves don't grow the doc, so
 * they're left alone.
 *
 * Types are intentionally loose (`any` for the ProseMirror `view`/`slice`):
 * the editor library's `view`/`slice` types aren't imported here, and the
 * editorProps object is structurally validated at the call site.
 */
export function createCharLimitEditorProps(getLimit: () => number | undefined) {
    /**
     * Replace the range [from,to] with at most `room` chars of `text`.
     * Returns `true` when it handled the event (truncated or fully swallowed),
     * `false` to let ProseMirror apply the change normally (it fits).
     */
    const capInsert = (view: any, from: number, to: number, text: string): boolean => {
        const limit = getLimit();
        if (limit == null) return false;
        const doc = view.state.doc;
        // Everything is measured in VISIBLE characters (grapheme clusters), so
        // an emoji counts as 1 and the field fills to exactly the cap.
        const replaced = visibleLength(doc.textBetween(from, to));
        const room = limit - (visibleLength(doc.textContent) - replaced);
        if (visibleLength(text) <= room) return false; // fits — let ProseMirror handle it
        if (room <= 0) return true; // no room — swallow the input entirely
        const truncated = truncateVisible(text, room); // grapheme-safe slice
        view.dispatch(view.state.tr.insertText(truncated, from, to));
        return true; // truncated insert applied
    };

    return {
        handleTextInput(view: any, from: number, to: number, text: string) {
            return capInsert(view, from, to, text);
        },
        handlePaste(view: any, _event: ClipboardEvent, slice: any) {
            const { from, to } = view.state.selection;
            const text = slice.content.textBetween(0, slice.content.size, '\n');
            return capInsert(view, from, to, text);
        },
        handleDrop(view: any, event: DragEvent, slice: any, moved: boolean) {
            if (moved) return false; // internal move — doesn't grow the doc
            const text = slice.content.textBetween(0, slice.content.size, '\n');
            // Drop lands wherever the cursor is, not at the selection — resolve
            // the document position from the pointer coordinates.
            const dropPos = view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos;
            if (dropPos == null) return true; // can't resolve target — block to stay safe
            return capInsert(view, dropPos, dropPos, text);
        },
    };
}
