/**
 * GlyphDocument — the Paper.js side of a single editor instance.
 *
 * Owns a SCOPED `paper.PaperScope` (never the global `paper` singleton, so
 * several editors can coexist), one ink `Layer` holding the drawing in DOCUMENT
 * coordinates (0–300), and the view geometry. Guides are NOT Paper objects —
 * they live in an HTML/SVG overlay the React component renders — so the project
 * contains ink only and `exportSvg()` is guaranteed free of guide marks.
 *
 * The coordinate invariant lives here: ink items are always stored in document
 * space, `applyMatrix` bakes every transform into their segments, and zoom/pan
 * touch only `view` — so {@link exportSvg} yields the same 300-space SVG no
 * matter how the user has zoomed.
 */

import paper from 'paper';

import { DOC_SIZE, MIN_ZOOM, MAX_ZOOM } from './constants';
import {
    buildGlyphSvg,
    roundSvgNumbers,
    sanitizeGlyphSvg,
    type SanitizeResult,
} from './svgIo';

/** How an ink item is painted — decides fill vs stroke on recolour and export. */
export type InkPaint = 'fill' | 'stroke';

export interface InkItemData {
    /** Whether this item is a filled shape or a stroked outline. */
    paint: InkPaint;
    /** Stroke width for `paint: 'stroke'` items, in document units. */
    strokeWidth?: number;
}

export class GlyphDocument {
    readonly scope: paper.PaperScope;
    readonly project: paper.Project;
    readonly inkLayer: paper.Layer;

    /** Resolved CSS colour used to paint ink ON CANVAS (export forces currentColor). */
    private inkColor = '#000000';
    /** Logical zoom: 1 = the whole document fits the canvas. */
    private userZoom = 1;

    constructor(canvas: HTMLCanvasElement) {
        this.scope = new paper.PaperScope();
        this.scope.setup(canvas);
        this.project = this.scope.project;
        this.inkLayer = this.project.activeLayer;
    }

    /** Make this instance the active scope before any Paper construction. */
    activate(): void {
        this.scope.activate();
    }

    /** Tear down the scope, view and canvas binding. Idempotent. */
    destroy(): void {
        try {
            this.project.remove();
            // Detach the view so the canvas can be GC'd and listeners drop.
            this.scope.view?.remove();
        } catch {
            /* already removed (e.g. StrictMode double-invoke) */
        }
    }

    get view(): paper.View {
        return this.scope.view;
    }

    // ── Ink colour ────────────────────────────────────────────────────────

    /** Set the on-canvas ink colour and repaint every item. */
    setInkColor(css: string): void {
        this.inkColor = css || '#000000';
        for (const item of this.inkLayer.children) this.paintItem(item);
        this.view.requestUpdate();
    }

    /** Apply the current ink colour to one item per its `paint` role. */
    paintItem(item: paper.Item): void {
        const data = item.data as InkItemData;
        this.activate();
        const colour = new this.scope.Color(this.inkColor);
        if (data?.paint === 'stroke') {
            item.strokeColor = colour;
            item.fillColor = null;
            if (data.strokeWidth != null) item.strokeWidth = data.strokeWidth;
            // Stroke width is stored in document units and must NOT change when
            // the item is scaled (P3 transforms). With strokeScaling off, the
            // canvas matches the export, which always writes the stored width.
            item.strokeScaling = false;
        } else {
            item.fillColor = colour;
            item.strokeColor = null;
        }
    }

    /**
     * Register an existing PathItem (e.g. a boolean/outline/erase result) as ink:
     * stamp its `data`, add it to the ink layer and paint it. Stroke items get
     * round caps/joins unless the caller already set them. Returns the item.
     */
    addInkPath(item: paper.PathItem, data: InkItemData): paper.PathItem {
        this.activate();
        item.data = data;
        if (data.paint === 'stroke') {
            if (!item.strokeCap) item.strokeCap = 'round';
            if (!item.strokeJoin) item.strokeJoin = 'round';
        }
        this.inkLayer.addChild(item);
        this.paintItem(item);
        return item;
    }

