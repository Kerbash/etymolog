// @vitest-environment happy-dom
/**
 * The glyph canvas fills a phone screen (owner, 2026-12-17: "on the iPhone the
 * actual canvas is very small"). The stage is no longer forced square on a
 * phone or in full screen, so the editor's view must handle a canvas of any
 * shape:
 *  - `GlyphDocument.setViewSize(w, h)` fits the square document into the
 *    SHORTER side at zoom 1 and centres it, with the rest of the canvas left
 *    as room to pan into (pinch / two-finger pan already existed);
 *  - the guide overlay outlines the page edge, so the user can see where the
 *    document ends on a wide or tall canvas;
 *  - the tool rail, laid out as a row on a phone, hangs its tooltip BELOW the
 *    pressed tool instead of beside it (where it covered the next tools).
 */
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react-dom/test-utils';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { DOC_SIZE } from '@vendor/cyber-components/interactable/canvas/glyphEditor/core/constants';
import { GlyphDocument } from '@vendor/cyber-components/interactable/canvas/glyphEditor/core/glyphDocument';
import GuideOverlay from '@vendor/cyber-components/interactable/canvas/glyphEditor/guideOverlay';
import GlyphToolRail from '@vendor/cyber-components/interactable/canvas/glyphEditor/components/GlyphToolRail';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function makeDoc(): GlyphDocument {
    const canvas = document.createElement('canvas');
    document.body.appendChild(canvas);
    return new GlyphDocument(canvas);
}

/** Where a document point lands on the canvas, in CSS px. */
function toScreen(doc: GlyphDocument, x: number, y: number): [number, number] {
    const [a, b, c, d, tx, ty] = doc.getViewMatrix();
    return [a * x + c * y + tx, b * x + d * y + ty];
}

describe('GlyphDocument — a canvas of any shape', () => {
    it('a tall phone canvas fits the page to its WIDTH and centres it vertically', () => {
        const doc = makeDoc();
        doc.setViewSize(390, 600);
        doc.fit();
        expect(doc.pxPerUnit()).toBeCloseTo(390 / DOC_SIZE, 6);
        const [x0, y0] = toScreen(doc, 0, 0);
        const [x1, y1] = toScreen(doc, DOC_SIZE, DOC_SIZE);
        expect(x0).toBeCloseTo(0, 4);
        expect(x1).toBeCloseTo(390, 4);
        expect(y0).toBeCloseTo((600 - 390) / 2, 4);
        expect(y1).toBeCloseTo((600 + 390) / 2, 4);
    });

    it('a wide canvas fits the page to its HEIGHT and centres it horizontally', () => {
        const doc = makeDoc();
        doc.setViewSize(1200, 700);
        doc.fit();
        expect(doc.pxPerUnit()).toBeCloseTo(700 / DOC_SIZE, 6);
        const [x0, y0] = toScreen(doc, 0, 0);
        expect(y0).toBeCloseTo(0, 4);
        expect(x0).toBeCloseTo((1200 - 700) / 2, 4);
    });

    it('one argument still means a square canvas (the old call)', () => {
        const doc = makeDoc();
        doc.setViewSize(300);
        doc.fit();
        expect(doc.pxPerUnit()).toBeCloseTo(1, 6);
        expect(toScreen(doc, DOC_SIZE, DOC_SIZE)[1]).toBeCloseTo(300, 4);
    });

    it('a zero height falls back to square instead of a zero-size view', () => {
        const doc = makeDoc();
        doc.setViewSize(300, 0);
        doc.fit();
        expect(doc.pxPerUnit()).toBeCloseTo(1, 6);
    });

    it('resizing keeps the point at the centre of the view where it was', () => {
        const doc = makeDoc();
        doc.setViewSize(390, 390);
        doc.fit();
        doc.zoomAt(100, 100, 2); // zoom in off-centre
        const before = doc.viewToProject(195, 195);
        doc.setViewSize(390, 700); // the stage grows taller (bars wrapped / full screen)
        const after = doc.viewToProject(195, 350);
        expect(after.x).toBeCloseTo(before.x, 4);
        expect(after.y).toBeCloseTo(before.y, 4);
    });

    it('pinch zoom still works on a non-square canvas (zoom about a point)', () => {
        const doc = makeDoc();
        doc.setViewSize(390, 700);
        doc.fit();
        const anchor = doc.viewToProject(120, 500);
        doc.zoomAt(120, 500, 3);
        const still = doc.viewToProject(120, 500);
        expect(still.x).toBeCloseTo(anchor.x, 4);
        expect(still.y).toBeCloseTo(anchor.y, 4);
        expect(doc.zoom).toBeCloseTo(3, 6);
    });
});

describe('GuideOverlay — the page edge', () => {
    let host: HTMLDivElement;
    let root: Root;
    beforeEach(() => {
        host = document.createElement('div');
        document.body.appendChild(host);
        root = createRoot(host);
    });
    afterEach(() => {
        act(() => root.unmount());
        host.remove();
    });

    it('outlines the square document under the view matrix', () => {
        act(() =>
            root.render(
                <GuideOverlay matrix={[1.3, 0, 0, 1.3, 0, 105]} guideInset={0.25} gridSize={0} guideLines={[]} />,
            ),
        );
        const page = host.querySelector('rect[data-page]');
        expect(page).not.toBeNull();
        expect(page!.getAttribute('width')).toBe(String(DOC_SIZE));
        expect(page!.getAttribute('height')).toBe(String(DOC_SIZE));
        expect(page!.closest('g')!.getAttribute('transform')).toBe('matrix(1.3 0 0 1.3 0 105)');
    });
});

describe('GlyphToolRail — tooltip placement', () => {
    let host: HTMLDivElement;
    let root: Root;
    beforeEach(() => {
        host = document.createElement('div');
        host.style.position = 'relative';
        document.body.appendChild(host);
        root = createRoot(host);
    });
    afterEach(() => {
        act(() => root.unmount());
        host.remove();
    });

    function pressFirstTool(): HTMLElement {
        const button = host.querySelector('[role="toolbar"] button') as HTMLElement;
        act(() => {
            button.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch' }));
        });
        return host.querySelector('[role="tooltip"]') as HTMLElement;
    }

    it('beside the tool when the rail is a column (desktop)', () => {
        act(() => root.render(<GlyphToolRail activeToolId="pen" disabled={false} onPick={() => {}} />));
        const tip = pressFirstTool();
        expect(tip).not.toBeNull();
        expect(tip.style.transform).toBe('');
    });

    it('below the tool when the rail is a row (phone)', () => {
        act(() => root.render(<GlyphToolRail activeToolId="pen" disabled={false} onPick={() => {}} />));
        (host.querySelector('[role="toolbar"]') as HTMLElement).style.flexDirection = 'row';
        const tip = pressFirstTool();
        expect(tip).not.toBeNull();
        expect(tip.style.transform).toBe('none');
    });
});
