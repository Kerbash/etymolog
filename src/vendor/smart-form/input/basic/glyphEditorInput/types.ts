import React from "react";
import type { ReactNode } from "react";
import type {
    GuideLine,
    PaletteCategory,
} from "@vendor/cyber-components/interactable/canvas/glyphEditor/types";
import type { registerFieldReturnType } from "../../../types/smartForm.types";

/**
 * Props passed to the warning render function.
 */
export interface RenderWarningProps {
    /** Warning/error message or null. */
    warning: { message: string; type: string } | null;
    /** CSS class name. */
    className: string;
}

/**
 * Ref handle exposed by GlyphEditorInput (synchronous value getter + reset /
 * setSvg / clear), mirroring `GlyphEditorRef`.
 */
export interface GlyphEditorInputRef {
    /** Get the current glyph SVG as a string (null when empty). */
    readonly value: string | null;
    /** Reset the input to its initial state. */
    reset: () => void;
    /** Set an SVG value programmatically. */
    setSvg: (svg: string) => void;
    /** Clear the current SVG. */
    clear: () => void;
}

/**
 * Props for the GlyphEditorInput component.
 */
export interface GlyphEditorInputProps extends registerFieldReturnType {
    /** Display name/label for the input. */
    displayName?: string;
    /** Whether the input is disabled. */
    disabled?: boolean;
    /** Whether the input is read-only. */
    readOnly?: boolean;
    /** Additional CSS class for the container. */
    className?: string;
    /** Inline styles for the container. */
    style?: React.CSSProperties;
    /** Custom warning display. */
    renderWarning?: (props: RenderWarningProps) => ReactNode;
    /** Callback when the SVG changes. */
    onSvgChange?: (svg: string | null) => void;

    /**
     * Guide-square inset from each edge, as a fraction of the canvas. Forwarded
     * to `GlyphEditor`; see its prop of the same name.
     */
    guideInset?: number;
    /** Light grid spacing in document units. Forwarded to `GlyphEditor`. */
    gridSize?: number;
    /** Labelled typographic guide lines. Forwarded to `GlyphEditor`. */
    guideLines?: GuideLine[];
    /** Extra guide marks authored in 300-space. Forwarded to `GlyphEditor`. */
    guideOverlay?: ReactNode;
    /** Starting pencil stroke width in document units. Forwarded to `GlyphEditor`. */
    defaultStrokeWidth?: number;

    /** Reusable-parts palette. Forwarded to `GlyphEditor`; see its prop. */
    palette?: PaletteCategory[];
    /** Persist a new user piece. Forwarded to `GlyphEditor`. */
    onSavePiece?: (piece: { name: string; svg: string }) => Promise<void>;
    /** Rename a user piece. Forwarded to `GlyphEditor`. */
    onRenamePiece?: (id: string, name: string) => Promise<void>;
    /** Delete a user piece. Forwarded to `GlyphEditor`. */
    onDeletePiece?: (id: string) => Promise<void>;
    /** Start the palette collapsed. Forwarded to `GlyphEditor`. */
    paletteDefaultCollapsed?: boolean;
    /**
     * Controls rendered inside the editor above the canvas (kept in full-screen
     * mode). Forwarded to `GlyphEditor`.
     */
    headerSlot?: ReactNode;
}
