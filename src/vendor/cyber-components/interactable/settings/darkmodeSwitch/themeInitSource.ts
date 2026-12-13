/**
 * @fileoverview Shared theme-bootstrap source — the single source of truth for
 * the zero-FOUC inline script (rendered by `themeInit.tsx`), the persistence
 * storage (cookie) and the read/write helpers (used by `DarkmodeSwitch`).
 *
 * Plain TS, no JSX/React imports. A server that sets a `strict-dynamic` CSP
 * (which ignores `'unsafe-inline'`) can hash `themeInitSource` to whitelist the
 * inline bootstrap; computing the hash from THIS exported string means the CSP
 * can never drift from the script that actually ships. Nothing here touches `document` /
 * `sessionStorage` at module scope — only inside function bodies — so importing
 * the module on the server (middleware, RSC) is inert.
 *
 * ## Why a COOKIE and not sessionStorage
 *
 * sessionStorage is scoped to the *browsing context* (tab/window): a popup or a
 * `window.open`ed window starts with an EMPTY sessionStorage, so the bootstrap
 * below found no override and fell back to the OS `prefers-color-scheme` —
 * a user running the app in dark mode against a light OS got a WHITE popup
 * (first hit: a sign-in popup). Cookies are per-origin, not per-window,
 * so every window/tab/popup — including ones opened with `noopener` — reads the
 * same preference. Bonus: the value is now on the request, so SSR *could*
 * stamp `data-theme` server-side (deliberately NOT done in this pass; the
 * blocking script already prevents FOUC).
 */

/**
 * Persistence key holding the user's explicit theme override ('dark'|'light').
 * Absent ⇒ follow the OS preference. Used as the COOKIE name, and (read-only,
 * for migration) as the legacy sessionStorage key. Shared with DarkmodeSwitch.
 */
export const THEME_STORAGE_KEY = 'theme-preference';

/** Cookie name — same logical key as the legacy sessionStorage one. */
export const THEME_COOKIE_NAME = THEME_STORAGE_KEY;

/** ~1 year. Re-stamped on every explicit toggle, so an active user never expires. */
export const THEME_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;

/**
 * Cookie attributes, shared verbatim by the inline bootstrap (during legacy
 * migration) and by `writeThemeCookie` — a mismatch would write a SECOND cookie
 * on a different path instead of updating the first one.
 *
 * - `path=/`      — one cookie for the whole origin (every route/popup sees it).
 * - `samesite=lax` — a UI preference, never a credential; Lax keeps it on
 *   top-level cross-site navigations (e.g. returning from an external sign-in)
 *   while staying off cross-site subrequests.
 * - no `domain`   — host-only. On localhost the port is ignored by the cookie
 *   jar, so apps on different localhost ports share one theme.
 * - no `HttpOnly` / no `Secure` — client JS is the only writer, and `Secure`
 *   would drop it on plain-http dev origins.
 */
export const THEME_COOKIE_ATTRIBUTES = `;path=/;max-age=${THEME_COOKIE_MAX_AGE_SECONDS};samesite=lax`;

/** Same attributes with an immediate expiry — used to CLEAR the override. */
const THEME_COOKIE_CLEAR_ATTRIBUTES = ';path=/;max-age=0;samesite=lax';

export type ThemeMode = 'dark' | 'light';

function asThemeMode(value: string | null | undefined): ThemeMode | null {
    return value === 'dark' || value === 'light' ? value : null;
}

/** Read the persisted override from `document.cookie`. Null ⇒ no override. */
export function readThemeCookie(): ThemeMode | null {
    if (typeof document === 'undefined') return null;
    try {
        const parts = `; ${document.cookie}`.split(`; ${THEME_COOKIE_NAME}=`);
        if (parts.length < 2) return null;
        return asThemeMode(parts.pop()?.split(';').shift());
    } catch {
        return null;
    }
}

/** Persist an explicit override for ~1 year, origin-wide (all windows/popups). */
export function writeThemeCookie(mode: ThemeMode): void {
    if (typeof document === 'undefined') return;
    try {
        document.cookie = `${THEME_COOKIE_NAME}=${mode}${THEME_COOKIE_ATTRIBUTES}`;
    } catch {
        /* cookies disabled — theme still applies for this page */
    }
}

/** Drop the override so the theme falls back to the OS preference. */
export function clearThemeCookie(): void {
    if (typeof document === 'undefined') return;
    try {
        document.cookie = `${THEME_COOKIE_NAME}=${THEME_COOKIE_CLEAR_ATTRIBUTES}`;
    } catch {
        /* no-op */
    }
}

/**
 * Read (and CLEAR) the legacy per-window sessionStorage override. Separate
 * try/catch from the cookie path because sessionStorage throws outright in
 * locked-down/private contexts — one shared catch would take the cookie result
 * down with it.
 */
function takeLegacySessionOverride(): ThemeMode | null {
    if (typeof sessionStorage === 'undefined') return null;
    try {
        const stored = asThemeMode(sessionStorage.getItem(THEME_STORAGE_KEY));
        if (stored !== null) sessionStorage.removeItem(THEME_STORAGE_KEY);
        return stored;
    } catch {
        return null;
    }
}

/** Clear the legacy key without adopting it (used when an override is dropped). */
export function clearLegacyThemeSession(): void {
    if (typeof sessionStorage === 'undefined') return;
    try {
        sessionStorage.removeItem(THEME_STORAGE_KEY);
    } catch {
        /* no-op */
    }
}

/**
 * The persisted override, cookie-first, migrating any legacy sessionStorage
 * value into the cookie on the way (one-way: the legacy key is consumed, so a
 * stale per-window value can never later out-rank a cleared cookie).
 * Null ⇒ no explicit override; caller falls back to the OS preference.
 *
 * Mirrors the inline bootstrap below — keep the two in step.
 */
export function resolveStoredTheme(): ThemeMode | null {
    const fromCookie = readThemeCookie();
    if (fromCookie !== null) return fromCookie;

    const legacy = takeLegacySessionOverride();
    if (legacy !== null) writeThemeCookie(legacy);
    return legacy;
}

// Self-contained IIFE injected verbatim into <head>. No imports, and every
// access is wrapped in try/catch (cookies / sessionStorage / matchMedia can
// throw in locked-down or private-mode contexts) so it can never break the
// render — the sessionStorage migration gets its OWN nested catch so a hostile
// storage cannot void an already-read cookie.
// Mirrors resolveStoredTheme() above: cookie → legacy sessionStorage → OS.
export const themeInitSource = `(function(){try{var k=${JSON.stringify(
    THEME_COOKIE_NAME,
)};var a=${JSON.stringify(
    THEME_COOKIE_ATTRIBUTES,
)};var p=("; "+document.cookie).split("; "+k+"=");var v=p.length>1?p.pop().split(";").shift():null;if(v!=="dark"&&v!=="light"){v=null;try{var s=sessionStorage.getItem(k);if(s==="dark"||s==="light"){v=s;document.cookie=k+"="+v+a;sessionStorage.removeItem(k);}}catch(e){}}var d=v!==null?v==="dark":window.matchMedia("(prefers-color-scheme: dark)").matches;document.documentElement.setAttribute("data-theme",d?"dark":"light");}catch(e){}})();`;
