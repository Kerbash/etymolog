/**
 * SVG Export Utilities
 * ---------------------
 * Functions for exporting SVG elements to blobs.
 */

import type { SvgExportOptions } from './types';

/**
 * Export an SVG element to a Blob.
 *
 * Clones the SVG, adds padding, and serializes to a blob.
 * Preserves the original element unchanged.
 *
 * @param svgElement - The SVG element to export
 * @param options - Export options
 * @returns Blob containing the SVG data
 *
 * @example
 * ```ts
 * const svgElement = document.querySelector('svg');
 * const blob = exportSvgToBlob(svgElement, {
 *   padding: 20,
 *   backgroundColor: 'white',
 * });
 * ```
 */
export function exportSvgToBlob(
    svgElement: SVGSVGElement,
    options?: SvgExportOptions
): Blob {
    const {
        padding = 20,
        backgroundColor = 'white',
    } = options ?? {};

    // Clone the SVG element to avoid modifying the original
    const cloned = svgElement.cloneNode(true) as SVGSVGElement;

    // Get and adjust viewBox for padding
    const viewBox = cloned.getAttribute('viewBox')?.split(' ').map(Number) ?? [];
    if (viewBox.length === 4) {
        const [x, y, w, h] = viewBox;
        cloned.setAttribute('viewBox',
            `${x - padding} ${y - padding} ${w + padding * 2} ${h + padding * 2}`
        );
    }

    // Add background rectangle if specified
    if (backgroundColor) {
        const bg = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
        if (viewBox.length === 4) {
            bg.setAttribute('x', String(viewBox[0] - padding));
            bg.setAttribute('y', String(viewBox[1] - padding));
            bg.setAttribute('width', String(viewBox[2] + padding * 2));
            bg.setAttribute('height', String(viewBox[3] + padding * 2));
        }
        bg.setAttribute('fill', backgroundColor);
        cloned.insertBefore(bg, cloned.firstChild);
    }

    // Serialize to string
    const serializer = new XMLSerializer();
    const svgString = serializer.serializeToString(cloned);

    // Create blob
    return new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
}
