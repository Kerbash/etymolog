/**
 * Glyph Piece Service tests — CRUD for saved reusable parts (schema v10).
 */

import { describe, it, expect, beforeAll, beforeEach } from 'vitest';

import { initDatabase, clearDatabase } from '../database';
import {
    createGlyphPiece,
    getGlyphPieceById,
    getAllGlyphPieces,
    updateGlyphPiece,
    deleteGlyphPiece,
    getGlyphPieceCount,
} from '../pieceService';

const SVG = '<svg viewBox="0 0 300 300"><path d="M100 100 L200 100" stroke="currentColor" fill="none"/></svg>';

describe('pieceService', () => {
    beforeAll(async () => {
        await initDatabase();
    });
    beforeEach(() => {
        clearDatabase();
    });

    it('creates and reads a piece back', () => {
        const piece = createGlyphPiece({ name: 'Line', svg_data: SVG });
        expect(piece.id).toBeGreaterThan(0);
        expect(piece.name).toBe('Line');
        expect(piece.created_at).toBeTruthy();
        const got = getGlyphPieceById(piece.id);
        expect(got?.name).toBe('Line');
        expect(got?.svg_data).toContain('<path');
    });

    it('lists pieces newest-first', () => {
        createGlyphPiece({ name: 'A', svg_data: SVG });
        createGlyphPiece({ name: 'B', svg_data: SVG });
        const all = getAllGlyphPieces();
        expect(all).toHaveLength(2);
        expect(getGlyphPieceCount()).toBe(2);
        // Newest (highest id) first.
        expect(all[0].name).toBe('B');
    });

    it('renames a piece', () => {
        const piece = createGlyphPiece({ name: 'Old', svg_data: SVG });
        const updated = updateGlyphPiece(piece.id, { name: 'New' });
        expect(updated?.name).toBe('New');
        expect(getGlyphPieceById(piece.id)?.name).toBe('New');
    });

    it('updates the svg', () => {
        const piece = createGlyphPiece({ name: 'P', svg_data: SVG });
        const next = '<svg viewBox="0 0 300 300"><path d="M50 50 L250 250" stroke="currentColor" fill="none"/></svg>';
        updateGlyphPiece(piece.id, { svg_data: next });
        expect(getGlyphPieceById(piece.id)?.svg_data).toContain('M50 50');
    });

    it('deletes a piece unconditionally', () => {
        const piece = createGlyphPiece({ name: 'Doomed', svg_data: SVG });
        expect(deleteGlyphPiece(piece.id)).toBe(true);
        expect(getGlyphPieceById(piece.id)).toBeNull();
        expect(getGlyphPieceCount()).toBe(0);
    });

    it('returns null / false for a missing piece', () => {
        expect(updateGlyphPiece(999, { name: 'x' })).toBeNull();
        expect(deleteGlyphPiece(999)).toBe(false);
    });

    it('rejects an over-long name', () => {
        expect(() => createGlyphPiece({ name: 'x'.repeat(5000), svg_data: SVG })).toThrow();
    });
});
