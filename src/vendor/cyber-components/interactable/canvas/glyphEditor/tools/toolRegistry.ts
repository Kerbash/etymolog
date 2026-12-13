/**
 * Tool registry — the extension seam for P2–P5.
 *
 * A tool is a plain object with lifecycle (`activate`/`deactivate`) and input
 * handlers that operate on the shared {@link ToolContext}. The editor never
 * hard-codes behaviour per tool id; it looks the tool up in `TOOLS` and forwards
 * input. Adding a tool is a new module registered in `tools/index.ts`.
 *
 * Modifier-key scheme (consistent across tools):
 *   - Shift  = constrain (line/polygon angle to 15°; rect→square, ellipse→circle)
 *   - Alt    = draw rect/ellipse from the centre
 *   - Ctrl/Cmd (held) = temporarily bypass snapping
 */

import type { GlyphDocument } from '../core/glyphDocument';
import type { GlyphToolId } from '../types';
import type { ToolOverlay } from '../core/overlayTypes';
import { TOUCH_HIT_PX } from '../core/constants';

/** A pointer interaction, with the position already resolved to document space. */
export interface ToolPointerEvent {
    /** Position in document (0–300) coordinates. */
    point: paper.Point;
    /** Raw canvas-relative CSS pixel position (for view-space work like pan). */
    cssX: number;
    cssY: number;
    shiftKey: boolean;
    altKey: boolean;
    /** Ctrl or Cmd — held to bypass snapping. */
    ctrlKey: boolean;
    metaKey: boolean;
    /** The originating DOM event (pointer id, button, etc.). */
    original: PointerEvent;
}

/**
 * A hit radius in DOCUMENT units for this pointer: `basePx` screen pixels for a
 * mouse or stylus, widened to {@link TOUCH_HIT_PX} for a finger.
 */
export function hitRadiusFor(ctx: ToolContext, e: ToolPointerEvent | null, basePx: number): number {
    const px = e?.original?.pointerType === 'touch' ? Math.max(basePx, TOUCH_HIT_PX) : basePx;
    return px / ctx.doc.pxPerUnit();
}

/**
 * How the eraser erases:
 *   - `partial` rubs out only what the brush passes over, applied on release;
 *   - `stroke` removes every mark the brush touches, LIVE as you drag (the
 *     quick whole-stroke eraser; holding Alt does this for one gesture).
 */
export type EraserMode = 'partial' | 'stroke';

/** Contextual option values a tool reads when creating geometry. */
export interface ToolSettings {
    /** Current stroke width in document units. */
    strokeWidth: number;
    /** Whether shapes are filled (rect/ellipse/polygon). */
    fill: boolean;
    /** Regular-polygon side count. */
    sides: number;
    /** Eraser brush diameter in document units. */
    brushSize: number;
    /** Partial (rub out a piece) or stroke (remove whole marks, live). */
    eraserMode: EraserMode;
}

/**
 * Everything a tool may touch. Kept deliberately small; later phases extend it
 * (clipboard, …) rather than reaching into the component.
 */
export interface ToolContext {
    doc: GlyphDocument;
    scope: paper.PaperScope;
    /** Current pencil stroke width in document units (kept for the pencil). */
    strokeWidth: () => number;
    /** Current contextual option values (width / fill / sides). */
    settings: () => ToolSettings;
    /** True when mutation is allowed (not disabled/readOnly). */
    mutable: () => boolean;
    /** Push a history snapshot and fire `onChange` with a label for debugging. */
    commit: (label: string) => void;
    /** The current selection (live array; do not mutate in place). */
    getSelection: () => paper.Item[];
    /** Replace the selection and refresh the selection overlay + toolbar state. */
    setSelection: (items: paper.Item[]) => void;
    /** Force the guide/selection overlay to recompute (e.g. during a drag). */
    requestOverlayUpdate: () => void;
    /**
     * Snap a document-space point to the grid / guides / ink anchors per the
     * current toggles, and show the snap indicator. Pass `bypass` (Ctrl/Cmd held)
     * to return the point unchanged. Tools call this on every down/drag/hover.
     */
    snapFor: (p: paper.Point, bypass?: boolean) => paper.Point;
    /** Clear the snap indicator (on gesture end). */
    clearSnap: () => void;
    /** Show (or clear) the live cursor readout — length/angle/size. */
    setStatus: (text: string | null) => void;
    /** Report whether a multi-step gesture is in progress (drives the Done button). */
    setBusy: (busy: boolean) => void;
    /**
     * Per-INSTANCE scratch for transient interaction state (the in-progress
     * stroke/polyline, the drag anchor). Lives on the context, never at module
     * scope, so two mounted editors never clobber each other's gesture.
     */
    scratch: Record<string, unknown>;
}

export interface GlyphTool {
    id: GlyphToolId;
    /** Bootstrap-icon name for the toolbar. */
    icon: string;
    /** Accessible label / tooltip. */
    label: string;
    /** Single-key shortcut (lower-case), e.g. 'v'. */
    shortcut: string;
    /** CSS cursor while this tool is active. */
    cursor: string;
    /** Which contextual options this tool shows in the options bar. */
    options?: Array<'width' | 'fill' | 'sides' | 'brush'>;

    activate?(ctx: ToolContext): void;
    deactivate?(ctx: ToolContext): void;

    onPointerDown?(ctx: ToolContext, e: ToolPointerEvent): void;
    onPointerDrag?(ctx: ToolContext, e: ToolPointerEvent): void;
    onPointerUp?(ctx: ToolContext, e: ToolPointerEvent): void;
    /** Pointer moved with NO button down (for a rubber-band preview). */
    onPointerHover?(ctx: ToolContext, e: ToolPointerEvent): void;
    /** A double-click/tap (finishes a polyline). */
    onDoubleClick?(ctx: ToolContext, e: ToolPointerEvent): void;

    /** Tool-specific key. Return true if consumed (component then does nothing). */
    onKeyDown?(ctx: ToolContext, key: { key: string; shiftKey: boolean }): boolean;

    /**
     * Extra overlay geometry to draw this frame (node anchors/handles, the
     * marquee, the transform box). Recomputed whenever the overlay ticks.
     */
    getOverlay?(ctx: ToolContext): ToolOverlay;

    /** True while a multi-step gesture is in progress (e.g. a polyline). */
    isBusy?(ctx: ToolContext): boolean;
    /** Commit the in-progress gesture if valid, else discard it (tool switch / Enter / Done). */
    finish?(ctx: ToolContext): void;
    /** Discard the in-progress gesture (Escape / undo-while-busy / pointercancel). */
    cancel?(ctx: ToolContext): void;
}
