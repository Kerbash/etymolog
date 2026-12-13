'use client';

import React from 'react';

import { translationMapHelper } from '@vendor/utils-func/localization';

import EmptyState, { type EmptyStateParts } from '../emptyState/emptyState';

/**
 * ItemErrorBoundary — a small, reusable per-ITEM React error boundary.
 *
 *      list
 *      ├─ <li>  <ItemErrorBoundary> …good row…        </ItemErrorBoundary> </li>
 *      ├─ <li>  <ItemErrorBoundary> [ ⚠ couldn't … ]  </ItemErrorBoundary> </li>  ← one bad item
 *      └─ <li>  <ItemErrorBoundary> …good row…        </ItemErrorBoundary> </li>
 *
 * One card / row / tile / message that throws while rendering becomes a small
 * placeholder ("This item couldn't be displayed") instead of taking the whole
 * page down to the route-level error boundary. The surrounding list keeps
 * working. The caught error's text and stack are sent to the console and to the
 * `onError` handler (prop, else the provider's) — they are NEVER rendered into
 * the DOM.
 *
 * ## What it catches
 *
 * Errors thrown while React RENDERS the boundary's descendants (and in their
 * lifecycle methods / effects). Like every React error boundary it does NOT
 * catch:
 *
 *  - errors in event handlers (onClick, …) — those are the handler's own job;
 *  - errors in async code (promises, timers, `fetch` callbacks);
 *  - errors thrown while a SERVER component renders on the server;
 *  - errors thrown by the boundary's OWN `render()` — a class boundary only
 *    catches its descendants, never itself.
 *
 * ## Why `render`
 *
 * A render prop or inline row JSX that the PARENT list evaluates
 * (`children(item, index)`, `{row.user.name}`) runs in the list's own render,
 * OUTSIDE this boundary, so a throw there would escape it. Pass such work as
 * `render={() => children(item, index)}`: {@link RenderSlot} (a child element of
 * this class, not a call inside its `render()`) runs it, so the throw happens
 * below the boundary and is caught. Statically-rendered items can be passed as
 * plain `children`.
 *
 * ## Why framework control-flow errors are re-thrown
 *
 * `redirect()` / `notFound()` and friends work by THROWING a sentinel the
 * framework's own boundary is meant to catch. If this boundary swallowed one
 * into a placeholder the navigation would silently never happen. So
 * {@link isFrameworkControlFlowError} sniffs the error's `digest` locally (no
 * import from `next`) and
 * {@link ItemErrorBoundary.getDerivedStateFromError} re-throws it, exactly as
 * Next.js's own boundary does.
 *
 * In a SERVER component pass items as `children` only — never `render`,
 * `onError` or `wrapFallback` (functions cannot cross the server→client
 * boundary). The handler arrives through {@link ItemErrorBoundaryProvider}.
 */

export const defaultTranslationMap = {
    title: "This item couldn't be displayed",
} as const;

// Keys from the default map, values widened to `string`: with `as const` the
// bare `typeof` would demand the exact English literal, and an app passing a
// runtime translation (`t('title')`) would not type-check.
export type ItemErrorBoundaryTranslationMap = Record<keyof typeof defaultTranslationMap, string>;

export interface ItemErrorInfo {
    componentStack?: string | null;
    label?: string;
}

export type ItemErrorHandler = (error: unknown, info: ItemErrorInfo) => void;

export interface ItemErrorBoundaryProps {
    children?: React.ReactNode;
    /**
     * Called INSIDE the boundary, so a throw in it is caught. Use for render
     * props and inline row JSX. Takes precedence over `children`.
     */
    render?: () => React.ReactNode;
    /**
     * Compared with `Object.is`. When it changes, a caught error is cleared and
     * the item renders again (same render — no flash of the placeholder for a
     * healthy item). Pass the item object, or its id when the object is rebuilt
     * on every render.
     */
    resetKey?: unknown;
    /**
     * Short machine name of the list, e.g. `"results"`. Goes to the console and
     * `onError` only — never the DOM.
     */
    label?: string;
    /**
     * `'compact'` (default) = one-line row; `'block'` = the standard
     * `EmptyState` panel, for grid cards.
     */
    size?: 'compact' | 'block';
    /** Overrides the provider's handler when set. */
    onError?: ItemErrorHandler;
    translationMap?: Partial<ItemErrorBoundaryTranslationMap>;
    /**
     * Wraps the placeholder — e.g.
     * `(p) => <tr><td colSpan={4}>{p}</td></tr>` for a table row — so the
     * placeholder is valid inside the list's own markup.
     */
    wrapFallback?: (placeholder: React.ReactNode) => React.ReactNode;
    /**
     * The element the placeholder is wrapped in when the ITEM renders its own
     * `<li>` or `<tr>` (so the boundary sits directly under the `<ul>` /
     * `<tbody>`). `'tr'` renders `<tr><td colSpan={colSpan}>…</td></tr>`.
     *
     * A plain string, so — unlike `wrapFallback` — it can be passed from a
     * server component. `wrapFallback` wins when both are given.
     */
    fallbackTag?: 'li' | 'tr';
    /** With `fallbackTag="tr"`: the `colSpan` of the placeholder's `<td>`. */
    colSpan?: number;
    parts?: { placeholder?: EmptyStateParts };
}

