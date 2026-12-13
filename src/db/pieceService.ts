/**
 * Glyph Piece Service
 *
 * CRUD for `glyph_pieces` (schema v10) — reusable glyph PARTS the user saves
 * from the editor palette ("My pieces"). A piece is a standalone named SVG with
 * no composition or usage relationships, so deletion is unconditional (unlike a
 * glyph, which a grapheme may depend on).
 */

import { getDatabase } from './database';
import { withTransaction } from './utils/transaction';
import { execRows, execScalar, lastInsertId, type SqlRecord } from './utils/sql';
import { sanitizeSvg, validateStringLength, LIMITS } from './utils/sanitize';
import type { GlyphPiece, CreateGlyphPieceInput, UpdateGlyphPieceInput } from './types';

const PIECE_COLUMNS = 'id, name, svg_data, created_at, updated_at';

function mapPiece(rec: SqlRecord): GlyphPiece {
    return {
        id: rec.id as number,
        name: rec.name as string,
        svg_data: rec.svg_data as string,
        created_at: rec.created_at as string,
        updated_at: rec.updated_at as string,
    };
}

/** Create a new saved piece. */
export function createGlyphPiece(input: CreateGlyphPieceInput): GlyphPiece {
    const db = getDatabase();
    validateStringLength(input.name, LIMITS.GLYPH_NAME, 'Piece name');
    validateStringLength(input.svg_data, LIMITS.SVG_DATA, 'SVG data');
    const sanitizedSvg = sanitizeSvg(input.svg_data);

    const pieceId = withTransaction(db, () => {
        db.run(`INSERT INTO glyph_pieces (name, svg_data) VALUES (?, ?)`, [input.name, sanitizedSvg]);
        return lastInsertId(db);
    });

    const piece = getGlyphPieceById(pieceId);
    if (!piece) throw new Error('Failed to create piece');
    return piece;
}

/** Get a piece by id. */
export function getGlyphPieceById(id: number): GlyphPiece | null {
    const db = getDatabase();
    const rows = execRows(db, `SELECT ${PIECE_COLUMNS} FROM glyph_pieces WHERE id = ?`, [id]);
    return rows.length > 0 ? mapPiece(rows[0]) : null;
}

/** Get every saved piece, newest first. */
export function getAllGlyphPieces(): GlyphPiece[] {
    const db = getDatabase();
    const rows = execRows(db, `SELECT ${PIECE_COLUMNS} FROM glyph_pieces ORDER BY created_at DESC, id DESC`);
    return rows.map(mapPiece);
}

/** Update a piece's name and/or SVG. Returns the updated piece, or null if missing. */
export function updateGlyphPiece(id: number, input: UpdateGlyphPieceInput): GlyphPiece | null {
    const db = getDatabase();
    const existing = getGlyphPieceById(id);
    if (!existing) return null;

    const sets: string[] = [];
    const params: (string | number)[] = [];
    if (input.name !== undefined) {
        validateStringLength(input.name, LIMITS.GLYPH_NAME, 'Piece name');
        sets.push('name = ?');
        params.push(input.name);
    }
    if (input.svg_data !== undefined) {
        validateStringLength(input.svg_data, LIMITS.SVG_DATA, 'SVG data');
        sets.push('svg_data = ?');
        params.push(sanitizeSvg(input.svg_data));
    }
    if (sets.length === 0) return existing;

    sets.push(`updated_at = datetime('now')`);
    params.push(id);
    withTransaction(db, () => {
        db.run(`UPDATE glyph_pieces SET ${sets.join(', ')} WHERE id = ?`, params);
    });
    return getGlyphPieceById(id);
}

/** Delete a piece. Returns true if a row was removed. Unconditional — a piece has no dependents. */
export function deleteGlyphPiece(id: number): boolean {
    const db = getDatabase();
    const existing = getGlyphPieceById(id);
    if (!existing) return false;
    withTransaction(db, () => {
        db.run(`DELETE FROM glyph_pieces WHERE id = ?`, [id]);
    });
    return true;
}

/** Count saved pieces. */
export function getGlyphPieceCount(): number {
    const db = getDatabase();
    return execScalar<number>(db, 'SELECT COUNT(*) FROM glyph_pieces') ?? 0;
}
