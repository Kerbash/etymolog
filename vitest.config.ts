import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
    plugins: [react()],
    resolve: {
        alias: {
            '@src': path.resolve(__dirname, 'src'),
            '@styles': path.resolve(__dirname, 'src/styles'),
            // Mirrors vite.config.ts.
            '@vendor': path.resolve(__dirname, 'src/vendor'),
            // `virtual:pwa-register` only exists while vite-plugin-pwa is
            // loaded, and this config deliberately does not load it (a test run
            // has no service worker). Point the specifier at an inert stand-in
            // so `src/pwa/updateController.ts` resolves; the PRODUCTION build
            // has no such alias and still gets the plugin's real module.
            'virtual:pwa-register': path.resolve(
                __dirname,
                'src/pwa/__mocks__/virtualPwaRegister.ts',
            ),
        },
    },
    test: {
        globals: true,
        environment: 'node', // Use Node environment for SQL.js WASM loading
        // The canvas stub lets happy-dom tests mount the Paper.js GlyphEditor;
        // it is a no-op in the node-environment tests. See vitest.canvasStub.ts.
        setupFiles: ['./src/db/__tests__/setup.ts', './vitest.canvasStub.ts'],
        include: ['src/**/*.{test,spec}.{js,ts,tsx}'],
        // Some suites are heavy by nature — the token ratchet reads ~700 source
        // files, and the DOM-driven ones click through dozens of rows in happy-dom.
        // They finish in well under a second on an idle machine, but when the whole
        // suite runs in parallel on a busy or slow one (a CI runner, a laptop with
        // other work going) vitest's 5 s default produced intermittent timeouts,
        // and a timed-out DOM test leaves a half-built page behind that fails the
        // rest of its file with unrelated "nothing to click" errors.
        testTimeout: 30_000,
        coverage: {
            provider: 'v8',
            reporter: ['text', 'json', 'html'],
            include: ['src/db/**/*.ts'],
            exclude: ['src/db/__tests__/**']
        }
    }
});