    // ── Import / export ───────────────────────────────────────────────────

    /**
     * Replace the ink with the geometry in `svg`. Returns the sanitize result
     * so the caller can surface a parse failure ("couldn't be loaded"). On a
     * parse failure the existing ink is left UNTOUCHED.
     */
    importSvg(svg: string | null | undefined): SanitizeResult {
        const result = sanitizeGlyphSvg(svg);
        if (!result.ok) return result; // keep current ink; caller shows the error
        this.replaceInk(result.inner);
        return result;
    }

    /** Clear the ink layer and load sanitized inner markup into it. */
    private replaceInk(inner: string): void {
        this.activate();
        this.inkLayer.removeChildren();

        if (inner.trim() !== '') {
            // Paper does not resolve `currentColor`, so substitute the concrete
            // ink colour first: the drawing then classifies fill-vs-stroke
            // correctly and renders in the right theme colour. Export forces
            // `currentColor` back regardless, so the sentinel never persists.
            const paintable = inner.replace(/currentColor/gi, this.inkColor);
            const wrapped = buildGlyphSvg(paintable);
            const imported = this.project.importSVG(wrapped, {
                expandShapes: true,
                insert: false,
                applyMatrix: true,
            });
            if (imported) {
                this.absorb(imported);
                imported.remove();
            }
        }
        this.view.requestUpdate();
    }

    /**
     * Pull every leaf geometry out of an imported tree into the ink layer,
     * baking transforms, classifying paint, and recolouring. Groups (`<g>`) are
     * flattened — grouping carries no meaning in a single-ink glyph — and the
     * viewport CLIP rectangle Paper adds for an `<svg>` with a viewBox is
     * dropped (it is not ink; absorbing it would stamp a 300×300 box onto every
     * imported glyph).
     */
    private absorb(node: paper.Item, collector?: paper.Item[]): void {
        if (node.clipMask) {
            node.remove();
            return;
        }
        const children = (node as paper.Group).children;
        const isPath = node instanceof this.scope.Path || node instanceof this.scope.CompoundPath;
        if (children && children.length && !isPath) {
            for (const child of [...children]) this.absorb(child, collector);
            return;
        }

        // A Shape that expandShapes somehow left behind → convert to a Path so
        // the ink layer is uniformly path geometry (what export + P3 expect).
        let item = node;
        if (node instanceof this.scope.Shape) {
            const path = (node as paper.Shape).toPath(false);
            path.copyAttributes(node, false);
            node.remove();
            item = path;
        }

        // Classify by what the importer painted it.
        const hasFill = !!item.fillColor && (item.fillColor as paper.Color).alpha > 0;
        const paint: InkPaint = hasFill ? 'fill' : 'stroke';
        const data: InkItemData = { paint };
        if (paint === 'stroke') data.strokeWidth = item.strokeWidth || 1;
        item.data = data;
        item.name = '';
        this.inkLayer.addChild(item);
        this.paintItem(item);
        collector?.push(item);
    }

    /**
     * Serialize the ink layer to the canonical stored glyph SVG: 300-space
     * viewBox, `currentColor`, rounded, no view transform, no guides, no Paper
     * metadata. An empty drawing yields an SVG with no children.
     *
     * Built from each item's own `pathData` and a minimal attribute set rather
     * than Paper's `exportSVG` (which emits a dozen default attributes and
     * per-node `xmlns`). That keeps stored glyphs compact and free of Paper
     * implementation detail, and guarantees the `currentColor` ink contract.
     */
    exportSvg(): string {
        return this.serializeItems(this.inkLayer.children);
    }

    /** Serialize a specific set of ink items to a canonical glyph SVG (clipboard copy). */
    exportItemsSvg(items: readonly paper.Item[]): string {
        return this.serializeItems(items);
    }

