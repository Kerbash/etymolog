/**
 * @fileoverview Default plugins — auto-installed by `useSmartForm`
 * unless disabled via `disableDefaultPlugins`.
 *
 * These plugins implement behavior that smart-form previously had
 * inline in `useSmartForm.tsx`:
 *   - `autofill-detection`: polls DOM for browser autofill that
 *     bypasses React events. Replaces the inline polling block.
 *   - `handle-error-response`: maps server `{success: false}`
 *     responses to form-level + field-level notifications. Replaces
 *     the inline `handleErrorResponse` boolean option's side-effects
 *     (the throw still happens inline so the form's catch fires).
 *
 * **Why these are plugins, not core code:**
 *   - Both behaviors are OPT-OUT in real apps (via the legacy
 *     boolean option on registerForm, OR
 *     `disableDefaultPlugins`).
 *   - Customization is now first-class: pass options to the
 *     factory function (e.g. extra polling intervals, custom error
 *     extractors).
 *   - Other plugins observing `onFieldAutofill` /
 *     `onSubmitResponse` get the same events whether the default
 *     plugin or a user replacement is installed.
 *
 * **Composition with user plugins:** default plugins install FIRST
 * (registration order at the top of the array), so user plugins
 * see their effects. To pre-empt a default, disable it via
 * `disableDefaultPlugins` and install your replacement.
 */

import type { SmartFormPlugin } from "../types";
import { autofillDetectionPlugin } from "./autofillDetection";
import { handleErrorResponsePlugin } from "./handleErrorResponse";

export {
    autofillDetectionPlugin,
    type AutofillDetectionPluginOptions,
} from "./autofillDetection";

export {
    handleErrorResponsePlugin,
    type HandleErrorResponsePluginOptions,
} from "./handleErrorResponse";

/**
 * Names of every default plugin smart-form auto-installs. Useful
 * for debugging and for the `disableDefaultPlugins` allowlist.
 */
export const DEFAULT_PLUGIN_NAMES = [
    "autofill-detection",
    "handle-error-response",
] as const;

export type DefaultPluginName = typeof DEFAULT_PLUGIN_NAMES[number];

/**
 * Build the array of default plugins to auto-install. The runtime
 * filters this list against `disableDefaultPlugins` before
 * concatenating with user-supplied plugins.
 *
 * The factory functions are called WITHOUT options here — for
 * customized configuration, install the plugin manually via
 * `plugins: [autofillDetectionPlugin({ intervals: [...] })]` and
 * disable the default via
 * `disableDefaultPlugins: ['autofill-detection']`.
 *
 * Dev-mode validation: unknown names in `disabled` (typos like
 * `'autofill_detection'`) generate a `console.warn` so the user
 * doesn't silently miss a customization attempt.
 */
export function buildDefaultPlugins(
    disabled: ReadonlyArray<DefaultPluginName> = [],
): SmartFormPlugin[] {
    if (process.env.NODE_ENV !== "production" && disabled.length > 0) {
        const known = new Set<string>(DEFAULT_PLUGIN_NAMES);
        const unknown = disabled.filter((name) => !known.has(name));
        if (unknown.length > 0) {
            console.warn(
                `[smart-form:defaults] disableDefaultPlugins contains unknown name(s): ` +
                `${unknown.map((n) => `"${n}"`).join(", ")}. ` +
                `Known names: ${DEFAULT_PLUGIN_NAMES.map((n) => `"${n}"`).join(", ")}.`,
            );
        }
    }
    const disabledSet = new Set<string>(disabled);
    const plugins: SmartFormPlugin[] = [];
    if (!disabledSet.has("autofill-detection")) {
        plugins.push(autofillDetectionPlugin());
    }
    if (!disabledSet.has("handle-error-response")) {
        plugins.push(handleErrorResponsePlugin());
    }
    return plugins;
}
