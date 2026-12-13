/**
 * Public surface of the SmartForm navigation primitives.
 */


export type {
    SmartFormNavigationAPI,
    SmartFormGlowColor,
    ScrollOptions,
    GlowOptions,
    ZoomOptions,
} from "./types";

export { NAVIGATION_DEFAULTS } from "./types";

// Custom glow override — consumer-facing hook + event constant + types.
// Used when an element wants to paint its own glow visual instead of
// the default attribute-driven box-shadow pulse. See
// `glowHelpers.ts` file header for the full contract.
export {
    GLOW_REQUEST_EVENT,
    type GlowRequestEvent,
    type GlowRequestEventDetail,
} from "./glowHelpers";

// Internal exports for `useSmartForm` to wire the API into the context.
// Not part of the consumer-facing API.
export { createNavigationApi } from "./createNavigationApi";
export type { NavigationApiDeps } from "./createNavigationApi";