    private serializeItems(items: readonly paper.Item[]): string {
        this.activate();
        const parts: string[] = [];
        for (const item of items) {
            const markup = this.serializeItem(item);
            if (markup) parts.push(markup);
        }
        return buildGlyphSvg(parts.join('\n  '));
    }

    /** One ink item → its stored `<path>` markup, or null (guide/preview/empty). */
    private serializeItem(item: paper.Item): string | null {
        if (item.clipMask || (item.data as InkItemData & { preview?: boolean })?.preview) return null;
        const d = (item as paper.Path).pathData;
        if (!d || d.trim() === '') return null;
        const rounded = roundSvgNumbers(d);
        const data = item.data as InkItemData;
        if (data?.paint === 'stroke') {
            const w = roundSvgNumbers(String(data.strokeWidth ?? item.strokeWidth ?? 1));
            // Round-trip the actual caps/joins (round for our tools, but a legacy
            // outline shape may have imported butt/miter).
            const cap = (item as paper.Path).strokeCap || 'round';
            const join = (item as paper.Path).strokeJoin || 'round';
            return `<path d="${rounded}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="${cap}" stroke-linejoin="${join}" />`;
        }
        return `<path d="${rounded}" fill="currentColor" />`;
    }

    /**
     * Import `svg` as ADDITIONAL ink (paste), offset by (dx, dy) document units,
     * and return the new items. On a parse failure returns `{ ok: false }` and
     * adds nothing. Does not clear the existing ink.
     */
    addItemsFromSvg(
        svg: string | null | undefined,
        dx = 0,
        dy = 0,
    ): { ok: boolean; items: paper.Item[] } {
        const result = sanitizeGlyphSvg(svg);
        if (!result.ok) return { ok: false, items: [] };
        if (result.inner.trim() === '') return { ok: true, items: [] };
        this.activate();
        const paintable = result.inner.replace(/currentColor/gi, this.inkColor);
        const imported = this.project.importSVG(buildGlyphSvg(paintable), {
            expandShapes: true,
            insert: false,
            applyMatrix: true,
        });
        const added: paper.Item[] = [];
        if (imported) {
            this.absorb(imported, added);
            imported.remove();
        }
        if (dx || dy) {
            const delta = new this.scope.Point(dx, dy);
            for (const it of added) it.translate(delta);
        }
        this.view.requestUpdate();
        return { ok: true, items: added };
    }

    /** Clone `items` in place, offset by (dx, dy), add to the ink, and return the clones. */
    cloneItems(items: readonly paper.Item[], dx = 0, dy = 0): paper.Item[] {
        this.activate();
        const clones: paper.Item[] = [];
        const delta = new this.scope.Point(dx, dy);
        for (const item of items) {
            const clone = item.clone({ insert: true });
            clone.data = { ...(item.data as InkItemData) };
            if (dx || dy) clone.translate(delta);
            this.inkLayer.addChild(clone);
            this.paintItem(clone);
            clones.push(clone);
        }
        this.view.requestUpdate();
        return clones;
    }

    /** Raise each item one step in z-order (topmost drawn last). */
    bringForward(items: readonly paper.Item[]): void {
        this.activate();
        // Process from topmost down so swaps don't collide.
        const sorted = [...items].sort((a, b) => b.index - a.index);
        for (const item of sorted) {
            const next = item.nextSibling;
            if (next) item.insertAbove(next);
        }
        this.view.requestUpdate();
    }

    /** Lower each item one step in z-order. */
    sendBackward(items: readonly paper.Item[]): void {
        this.activate();
        const sorted = [...items].sort((a, b) => a.index - b.index);
        for (const item of sorted) {
            const prev = item.previousSibling;
            if (prev) item.insertBelow(prev);
        }
        this.view.requestUpdate();
    }

    // ── View geometry (zoom / pan / fit) ──────────────────────────────────

    /** Current logical zoom (1 = fit). */
    get zoom(): number {
        return this.userZoom;
    }

