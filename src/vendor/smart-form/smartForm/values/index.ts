/**
 * @fileoverview Barrel for the SmartForm field value store.
 *
 * - `fieldValueStore.ts` — the engine (per-form value map + subscribers)
 * - `types.ts`           — public API surface (`SmartFormValueStoreAPI`)
 * - `useFieldValue.ts`   — reactive React hooks
 */

export { createFieldValueStore } from "./fieldValueStore";
export type { FieldValueStore, FieldValueUnsubscribe } from "./fieldValueStore";

export {
    NOOP_VALUE_STORE_API,
} from "./types";
export type {
    SetFieldValueOptions,
    SmartFormValueStoreAPI,
} from "./types";

