// Import React hooks at the top
import type { useSmartFormMode } from './useSmartFormType'

/** Type definition for a single event handler function */
type EventHandler = (event: any) => void | Promise<void>

/** Type definition for the event chain object containing arrays of handlers for each event type */
type EventChain = Record<useSmartFormMode, EventHandler[]>

/** Type definition for the final event handlers object with single async functions for each event type */
export type SmartFormEventHandlers = Omit<Record<useSmartFormMode, (event: any) => Promise<void>>, 'all'>

/**
 * Generic function to execute a chain of event handlers in parallel
 * @param handlers - Array of event handler functions to execute
 * @param event - The event object to pass to each handler
 * @returns Promise that resolves when all handlers complete
 */
async function executeHandlerChain(handlers: EventHandler[], event: any): Promise<void> {
    const results = await Promise.allSettled(handlers.map(handler => (async () => handler(event))()))
    for (const result of results) {
        if (result.status === 'rejected') {
            console.error('SmartForm event handler failed:', result.reason)
        }
    }
}

/**
 * Converts an event chain object into executable event handlers.
 * Each returned handler executes both the specific event handlers and all global handlers.
 *
 * @param eventChain - Object containing arrays of handlers for each event type
 * @returns Object with async event handler functions for onChange, onBlur, onFocus, and onSubmit
 *
 * @example
 * ```typescript
 * const eventChain = {
 *   onChange: [handler1, handler2],
 *   onBlur: [handler3],
 *   onFocus: [],
 *   onSubmit: [handler4],
 *   all: [globalHandler]
 * }
 *
 * const handlers = eventChainToFunction(eventChain)
 * // handlers.onChange will execute handler1, handler2, and globalHandler
 * ```
 */
export function eventChainToFunction(eventChain: EventChain): SmartFormEventHandlers {
    const createHandler = (eventType: useSmartFormMode) => async (event: any) => {
        // Execute specific event handlers + all handlers
        const handlersToExecute = [...eventChain[eventType], ...eventChain.all]
        await executeHandlerChain(handlersToExecute, event)
    }

    return {
        onChange: createHandler('onChange'),
        onBlur: createHandler('onBlur'),
        onFocus: createHandler('onFocus'),
        onInput: createHandler('onInput'),
        onSubmit: createHandler('onSubmit'),
    }
}

/**
 * Higher-order function that creates an event handler for a specific event type.
 * Uses functional composition for a more declarative approach.
 *
 * @param eventType - The type of event to create a handler for
 * @returns Function that takes an event chain and returns an event handler
 */
export const createEventHandler = (eventType: useSmartFormMode) =>
    (eventChain: EventChain) =>
    async (event: any) => {
        const handlers = [...eventChain[eventType], ...eventChain.all]
        await executeHandlerChain(handlers, event)
    }