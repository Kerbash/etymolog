export * from "./useSmartFormType";
export { default as useSmartForm } from './useSmartForm';
export { default as SmartForm } from './smartForm';
export {
    useSmartFormContext,
    useSmartFormContextOptional,
    SmartFormProvider,
    type SmartFormContextValue
} from './SmartFormContext';

// Style-preset types
export type {
    SmartFormStylePreset,
    SmartFormThemeTokens,
    FieldVariantProps,
    SmartFormFieldType,
    SmartFormCssVarKey,
} from '../types/smartFormPreset.types';

// Typed CSS-var helper (autocomplete on the canonical set, arbitrary keys still accepted)
export {
    smartFormCssVars,
    KNOWN_SMART_FORM_CSS_VARS,
    KNOWN_SMART_FORM_FIELD_TYPES,
} from '../types/smartFormPreset.types';

// Default style preset (used when <SmartForm> is rendered without a stylePreset prop)
export { defaultPreset } from '../presets/defaultPreset';

// Style-preset provider / hook. The primitive lives in the `style-switcher` folder.
export {
    StyleSwitcherProvider,
    useStyleSwitcherPreset,
} from '@vendor/style-switcher';
export type {
    SmartFormPresetOverrides,
} from '../types/smartFormPreset.types';

// Reactive field value store — see values/fieldValueStore.ts for the design.
export {
    createFieldValueStore,
    NOOP_VALUE_STORE_API,
} from './values';
export type {
    SmartFormValueStoreAPI,
    SetFieldValueOptions,
    FieldValueStore,
    FieldValueUnsubscribe,
} from './values';

// Navigation primitives (scroll / glow / zoom to a field)
export {
    NAVIGATION_DEFAULTS,
    GLOW_REQUEST_EVENT,
} from './navigation';
export type {
    SmartFormNavigationAPI,
    SmartFormGlowColor,
    ScrollOptions,
    GlowOptions,
    ZoomOptions,
    GlowRequestEvent,
    GlowRequestEventDetail,
} from './navigation';
