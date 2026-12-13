import {defineConfig, searchForWorkspaceRoot} from 'vite'
import path from 'path'
import {execFileSync} from 'node:child_process'
import {readFileSync, realpathSync} from 'node:fs'
import react from '@vitejs/plugin-react'
import {VitePWA} from 'vite-plugin-pwa'

// ── Build stamp ──────────────────────────────────────────────────────
//
// The version is a build OUTPUT derived from package.json, never a hardcoded
// literal. `src/config/version.ts` used to declare `APP_VERSION = '0.1.0'` by
// hand while package.json said `0.0.0`, and the stale number was stamped into
// every export envelope. package.json is the single source now.
const UNKNOWN = 'unknown'

/** Best-effort git read. Returns '' when git is unavailable (CI tarball, etc). */
function gitOrEmpty(args: string[]): string {
    try {
        return execFileSync('git', args, {
            cwd: __dirname,
            encoding: 'utf8',
            stdio: ['ignore', 'pipe', 'ignore'],
        }).trim()
    } catch {
        return ''
    }
}

function resolveBuildStamp() {
    let version = '0.0.0'
    try {
        version = JSON.parse(readFileSync(path.resolve(__dirname, 'package.json'), 'utf8')).version || version
    } catch {
        // Unstamped reads as 0.0.0 — a visible placeholder, not a plausible lie.
    }
    const gitSha = process.env.GIT_SHA || gitOrEmpty(['rev-parse', 'HEAD']) || UNKNOWN
    // `--abbrev-ref HEAD` answers the literal "HEAD" when detached (e.g. a CI
    // checkout of a tag) — report that rather than a branch that isn't.
    const rawBranch = process.env.GIT_BRANCH || gitOrEmpty(['rev-parse', '--abbrev-ref', 'HEAD'])
    const gitBranch = !rawBranch ? UNKNOWN : rawBranch === 'HEAD' ? 'detached' : rawBranch
    const dirty = process.env.GIT_DIRTY ?? String(gitOrEmpty(['status', '--porcelain']) !== '')
    // `vite dev` has no meaningful build time; stamping boot time would make a dev
    // session look like a release.
    const buildTime = process.env.BUILD_TIME
        || (process.env.NODE_ENV === 'development' ? UNKNOWN : new Date().toISOString())
    return {version, gitSha, gitBranch, dirty, buildTime}
}

// ── Keep `acorn` out of the bundle ───────────────────────────────────
//
// `paper/dist/paper-full.js` contains `require('acorn')` for PaperScript, which
// this app never uses (it only draws through the JavaScript API). Whether that
// require resolves depends on the package manager's node_modules layout: under
// pnpm's strict layout `acorn` is not reachable from `paper`, so it was silently
// left out; under npm's flat layout `acorn` is hoisted, resolves, and ~258 kB of
// JavaScript parser ends up in the bundle. Resolving it explicitly to a stub makes
// the output identical whichever way dependencies are installed.
const ACORN_STUB_ID = '\0etymolog-acorn-stub'
const stubAcorn = () => ({
    name: 'etymolog:stub-acorn',
    enforce: 'pre' as const,
    resolveId(id: string) {
        return id === 'acorn' ? ACORN_STUB_ID : null
    },
    load(id: string) {
        return id === ACORN_STUB_ID
            ? 'export function parse() { throw new Error("PaperScript is not supported in this build"); }\nexport default { parse };\n'
            : null
    },
})

