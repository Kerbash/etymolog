/**
 * @fileoverview Public surface of the SmartForm plugin system.
 *
 * Consumers import from `smart-form/smartForm/plugins`:
 *
 *   import { type SmartFormPlugin } from '@vendor/smart-form/smartForm/plugins';
 *
 */

// ─── PLUGIN SHAPE ────────────────────────────────────────────────────
export type {
    SmartFormPlugin,
    PluginContext,
    PluginInstance,
    PluginLogLevel,
} from "./types";

// ─── EVENT TYPES ─────────────────────────────────────────────────────
export type {
    BasePluginEvent,
    BaseFieldEvent,
    BaseSectionEvent,
    TransformContext,
    // Form lifecycle
    FormMountEvent,
    FormUnmountEvent,
    StylePresetChangeEvent,
    ReadOnlyChangeEvent,
    // Field lifecycle
    FieldRegisterEvent,
    FieldUnregisterEvent,
    FieldResetEvent,
    // Field state
    FieldChangeEvent,
    FieldTouchEvent,
    FieldFocusEvent,
    FieldBlurEvent,
    FieldValidationStartEvent,
    FieldValidationPassEvent,
    FieldValidationFailEvent,
    FieldValidationErrorEvent,
    FieldNotificationSetEvent,
    FieldNotificationClearedEvent,
    FieldAutofillEvent,
    // Section
    SectionRegisterEvent,
    SectionUnregisterEvent,
    SectionFieldBindEvent,
    SectionFieldUnbindEvent,
    SectionDoneChangeEvent,
    SectionCustomStateChangeEvent,
    NextIncompleteChangeEvent,
    // Completion
    CompletionChangeEvent,
    SubmittableChangeEvent,
    AllRequiredCompleteEvent,
    // Submit
    SubmitStartEvent,
    PreSubmitEvent,
    PreSubmitCancelEvent,
    SubmitRequestEvent,
    SubmitResponseEvent,
    PostSubmitEvent,
    SubmitSuccessEvent,
    SubmitErrorEvent,
    SubmitEndEvent,
    // Misc
    FormMessageSetEvent,
    NavigationStartEvent,
    NavigationCompleteEvent,
    GlowStartEvent,
    GlowEndEvent,
    NavigationKind,
    HookName,
    // Renderers
    AttentionRenderer,
    AttentionRendererProps,
    NotificationBoardRenderer,
    NotificationBoardRendererProps,
    ProgressIndicatorRenderer,
    ProgressIndicatorRendererProps,
    SectionMarkerRenderer,
    SectionMarkerRendererProps,
    CompletionStatusRenderer,
    CompletionStatusRendererProps,
} from "./types";

export { CURRENT_PLUGIN_API_VERSION, HIGH_FREQUENCY_HOOKS } from "./types";

// ─── STRATEGY ────────────────────────────────────────────────────────
export type {
    SmartFormNavigationStrategy,
    SmartFormValidationStrategy,
    SmartFormCompletionStrategy,
    SmartFormSubmitStrategy,
    SmartFormStrategy,
} from "./strategy/types";

export {
    DEFAULT_STRATEGY,
    DEFAULT_NAVIGATION_STRATEGY,
    DEFAULT_VALIDATION_STRATEGY,
    DEFAULT_COMPLETION_STRATEGY,
    DEFAULT_SUBMIT_STRATEGY,
    defaultIsFieldErrored,
    defaultIsFieldPending,
} from "./strategy/defaults";

export { mergeStrategies, applyPluginStrategy } from "./strategy/merge";

// ─── RUNTIME (mostly internal — exported for advanced consumers) ──────
export { buildPluginRegistry, type PluginRegistry, type InstalledPlugin } from "./registry";
export { createHookDispatcher, type HookDispatcher } from "./dispatcher";
export { resolveRendererSlots, hasAnyRenderer, type ResolvedRenderers } from "./slots";
export {
    applyNavigationExtensions,
    applyFormExtensions,
} from "./extensions";
export {
    runTransformSubmitValues,
    runTransformResponse,
    runTransformValidation,
    runTransformIsErrored,
    runTransformIsPending,
    hasTransform,
} from "./transforms";
export { buildPluginContext, type PluginContextDeps } from "./context";
export {
    type SmartFormDevtools,
    type DevtoolEvent,
    type PluginInfo,
    type PerfMetrics,
    type FormInstance,
    registerFormForDevtools,
    unregisterFormFromDevtools,
    recordDevtoolEvent,
    recordPerfMetric,
} from "./devtools";

// ─── DEFAULT PLUGINS (auto-installed; disable via `disableDefaultPlugins`) ─
// These implement behavior that USED to live inline in `useSmartForm.tsx`.
// Auto-installed unless explicitly disabled. See `./defaults/index.ts` for
// the full list and the `buildDefaultPlugins` factory.
export {
    autofillDetectionPlugin,
    handleErrorResponsePlugin,
    buildDefaultPlugins,
    DEFAULT_PLUGIN_NAMES,
    type AutofillDetectionPluginOptions,
    type HandleErrorResponsePluginOptions,
    type DefaultPluginName,
} from "./defaults";
