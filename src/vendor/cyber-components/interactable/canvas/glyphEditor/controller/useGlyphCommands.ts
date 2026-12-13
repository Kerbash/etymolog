/**
 * useGlyphCommands — every editor command wired to the toolbar, options bar and
 * keyboard: tool switching, undo/redo/clear/delete, nudge, stroke-width (with
 * selection re-stroke), the transforms (flip / rotate / z-order / duplicate),
 * the clipboard (copy / cut / paste, in-memory + system), select-all, and the
 * view commands (zoom / fit / finish-tool). Extracted from the component
 * unchanged; it receives the editor's refs + core helpers.
 */

import { useCallback, type MutableRefObject } from 'react';

import { GlyphDocument, type InkItemData } from '../core/glyphDocument';
import { History } from '../core/history';
import type { ToolContext } from '../tools/toolRegistry';
import { TOOL_BY_ID } from '../tools';
import { flipItems, rotateItems, selectionBounds } from '../tools/transform';
import { toFilledArea } from '../core/geometry';
import { DEFAULT_GRID_SIZE, DOC_SIZE, OUTLINE_FLATTEN_TOLERANCE, PIECE_FIT_FRACTION } from '../core/constants';
import type { GlyphToolId, PalettePiece } from '../types';

export type BooleanOp = 'unite' | 'subtract' | 'intersect' | 'exclude';

export interface CommandDeps {
    docRef: MutableRefObject<GlyphDocument | null>;
    ctxRef: MutableRefObject<ToolContext | null>;
    historyRef: MutableRefObject<History | null>;
    selectionRef: MutableRefObject<paper.Item[]>;
    mutableRef: MutableRefObject<boolean>;
    clipboardRef: MutableRefObject<string | null>;
    gridSizeRef: MutableRefObject<number>;
    guideInsetRef: MutableRefObject<number>;
    strokeWidthRef: MutableRefObject<number>;
    activeToolRef: MutableRefObject<GlyphToolId>;
    commit: (label: string) => void;
    emit: (svg: string) => void;
    setSelection: (items: paper.Item[]) => void;
    syncView: () => void;
    refreshHistoryFlags: () => void;
    showNotice: (msg: string) => void;
    setActiveToolId: (id: GlyphToolId) => void;
    setToolBusy: (b: boolean) => void;
    setStrokeWidthState: (w: number) => void;
    /** Host callback: persist a new user piece. Rejection surfaces in the UI. */
    onSavePiece?: (piece: { name: string; svg: string }) => Promise<void>;
}

