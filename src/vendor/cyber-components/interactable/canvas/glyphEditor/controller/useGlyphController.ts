/**
 * useGlyphController — the editor's core: all refs, reactive state, the Paper
 * document lifecycle (mount / controlled-value / resize / theme / wheel), the
 * tool context, and the stable helpers (commit, snap, selection, view sync,
 * notices). Extracted verbatim from the component so the component is a thin
 * view; the pointer, keyboard and command hooks consume the object it returns.
 */

import { useCallback, useEffect, useRef, useState } from 'react';

import { GlyphDocument } from '../core/glyphDocument';
import { History } from '../core/history';
import {
    DEFAULT_POLYGON_SIDES,
    DEFAULT_BRUSH_SIZE,
    DEFAULT_GUIDE_INSET,
    DEFAULT_GRID_SIZE,
    DEFAULT_STROKE_WIDTH,
    SNAP_RADIUS_PX,
    DOC_SIZE,
    ZOOM_STEP,
} from '../core/constants';
import { snapPoint } from '../core/snapping';
import { TOOL_BY_ID } from '../tools';
import type { EraserMode, ToolContext } from '../tools/toolRegistry';
import type { SnapIndicator } from '../guideOverlay';
import type { GlyphEditorProps, GlyphToolId } from '../types';

type Pt = { x: number; y: number };

/** Read the CSS colour `currentColor` resolves to for this element. */
function readInkColor(el: HTMLElement | null): string {
    if (!el) return '#000000';
    try {
        const c = getComputedStyle(el).color;
        return c && c !== '' ? c : '#000000';
    } catch {
        return '#000000';
    }
}

const IMPORT_ERROR =
    "This drawing couldn't be loaded for editing — it may be malformed. Your saved version is unchanged.";

