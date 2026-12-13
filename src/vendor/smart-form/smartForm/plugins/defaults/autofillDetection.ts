/**
 * @fileoverview Default plugin: browser autofill detection.
 *
 * Browser autofill (Chrome/Firefox/Safari built-in password managers,
 * 1Password, LastPass, Bitwarden, Dashlane, etc.) bypasses React's
 * synthetic event system entirely — the DOM input value is set
 * directly without firing onChange. Without this plugin, the form
 * would observe `isEmpty: true` indefinitely even though the field
 * has a value.
 *
 * This plugin polls the DOM at multiple intervals after the form
 * mounts, comparing each registered field's current DOM value to
 * its React-state `isEmpty` flag. When the DOM has a value but
 * React state lags behind, it calls `ctx.setFieldValue` to sync
 * (which also re-runs validation).
 *
 * **Auto-installed by default.** Pass
 * `disableDefaultPlugins: ['autofill-detection']` to `useSmartForm`
 * to opt out (rare — most forms benefit from autofill support).
 *
 * Polling intervals: [100, 300, 600, 1000] ms after mount. Catches:
 *   - Chrome/Edge built-in (typically <100ms)
 *   - Firefox/Safari built-in (typically <300ms)
 *   - 1Password / LastPass / Bitwarden (typically <600ms)
 *   - Slow extensions / back-button form restoration (~1s)
 *
 * Performance: only checks fields where `state.isEmpty === true`,
 * skipping already-populated fields. Negligible overhead per tier.
 */

import type { SmartFormPlugin } from "../types";

export interface AutofillDetectionPluginOptions {
    /**
     * Polling intervals in ms after `onFormMount`. Default
     * `[100, 300, 600, 1000]`. Pass a single-element array for a
     * single check, or extend further for slower autofill agents.
     */
    intervals?: number[];

    /**
     * Whether to run validation after detecting an autofilled value.
     * Default `true`. Set `false` to bypass the validator chain when
     * autofill is the trigger (rare — most forms want validation).
     */
    validateOnDetect?: boolean;
}

export function autofillDetectionPlugin(
    options: AutofillDetectionPluginOptions = {},
): SmartFormPlugin {
    const intervals = options.intervals ?? [100, 300, 600, 1000];
    const validateOnDetect = options.validateOnDetect ?? true;

    return {
        name: "autofill-detection",
        apiVersion: 1,
        install: (ctx) => {
            const timeoutIds: ReturnType<typeof setTimeout>[] = [];

            const runOneTier = async (delay: number): Promise<void> => {
                // Read current DOM values + React-state empty flags
                const [values, states] = await Promise.all([
                    ctx.getFieldValues(),
                    Promise.resolve(ctx.getFieldStates()),
                ]);

                for (const [name, value] of Object.entries(values)) {
                    const state = states[name];
                    if (!state) continue;
                    // Only act on fields React thinks are empty —
                    // user typing already syncs naturally.
                    if (!state.isEmpty) continue;
                    // Skip false-empty: empty string, null, undefined
                    if (value === "" || value === null || value === undefined) continue;
                    // Some inputs return Files / objects — skip those
                    // here too (file inputs sync via their own paths).
                    if (typeof value === "object") continue;

                    // setFieldValue updates DOM ref + React state +
                    // re-runs validation (unless silent). We pass:
                    //   - `silent: !validateOnDetect` to honor the option
                    //   - `onlyIfStillEmpty: true` for race-prevention —
                    //     if the user starts typing between our
                    //     emptiness check and the setState commit, we
                    //     skip the update so we don't overwrite their
                    //     input with the autofilled value.
                    ctx.setFieldValue(name, value, {
                        silent: !validateOnDetect,
                        onlyIfStillEmpty: true,
                    });
                    // Fire the canonical event so analytics observers
                    // can distinguish autofill from user typing (the
                    // setFieldValue path triggers onFieldChange via the
                    // diff effect, but onFieldChange doesn't carry the
                    // detectedAtMs metadata or the autofill semantic).
                    ctx.notifyAutofill(name, value, delay);
                    ctx.log(
                        "info",
                        `autofill detected on "${name}" at ${delay}ms tier`,
                    );
                }
            };

            const scheduleAllTiers = (): void => {
                for (const delay of intervals) {
                    const id = setTimeout(() => {
                        void runOneTier(delay);
                    }, delay);
                    timeoutIds.push(id);
                }
            };

            // Track whether any field has been registered yet — we
            // schedule the FIRST poll burst as soon as a field shows
            // up, and re-poll on each subsequent registration to
            // catch autofill on dynamically-added fields (table rows,
            // conditional sections, etc.). Without this, only fields
            // present at form mount get autofill detection.
            let hasFieldsRegistered = false;

            return {
                onFormMount: () => {
                    // Initial mount-time poll IF fields were already
                    // registered during the first render.
                    if (Object.keys(ctx.getFieldStates()).length > 0) {
                        hasFieldsRegistered = true;
                        scheduleAllTiers();
                    }
                },
                onFieldRegister: () => {
                    // First field ever to register → schedule polls.
                    // Subsequent registrations (e.g. dynamic rows
                    // added at t=2s) → reschedule polls so the new
                    // field gets the same coverage. We DON'T cancel
                    // the prior tiers — they were scheduled to catch
                    // autofill on prior fields and might still be
                    // useful. Adding more pending timers is cheap;
                    // each runOneTier check is short-circuited per
                    // already-filled field.
                    if (!hasFieldsRegistered) {
                        hasFieldsRegistered = true;
                    }
                    scheduleAllTiers();
                },
                cleanup: () => {
                    // Cancel any pending tier checks on form unmount
                    for (const id of timeoutIds) clearTimeout(id);
                    timeoutIds.length = 0;
                },
            };
        },
    };
}
