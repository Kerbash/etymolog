/**
 * Vitest setup: a no-op 2D canvas context, for the happy-dom tests that mount
 * the Paper.js `GlyphEditor` (via `GlyphFormFields`). happy-dom provides a
 * `<canvas>` element but no 2D context, and Paper creates a default view on
 * import — which throws "unable to provide a 2D context" before any test runs.
 * The glyph-form tests never rasterize, so a stub context is enough.
 *
 * Guarded on `HTMLCanvasElement`: the node-environment tests (the SQL.js data
 * layer) have no such global, so this is a no-op there.
 */

function createStubContext(): unknown {
    const handler: ProxyHandler<Record<string, unknown>> = {
        get(_target, prop) {
            if (prop === 'measureText') return () => ({ width: 0 });
            if (prop === 'getImageData') return () => ({ data: [] });
            if (prop === 'canvas') {
                return { getContext: () => createStubContext(), width: 0, height: 0 };
            }
            if (typeof prop === 'string' && prop.startsWith('create')) {
                return () => new Proxy({}, handler);
            }
            return () => undefined;
        },
        set() {
            return true;
        },
    };
    return new Proxy({}, handler);
}

if (typeof HTMLCanvasElement !== 'undefined') {
    HTMLCanvasElement.prototype.getContext = function getContext() {
        return createStubContext() as CanvasRenderingContext2D;
    } as HTMLCanvasElement['getContext'];
}

// jsdom (used by the sanitiser-dependent suites, which need a spec-compliant
// DOM for DOMPurify >= 3.4) ships no ResizeObserver; happy-dom does. Install an
// inert one only where missing so components that observe their size can mount.
if (typeof window !== 'undefined' && typeof globalThis.ResizeObserver === 'undefined') {
    globalThis.ResizeObserver = class ResizeObserver {
        observe(): void {}
        unobserve(): void {}
        disconnect(): void {}
    } as unknown as typeof ResizeObserver;
}
