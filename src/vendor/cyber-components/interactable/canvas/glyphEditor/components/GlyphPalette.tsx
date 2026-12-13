/**
 * GlyphPalette — the reusable-parts panel below the canvas.
 *
 * Domain-free: the host passes `categories` (each a list of {id,name,svg,…}
 * pieces in the same 300-space wire format the editor stores). A tile shows the
 * piece rendered with `currentColor` (so thumbnails follow the theme), its name,
 * and — on an `editable` category — rename / delete controls. Click or press
 * Enter on a tile to insert; drag a tile onto the canvas to drop it at a point
 * (pointer-based, so it works with touch). The collapsed state is remembered
 * per-viewer in localStorage (guarded; never required).
 *
 * Insertion itself lives in the controller command; this component only reports
 * intent via `onInsert` (click) and `onDropInsert` (drag release, client coords).
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import classNames from 'classnames';

import IconButton from '../../../buttons/iconButton/iconButton';
import type { PaletteCategory, PalettePiece } from '../types';
import styles from '../glyphEditor.module.scss';

const DRAG_THRESHOLD = 6; // px before a press becomes a drag
const COLLAPSE_KEY = 'cyber.glyphEditor.palette.collapsed';
const SEARCH_MIN = 8; // show the search box once a category has more than this

export interface GlyphPaletteProps {
    categories: PaletteCategory[];
    disabled: boolean;
    defaultCollapsed: boolean;
    onInsert: (piece: PalettePiece) => void;
    onDropInsert: (piece: PalettePiece, clientX: number, clientY: number) => void;
    onRenamePiece?: (id: string, name: string) => Promise<void>;
    onDeletePiece?: (id: string) => Promise<void>;
}

function readCollapsed(fallback: boolean): boolean {
    try {
        const v = localStorage.getItem(COLLAPSE_KEY);
        return v == null ? fallback : v === '1';
    } catch {
        return fallback;
    }
}

export default function GlyphPalette(props: GlyphPaletteProps) {
    const { categories, disabled, defaultCollapsed, onInsert, onDropInsert, onRenamePiece, onDeletePiece } = props;

    const [collapsed, setCollapsed] = useState(() => readCollapsed(defaultCollapsed));
    const [activeId, setActiveId] = useState(() => categories[0]?.id ?? '');
    const [query, setQuery] = useState('');
    const [renaming, setRenaming] = useState<string | null>(null);
    const [renameValue, setRenameValue] = useState('');
    const [busyPiece, setBusyPiece] = useState<string | null>(null);
    const [pieceError, setPieceError] = useState<string | null>(null);

    // Keep a valid active category if the list changes.
    useEffect(() => {
        if (categories.length === 0) return;
        if (!categories.some((c) => c.id === activeId)) setActiveId(categories[0].id);
    }, [categories, activeId]);

    const toggleCollapsed = useCallback(() => {
        setCollapsed((c) => {
            const next = !c;
            try {
                localStorage.setItem(COLLAPSE_KEY, next ? '1' : '0');
            } catch {
                /* storage unavailable — state still works for this view */
            }
            return next;
        });
    }, []);

    const active = categories.find((c) => c.id === activeId) ?? categories[0];
    const pieces = useMemo(() => {
        if (!active) return [];
        const q = query.trim().toLowerCase();
        if (!q) return active.pieces;
        return active.pieces.filter((p) => p.name.toLowerCase().includes(q));
    }, [active, query]);

    // ── Pointer-based drag (touch-friendly) ──────────────────────────────────
    const dragRef = useRef<{ piece: PalettePiece; startX: number; startY: number; dragging: boolean } | null>(null);
    const [ghost, setGhost] = useState<{ piece: PalettePiece; x: number; y: number } | null>(null);
    const suppressClickRef = useRef(false);

    const onTilePointerDown = useCallback(
        (e: React.PointerEvent, piece: PalettePiece) => {
            if (disabled || renaming) return;
            dragRef.current = { piece, startX: e.clientX, startY: e.clientY, dragging: false };
        },
        [disabled, renaming],
    );

    useEffect(() => {
        if (!ghost && !dragRef.current) return undefined;
        const move = (e: PointerEvent) => {
            const d = dragRef.current;
            if (!d) return;
            if (!d.dragging && Math.hypot(e.clientX - d.startX, e.clientY - d.startY) > DRAG_THRESHOLD) {
                d.dragging = true;
            }
            if (d.dragging) setGhost({ piece: d.piece, x: e.clientX, y: e.clientY });
        };
        const up = (e: PointerEvent) => {
            const d = dragRef.current;
            dragRef.current = null;
            setGhost(null);
            if (d?.dragging) {
                suppressClickRef.current = true;
                onDropInsert(d.piece, e.clientX, e.clientY);
            }
        };
        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', up);
        return () => {
            window.removeEventListener('pointermove', move);
            window.removeEventListener('pointerup', up);
        };
    }, [ghost, onDropInsert]);

    const onTileClick = useCallback(
        (piece: PalettePiece) => {
            if (suppressClickRef.current) {
                suppressClickRef.current = false;
                return;
            }
            if (!disabled) onInsert(piece);
        },
        [disabled, onInsert],
    );

    const submitRename = useCallback(
        async (id: string) => {
            const name = renameValue.trim();
            setRenaming(null);
            if (!name || !onRenamePiece) return;
            setBusyPiece(id);
            setPieceError(null);
            try {
                await onRenamePiece(id, name);
            } catch {
                setPieceError('Could not rename that piece. Try again.');
            } finally {
                setBusyPiece(null);
            }
        },
        [renameValue, onRenamePiece],
    );

    const doDelete = useCallback(
        async (piece: PalettePiece) => {
            if (!onDeletePiece) return;
            // Confirmation is the consumer's (see `onDeletePiece` in types.ts).
            setBusyPiece(piece.id);
            setPieceError(null);
            try {
                await onDeletePiece(piece.id);
            } catch {
                setPieceError('Could not delete that piece. Try again.');
            } finally {
                setBusyPiece(null);
            }
        },
        [onDeletePiece],
    );

    if (categories.length === 0) return null;

    return (
        <div className={styles.palette}>
            <div className={styles.paletteHeader}>
                <button
                    type="button"
                    className={styles.paletteToggle}
                    onClick={toggleCollapsed}
                    aria-expanded={!collapsed}
                >
                    <i className={`bi bi-${collapsed ? 'chevron-right' : 'chevron-down'}`} aria-hidden="true" />
                    <span>Parts</span>
                </button>
            </div>

            {!collapsed && (
                <div className={styles.paletteBody}>
                    <div className={styles.paletteChips} role="tablist" aria-label="Part categories">
                        {categories.map((c) => (
                            <button
                                key={c.id}
                                type="button"
                                role="tab"
                                aria-selected={c.id === active?.id}
                                className={classNames(styles.chip, c.id === active?.id && styles.chipActive)}
                                onClick={() => {
                                    setActiveId(c.id);
                                    setQuery('');
                                }}
                            >
                                {c.label}
                            </button>
                        ))}
                    </div>

                    {active && active.pieces.length > SEARCH_MIN && (
                        <input
                            type="search"
                            className={styles.paletteSearch}
                            placeholder={`Search ${active.label}…`}
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            aria-label={`Search ${active.label}`}
                        />
                    )}

                    {pieceError && (
                        <div className={styles.paletteError} role="alert">
                            {pieceError}
                        </div>
                    )}

                    {pieces.length === 0 ? (
                        <p className={styles.paletteEmpty}>
                            {active?.editable
                                ? 'No saved pieces yet — select marks and use "Save as piece".'
                                : 'No matching parts.'}
                        </p>
                    ) : (
                        <div className={styles.paletteGrid}>
                            {pieces.map((piece) => (
                                <div key={piece.id} className={styles.tileWrap}>
                                    {renaming === piece.id ? (
                                        // A div, not a <form>: the editor renders inside the host's
                                        // form, and a nested <form> is invalid (dropped by the browser).
                                        <div className={styles.tileRename}>
                                            <input
                                                autoFocus
                                                className={styles.tileRenameInput}
                                                value={renameValue}
                                                onChange={(e) => setRenameValue(e.target.value)}
                                                onBlur={() => void submitRename(piece.id)}
                                                onKeyDown={(e) => {
                                                    if (e.key === 'Enter') {
                                                        e.preventDefault();
                                                        void submitRename(piece.id);
                                                    } else if (e.key === 'Escape') {
                                                        setRenaming(null);
                                                    }
                                                }}
                                                aria-label={`Rename ${piece.name}`}
                                            />
                                        </div>
                                    ) : (
                                        <button
                                            type="button"
                                            className={styles.tile}
                                            disabled={disabled || busyPiece === piece.id}
                                            title={`Insert ${piece.name}`}
                                            aria-label={`Insert ${piece.name}`}
                                            onPointerDown={(e) => onTilePointerDown(e, piece)}
                                            onClick={() => onTileClick(piece)}
                                        >
                                            <span
                                                className={styles.tileThumb}
                                                aria-hidden="true"
                                                // Pieces are the editor's own sanitized 300-space wire format.
                                                dangerouslySetInnerHTML={{ __html: piece.svg }}
                                            />
                                            <span className={styles.tileName}>{piece.name}</span>
                                        </button>
                                    )}

                                    {active?.editable && renaming !== piece.id && (
                                        <div className={styles.tileActions}>
                                            <IconButton
                                                iconName="pencil"
                                                iconSize={11}
                                                title={`Rename ${piece.name}`}
                                                aria-label={`Rename ${piece.name}`}
                                                className={styles.tileAction}
                                                disabled={disabled || busyPiece === piece.id}
                                                onClick={() => {
                                                    setRenameValue(piece.name);
                                                    setRenaming(piece.id);
                                                }}
                                            />
                                            <IconButton
                                                iconName="trash"
                                                iconSize={11}
                                                title={`Delete ${piece.name}`}
                                                aria-label={`Delete ${piece.name}`}
                                                className={classNames(styles.tileAction, styles.tileActionDanger)}
                                                disabled={disabled || busyPiece === piece.id}
                                                onClick={() => void doDelete(piece)}
                                            />
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {ghost && (
                <span
                    className={styles.paletteGhost}
                    style={{ left: ghost.x, top: ghost.y }}
                    aria-hidden="true"
                    dangerouslySetInnerHTML={{ __html: ghost.piece.svg }}
                />
            )}
        </div>
    );
}