export function useGlyphController(props: GlyphEditorProps) {
    const {
        value,
        onChange,
        disabled,
        readOnly,
        guideInset = DEFAULT_GUIDE_INSET,
        gridSize = DEFAULT_GRID_SIZE,
        guideLines = [],
        defaultStrokeWidth = DEFAULT_STROKE_WIDTH,
        defaultSnap,
    } = props;

    // ── Refs ──────────────────────────────────────────────────────────────
    const rootRef = useRef<HTMLDivElement>(null);
    const stageRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const docRef = useRef<GlyphDocument | null>(null);
    const historyRef = useRef<History | null>(null);
    const ctxRef = useRef<ToolContext | null>(null);
    const selectionRef = useRef<paper.Item[]>([]);
    const scratchRef = useRef<Record<string, unknown>>({});
    const clipboardRef = useRef<string | null>(null);
    const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const spaceHeldRef = useRef(false);

    const onChangeRef = useRef(onChange);
    const mutableRef = useRef(!(disabled || readOnly));
    const strokeWidthRef = useRef(defaultStrokeWidth);
    const fillRef = useRef(false);
    const sidesRef = useRef(DEFAULT_POLYGON_SIDES);
    const brushSizeRef = useRef(DEFAULT_BRUSH_SIZE);
    const eraserModeRef = useRef<EraserMode>('partial');
    const activeToolRef = useRef<GlyphToolId>('pencil');
    // The cursor position only matters to the readout, so pointer moves write it
    // here and re-render only while a readout is showing (see `trackCursor`).
    const cursorRef = useRef<Pt | null>(null);
    const statusTextRef = useRef<string | null>(null);

    const snapGridRef = useRef(defaultSnap?.grid ?? true);
    const snapGuidesRef = useRef(defaultSnap?.guides ?? true);
    const snapPointsRef = useRef(defaultSnap?.points ?? true);
    const guideInsetRef = useRef(guideInset);
    const gridSizeRef = useRef(gridSize);
    const guideLinesRef = useRef(guideLines);

    const lastValueRef = useRef<string | null>(value ?? null);
    const lastEmittedRef = useRef<string | null>(null);

    // ── Reactive state ─────────────────────────────────────────────────────
    const [ready, setReady] = useState(false);
    const [activeToolId, setActiveToolId] = useState<GlyphToolId>('pencil');
    const [strokeWidth, setStrokeWidthState] = useState(defaultStrokeWidth);
    const [fill, setFill] = useState(false);
    const [sides, setSides] = useState(DEFAULT_POLYGON_SIDES);
    const [brushSize, setBrushSize] = useState(DEFAULT_BRUSH_SIZE);
    const [eraserMode, setEraserMode] = useState<EraserMode>('partial');
    const [snapGrid, setSnapGrid] = useState(defaultSnap?.grid ?? true);
    const [snapGuides, setSnapGuides] = useState(defaultSnap?.guides ?? true);
    const [snapPoints, setSnapPoints] = useState(defaultSnap?.points ?? true);
    const [zoomPct, setZoomPct] = useState(100);
    const [matrix, setMatrix] = useState<[number, number, number, number, number, number]>([1, 0, 0, 1, 0, 0]);
    const [canUndo, setCanUndo] = useState(false);
    const [canRedo, setCanRedo] = useState(false);
    const [overlayTick, setOverlayTick] = useState(0);
    const [importError, setImportError] = useState<string | null>(null);
    const [statusText, setStatusText] = useState<string | null>(null);
    const [snapIndicator, setSnapIndicator] = useState<SnapIndicator | null>(null);
    const [cursorScreen, setCursorScreen] = useState<Pt | null>(null);
    const [toolBusy, setToolBusy] = useState(false);
    const [notice, setNotice] = useState<string | null>(null);

    // ── Mirror props/state into refs the imperative handlers read ────────────
    useEffect(() => { onChangeRef.current = onChange; }, [onChange]);
    useEffect(() => { mutableRef.current = !(disabled || readOnly); }, [disabled, readOnly]);
    useEffect(() => { strokeWidthRef.current = strokeWidth; }, [strokeWidth]);
    useEffect(() => { fillRef.current = fill; }, [fill]);
    useEffect(() => { sidesRef.current = sides; }, [sides]);
    useEffect(() => { brushSizeRef.current = brushSize; }, [brushSize]);
    useEffect(() => { eraserModeRef.current = eraserMode; }, [eraserMode]);
    useEffect(() => { snapGridRef.current = snapGrid; }, [snapGrid]);
    useEffect(() => { snapGuidesRef.current = snapGuides; }, [snapGuides]);
    useEffect(() => { snapPointsRef.current = snapPoints; }, [snapPoints]);
    useEffect(() => {
        guideInsetRef.current = guideInset;
        gridSizeRef.current = gridSize;
        guideLinesRef.current = guideLines;
    }, [guideInset, gridSize, guideLines]);
    useEffect(() => () => {
        if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    }, []);

    // ── Stable helpers ───────────────────────────────────────────────────────
    const bump = useCallback(() => setOverlayTick((t) => (t + 1) % 1_000_000), []);

    const syncView = useCallback(() => {
        const doc = docRef.current;
        if (!doc) return;
        setMatrix(doc.getViewMatrix());
        setZoomPct(Math.round(doc.zoom * 100));
    }, []);

    const refreshHistoryFlags = useCallback(() => {
        const h = historyRef.current;
        setCanUndo(!!h?.canUndo);
        setCanRedo(!!h?.canRedo);
    }, []);

    const emit = useCallback((svg: string) => {
        lastEmittedRef.current = svg;
        lastValueRef.current = svg;
        onChangeRef.current?.(svg);
    }, []);

    const setSelection = useCallback((items: paper.Item[]) => {
        selectionRef.current = items;
        bump();
    }, [bump]);

    const commit = useCallback(
        (_label: string) => {
            const doc = docRef.current;
            const h = historyRef.current;
            if (!doc || !h) return;
            const svg = doc.exportSvg();
            if (h.commit(svg)) emit(svg);
            refreshHistoryFlags();
            bump();
        },
        [emit, refreshHistoryFlags, bump],
    );

    const snapFor = useCallback((p: paper.Point, bypass?: boolean): paper.Point => {
        const doc = docRef.current;
        if (!doc) return p;
        const flags = { grid: snapGridRef.current, guides: snapGuidesRef.current, points: snapPointsRef.current };
        if (bypass || (!flags.grid && !flags.guides && !flags.points)) {
            setSnapIndicator(null);
            return p;
        }
        const inset = DOC_SIZE * guideInsetRef.current;
        const hasCell = guideInsetRef.current > 0 && guideInsetRef.current < 0.5;
        const guideXs: number[] = [0, DOC_SIZE];
        const guideYs: number[] = [0, DOC_SIZE];
        if (hasCell) {
            guideXs.push(inset, DOC_SIZE - inset);
            guideYs.push(inset, DOC_SIZE - inset);
        }
        for (const g of guideLinesRef.current) {
            if (g.axis === 'x') guideXs.push(g.at);
            else guideYs.push(g.at);
        }
        const radiusDoc = SNAP_RADIUS_PX / doc.pxPerUnit();
        const anchors = flags.points ? doc.inkAnchors(new Set(selectionRef.current)) : [];
        const res = snapPoint({ x: p.x, y: p.y }, flags, { gridSize: gridSizeRef.current, guideXs, guideYs, points: anchors }, radiusDoc);
        setSnapIndicator(res.snapped ? { x: res.x, y: res.y, guideX: res.guideX, guideY: res.guideY, point: res.pointSnap } : null);
        return res.snapped ? new doc.scope.Point(res.x, res.y) : p;
    }, []);

    const clearSnap = useCallback(() => setSnapIndicator(null), []);
    const setStatus = useCallback((t: string | null) => {
        statusTextRef.current = t;
        setStatusText(t);
        // The readout is positioned at the cursor: publish the latest position
        // the moment a readout appears, since moves did not re-render until now.
        if (t != null) setCursorScreen(cursorRef.current);
    }, []);

    /**
     * Pointer-move cursor tracking. Every move used to set React state, which
     * re-rendered the whole editor (options bar, overlay, palette) per pointer
     * event — a pen delivers hundreds per second. Only the readout reads the
     * position, so it is kept in a ref and only becomes state while one shows.
     */
    const trackCursor = useCallback((p: Pt) => {
        cursorRef.current = p;
        if (statusTextRef.current != null) setCursorScreen(p);
    }, []);

    const showNotice = useCallback((msg: string) => {
        setNotice(msg);
        if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
        noticeTimerRef.current = setTimeout(() => setNotice(null), 4000);
    }, []);

    const buildContext = useCallback((): ToolContext => {
        const doc = docRef.current!;
        return {
            doc,
            scope: doc.scope,
            strokeWidth: () => strokeWidthRef.current,
            settings: () => ({ strokeWidth: strokeWidthRef.current, fill: fillRef.current, sides: sidesRef.current, brushSize: brushSizeRef.current, eraserMode: eraserModeRef.current }),
            mutable: () => mutableRef.current,
            commit,
            getSelection: () => selectionRef.current,
            setSelection,
            requestOverlayUpdate: bump,
            snapFor,
            clearSnap,
            setStatus,
            setBusy: (b: boolean) => setToolBusy(b),
            scratch: scratchRef.current,
        };
    }, [commit, setSelection, bump, snapFor, clearSnap, setStatus]);

    // ── Mount: scope, initial value, view size ───────────────────────────────
    useEffect(() => {
        const canvas = canvasRef.current;
        const stage = stageRef.current;
        if (!canvas) return undefined;

        const doc = new GlyphDocument(canvas);
        docRef.current = doc;
        const ctx = buildContext();
        ctxRef.current = ctx;

        doc.setInkColor(readInkColor(stage));
        doc.setViewSize(stage?.clientWidth || 300, stage?.clientHeight || stage?.clientWidth || 300);
        doc.fit();

        if (value) {
            const result = doc.importSvg(value);
            if (!result.ok) setImportError(IMPORT_ERROR);
        }
        lastValueRef.current = value ?? null;
        historyRef.current = new History(doc.exportSvg());
        lastEmittedRef.current = doc.exportSvg();
        TOOL_BY_ID[activeToolRef.current].activate?.(ctx);
        syncView();
        refreshHistoryFlags();
        setReady(true);

        return () => {
            try {
                TOOL_BY_ID[activeToolRef.current].deactivate?.(ctx);
            } catch {
                /* noop */
            }
            doc.destroy();
            docRef.current = null;
            historyRef.current = null;
            ctxRef.current = null;
            selectionRef.current = [];
            scratchRef.current = {};
            setReady(false);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // ── Controlled value: load external changes without echoing onChange ─────
    useEffect(() => {
        if (!ready) return;
        const doc = docRef.current;
        if (!doc) return;
        const incoming = value ?? null;
        if (incoming === lastValueRef.current) return;
        lastValueRef.current = incoming;
        const result = doc.importSvg(incoming);
        if (!result.ok) {
            setImportError(IMPORT_ERROR);
            return;
        }
        setImportError(null);
        const svg = doc.exportSvg();
        historyRef.current?.reset(svg);
        lastEmittedRef.current = svg;
        setSelection([]);
        syncView();
        refreshHistoryFlags();
    }, [value, ready, setSelection, syncView, refreshHistoryFlags]);

    // ── Resize ───────────────────────────────────────────────────────────────
    useEffect(() => {
        const stage = stageRef.current;
        if (!stage || typeof ResizeObserver === 'undefined') return undefined;
        const ro = new ResizeObserver(() => {
            const doc = docRef.current;
            if (!doc) return;
            const width = stage.clientWidth;
            if (width > 0) {
                doc.setViewSize(width, stage.clientHeight || width);
                syncView();
            }
        });
        ro.observe(stage);
        return () => ro.disconnect();
    }, [syncView]);

    // ── Theme (re-read the ink colour on a [data-theme]/class change) ────────
    useEffect(() => {
        if (!ready) return undefined;
        const reread = () => {
            const doc = docRef.current;
            if (!doc) return;
            doc.setInkColor(readInkColor(stageRef.current));
        };
        const mo = new MutationObserver(reread);
        mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] });
        return () => mo.disconnect();
    }, [ready]);

    // ── Ctrl/Cmd + wheel zoom (plain wheel scrolls the page) ─────────────────
    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return undefined;
        const onWheel = (e: WheelEvent) => {
            const doc = docRef.current;
            if (!doc || !(e.ctrlKey || e.metaKey)) return;
            e.preventDefault();
            const rect = canvas.getBoundingClientRect();
            const factor = e.deltaY < 0 ? ZOOM_STEP : 1 / ZOOM_STEP;
            doc.zoomAt(e.clientX - rect.left, e.clientY - rect.top, doc.zoom * factor);
            syncView();
        };
        canvas.addEventListener('wheel', onWheel, { passive: false });
        return () => canvas.removeEventListener('wheel', onWheel);
    }, [syncView]);

    return {
        // refs
        rootRef, stageRef, canvasRef, docRef, historyRef, ctxRef, selectionRef, scratchRef,
        clipboardRef, spaceHeldRef, mutableRef, strokeWidthRef, fillRef, sidesRef, brushSizeRef,
        eraserModeRef, activeToolRef, gridSizeRef, guideInsetRef, lastValueRef, lastEmittedRef,
        // state
        ready, activeToolId, strokeWidth, fill, sides, brushSize, eraserMode, snapGrid, snapGuides,
        snapPoints, zoomPct,
        matrix, canUndo, canRedo, overlayTick, importError, statusText, snapIndicator, cursorScreen,
        toolBusy, notice,
        // setters
        setActiveToolId, setStrokeWidthState, setFill, setSides, setBrushSize, setEraserMode,
        setSnapGrid, setSnapGuides, setSnapPoints, setImportError, setToolBusy,
        /** Pointer-move cursor tracking (state only while a readout shows). */
        setCursorScreen: trackCursor,
        // helpers
        bump, syncView, refreshHistoryFlags, emit, setSelection, commit, snapFor, clearSnap,
        setStatus, showNotice,
    };
}
