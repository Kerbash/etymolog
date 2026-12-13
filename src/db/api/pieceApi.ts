/**
 * Glyph Piece API
 *
 * ApiResponse-wrapped layer over `pieceService` for saved reusable glyph parts
 * ("My pieces", schema v10). Mirrors `glyphApi`'s shape.
 */

import type { ApiResponse, ApiErrorCode } from './types';
import type { GlyphPiece } from '../types';
import {
    createGlyphPiece as serviceCreate,
    getAllGlyphPieces as serviceGetAll,
    updateGlyphPiece as serviceUpdate,
    deleteGlyphPiece as serviceDelete,
} from '../pieceService';
import { isDatabaseInitialized } from '../database';

export interface CreateGlyphPieceRequest {
    name: string;
    svg_data: string;
}
export interface UpdateGlyphPieceRequest {
    name?: string;
    svg_data?: string;
}
export interface GlyphPieceListResponse {
    pieces: GlyphPiece[];
    total: number;
}

export interface PieceApi {
    create(request: CreateGlyphPieceRequest): ApiResponse<GlyphPiece>;
    getAll(): ApiResponse<GlyphPieceListResponse>;
    update(id: number, request: UpdateGlyphPieceRequest): ApiResponse<GlyphPiece>;
    delete(id: number): ApiResponse<void>;
}

function err<T>(code: ApiErrorCode, message: string): ApiResponse<T> {
    return { success: false, error: { code, message } };
}
function ok<T>(data: T): ApiResponse<T> {
    return { success: true, data };
}
function dbGuard<T>(): ApiResponse<T> | null {
    if (!isDatabaseInitialized()) return err<T>('DB_NOT_INITIALIZED', 'Database not initialized. Call initDatabase() first.');
    return null;
}

function create(request: CreateGlyphPieceRequest): ApiResponse<GlyphPiece> {
    const guard = dbGuard<GlyphPiece>();
    if (guard) return guard;
    if (!request.name || request.name.trim() === '') return err('VALIDATION_ERROR', 'Piece name is required');
    if (!request.svg_data || request.svg_data.trim() === '') return err('VALIDATION_ERROR', 'SVG data is required');
    try {
        return ok(serviceCreate({ name: request.name.trim(), svg_data: request.svg_data }));
    } catch (e) {
        return err('OPERATION_FAILED', e instanceof Error ? e.message : 'Failed to create piece');
    }
}

function getAll(): ApiResponse<GlyphPieceListResponse> {
    const guard = dbGuard<GlyphPieceListResponse>();
    if (guard) return guard;
    try {
        const pieces = serviceGetAll();
        return ok({ pieces, total: pieces.length });
    } catch (e) {
        return err('OPERATION_FAILED', e instanceof Error ? e.message : 'Failed to list pieces');
    }
}

function update(id: number, request: UpdateGlyphPieceRequest): ApiResponse<GlyphPiece> {
    const guard = dbGuard<GlyphPiece>();
    if (guard) return guard;
    if (request.name !== undefined && request.name.trim() === '') return err('VALIDATION_ERROR', 'Piece name cannot be empty');
    try {
        const piece = serviceUpdate(id, {
            name: request.name?.trim(),
            svg_data: request.svg_data,
        });
        if (!piece) return err('NOT_FOUND', `Piece with id ${id} not found`);
        return ok(piece);
    } catch (e) {
        return err('OPERATION_FAILED', e instanceof Error ? e.message : 'Failed to update piece');
    }
}

function deletePiece(id: number): ApiResponse<void> {
    const guard = dbGuard<void>();
    if (guard) return guard;
    try {
        const removed = serviceDelete(id);
        if (!removed) return err('NOT_FOUND', `Piece with id ${id} not found`);
        return ok(undefined);
    } catch (e) {
        return err('OPERATION_FAILED', e instanceof Error ? e.message : 'Failed to delete piece');
    }
}

export const pieceApi: PieceApi = {
    create,
    getAll,
    update,
    delete: deletePiece,
};
