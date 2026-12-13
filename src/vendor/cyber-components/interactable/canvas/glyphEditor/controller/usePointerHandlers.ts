/**
 * usePointerHandlers — the canvas pointer routing (tool gestures, one-finger pan,
 * two-finger pinch/pan, hover previews, double-click). Extracted from the editor
 * component; behaviour is unchanged. Takes the editor's refs + the view sync
 * callback and returns the React pointer handlers for the `<canvas>`.
 */

import { useCallback, useRef, type MutableRefObject } from 'react';

import type { GlyphDocument } from '../core/glyphDocument';
import type { ToolContext, ToolPointerEvent } from '../tools/toolRegistry';
import { TOOL_BY_ID } from '../tools';
import type { GlyphToolId } from '../types';

type Pt = { x: number; y: number };
type GestureMode = 'idle' | 'tool' | 'pan' | 'pinch';

export interface PointerDeps {
    docRef: MutableRefObject<GlyphDocument | null>;
    ctxRef: MutableRefObject<ToolContext | null>;
    canvasRef: MutableRefObject<HTMLCanvasElement | null>;
    rootRef: MutableRefObject<HTMLDivElement | null>;
    mutableRef: MutableRefObject<boolean>;
    activeToolRef: MutableRefObject<GlyphToolId>;
    spaceHeldRef: MutableRefObject<boolean>;
    setCursorScreen: (p: Pt) => void;
    syncView: () => void;
}