export function useGlyphCommands(deps: CommandDeps) {
    const {
        docRef, ctxRef, historyRef, selectionRef, mutableRef, clipboardRef, gridSizeRef, guideInsetRef,
        strokeWidthRef, activeToolRef, commit, emit, setSelection, syncView,
        refreshHistoryFlags, showNotice, setActiveToolId, setToolBusy, setStrokeWidthState, onSavePiece,
    } = deps;

    const changeTool = useCallback(
        (id: GlyphToolId) => {
            const ctx = ctxRef.current;
            if (id === activeToolRef.current || !ctx) return;
            const prev = TOOL_BY_ID[activeToolRef.current];
            if (prev.isBusy?.(ctx)) prev.finish?.(ctx);
            prev.deactivate?.(ctx);
            setToolBusy(false);
            activeToolRef.current = id;
            setActiveToolId(id);
            // Keep the selection for select AND node (the node tool edits it).
            if (id !== 'select' && id !== 'node') setSelection([]);
            TOOL_BY_ID[id].activate?.(ctx);
            // Select and Node act on existing marks only; on an empty canvas a
            // tap on them would otherwise look like it did nothing.
            if ((id === 'select' || id === 'node') && ctx.doc.inkLayer.children.length === 0) {
                showNotice(
                    id === 'select'
                        ? 'Nothing to select yet — draw a mark first, then tap it to move, resize or rotate it.'
                        : 'Nothing to edit yet — draw a mark first, then tap it to edit its points.',
                );
            }
        },
        [ctxRef, activeToolRef, setToolBusy, setActiveToolId, setSelection, showNotice],
    );

    const applySnapshot = useCallback(
        (svg: string) => {
            const doc = docRef.current;
            if (!doc) return;
            doc.importSvg(svg);
            setSelection([]);
            syncView();
        },
        [docRef, setSelection, syncView],
    );

    const doUndo = useCallback(() => {
        const ctx = ctxRef.current;
        if (ctx && TOOL_BY_ID[activeToolRef.current].isBusy?.(ctx)) {
            TOOL_BY_ID[activeToolRef.current].cancel?.(ctx);
            setToolBusy(false);
            return;
        }
        const svg = historyRef.current?.undo();
        if (svg == null) return;
        applySnapshot(svg);
        emit(svg);
        refreshHistoryFlags();
    }, [ctxRef, activeToolRef, historyRef, setToolBusy, applySnapshot, emit, refreshHistoryFlags]);

    const doRedo = useCallback(() => {
        const svg = historyRef.current?.redo();
        if (svg == null) return;
        applySnapshot(svg);
        emit(svg);
        refreshHistoryFlags();
    }, [historyRef, applySnapshot, emit, refreshHistoryFlags]);

    const doClear = useCallback(() => {
        const doc = docRef.current;
        if (!doc || !mutableRef.current) return;
        doc.inkLayer.removeChildren();
        setSelection([]);
        commit('clear');
    }, [docRef, mutableRef, commit, setSelection]);

    const deleteSelection = useCallback(() => {
        if (!mutableRef.current) return;
        const items = selectionRef.current;
        if (items.length === 0) return;
        for (const item of items) item.remove();
        setSelection([]);
        commit('delete');
    }, [mutableRef, selectionRef, commit, setSelection]);

    const nudge = useCallback(
        (dx: number, dy: number) => {
            const doc = docRef.current;
            if (!doc || !mutableRef.current) return;
            const items = selectionRef.current;
            if (items.length === 0) return;
            doc.activate();
            for (const item of items) item.translate(new doc.scope.Point(dx, dy));
            commit('nudge');
        },
        [docRef, mutableRef, selectionRef, commit],
    );

    const handleStrokeWidth = useCallback(
        (w: number) => {
            setStrokeWidthState(w);
            strokeWidthRef.current = w;
            const doc = docRef.current;
            const items = selectionRef.current;
            if (!doc || !mutableRef.current || items.length === 0) return;
            doc.activate();
            let changed = false;
            for (const item of items) {
                const data = item.data as InkItemData;
                // Stroke items (lines, shapes, pen AND pencil) take the new width.
                // Legacy filled outlines have no width to change.
                if (data?.paint === 'stroke') {
                    item.strokeWidth = w;
                    data.strokeWidth = w;
                    changed = true;
                }
            }
            if (changed) commit('width');
        },
        [setStrokeWidthState, strokeWidthRef, docRef, mutableRef, selectionRef, commit],
    );

    const withSelection = useCallback(
        (fn: (items: paper.Item[], doc: GlyphDocument) => void, label: string) => {
            const doc = docRef.current;
            const items = selectionRef.current;
            if (!doc || !mutableRef.current || items.length === 0) return;
            doc.activate();
            fn(items, doc);
            commit(label);
        },
        [docRef, mutableRef, selectionRef, commit],
    );

    const flipH = useCallback(() => withSelection((items) => flipItems(items, 'x'), 'flip-h'), [withSelection]);
    const flipV = useCallback(() => withSelection((items) => flipItems(items, 'y'), 'flip-v'), [withSelection]);
    const rotateCW = useCallback(() => withSelection((items) => rotateItems(items, 90), 'rotate-cw'), [withSelection]);
    const rotateCCW = useCallback(() => withSelection((items) => rotateItems(items, -90), 'rotate-ccw'), [withSelection]);
    const bringForward = useCallback(() => withSelection((items, doc) => doc.bringForward(items), 'z-forward'), [withSelection]);
    const sendBackward = useCallback(() => withSelection((items, doc) => doc.sendBackward(items), 'z-backward'), [withSelection]);

    const gridStep = useCallback(() => gridSizeRef.current || DEFAULT_GRID_SIZE, [gridSizeRef]);

    const duplicate = useCallback(() => {
        const doc = docRef.current;
        const items = selectionRef.current;
        if (!doc || !mutableRef.current || items.length === 0) return;
        doc.activate();
        const step = gridStep();
        const clones = doc.cloneItems(items, step, step);
        setSelection(clones);
        commit('duplicate');
    }, [docRef, mutableRef, selectionRef, commit, setSelection, gridStep]);

    const copy = useCallback(async () => {
        const doc = docRef.current;
        const items = selectionRef.current;
        if (!doc || items.length === 0) return;
        const svg = doc.exportItemsSvg(items);
        clipboardRef.current = svg;
        try {
            await navigator.clipboard?.writeText(svg);
        } catch {
            showNotice('Copied within the editor (system clipboard was blocked).');
        }
    }, [docRef, selectionRef, clipboardRef, showNotice]);

    const cut = useCallback(async () => {
        if (!mutableRef.current || selectionRef.current.length === 0) return;
        await copy();
        for (const item of selectionRef.current) item.remove();
        setSelection([]);
        commit('cut');
    }, [mutableRef, selectionRef, copy, setSelection, commit]);

    const paste = useCallback(async () => {
        const doc = docRef.current;
        if (!doc || !mutableRef.current) return;
        let svg: string | null = null;
        try {
            const text = await navigator.clipboard?.readText();
            if (text && /<svg[\s>]/i.test(text)) svg = text;
        } catch {
            /* fall back to the in-memory clipboard below */
        }
        if (!svg) svg = clipboardRef.current;
        if (!svg) {
            showNotice('Nothing to paste — copy something first (clipboard access may be blocked).');
            return;
        }
        const step = gridStep();
        const result = doc.addItemsFromSvg(svg, step, step);
        if (!result.ok) {
            showNotice("That clipboard content couldn't be pasted as a drawing.");
            return;
        }
        if (result.items.length === 0) return;
        changeTool('select');
        setSelection(result.items);
        commit('paste');
    }, [docRef, mutableRef, clipboardRef, showNotice, gridStep, changeTool, setSelection, commit]);

    const selectAll = useCallback(() => {
        const doc = docRef.current;
        if (!doc) return;
        const all = doc.inkLayer.children.filter(
            (c) => !c.clipMask && !(c.data as { preview?: boolean })?.preview,
        );
        setSelection(all);
    }, [docRef, setSelection]);

    const zoomBy = useCallback(
        (factor: number) => {
            const doc = docRef.current;
            if (!doc) return;
            doc.setZoom(doc.zoom * factor);
            syncView();
        },
        [docRef, syncView],
    );

    const fitView = useCallback(() => {
        docRef.current?.fit();
        syncView();
    }, [docRef, syncView]);

    const finishTool = useCallback(() => {
        const ctx = ctxRef.current;
        if (!ctx) return;
        TOOL_BY_ID[activeToolRef.current].finish?.(ctx);
        setToolBusy(false);
    }, [ctxRef, activeToolRef, setToolBusy]);

    // ── outline stroke + booleans ────────────────────────────────────────
    const outlineSelection = useCallback(() => {
        const doc = docRef.current;
        const items = selectionRef.current;
        if (!doc || !mutableRef.current || items.length === 0) return;
        doc.activate();
        const added: paper.Item[] = [];
        let changed = false;
        for (const item of items) {
            if ((item.data as InkItemData)?.paint !== 'stroke') {
                added.push(item);
                continue;
            }
            const outline = toFilledArea(doc.scope, item, OUTLINE_FLATTEN_TOLERANCE);
            if (!outline || outline.isEmpty()) {
                outline?.remove();
                added.push(item);
                continue;
            }
            item.remove();
            added.push(doc.addInkPath(outline, { paint: 'fill' }));
            changed = true;
        }
        if (changed) {
            setSelection(added);
            commit('outline');
        }
    }, [docRef, mutableRef, selectionRef, setSelection, commit]);

    const booleanOp = useCallback(
        (op: BooleanOp) => {
            const doc = docRef.current;
            if (!doc || !mutableRef.current) return;
            const items = selectionRef.current;
            if (items.length < 2) return;
            doc.activate();
            // Bottom-most first so `subtract` removes the front items from it.
            const ordered = [...items].sort((a, b) => a.index - b.index);
            const areas = ordered
                .map((it) => toFilledArea(doc.scope, it, OUTLINE_FLATTEN_TOLERANCE))
                .filter((a): a is paper.PathItem => !!a);
            if (areas.length < 2) {
                areas.forEach((a) => a.remove());
                return;
            }
            let result = areas[0];
            for (let i = 1; i < areas.length; i++) {
                const next =
                    op === 'unite'
                        ? result.unite(areas[i], { insert: false })
                        : op === 'subtract'
                          ? result.subtract(areas[i], { insert: false })
                          : op === 'intersect'
                            ? result.intersect(areas[i], { insert: false })
                            : result.exclude(areas[i], { insert: false });
                result.remove();
                result = next;
            }
            areas.forEach((a) => a.remove());
            if (result.isEmpty()) {
                result.remove();
                showNotice(
                    op === 'intersect'
                        ? 'No overlap — nothing to intersect.'
                        : 'That operation produced nothing — no change.',
                );
                return;
            }
            for (const it of items) it.remove();
            const added = doc.addInkPath(result, { paint: 'fill' });
            setSelection([added]);
            commit(`boolean-${op}`);
        },
        [docRef, mutableRef, selectionRef, setSelection, commit, showNotice],
    );

    // ── palette insert + save-as-piece ───────────────────────────────────
    /**
     * Insert a palette `piece` (a 300-space glyph SVG). With `atDoc` it drops
     * centred at that document point at the piece's authored size (the caller
     * snaps the point); otherwise it is scaled into `piece.defaultBox`, or — with
     * no box — centred in the cell at `PIECE_FIT_FRACTION` of it. Stroked items
     * take the current Width; filled items stay filled. Inserted on top, selected,
     * one undo step.
     */
    const insertPiece = useCallback(
        (piece: PalettePiece, atDoc?: { x: number; y: number }) => {
            const doc = docRef.current;
            if (!doc || !mutableRef.current) return;
            doc.activate();
            const res = doc.addItemsFromSvg(piece.svg, 0, 0);
            if (!res.ok || res.items.length === 0) {
                showNotice("That piece couldn't be inserted — it may be malformed.");
                return;
            }
            const items = res.items;
            const bounds = selectionBounds(items);
            // Only a true point (zero on BOTH axes) is degenerate; a pure
            // horizontal/vertical stroke legitimately has zero extent on one axis.
            if (!bounds || (bounds.width < 1e-6 && bounds.height < 1e-6)) {
                for (const it of items) it.remove();
                showNotice('That piece is empty.');
                return;
            }

            // Work out the target centre + uniform scale.
            let scale = 1;
            let cx: number;
            let cy: number;
            if (atDoc) {
                cx = atDoc.x;
                cy = atDoc.y;
            } else {
                const inset = DOC_SIZE * guideInsetRef.current;
                const hasCell = guideInsetRef.current > 0 && guideInsetRef.current < 0.5;
                const cellX = hasCell ? inset : 0;
                const cellY = hasCell ? inset : 0;
                const cellSize = hasCell ? DOC_SIZE - inset * 2 : DOC_SIZE;
                const box = piece.defaultBox ?? {
                    x: cellX,
                    y: cellY,
                    w: cellSize * PIECE_FIT_FRACTION,
                    h: cellSize * PIECE_FIT_FRACTION,
                };
                // When no box was given, box.w/h are a fraction of the cell but
                // positioned at the cell origin; centre within the whole cell.
                const boxCx = piece.defaultBox ? box.x + box.w / 2 : cellX + cellSize / 2;
                const boxCy = piece.defaultBox ? box.y + box.h / 2 : cellY + cellSize / 2;
                scale = Math.min(box.w / bounds.width, box.h / bounds.height);
                cx = boxCx;
                cy = boxCy;
            }

            if (scale !== 1) for (const it of items) it.scale(scale, scale, bounds.center);
            const nb = selectionBounds(items)!;
            const delta = new doc.scope.Point(cx - nb.center.x, cy - nb.center.y);
            for (const it of items) it.translate(delta);

            // Stroked items adopt the current Width; filled items stay as-is.
            const w = strokeWidthRef.current;
            for (const it of items) {
                const data = it.data as InkItemData;
                if (data?.paint === 'stroke') {
                    it.strokeWidth = w;
                    data.strokeWidth = w;
                }
            }

            changeTool('select');
            setSelection(items);
            commit('insert-piece');
        },
        [docRef, mutableRef, guideInsetRef, strokeWidthRef, showNotice, changeTool, setSelection, commit],
    );

    /**
     * Export the current selection as a reusable piece and hand it to the host to
     * persist. Keeps the items' ABSOLUTE 300-space placement (so a saved piece's
     * bounds are its natural `defaultBox`). Returns the host promise so the caller
     * can show success / failure; rejects when nothing is selected or no handler.
     */
    const saveSelectionAsPiece = useCallback(
        async (name: string): Promise<void> => {
            const doc = docRef.current;
            const items = selectionRef.current;
            if (!doc || items.length === 0) throw new Error('Nothing is selected to save.');
            if (!onSavePiece) throw new Error('Saving pieces is not available here.');
            const svg = doc.exportItemsSvg(items);
            await onSavePiece({ name: name.trim(), svg });
        },
        [docRef, selectionRef, onSavePiece],
    );

    return {
        outlineSelection,
        booleanOp,
        insertPiece,
        saveSelectionAsPiece,
        changeTool,
        doUndo,
        doRedo,
        doClear,
        deleteSelection,
        nudge,
        handleStrokeWidth,
        flipH,
        flipV,
        rotateCW,
        rotateCCW,
        bringForward,
        sendBackward,
        duplicate,
        copy,
        cut,
        paste,
        selectAll,
        zoomBy,
        fitView,
        finishTool,
    };
}
