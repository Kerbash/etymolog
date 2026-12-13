/**
 * usePieces — the "My pieces" data hook for the glyph editor palette.
 *
 * Wraps `etymologApi.piece` (UI → API → service → sql.js) with local state and
 * a refresh after each mutation, and exposes handlers in the shape the editor's
 * palette props expect: a piece id is a STRING at the editor boundary (mapped to
 * the numeric DB id here). Mutations REJECT on failure so the editor can show a
 * visible error (project no-silent-failure rule).
 */

import { useCallback, useState } from 'react';

import { etymologApi } from '../../../../db/api';
import type { PalettePiece } from '@vendor/cyber-components/interactable/canvas/glyphEditor';

export interface UsePiecesResult {
    pieces: PalettePiece[];
    refresh: () => void;
    savePiece: (input: { name: string; svg: string }) => Promise<void>;
    renamePiece: (id: string, name: string) => Promise<void>;
    deletePiece: (id: string) => Promise<void>;
}

function loadPieces(): PalettePiece[] {
    const res = etymologApi.piece.getAll();
    if (!res.success || !res.data) return [];
    return res.data.pieces.map((p) => ({
        id: String(p.id),
        name: p.name,
        svg: p.svg_data,
    }));
}

export function usePieces(): UsePiecesResult {
    // The API is synchronous, so the first list is read at mount (lazy initial
    // state) instead of in an effect; `refresh` re-reads after each mutation.
    const [pieces, setPieces] = useState<PalettePiece[]>(loadPieces);

    const refresh = useCallback(() => {
        setPieces(loadPieces());
    }, []);

    const savePiece = useCallback(
        async ({ name, svg }: { name: string; svg: string }) => {
            const res = etymologApi.piece.create({ name, svg_data: svg });
            if (!res.success) throw new Error(res.error?.message ?? 'Failed to save piece');
            refresh();
        },
        [refresh],
    );

    const renamePiece = useCallback(
        async (id: string, name: string) => {
            const res = etymologApi.piece.update(Number(id), { name });
            if (!res.success) throw new Error(res.error?.message ?? 'Failed to rename piece');
            refresh();
        },
        [refresh],
    );

    const deletePiece = useCallback(
        async (id: string) => {
            const res = etymologApi.piece.delete(Number(id));
            if (!res.success) throw new Error(res.error?.message ?? 'Failed to delete piece');
            refresh();
        },
        [refresh],
    );

    return { pieces, refresh, savePiece, renamePiece, deletePiece };
}
