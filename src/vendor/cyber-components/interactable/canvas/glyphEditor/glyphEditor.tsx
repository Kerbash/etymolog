'use client';

/**
 * GlyphEditor — a Paper.js glyph drawing surface.
 *
 * A large, zoomable, pannable canvas
 * with freehand pencil, straight line / polyline, rectangle / ellipse / polygon
 * tools, a bezier pen, node (anchor/handle) editing, snapping, marquee + group
 * select / move / resize / rotate, flip / rotate / duplicate / clipboard /
 * z-order, typographic guides, undo/redo and a lossless 300-space SVG round-trip.
 *
 * This file is the thin VIEW. The logic lives in `controller/`:
 *   - `useGlyphController` — refs, state, Paper lifecycle, context, core helpers.
 *   - `useGlyphCommands` — every command (undo…clipboard…transforms).
 *   - `usePointerHandlers` — canvas pointer routing (tools, pan, pinch, hover).
 *   - `useGlyphKeyboard` — the keyboard layer.
 * and the chrome in `components/` (`GlyphTopBar`, `GlyphOptionsBar`,
 * `GlyphToolRail`). The overlay (`guideOverlay.tsx`) draws guides, snap feedback,
 * node anchors/handles and the transform box, tracking the view matrix.
 *
 * Modifier scheme: Shift = constrain (15° / square / circle), Alt = rect/ellipse
 * from centre (and cusp on the pen), Ctrl/Cmd (held) = bypass snapping.
 */

import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState, type CSSProperties } from 'react';
import classNames from 'classnames';

import styles from './glyphEditor.module.scss';
import { DEFAULT_GUIDE_INSET, DEFAULT_GRID_SIZE, ZOOM_STEP } from './core/constants';
import { TOOL_BY_ID } from './tools';
import type { ToolOverlay } from './core/overlayTypes';
import type { PalettePiece } from './types';
import GuideOverlay from './guideOverlay';
import GlyphTopBar from './components/GlyphTopBar';
import GlyphOptionsBar from './components/GlyphOptionsBar';
import GlyphToolRail from './components/GlyphToolRail';
import GlyphPalette from './components/GlyphPalette';
import { useGlyphController } from './controller/useGlyphController';
import { useGlyphCommands } from './controller/useGlyphCommands';
import { usePointerHandlers } from './controller/usePointerHandlers';
import { useGlyphKeyboard } from './controller/useGlyphKeyboard';
import type { GlyphEditorProps, GlyphEditorRef } from './types';

export type { GlyphEditorRef, GlyphEditorProps, GuideLine, GlyphToolId } from './types';

type Pt = { x: number; y: number };

/** Room the readout needs beside the cursor before it flips to the other side. */
const READOUT_ROOM = { x: 150, y: 40 };
const READOUT_OFFSET = 14;

/**
 * Place the cursor readout below-right of the cursor, flipping to the left /
 * above when that would run past the stage edge (which clips overflow).
 */
function readoutPosition(cursor: Pt, stage: HTMLElement | null): CSSProperties {
    const w = stage?.clientWidth ?? Infinity;
    const h = stage?.clientHeight ?? Infinity;
    const style: CSSProperties = {};
    if (cursor.x + READOUT_ROOM.x > w) style.right = w - cursor.x + READOUT_OFFSET;
    else style.left = cursor.x + READOUT_OFFSET;
    if (cursor.y + READOUT_ROOM.y > h) style.bottom = h - cursor.y + READOUT_OFFSET;
    else style.top = cursor.y + READOUT_OFFSET;
    return style;
}

const IMPORT_ERROR =
    "This drawing couldn't be loaded for editing — it may be malformed. Your saved version is unchanged.";

