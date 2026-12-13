/**
 * @fileoverview Build-stamp normalisation + display formatting.
 *
 * Every build is stamped with its semver, the git commit it was built from,
 * and when. This module normalises the raw string values into a `BuildInfo`
 * and renders that for humans.
 *
 * # What is deliberately NOT here
 *
 * Reading the stamp from the build environment: the consuming app does that
 * (see `src/config/version.ts`) and calls `createBuildInfo()`.
 *
 * Pure functions only: no node APIs, no env access, no React.
 */

/** Sentinel for a fact the build could not establish. Never `''` — an empty string reads as "not set"
 *  and gets silently defaulted by the next layer, whereas `unknown` is visible
 *  in a JSON response and greppable in a log. */
export const UNKNOWN = 'unknown';

/** Length of the abbreviated git SHA. Matches `git rev-parse --short`. */
const SHORT_SHA_LENGTH = 7;

export interface BuildInfo {
    /** App identity. */
    app: string;
    /** Per-app semver from that app's package.json, e.g. `0.9.1`. */
    version: string;
    /** Full git commit SHA the build came from, or `unknown`. */
    revision: string;
    /** First 7 chars of `revision`, or `unknown`. */
    revisionShort: string;
    /** Branch name, `detached`, or `unknown`. */
    branch: string;
    /** True when the build context had uncommitted changes — `revision` is then
     *  NOT a complete description of what is running. */
    dirty: boolean;
    /** ISO-8601 UTC timestamp of the build, or `unknown`. */
    buildTime: string;
}

/** The raw (string | undefined) env values an app hands over, exactly as read
 *  from `process.env`. */
export interface RawBuildEnv {
    version?: string;
    gitSha?: string;
    gitBranch?: string;
    /** `'true'` when dirty; any other value (including undefined) is clean. */
    dirty?: string;
    buildTime?: string;
}

/**
 * Normalise raw env strings into a frozen `BuildInfo`.
 *
 * Missing values become `UNKNOWN` (or `0.0.0` for the version) rather than
 * anything plausible-looking: an unstamped build should be unmistakably
 * unstamped, never quietly mislabelled.
 */
export function createBuildInfo(app: string, raw: RawBuildEnv): BuildInfo {
    const revision = raw.gitSha || UNKNOWN;
    return Object.freeze({
        app,
        version: raw.version || '0.0.0',
        revision,
        revisionShort: revision === UNKNOWN ? UNKNOWN : revision.slice(0, SHORT_SHA_LENGTH),
        branch: raw.gitBranch || UNKNOWN,
        // Strict equality against 'true': the flag crosses string boundaries
        // (build env → bundle), and anything truthy-but-not-'true' must not
        // flip it or every stamped build would render as dirty.
        dirty: raw.dirty === 'true',
        buildTime: raw.buildTime || UNKNOWN,
    });
}

/**
 * Human-readable build timestamp, e.g. `2026.07.24 20:54 UTC`.
 *
 * Tolerates a non-ISO input (an ALREADY-formatted `2026.07.03 20:54 UTC`
 * string): rather than render `Invalid Date` on a live footer, unparseable
 * values pass through untouched.
 */
export function formatBuildTime(value: string): string {
    if (!value || value === UNKNOWN) return UNKNOWN;
    const ms = Date.parse(value);
    if (Number.isNaN(ms)) return value;
    const d = new Date(ms);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getUTCFullYear()}.${pad(d.getUTCMonth() + 1)}.${pad(d.getUTCDate())}`
        + ` ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())} UTC`;
}

/**
 * Compact one-line stamp for a footer badge, e.g.
 * `v0.9.1 · a1b2c3d · 2026.07.24 20:54 UTC`.
 *
 * Unknown parts are omitted rather than printed as `unknown` — a dev build shows
 * `v0.9.1 · dev`, the honest signal that it did not come from the stamped
 * pipeline. A dirty build is marked, because "which commit is this?" has no
 * clean answer for it.
 */
export function formatBuildStamp(info: BuildInfo): string {
    const parts = [`v${info.version}`];
    if (info.revision !== UNKNOWN) {
        parts.push(info.dirty ? `${info.revisionShort}-dirty` : info.revisionShort);
    }
    parts.push(info.buildTime === UNKNOWN ? 'dev' : formatBuildTime(info.buildTime));
    return parts.join(' · ');
}

/**
 * The stamp without its build time, e.g. `v0.9.1 · a1b2c3d` — for a phone
 * footer, where the full stamp (~190px at badge size) does not fit beside the
 * language control. Version + revision are the two facts a bug report needs
 * to identify the build; the time is recoverable from the revision.
 * An unstamped build still says `dev` so it can never pass for a release.
 */
export function formatBuildStampShort(info: BuildInfo): string {
    const parts = [`v${info.version}`];
    if (info.revision !== UNKNOWN) {
        parts.push(info.dirty ? `${info.revisionShort}-dirty` : info.revisionShort);
    } else if (info.buildTime === UNKNOWN) {
        parts.push('dev');
    }
    return parts.join(' · ');
}

/**
 * `service_version` for structured logs, e.g. `v0.9.1+a1b2c3d`.
 *
 * The semver alone can't correlate a log line with a deploy — a rebuild or an
 * `--allow-dirty` build shares it — so the revision rides along. `+` is semver's
 * build-metadata separator, so the result stays a legal version string.
 */
export function formatServiceVersion(info: BuildInfo): string {
    if (info.revision === UNKNOWN) return `v${info.version}`;
    return `v${info.version}+${info.revisionShort}${info.dirty ? '-dirty' : ''}`;
}
