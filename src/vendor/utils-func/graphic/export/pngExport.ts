/**
 * PNG Export Utilities
 * ---------------------
 * Functions for exporting SVG elements to PNG format.
 */

import type { PngExportOptions } from './types';
import { exportSvgToBlob } from './svgExport';

/**
 * Export an SVG element to PNG Blob.
 *
 * Converts SVG to PNG using canvas rendering. This is a two-step process:
 * 1. Convert SVG to blob
 * 2. Load SVG into image
 * 3. Draw image on canvas
 * 4. Export canvas to PNG blob
 *
 * @param svgElement - The SVG element to export
 * @param options - Export options
 * @returns Promise resolving to PNG blob
 *
 * @example
 * ```ts
 * const svgElement = document.querySelector('svg');
 * const blob = await exportSvgToPngBlob(svgElement, {
 *   padding: 20,
 *   backgroundColor: 'white',
 *   scale: 2,  // 2x resolution for retina displays
 *   quality: 0.95,
 * });
 * ```
 */
export async function exportSvgToPngBlob(
    svgElement: SVGSVGElement,
    options?: PngExportOptions
): Promise<Blob> {
    const {
        padding = 20,
        backgroundColor = 'white',
        scale = 2,
        quality = 0.95,
    } = options ?? {};

    // Step 1: Get SVG as blob
    const svgBlob = exportSvgToBlob(svgElement, {
        padding,
        backgroundColor,
    });
    const svgUrl = URL.createObjectURL(svgBlob);

    try {
        // Step 2: Load SVG into image
        const img = new Image();
        await new Promise<void>((resolve, reject) => {
            img.onload = () => resolve();
            img.onerror = () => reject(new Error('Failed to load SVG image'));
            img.src = svgUrl;
        });

        // Step 3: Create canvas and draw image
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');

        if (!ctx) {
            throw new Error('Failed to get canvas 2D context');
        }

        // Set canvas size with scale multiplier
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;

        // Draw with scaling
        ctx.scale(scale, scale);
        ctx.drawImage(img, 0, 0);

        // Step 4: Convert canvas to PNG blob
        const blob = await new Promise<Blob>((resolve, reject) => {
            canvas.toBlob(
                (b) => {
                    if (b) {
                        resolve(b);
                    } else {
                        reject(new Error('Canvas to blob conversion failed'));
                    }
                },
                'image/png',
                quality
            );
        });

        return blob;
    } finally {
        // Cleanup
        URL.revokeObjectURL(svgUrl);
    }
}
