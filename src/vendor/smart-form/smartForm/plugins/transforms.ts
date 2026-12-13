/**
 * @fileoverview Transform chain runner. Plugins' transform functions
 * mutate values (rather than just observing) — they form a chain where
 * each plugin sees the previous plugin's output.
 *
 * Five transforms:
 *   - `transformSubmitValues` — values about to be submitted
 *   - `transformResponse`     — server response before postSubmit
 *   - `transformValidation`   — validator output (per field)
 *   - `transformIsErrored`    — is-errored predicate result
 *   - `transformIsPending`    — is-pending predicate result
 *
 * The chain runs in plugin install order. Errors thrown by a transform
 * are caught + logged + the previous-stage value is passed through.
 */

import type {
    PluginInstance,
    TransformContext,
} from "./types";
import type { PluginRegistry } from "./registry";
import type { FieldState } from "../useSmartFormHelpers";
import type { smartFormWarningType } from "../../types/smartForm.types";

// ============================================================================
// CHAIN RUNNERS
// ============================================================================

/**
 * Run the `transformSubmitValues` chain. Each plugin sees the previous
 * plugin's output. Async — plugins may be async (e.g. server-side
 * normalization).
 *
 * On error, the failing plugin's transform is skipped and the previous
 * stage's values are passed to the next plugin.
 */
export async function runTransformSubmitValues(
    registry: PluginRegistry,
    initialValues: Record<string, any>,
    ctx: TransformContext,
): Promise<Record<string, any>> {
    let values = initialValues;
    for (const p of registry.plugins) {
        const fn = p.instance.transformSubmitValues;
        if (!fn) continue;
        try {
            const result = await fn(values, ctx);
            if (result && typeof result === "object") values = result;
        } catch (e) {
            if (process.env.NODE_ENV !== "production") {
                console.error(
                    `[smart-form:transforms] Plugin "${p.name}" transformSubmitValues threw — skipping:`,
                    e,
                );
            }
        }
    }
    return values;
}

/**
 * Run the `transformResponse` chain. Async — plugins may need to
 * fetch additional data based on the response.
 */
export async function runTransformResponse(
    registry: PluginRegistry,
    initialResponse: any,
    ctx: TransformContext,
): Promise<any> {
    let response = initialResponse;
    for (const p of registry.plugins) {
        const fn = p.instance.transformResponse;
        if (!fn) continue;
        try {
            response = await fn(response, ctx);
        } catch (e) {
            if (process.env.NODE_ENV !== "production") {
                console.error(
                    `[smart-form:transforms] Plugin "${p.name}" transformResponse threw — skipping:`,
                    e,
                );
            }
        }
    }
    return response;
}

/**
 * Run the `transformValidation` chain. Per-field; each plugin sees
 * the validator's result (or the previous plugin's output) and can
 * override it.
 *
 * Async — plugins may run server-side checks. Use
 * `validation.asyncValidationStrategy` to control parallelism (handled
 * upstream — this just runs the transforms sequentially in plugin
 * order).
 */
export async function runTransformValidation(
    registry: PluginRegistry,
    initialResult: smartFormWarningType | null,
    name: string,
    value: any,
): Promise<smartFormWarningType | null> {
    let result = initialResult;
    for (const p of registry.plugins) {
        const fn = p.instance.transformValidation;
        if (!fn) continue;
        try {
            result = await fn(result, name, value);
        } catch (e) {
            if (process.env.NODE_ENV !== "production") {
                console.error(
                    `[smart-form:transforms] Plugin "${p.name}" transformValidation threw — skipping:`,
                    e,
                );
            }
        }
    }
    return result;
}

/**
 * Run the `transformIsErrored` chain. Each plugin sees the previous
 * plugin's boolean result. Sync only — predicates need to be cheap
 * because they run for every field on every navigation invocation.
 */
export function runTransformIsErrored(
    registry: PluginRegistry,
    defaultResult: boolean,
    state: FieldState,
    name: string,
): boolean {
    let result = defaultResult;
    for (const p of registry.plugins) {
        const fn = p.instance.transformIsErrored;
        if (!fn) continue;
        try {
            result = fn(result, state, name);
        } catch (e) {
            if (process.env.NODE_ENV !== "production") {
                console.error(
                    `[smart-form:transforms] Plugin "${p.name}" transformIsErrored threw — skipping:`,
                    e,
                );
            }
        }
    }
    return result;
}

/**
 * Run the `transformIsPending` chain. Sync only.
 */
export function runTransformIsPending(
    registry: PluginRegistry,
    defaultResult: boolean,
    state: FieldState,
    name: string,
): boolean {
    let result = defaultResult;
    for (const p of registry.plugins) {
        const fn = p.instance.transformIsPending;
        if (!fn) continue;
        try {
            result = fn(result, state, name);
        } catch (e) {
            if (process.env.NODE_ENV !== "production") {
                console.error(
                    `[smart-form:transforms] Plugin "${p.name}" transformIsPending threw — skipping:`,
                    e,
                );
            }
        }
    }
    return result;
}

/**
 * Convenience: check if any plugin defined a given transform. Used by
 * the form to skip building transform contexts when nobody's listening.
 */
export function hasTransform(
    registry: PluginRegistry,
    transformName: keyof Pick<
        PluginInstance,
        | "transformSubmitValues"
        | "transformResponse"
        | "transformValidation"
        | "transformIsErrored"
        | "transformIsPending"
    >,
): boolean {
    return registry.plugins.some(
        (p) => typeof (p.instance as any)[transformName] === "function",
    );
}