export interface ItemErrorBoundaryContextValue {
    onError?: ItemErrorHandler;
    translationMap?: Partial<ItemErrorBoundaryTranslationMap>;
}

export interface ItemErrorBoundaryProviderProps {
    onError?: ItemErrorHandler;
    translationMap?: Partial<ItemErrorBoundaryTranslationMap>;
    children?: React.ReactNode;
}

interface State {
    hasError: boolean;
    resetKey: unknown;
}

/**
 * App-wide wiring. Mount once per layout so every {@link ItemErrorBoundary}
 * below it reports through the same handler and shares the localized title.
 *
 * The default context value is `{}` (no handler, no translations) so a boundary
 * mounted with no provider still works — it just logs to the console.
 */
const ItemErrorBoundaryContext = React.createContext<ItemErrorBoundaryContextValue>({});

/**
 * True when `error` is a framework control-flow sentinel (`redirect()`,
 * `notFound()`, a client-render bailout, …) that the framework's OWN boundary
 * must handle — detected purely from a `digest` string, with no import from any
 * framework. Such an error is re-thrown, not turned into a placeholder.
 */
export function isFrameworkControlFlowError(error: unknown): boolean {
    if (error === null || typeof error !== 'object') return false;
    const digest = (error as { digest?: unknown }).digest;
    if (typeof digest !== 'string') return false;
    return (
        digest.startsWith('NEXT_REDIRECT') ||
        digest.startsWith('NEXT_HTTP_ERROR_FALLBACK') ||
        digest === 'NEXT_NOT_FOUND' ||
        digest === 'BAILOUT_TO_CLIENT_SIDE_RENDERING' ||
        digest === 'DYNAMIC_SERVER_USAGE'
    );
}

/**
 * Runs the `render` prop as a CHILD element of the boundary, so a throw inside
 * it happens below the boundary (which a class boundary can catch) rather than
 * inside the class's own `render()` (which it cannot).
 */
function RenderSlot({ render }: { render: () => React.ReactNode }): React.ReactElement {
    return <>{render()}</>;
}

export class ItemErrorBoundary extends React.Component<ItemErrorBoundaryProps, State> {
    static contextType = ItemErrorBoundaryContext;
    declare context: React.ContextType<typeof ItemErrorBoundaryContext>;

    constructor(props: ItemErrorBoundaryProps) {
        super(props);
        this.state = { hasError: false, resetKey: props.resetKey };
    }

    static getDerivedStateFromError(error: unknown): Partial<State> {
        // A framework control-flow sentinel (redirect/notFound/…) must reach the
        // framework's own boundary — re-throw instead of swallowing it.
        if (isFrameworkControlFlowError(error)) throw error;
        return { hasError: true };
    }

    static getDerivedStateFromProps(
        props: ItemErrorBoundaryProps,
        state: State,
    ): Partial<State> | null {
        if (!Object.is(props.resetKey, state.resetKey)) {
            // Clear the error in the SAME render the key changes, so a recovered
            // item never flashes the placeholder.
            return { hasError: false, resetKey: props.resetKey };
        }
        return null;
    }

    componentDidCatch(error: unknown, info: React.ErrorInfo): void {
        // Console first — always, before touching the (possibly throwing) handler.
        // eslint-disable-next-line no-console
        console.error('[ItemErrorBoundary] an item failed to render', {
            label: this.props.label,
            error,
            componentStack: info?.componentStack,
        });

        const handler = this.props.onError ?? this.context?.onError;
        if (handler) {
            try {
                handler(error, {
                    componentStack: info?.componentStack ?? null,
                    label: this.props.label,
                });
            } catch (handlerError) {
                // A throwing handler must never break the placeholder.
                // eslint-disable-next-line no-console
                console.error(
                    '[ItemErrorBoundary] onError handler threw while reporting',
                    handlerError,
                );
            }
        }
    }

    render(): React.ReactNode {
        if (this.state.hasError) {
            const t = translationMapHelper(
                { ...this.context?.translationMap, ...this.props.translationMap },
                defaultTranslationMap,
            );

            const placeholder = (
                <EmptyState
                    size={this.props.size === 'block' ? 'default' : 'compact'}
                    icon="exclamation-triangle"
                    title={t('title')}
                    parts={this.props.parts?.placeholder}
                />
            );

            if (this.props.wrapFallback) return this.props.wrapFallback(placeholder);
            if (this.props.fallbackTag === 'li') return <li>{placeholder}</li>;
            if (this.props.fallbackTag === 'tr') {
                return (
                    <tr>
                        <td colSpan={this.props.colSpan}>{placeholder}</td>
                    </tr>
                );
            }
            return placeholder;
        }

        // Healthy: add NO DOM of our own.
        if (this.props.render) {
            return <RenderSlot render={this.props.render} />;
        }
        return this.props.children;
    }
}

export function ItemErrorBoundaryProvider({
    onError,
    translationMap,
    children,
}: ItemErrorBoundaryProviderProps): React.ReactElement {
    const value = React.useMemo<ItemErrorBoundaryContextValue>(
        () => ({ onError, translationMap }),
        [onError, translationMap],
    );
    return (
        <ItemErrorBoundaryContext.Provider value={value}>
            {children}
        </ItemErrorBoundaryContext.Provider>
    );
}

export default ItemErrorBoundary;