export default defineConfig(() => {
    const stamp = resolveBuildStamp()

    // Allow builds to set a custom base path (useful for GitHub Pages or a root
    // deployment: GH_PAGES_BASE=/). Defaults to the project's own subpath.
    const base = process.env.GH_PAGES_BASE || '/etymolog/'

    return {
        base,
        // Build stamp, inlined as a literal at build time — read it through
        // `src/config/version.ts` (APP_VERSION / BUILD_INFO), never directly.
        // Being inlined is the point: nothing at runtime can override the version
        // of a built bundle.
        //
        // A plain global identifier, NOT `import.meta.env.VITE_*`: a `define` on
        // `import.meta.env.X` only applies where Vite does text replacement, and
        // under vitest `import.meta.env` is a real object built from .env files —
        // so every read came back undefined and APP_VERSION silently fell back to
        // 0.0.0 in tests. A bare identifier is replaced in every mode.
        define: {
            __BUILD_STAMP__: JSON.stringify(stamp),
        },
        build: {
            outDir: 'docs',
            rollupOptions: {
                output: {
                    entryFileNames: 'assets/[name]-[hash].js',
                    chunkFileNames: 'assets/[name]-[hash].js',
                    assetFileNames: 'assets/[name]-[hash][extname]'
                }
            }
        },
        // The icon font (`bootstrap-icons`) is a pnpm symlink whose real files
        // live in the pnpm store, outside the workspace root. Vite's dev server
        // refuses to serve files outside its allow list, so every glyph 403s and
        // the icons render as empty squares. Allow the resolved package path.
        server: {
            fs: {
                allow: [
                    searchForWorkspaceRoot(__dirname),
                    realpathSync(path.resolve(__dirname, 'node_modules/bootstrap-icons')),
                ],
            },
        },
        resolve: {
            alias: {
                '@src': path.resolve(__dirname, 'src'),
                '@styles': path.resolve(__dirname, 'src/styles'),
                // The UI / form / utility modules this app builds on, kept
                // in-repo (see src/vendor/README.md).
                '@vendor': path.resolve(__dirname, 'src/vendor'),
            }
        },
        plugins: [
            stubAcorn(),
            react(),
            VitePWA({
                // `prompt`, not `autoUpdate` — the app owns the moment of
                // handover. See `src/pwa/updateController.ts` for the full
                // reasoning; the short version is that `autoUpdate` forces
                // `skipWaiting` + `clientsClaim` into the generated worker and
                // reloads the page from inside the plugin's own `activated`
                // handler, so there is no point at which "the user is mid-edit"
                // can veto it. Under `prompt` the new worker parks in `waiting`
                // until `updateSW()` posts SKIP_WAITING.
                registerType: 'prompt',
                // The app registers itself (`installPwaUpdates()` in main.tsx)
                // because it needs the `registration` handle to poll with. The
                // plugin's auto-injected `registerSW.js` only registers, and
                // would be a SECOND registration racing the first.
                injectRegister: false,
                // Only files that actually exist in public/ — the previous list named
                // three assets that were never shipped, and Workbox silently skips
                // a missing includeAsset rather than failing the build.
                includeAssets: ['icon.svg', 'icon-maskable.svg'],
                manifest: {
                    name: 'Etymolog',
                    short_name: 'Etymolog',
                    description: 'Your constructed language word journal',
                    theme_color: '#ffffff',
                    // Use the configured base so the PWA works on repo pages
                    start_url: base,
                    scope: base,
                    display: 'standalone',
                    // The "Ab" mark in public/. SVG with sizes:any covers every
                    // launcher size; the maskable variant is full-bleed with the
                    // glyph inside the 80% safe zone so Android's adaptive-icon
                    // crop does not clip it. Paths resolve against the manifest
                    // URL, i.e. under the configured base.
                    icons: [
                        {
                            src: 'icon.svg',
                            sizes: 'any',
                            type: 'image/svg+xml',
                            purpose: 'any'
                        },
                        {
                            src: 'icon-maskable.svg',
                            sizes: 'any',
                            type: 'image/svg+xml',
                            purpose: 'maskable'
                        }
                    ]
                },
                workbox: {
                    // SPA fallback: serve index.html for all navigation requests
                    navigateFallback: `${base}index.html`,
                    // Ensure all paths fallback to index.html for client-side routing
                    navigateFallbackAllowlist: [/^(?!\/__).*/],
                    // Cache strategies for different asset types
                    runtimeCaching: [
                        {
                            // Always fetch latest index.html from network
                            urlPattern: /\/index\.html$/,
                            handler: 'NetworkFirst',
                            options: {
                                cacheName: 'index-html-cache',
                                expiration: {
                                    maxEntries: 1,
                                    maxAgeSeconds: 0 // No caching
                                }
                            }
                        },
                        {
                            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
                            handler: 'CacheFirst',
                            options: {
                                cacheName: 'google-fonts-cache',
                                expiration: {
                                    maxEntries: 10,
                                    maxAgeSeconds: 60 * 60 * 24 * 365 // 1 year
                                },
                                cacheableResponse: {
                                    statuses: [0, 200]
                                }
                            }
                        },
                        {
                            urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
                            handler: 'CacheFirst',
                            options: {
                                cacheName: 'gstatic-fonts-cache',
                                expiration: {
                                    maxEntries: 10,
                                    maxAgeSeconds: 60 * 60 * 24 * 365 // 1 year
                                },
                                cacheableResponse: {
                                    statuses: [0, 200]
                                }
                            }
                        }
                    ]
                }
            })
        ]
    }
})