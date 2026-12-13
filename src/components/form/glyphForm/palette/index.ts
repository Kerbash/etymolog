/**
 * The glyph-editor palette for etymolog: the built-in stroke/component library
 * plus the user's saved "My pieces" lane (persisted in `glyph_pieces`). Returns
 * everything `GlyphEditor`'s palette props need.
 */

import { useCallback, useMemo } from 'react';

import type { PaletteCategory } from '@vendor/cyber-components/interactable/canvas/glyphEditor';
import { useConfirm } from '../../../shared';
import { BUILTIN_PALETTE } from './builtins';
import { usePieces } from './usePieces';

export interface UsePaletteResult {
    categories: PaletteCategory[];
    onSavePiece: (piece: { name: string; svg: string }) => Promise<void>;
    onRenamePiece: (id: string, name: string) => Promise<void>;
    onDeletePiece: (id: string) => Promise<void>;
}

export function usePalette(): UsePaletteResult {
    const { pieces, savePiece, renamePiece, deletePiece } = usePieces();
    const confirm = useConfirm();

    // The editor leaves confirmation to us, so deleting uses the app's own
    // dialog like every other destructive action here (never window.confirm).
    const confirmAndDelete = useCallback(
        async (id: string) => {
            const name = pieces.find((p) => p.id === id)?.name ?? 'this piece';
            const ok = await confirm({
                title: 'Delete this piece?',
                message: `“${name}” will be removed from My pieces. Glyphs that already use it keep their drawing.`,
                confirmLabel: 'Delete piece',
                cancelLabel: 'Keep it',
                tone: 'danger',
            });
            if (ok) await deletePiece(id);
        },
        [pieces, confirm, deletePiece],
    );

    const categories = useMemo<PaletteCategory[]>(
        () => [
            ...BUILTIN_PALETTE,
            { id: 'mine', label: 'My pieces', editable: true, pieces },
        ],
        [pieces],
    );

    return { categories, onSavePiece: savePiece, onRenamePiece: renamePiece, onDeletePiece: confirmAndDelete };
}

export { BUILTIN_PALETTE } from './builtins';
export { usePieces } from './usePieces';