const GlyphEditor = forwardRef<GlyphEditorRef, GlyphEditorProps>(function GlyphEditor(props, ref) {
    const {
        disabled,
        readOnly,
        guideInset = DEFAULT_GUIDE_INSET,
        gridSize = DEFAULT_GRID_SIZE,
        guideLines = [],
        guideOverlay,
        palette,
        onSavePiece,
        onRenamePiece,
        onDeletePiece,
        paletteDefaultCollapsed = false,
        headerSlot,
        className,
    } = props;

    const c = useGlyphController(props);

    const commands = useGlyphCommands({
        docRef: c.docRef,
        ctxRef: c.ctxRef,
        historyRef: c.historyRef,
        selectionRef: c.selectionRef,
        mutableRef: c.mutableRef,
        clipboardRef: c.clipboardRef,
        gridSizeRef: c.gridSizeRef,
        guideInsetRef: c.guideInsetRef,
        strokeWidthRef: c.strokeWidthRef,
        activeToolRef: c.activeToolRef,
        commit: c.commit,
        emit: c.emit,
        setSelection: c.setSelection,
        syncView: c.syncView,
        refreshHistoryFlags: c.refreshHistoryFlags,
        showNotice: c.showNotice,
        setActiveToolId: c.setActiveToolId,
        setToolBusy: c.setToolBusy,
        setStrokeWidthState: c.setStrokeWidthState,
        onSavePiece,
    });

    const pointer = usePointerHandlers({
        docRef: c.docRef,
        ctxRef: c.ctxRef,
        canvasRef: c.canvasRef,
        rootRef: c.rootRef,
        mutableRef: c.mutableRef,
        activeToolRef: c.activeToolRef,
        spaceHeldRef: c.spaceHeldRef,
        setCursorScreen: c.setCursorScreen,
        syncView: c.syncView,
    });

    const { onKeyDown, onKeyUp } = useGlyphKeyboard({
        ctxRef: c.ctxRef,
        activeToolRef: c.activeToolRef,
        spaceHeldRef: c.spaceHeldRef,
        setToolBusy: c.setToolBusy,
        commands: {
            doUndo: commands.doUndo,
            doRedo: commands.doRedo,
            selectAll: commands.selectAll,
            duplicate: commands.duplicate,
            copy: commands.copy,
            cut: commands.cut,
            paste: commands.paste,
            changeTool: commands.changeTool,
            deleteSelection: commands.deleteSelection,
            clearSelection: () => c.setSelection([]),
            zoomBy: commands.zoomBy,
            fitView: commands.fitView,
            nudge: commands.nudge,
            bringForward: commands.bringForward,
            sendBackward: commands.sendBackward,
        },
    });

    // ── Imperative handle (getSvg / setSvg / clear) ──────────────────────────
    useImperativeHandle(
        ref,
        () => ({
            getSvg: () => c.docRef.current?.exportSvg() ?? c.lastEmittedRef.current ?? '',
            setSvg: (svg: string | null) => {
                const doc = c.docRef.current;
                if (!doc) return;
                const result = doc.importSvg(svg);
                if (!result.ok) {
                    c.setImportError(IMPORT_ERROR);
                    return;
                }
                c.setImportError(null);
                const out = doc.exportSvg();
                c.historyRef.current?.reset(out);
                c.lastEmittedRef.current = out;
                c.lastValueRef.current = svg ?? null;
                c.setSelection([]);
                c.syncView();
                c.refreshHistoryFlags();
            },
            clear: commands.doClear,
        }),
        [c, commands.doClear],
    );

    // ── Overlay geometry from the active tool (recomputed on tick) ───────────
    const toolOverlay: ToolOverlay | null = (() => {
        void c.overlayTick;
        void c.activeToolId;
        const ctx = c.ctxRef.current;
        if (!c.ready || !ctx) return null;
        try {
            return TOOL_BY_ID[c.activeToolRef.current].getOverlay?.(ctx) ?? null;
        } catch {
            return null;
        }
    })();

    // ── Save-as-piece inline prompt + palette drop insertion ─────────────────
    const [savePrompt, setSavePrompt] = useState<{ name: string; status: 'idle' | 'saving' | 'error' | 'done' } | null>(
        null,
    );

    const submitSave = useCallback(async () => {
        const name = savePrompt?.name.trim();
        if (!name) return;
        setSavePrompt({ name, status: 'saving' });
        try {
            await commands.saveSelectionAsPiece(name);
            setSavePrompt({ name, status: 'done' });
            setTimeout(() => setSavePrompt((s) => (s?.status === 'done' ? null : s)), 1600);
        } catch {
            setSavePrompt({ name, status: 'error' });
        }
    }, [savePrompt, commands]);

    const handleDropInsert = useCallback(
        (piece: PalettePiece, clientX: number, clientY: number) => {
            const canvas = c.canvasRef.current;
            const doc = c.docRef.current;
            if (!canvas || !doc) return;
            const rect = canvas.getBoundingClientRect();
            // Only drop when released over the canvas; else ignore (no insert).
            if (clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) return;
            const p = doc.viewToProject(clientX - rect.left, clientY - rect.top);
            const snapped = c.snapFor(p, false);
            c.clearSnap();
            commands.insertPiece(piece, { x: snapped.x, y: snapped.y });
        },
        [c, commands],
    );

    // ── Full screen ───────────────────────────────────────────────────────────
    // A fixed, full-viewport overlay of the editor root (works everywhere), ALSO
    // requesting the browser Fullscreen API when available. Both are kept in sync:
    // leaving native fullscreen (browser Esc) drops the overlay too.
    const [isFullscreen, setIsFullscreen] = useState(false);
    const isFullscreenRef = useRef(false);
    const prevScrollRef = useRef<{ x: number; y: number } | null>(null);
    useEffect(() => {
        isFullscreenRef.current = isFullscreen;
    }, [isFullscreen]);

    const enterFullscreen = useCallback(() => {
        if (isFullscreenRef.current) return;
        prevScrollRef.current = { x: window.scrollX, y: window.scrollY };
        setIsFullscreen(true);
        // Request native fullscreen too; the overlay stands alone if it's rejected.
        c.rootRef.current?.requestFullscreen?.().catch(() => {});
    }, [c.rootRef]);

    const exitFullscreen = useCallback(() => {
        if (!isFullscreenRef.current) return;
        setIsFullscreen(false);
        if (typeof document !== 'undefined' && document.fullscreenElement) {
            document.exitFullscreen?.().catch(() => {});
        }
    }, []);

    const toggleFullscreen = useCallback(() => {
        if (isFullscreenRef.current) exitFullscreen();
        else enterFullscreen();
    }, [enterFullscreen, exitFullscreen]);

    // Lock body scroll while open; restore scroll position on exit.
    useEffect(() => {
        if (!isFullscreen) return undefined;
        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => {
            document.body.style.overflow = prevOverflow;
            const s = prevScrollRef.current;
            if (s) window.scrollTo(s.x, s.y);
        };
    }, [isFullscreen]);

    // Follow the browser's native fullscreen state (so its Esc exits our mode).
    useEffect(() => {
        const onFsChange = () => {
            if (!document.fullscreenElement && isFullscreenRef.current) setIsFullscreen(false);
        };
        document.addEventListener('fullscreenchange', onFsChange);
        return () => document.removeEventListener('fullscreenchange', onFsChange);
    }, []);

    // Refit the canvas when the stage resizes on entering/leaving full screen.
    useEffect(() => {
        if (!c.ready) return undefined;
        const id = requestAnimationFrame(() => {
            const doc = c.docRef.current;
            const stage = c.stageRef.current;
            if (doc && stage && stage.clientWidth > 0) {
                doc.setViewSize(stage.clientWidth, stage.clientHeight || stage.clientWidth);
                c.syncView();
            }
        });
        return () => cancelAnimationFrame(id);
    }, [isFullscreen, c.ready, c.docRef, c.stageRef, c.syncView]);

    // Root key handling: F toggles full screen; Esc exits the overlay-only mode
    // (native fullscreen's own Esc is handled by the browser + fullscreenchange).
    const handleKeyDown = useCallback(
        (e: React.KeyboardEvent) => {
            const t = e.target as HTMLElement;
            const typing =
                t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement;
            if (!typing && !e.ctrlKey && !e.metaKey && !e.altKey && (e.key === 'f' || e.key === 'F')) {
                e.preventDefault();
                toggleFullscreen();
                return;
            }
            if (e.key === 'Escape' && isFullscreenRef.current && !document.fullscreenElement) {
                e.preventDefault();
                exitFullscreen();
                return;
            }
            onKeyDown(e);
        },
        [toggleFullscreen, exitFullscreen, onKeyDown],
    );

    const isDisabled = !!(disabled || readOnly);
    const activeTool = TOOL_BY_ID[c.activeToolId];
    const selectionCount = c.selectionRef.current.length;
    const hasSelection = selectionCount > 0;
    const showFill = !!activeTool.options?.includes('fill');
    const showSides = !!activeTool.options?.includes('sides');
    const showBrush = !!activeTool.options?.includes('brush');
    // Width is shown for every tool EXCEPT the eraser (which shows Brush). It is
    // deliberately NOT tied to the selection, so selecting an item never adds the
    // slider to the primary row and shifts the canvas (the Width slider still
    // re-widths a selected stroke when one is present). See GlyphOptionsBar.
    const showWidth = !showBrush;

    return (
        <div
            ref={c.rootRef}
            className={classNames(styles.root, isFullscreen && styles.fullscreen, className)}
            tabIndex={0}
            role="application"
            aria-label="Glyph editor"
            data-fullscreen={isFullscreen || undefined}
            onKeyDown={handleKeyDown}
            onKeyUp={onKeyUp}
        >
            <GlyphTopBar
                zoomPct={c.zoomPct}
                canUndo={c.canUndo}
                canRedo={c.canRedo}
                disabled={isDisabled}
                fullscreen={isFullscreen}
                onZoomOut={() => commands.zoomBy(1 / ZOOM_STEP)}
                onZoomIn={() => commands.zoomBy(ZOOM_STEP)}
                onFit={commands.fitView}
                onToggleFullscreen={toggleFullscreen}
                onUndo={commands.doUndo}
                onRedo={commands.doRedo}
                onClear={commands.doClear}
            />

            <GlyphOptionsBar
                disabled={isDisabled}
                showWidth={showWidth}
                showFill={showFill}
                showSides={showSides}
                showBrush={showBrush}
                hasSelection={hasSelection}
                multiSelection={selectionCount >= 2}
                strokeWidth={c.strokeWidth}
                fill={c.fill}
                sides={c.sides}
                brushSize={c.brushSize}
                eraserMode={c.eraserMode}
                canSavePiece={!!onSavePiece}
                snapGrid={c.snapGrid}
                snapGuides={c.snapGuides}
                snapPoints={c.snapPoints}
                onWidth={commands.handleStrokeWidth}
                onFill={c.setFill}
                onSides={c.setSides}
                onBrush={c.setBrushSize}
                onEraserMode={c.setEraserMode}
                onSaveAsPiece={() => setSavePrompt({ name: '', status: 'idle' })}
                onSnapGrid={c.setSnapGrid}
                onSnapGuides={c.setSnapGuides}
                onSnapPoints={c.setSnapPoints}
                onFlipH={commands.flipH}
                onFlipV={commands.flipV}
                onRotateCW={commands.rotateCW}
                onRotateCCW={commands.rotateCCW}
                onBringForward={commands.bringForward}
                onSendBackward={commands.sendBackward}
                onDuplicate={commands.duplicate}
                onOutline={commands.outlineSelection}
                onBoolean={commands.booleanOp}
            />

            {savePrompt && (
                // A div, not a <form>: GlyphEditor renders inside the host's form
                // (SmartForm) and a nested <form> is invalid — the browser drops it.
                <div className={styles.savePrompt} role="group" aria-label="Save as piece">
                    <span className={styles.optName}>Save as piece:</span>
                    <input
                        autoFocus
                        className={styles.savePromptInput}
                        placeholder="Piece name"
                        value={savePrompt.name}
                        disabled={savePrompt.status === 'saving'}
                        onChange={(e) => setSavePrompt((s) => (s ? { ...s, name: e.target.value } : s))}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                                e.preventDefault();
                                if (savePrompt.name.trim()) void submitSave();
                            } else if (e.key === 'Escape') {
                                setSavePrompt(null);
                            }
                        }}
                        aria-label="Piece name"
                    />
                    <button
                        type="button"
                        className={styles.ctrl}
                        disabled={savePrompt.status === 'saving' || !savePrompt.name.trim()}
                        onClick={() => void submitSave()}
                    >
                        {savePrompt.status === 'saving' ? 'Saving…' : 'Save'}
                    </button>
                    <button type="button" className={styles.ctrl} onClick={() => setSavePrompt(null)}>
                        Cancel
                    </button>
                    {savePrompt.status === 'error' && (
                        <span className={classNames(styles.savePromptMsg, styles.savePromptError)} role="alert">
                            Couldn&apos;t save — try again.
                        </span>
                    )}
                    {savePrompt.status === 'done' && (
                        <span className={classNames(styles.savePromptMsg, styles.savePromptOk)} role="status">
                            Saved to your pieces.
                        </span>
                    )}
                </div>
            )}

            {/* Consumer controls that belong to the drawing (e.g. etymolog's
                block-guide picker). Inside the editor root so they come along
                into full screen, where anything outside the root is covered. */}
            {headerSlot && <div className={styles.headerSlot}>{headerSlot}</div>}

            <div className={styles.body}>
                <GlyphToolRail activeToolId={c.activeToolId} disabled={isDisabled} onPick={commands.changeTool} />

                <div className={styles.stageWrap}>
                    <div
                        ref={c.stageRef}
                        className={styles.stage}
                        style={{ cursor: isDisabled ? 'grab' : activeTool.cursor }}
                    >
                        <canvas
                            ref={c.canvasRef}
                            className={styles.canvas}
                            onPointerDown={pointer.onPointerDown}
                            onPointerMove={pointer.onPointerMove}
                            onPointerUp={pointer.onPointerUp}
                            onPointerCancel={pointer.onPointerCancel}
                            onDoubleClick={pointer.onDoubleClick}
                        />
                        {c.ready && (
                            <GuideOverlay
                                matrix={c.matrix}
                                guideInset={guideInset}
                                gridSize={gridSize}
                                guideLines={guideLines}
                                guideOverlay={guideOverlay}
                                toolOverlay={toolOverlay}
                                snapIndicator={c.snapIndicator}
                            />
                        )}
                        {c.statusText && c.cursorScreen && (
                            <div className={styles.readout} style={readoutPosition(c.cursorScreen, c.stageRef.current)}>
                                {c.statusText}
                            </div>
                        )}
                        {/* Over the canvas, not under it: below the stage it was off-screen
                            on a tablet, so a notice the user needed never reached them. */}
                        {c.notice && (
                            <div className={styles.notice} role="status">
                                {c.notice}
                            </div>
                        )}
                        {c.toolBusy && !isDisabled && (
                            <button type="button" className={styles.doneBtn} onClick={commands.finishTool}>
                                Done
                            </button>
                        )}
                    </div>

                    {c.importError && (
                        <div className={styles.errorBanner} role="alert">
                            {c.importError}
                        </div>
                    )}
                </div>
            </div>

            {palette && palette.length > 0 && (
                <GlyphPalette
                    categories={palette}
                    disabled={isDisabled}
                    defaultCollapsed={paletteDefaultCollapsed}
                    onInsert={(piece) => commands.insertPiece(piece)}
                    onDropInsert={handleDropInsert}
                    onRenamePiece={onRenamePiece}
                    onDeletePiece={onDeletePiece}
                />
            )}
        </div>
    );
});

export default GlyphEditor;