    /**
     * Set the canvas CSS size, keeping the document point at the centre of the
     * view where it was. Paper resizes a view about its TOP-LEFT corner, so
     * without this a canvas that grows after its first fit (a slow first
     * layout, a toolbar row that wraps) shows the drawing in its corner.
     *
     * The canvas need not be square (on a phone it fills the screen): zoom 1
     * fits the square document into the SHORTER side, and the rest of the
     * canvas is room around the page to pan into. `cssHeight` omitted = square.
     */
    setViewSize(cssWidth: number, cssHeight: number = cssWidth): void {
        const centre = this.view.center.clone();
        this.view.viewSize = new this.scope.Size(cssWidth, cssHeight > 0 ? cssHeight : cssWidth);
        this.applyZoom(centre);
    }

    /** Clamp and set logical zoom, keeping `centerDoc` (document coords) fixed. */
    setZoom(nextZoom: number, centerDoc?: paper.Point): void {
        this.userZoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, nextZoom));
        this.applyZoom(centerDoc);
    }

    /** Reset zoom to fit and recentre on the document. */
    fit(): void {
        this.userZoom = 1;
        this.applyZoom(new this.scope.Point(DOC_SIZE / 2, DOC_SIZE / 2));
    }

    private applyZoom(centerDoc?: paper.Point): void {
        const { width, height } = this.view.viewSize;
        const size = Math.min(width || DOC_SIZE, height || width || DOC_SIZE);
        // A document length of DOC_SIZE must fill the shorter side (`size` css px) at zoom 1.
        this.view.zoom = (size / DOC_SIZE) * this.userZoom;
        if (centerDoc) this.view.center = centerDoc;
        this.view.requestUpdate();
    }

    /** Zoom to `targetZoom` while keeping the document point under (cssX, cssY) fixed. */
    zoomAt(cssX: number, cssY: number, targetZoom: number): void {
        const before = this.viewToProject(cssX, cssY);
        this.setZoom(targetZoom);
        const after = this.viewToProject(cssX, cssY);
        this.view.center = this.view.center.add(before.subtract(after));
        this.view.requestUpdate();
    }

    /** Pan by a delta expressed in CSS pixels (e.g. a drag). */
    panByPixels(dxCss: number, dyCss: number): void {
        const z = this.view.zoom || 1;
        this.view.center = this.view.center.add(new this.scope.Point(-dxCss / z, -dyCss / z));
        this.view.requestUpdate();
    }

    /** Convert a canvas-relative CSS point to document coordinates. */
    viewToProject(xCss: number, yCss: number): paper.Point {
        return this.view.viewToProject(new this.scope.Point(xCss, yCss));
    }

    /** CSS pixels per document unit at the current zoom (for snap-radius conversion). */
    pxPerUnit(): number {
        return this.view.zoom || 1;
    }

    /**
     * Every ink anchor point (document coords) for point-snapping — the segment
     * points of each path, excluding previews and clip masks.
     */
    inkAnchors(exclude?: ReadonlySet<paper.Item>): Array<{ x: number; y: number }> {
        const out: Array<{ x: number; y: number }> = [];
        const pushSegments = (path: paper.Path) => {
            const segs = path.segments;
            if (!segs) return;
            for (const s of segs) out.push({ x: s.point.x, y: s.point.y });
        };
        for (const item of this.inkLayer.children) {
            if (item.clipMask || (item.data as InkItemData & { preview?: boolean })?.preview) continue;
            if (exclude && exclude.has(item)) continue;
            if (item instanceof this.scope.CompoundPath) {
                for (const child of item.children) pushSegments(child as paper.Path);
            } else if (item instanceof this.scope.Path) {
                pushSegments(item);
            }
        }
        return out;
    }

    /**
     * The 6 values of the view matrix (project → CSS px). The React guide
     * overlay applies these as an SVG `matrix(...)` so its 300-space marks track
     * the ink under zoom and pan.
     */
    getViewMatrix(): [number, number, number, number, number, number] {
        const m = this.view.matrix;
        return [m.a, m.b, m.c, m.d, m.tx, m.ty];
    }
}