export function usePointerHandlers(deps: PointerDeps) {
    const {
        docRef, ctxRef, canvasRef, rootRef, mutableRef, activeToolRef, spaceHeldRef,
        setCursorScreen, syncView,
    } = deps;

    const pointersRef = useRef<Map<number, Pt>>(new Map());
    const gestureRef = useRef<{ mode: GestureMode; last: Pt | null; toolActive: boolean }>({
        mode: 'idle',
        last: null,
        toolActive: false,
    });
    const pinchRef = useRef<{ startDist: number; startZoom: number; centroid: Pt }>({
        startDist: 0,
        startZoom: 1,
        centroid: { x: 0, y: 0 },
    });

    const canvasPt = useCallback(
        (e: React.PointerEvent): Pt => {
            const rect = canvasRef.current!.getBoundingClientRect();
            return { x: e.clientX - rect.left, y: e.clientY - rect.top };
        },
        [canvasRef],
    );

    const toolEvent = useCallback(
        (e: React.PointerEvent | React.MouseEvent): ToolPointerEvent => {
            const doc = docRef.current!;
            const rect = canvasRef.current!.getBoundingClientRect();
            const cssX = e.clientX - rect.left;
            const cssY = e.clientY - rect.top;
            return {
                point: doc.viewToProject(cssX, cssY),
                cssX,
                cssY,
                shiftKey: e.shiftKey,
                altKey: e.altKey,
                ctrlKey: e.ctrlKey,
                metaKey: e.metaKey,
                original: e.nativeEvent as PointerEvent,
            };
        },
        [docRef, canvasRef],
    );

    const centroidAndDist = useCallback(() => {
        const pts = [...pointersRef.current.values()];
        const n = pts.length || 1;
        const cx = pts.reduce((s, p) => s + p.x, 0) / n;
        const cy = pts.reduce((s, p) => s + p.y, 0) / n;
        let dist = 0;
        if (pts.length >= 2) dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        return { centroid: { x: cx, y: cy }, dist };
    }, []);

    const abortToolGesture = useCallback(() => {
        const g = gestureRef.current;
        if (g.toolActive && ctxRef.current) {
            TOOL_BY_ID[activeToolRef.current].deactivate?.(ctxRef.current);
            g.toolActive = false;
        }
    }, [ctxRef, activeToolRef]);

    const onPointerDown = useCallback(
        (e: React.PointerEvent) => {
            const doc = docRef.current;
            const ctx = ctxRef.current;
            if (!doc || !ctx) return;
            // Capturing can throw NotFoundError for a pointer id the browser no
            // longer tracks (fast re-entry, synthetic events) — never fatal.
            try {
                (e.target as Element).setPointerCapture?.(e.pointerId);
            } catch {
                /* capture is best-effort */
            }
            rootRef.current?.focus({ preventScroll: true });
            pointersRef.current.set(e.pointerId, canvasPt(e));

            const g = gestureRef.current;
            if (pointersRef.current.size >= 2) {
                abortToolGesture();
                g.mode = 'pinch';
                const { centroid, dist } = centroidAndDist();
                pinchRef.current = { startDist: dist, startZoom: doc.zoom, centroid };
                return;
            }

            const pan = e.button === 1 || spaceHeldRef.current || !mutableRef.current;
            if (pan) {
                g.mode = 'pan';
                g.last = canvasPt(e);
                return;
            }

            g.mode = 'tool';
            g.toolActive = true;
            TOOL_BY_ID[activeToolRef.current].onPointerDown?.(ctx, toolEvent(e));
        },
        [docRef, ctxRef, rootRef, mutableRef, activeToolRef, spaceHeldRef, canvasPt, toolEvent, centroidAndDist, abortToolGesture],
    );

    const onPointerMove = useCallback(
        (e: React.PointerEvent) => {
            const doc = docRef.current;
            const ctx = ctxRef.current;
            if (!doc || !ctx) return;
            setCursorScreen(canvasPt(e));

            if (!pointersRef.current.has(e.pointerId)) {
                if (gestureRef.current.mode === 'idle' && mutableRef.current) {
                    TOOL_BY_ID[activeToolRef.current].onPointerHover?.(ctx, toolEvent(e));
                }
                return;
            }
            pointersRef.current.set(e.pointerId, canvasPt(e));
            const g = gestureRef.current;

            if (g.mode === 'pinch') {
                const { centroid, dist } = centroidAndDist();
                const prev = pinchRef.current.centroid;
                doc.panByPixels(centroid.x - prev.x, centroid.y - prev.y);
                pinchRef.current.centroid = centroid;
                if (pinchRef.current.startDist > 0 && dist > 0) {
                    doc.zoomAt(centroid.x, centroid.y, pinchRef.current.startZoom * (dist / pinchRef.current.startDist));
                }
                syncView();
                return;
            }
            if (g.mode === 'pan' && g.last) {
                const now = canvasPt(e);
                doc.panByPixels(now.x - g.last.x, now.y - g.last.y);
                g.last = now;
                syncView();
                return;
            }
            if (g.mode === 'tool' && g.toolActive) {
                TOOL_BY_ID[activeToolRef.current].onPointerDrag?.(ctx, toolEvent(e));
            }
        },
        [docRef, ctxRef, mutableRef, activeToolRef, canvasPt, toolEvent, centroidAndDist, syncView, setCursorScreen],
    );

    const endPointer = useCallback(
        (e: React.PointerEvent, cancelled: boolean) => {
            const ctx = ctxRef.current;
            try {
                (e.target as Element).releasePointerCapture?.(e.pointerId);
            } catch {
                /* release is best-effort */
            }
            pointersRef.current.delete(e.pointerId);
            const g = gestureRef.current;

            if (g.mode === 'pinch') {
                if (pointersRef.current.size < 2) {
                    g.mode = 'idle';
                    g.last = null;
                }
                return;
            }
            if (g.mode === 'pan') {
                g.mode = 'idle';
                g.last = null;
                return;
            }
            if (g.mode === 'tool' && g.toolActive && ctx) {
                if (cancelled) TOOL_BY_ID[activeToolRef.current].cancel?.(ctx);
                else TOOL_BY_ID[activeToolRef.current].onPointerUp?.(ctx, toolEvent(e));
                g.toolActive = false;
            }
            g.mode = 'idle';
        },
        [ctxRef, activeToolRef, toolEvent],
    );

    const onPointerUp = useCallback((e: React.PointerEvent) => endPointer(e, false), [endPointer]);
    const onPointerCancel = useCallback((e: React.PointerEvent) => endPointer(e, true), [endPointer]);
    const onDoubleClick = useCallback(
        (e: React.MouseEvent) => {
            const ctx = ctxRef.current;
            if (!ctx || !mutableRef.current) return;
            TOOL_BY_ID[activeToolRef.current].onDoubleClick?.(ctx, toolEvent(e));
        },
        [ctxRef, mutableRef, activeToolRef, toolEvent],
    );

    return { onPointerDown, onPointerMove, onPointerUp, onPointerCancel, onDoubleClick };
}
