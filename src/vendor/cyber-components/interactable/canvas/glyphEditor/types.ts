import type { ReactNode } from 'react';

/**
 * A labelled guide line in the 300 × 300 document space, drawn under the ink
 * and never exported. `axis: 'y'` is a HORIZONTAL line (a typographic band
 * boundary like a baseline) at height `at`; `axis: 'x'` is a VERTICAL line at
 * `at`. A label, when given, is drawn just inside the relevant edge.
 */
export interface GuideLine {
    axis: 'x' | 'y';
    /** Position along the perpendicular axis, in document (0–300) units. */
    at: number;
    /** Optional caption shown beside the line. */
    label?: string;
}

/** Imperative handle for the glyph editor: synchronous getSvg / setSvg / clear. */
export interface GlyphEditorRef {
    /** Current glyph SVG (synchronous source of truth). */
    getSvg: () => string;
    /** Replace the drawing. `null` clears it. Does not fire `onChange`. */
    setSvg: (svg: string | null) => void;
    /** Clear the drawing (an undoable user action). */
    clear: () => void;
}

/** The tool set. Extended in later phases via the tool registry. */
export type GlyphToolId =
    | 'select'
    | 'node'
    | 'pencil'
    | 'pen'
    | 'line'
    | 'rect'
    | 'ellipse'
    | 'polygon'
    | 'eraser';

/** Which snap targets are active. Toggled in the UI; seeded by `defaultSnap`. */
export interface SnapFlags {
    grid: boolean;
    guides: boolean;
    points: boolean;
}

/**
 * A reusable glyph part shown in the palette. `svg` is a glyph SVG in the SAME
 * 300-space `currentColor` wire format as the editor's value, so a piece is just
 * a small glyph. `defaultBox` (300-space) is where it drops in; without it the
 * piece is centred in the cell scaled to a fraction of it. The editor is
 * domain-free — the host supplies the pieces.
 */
export interface PalettePiece {
    id: string;
    name: string;
    svg: string;
    defaultBox?: { x: number; y: number; w: number; h: number };
}

/** A named group of palette pieces. `editable` marks the user's own lane. */
export interface PaletteCategory {
    id: string;
    label: string;
    pieces: PalettePiece[];
    /** When true, pieces show rename/delete controls and call the host handlers. */
    editable?: boolean;
}

export interface GlyphEditorProps {
    /** Controlled value — a glyph SVG string, or null/empty for a blank canvas. */
    value?: string | null;
    /** Fired after each COMMITTED user change (stroke end, move, delete, …). */
    onChange?: (svg: string) => void;
    /** Blocks all mutation (drawing, moving, deleting) but still allows zoom/pan. */
    disabled?: boolean;
    /** Same as `disabled` for this editor — kept for API parity with inputs. */
    readOnly?: boolean;

    /**
     * Guide-square inset from each edge, as a fraction of the canvas. The inset
     * square is the glyph CELL; the band outside it is margin.
     */
    guideInset?: number;
    /** Light grid spacing in document units. @default 20 */
    gridSize?: number;
    /** Labelled typographic guide lines (baseline, x-height, …). */
    guideLines?: GuideLine[];
    /**
     * Arbitrary extra guide marks authored in 300-space (e.g. a block-template
     * overlay). Rendered in the SVG guide overlay above the canvas, transformed
     * by the same view matrix as the ink, never interactive, never exported.
     */
    guideOverlay?: ReactNode;

    /** Starting pencil/line/shape stroke width in document units. @default 4 */
    defaultStrokeWidth?: number;
    /** Which snap targets start enabled. @default all true */
    defaultSnap?: Partial<SnapFlags>;

    /**
     * Reusable parts shown in a palette below the canvas. Click or drag a tile to
     * insert it. The editor stays domain-free — the host supplies the categories.
     * Omit to hide the palette entirely.
     */
    palette?: PaletteCategory[];
    /** Persist a new user piece (from "Save as piece"). Rejection shows an error + retry. */
    onSavePiece?: (piece: { name: string; svg: string }) => Promise<void>;
    /** Rename a user piece (shown on `editable` categories). */
    onRenamePiece?: (id: string, name: string) => Promise<void>;
    /**
     * Delete a user piece (shown on `editable` categories). The editor does NOT
     * ask for confirmation itself — the consumer owns that, with its own dialog
     * (an app-styled confirm, not `window.confirm`). Resolve without deleting
     * when the user declines; reject only on a real failure (shown as an error).
     */
    onDeletePiece?: (id: string) => Promise<void>;
    /** Start the palette panel collapsed. @default false */
    paletteDefaultCollapsed?: boolean;
    /**
     * Extra controls that belong to the drawing surface (e.g. a picker for
     * which guide to paint), rendered inside the editor between the option bars
     * and the canvas. Being inside the editor root means they stay available in
     * full-screen mode, which covers everything outside it.
     */
    headerSlot?: ReactNode;

    /** Extra class on the editor root. */
    className?: string;
}
