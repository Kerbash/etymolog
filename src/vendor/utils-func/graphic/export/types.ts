/**
 * Export Utilities Types
 * ----------------------
 * Type definitions for SVG and PNG export functionality.
 */

/**
 * Options for SVG export.
 */
export interface SvgExportOptions {
    /** Padding around the SVG content (in pixels) */
    padding?: number;
    /** Background color for the export */
    backgroundColor?: string;
    /**
     * @deprecated Never implemented: it has no effect. Kept so existing
     * callers still type-check. Computed styles (CSS variables, theme
     * colours) are NOT inlined into the export.
     */
    includeStyles?: boolean;
}

/**
 * Options for PNG export.
 */
export interface PngExportOptions {
    /** Padding around the content (in pixels) */
    padding?: number;
    /** Background color for the export */
    backgroundColor?: string;
    /** Resolution multiplier (2 for retina, 3 for high-res) */
    scale?: number;
    /** Image quality (0-1) */
    quality?: number;
}
