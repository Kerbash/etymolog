/**
 * inkPaint — shared helper that stamps a freshly-created path with the correct
 * `InkItemData` (fill vs stroke) and paints it in the live ink colour. Used by
 * the line and shape tools so the stored wire shape is consistent:
 *   - stroke: <path fill="none" stroke="currentColor" stroke-width=W
 *             stroke-linecap="round" stroke-linejoin="round"/>
 *   - fill:   <path fill="currentColor"/>
 *
 * A filled shape is fill-ONLY (no outline) by decision — the simplest mapping
 * onto the two-value `InkItemData.paint`, which keeps the eraser/booleans and
 * node editing uniform.
 */

import type { ToolContext } from './toolRegistry';
import type { InkItemData } from '../core/glyphDocument';

/** Tag + paint a path as a stroked outline of `width` document units. */
export function makeStroke(ctx: ToolContext, path: paper.Path | paper.CompoundPath, width: number): void {
    const data: InkItemData = { paint: 'stroke', strokeWidth: width };
    path.data = data;
    path.strokeCap = 'round';
    path.strokeJoin = 'round';
    ctx.doc.inkLayer.addChild(path);
    ctx.doc.paintItem(path);
}

/** Tag + paint a path as a filled shape. */
export function makeFill(ctx: ToolContext, path: paper.Path | paper.CompoundPath): void {
    const data: InkItemData = { paint: 'fill' };
    path.data = data;
    ctx.doc.inkLayer.addChild(path);
    ctx.doc.paintItem(path);
}

/** Paint a transient preview path (dashed-free, reduced opacity, correct mode). */
export function paintPreview(ctx: ToolContext, path: paper.Path | paper.CompoundPath, fill: boolean, width: number): void {
    const data: InkItemData & { preview: boolean } = fill
        ? { paint: 'fill', preview: true }
        : { paint: 'stroke', strokeWidth: width, preview: true };
    path.data = data;
    if (!fill) {
        path.strokeCap = 'round';
        path.strokeJoin = 'round';
    }
    ctx.doc.paintItem(path);
    path.opacity = 0.7;
}
