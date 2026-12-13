/**
 * @fileoverview Default plugin: handle server `{success: false}`
 * responses by populating form-level + field-level notifications.
 *
 * When a server returns:
 * ```json
 * {
 *   "success": false,
 *   "error": { "message": "Email already taken" },
 *   "fieldErrors": { "email": "This email is already registered" },
 *   "formErrors": ["Some general validation message"]
 * }
 * ```
 *
 * This plugin observes `onSubmitResponse`. When `isErrorResponse` is
 * true, it:
 *   1. Sets the form-level message to `error.message` / `message`
 *   2. Maps `fieldErrors` to per-field notifications (with
 *      `prioritized: true` so they show over validator output)
 *   3. Replaces the form message with a combined string if
 *      `formErrors` array is present
 *
 * The submit pipeline THEN throws on the same condition (inline in
 * `useSmartForm.tsx`) which propagates through the form's catch
 * block and triggers `ProcessingLockModalFailureContent` + the
 * `onSubmitError` event. This plugin only handles the SIDE EFFECTS;
 * the throw stays inline because plugins can't propagate exceptions
 * up the submit pipeline (the dispatcher catches them).
 *
 * **Auto-installed by default.** Disable via:
 *   - `disableDefaultPlugins: ['handle-error-response']` on `useSmartForm`, or
 *   - `handleErrorResponse: false` on `registerForm` (legacy alias)
 *
 * Both opt-out paths also disable the inline throw — the user is
 * responsible for handling errors in `postSubmit` if so.
 */

import type { SmartFormPlugin } from "../types";

export interface HandleErrorResponsePluginOptions {
    /**
     * Custom extractor for the form-level error message. Default
     * reads `response.error?.message ?? response.message ?? 'An error occurred'`.
     */
    extractMessage?: (response: any) => string;

    /**
     * Custom extractor for field errors. Default reads
     * `response.fieldErrors` (Record<string, string>). Return `null`
     * to skip field-level notifications.
     */
    extractFieldErrors?: (response: any) => Record<string, string> | null;

    /**
     * Custom extractor for form-level errors array. Default reads
     * `response.formErrors` (string[]). Return `null` to skip.
     */
    extractFormErrors?: (response: any) => string[] | null;
}

const DEFAULT_EXTRACT_MESSAGE = (r: any): string =>
    r?.error?.message ?? r?.message ?? "An error occurred";

const DEFAULT_EXTRACT_FIELD_ERRORS = (r: any): Record<string, string> | null => {
    if (!r?.fieldErrors || typeof r.fieldErrors !== "object") return null;
    return r.fieldErrors;
};

const DEFAULT_EXTRACT_FORM_ERRORS = (r: any): string[] | null => {
    if (!Array.isArray(r?.formErrors) || r.formErrors.length === 0) return null;
    return r.formErrors;
};

export function handleErrorResponsePlugin(
    options: HandleErrorResponsePluginOptions = {},
): SmartFormPlugin {
    const extractMessage = options.extractMessage ?? DEFAULT_EXTRACT_MESSAGE;
    const extractFieldErrors = options.extractFieldErrors ?? DEFAULT_EXTRACT_FIELD_ERRORS;
    const extractFormErrors = options.extractFormErrors ?? DEFAULT_EXTRACT_FORM_ERRORS;

    return {
        name: "handle-error-response",
        apiVersion: 1,
        install: (ctx) => ({
            onSubmitResponse: (e) => {
                if (!e.isErrorResponse) return;
                // Backward-compat with legacy `handleErrorResponse: false`
                // option on registerForm: useSmartForm sets this flag
                // in shared storage when the option is false. Skip
                // side-effects so the user's manual handling in
                // `postSubmit` is the sole error path.
                if (ctx.storage.get("handleErrorResponse:disabled") === true) return;

                const response = e.response;

                // 1. Form-level message
                const message = extractMessage(response);
                ctx.setFormMessage({ type: "error", message });

                // 2. Field-level notifications (prioritized so they
                // show over validator output)
                const fieldErrors = extractFieldErrors(response);
                if (fieldErrors) {
                    const map: Record<string, any> = {};
                    for (const [field, msg] of Object.entries(fieldErrors)) {
                        map[field] = {
                            type: "error",
                            message: msg,
                            removeOnChange: true,
                            prioritized: true,
                        };
                    }
                    // Use silent: true to skip the inline auto-glow —
                    // the bulk-flash from `zoomOnSubmitError` will
                    // handle attention if enabled.
                    ctx.setFieldNotifications(map, { silent: true });
                }

                // 3. Form-level errors array — overrides the simple
                // message with a multi-line summary
                const formErrors = extractFormErrors(response);
                if (formErrors) {
                    ctx.setFormMessage({
                        type: "error",
                        message: `Form validation failed:\n${formErrors.join("\n")}`,
                    });
                }

                // Log for dev visibility.
                ctx.log("error", "Server returned error response:", response);
            },
        }),
    };
}
