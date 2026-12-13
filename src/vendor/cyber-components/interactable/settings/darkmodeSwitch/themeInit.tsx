/**
 * @fileoverview Zero-FOUC theme bootstrap.
 *
 * `<ThemeInitScript>` renders a tiny BLOCKING inline script into the document
 * <head> so `data-theme` is set on <html> BEFORE first paint. Without it the
 * page paints in the default (light) theme and only flips to dark once the
 * React `DarkmodeSwitch` effect runs post-hydration — the "flash of light
 * mode" on every refresh.
 *
 * Pair it with `suppressHydrationWarning` on <html> (the script mutates a
 * `data-theme` attribute the server didn't render, which React would otherwise
 * flag as a hydration mismatch).
 *
 * CSP: under a `script-src … 'strict-dynamic'` policy browsers ignore
 * `'unsafe-inline'`, so an un-nonced/un-hashed inline script is BLOCKED. The
 * server must whitelist this script by adding the sha256 of
 * `themeInitSource` (exported from ./themeInitSource) to script-src. Hashing the
 * shared constant keeps the CSP in lock-step with the script that ships.
 */

import { themeInitSource } from './themeInitSource';

export {
    THEME_STORAGE_KEY,
    THEME_COOKIE_NAME,
    THEME_COOKIE_MAX_AGE_SECONDS,
    THEME_COOKIE_ATTRIBUTES,
    themeInitSource,
    readThemeCookie,
    writeThemeCookie,
    clearThemeCookie,
    clearLegacyThemeSession,
    resolveStoredTheme,
} from './themeInitSource';
export type { ThemeMode } from './themeInitSource';

/** Blocking inline theme bootstrap — render once, inside the root layout's <head>. */
export default function ThemeInitScript() {
    return <script dangerouslySetInnerHTML={{ __html: themeInitSource }} />;
}
