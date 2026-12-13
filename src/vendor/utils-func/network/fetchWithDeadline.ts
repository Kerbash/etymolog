/**
 * @fileoverview `fetchWithDeadline` — `fetch`, with the bound `fetch` does not
 * have.
 *
 * Neither the browser's `fetch` nor Node's (undici) has a default timeout. A
 * request the server accepts and then never answers stays pending for as long
 * as the socket lives — minutes — and everything awaiting it waits too: the
 * spinner, the disabled button, the "Saving…" modal. A request that FAILS is
 * handled almost everywhere; a request that NEVER ANSWERS is handled almost
 * nowhere, because nothing ever told the caller to stop waiting. Every wait
 * should be bounded — "the library has a default" is not a limit until you
 * have read what the default is.
 *
 * This is a drop-in: same arguments as `fetch` plus `timeoutMs`, same
 * `Response` back. That is deliberate — it is what lets a call site, or a
 * wrapper around `fetch`, adopt it without restructuring.
 *
 * ── What the bound covers ───────────────────────────────────────────────────
 *
 * The WHOLE exchange: request, response headers, and the body. The timer is not
 * cleared when the headers arrive, so `await res.json()` on a body that stalls
 * rejects too — a server that sends headers and then goes quiet is the same
 * hang one step later.
 *
 * It is a TOTAL bound, not an inactivity bound: `fetch` cannot observe upload
 * progress, so there is no "no bytes for N seconds" to measure. Work that
 * legitimately scales with size (a file upload on a slow link) must NOT be
 * routed through this with a short bound — bound it by inactivity instead
 * (e.g. on XHR progress events). Pass `timeoutMs: false` for a call that
 * is deliberately long-lived (a streamed response).
 *
 * ── How a timeout is told apart from everything else ────────────────────────
 *
 * It rejects with a `FetchTimeoutError`, whose `name` is `'TimeoutError'`.
 * NOT `'AbortError'`: a great deal of code here treats `AbortError` as "I
 * cancelled this myself (superseded request, unmount) — say nothing", and a
 * timeout wearing that name would become a brand-new silent failure in every
 * one of those branches. A caller's own abort still surfaces as `AbortError`,
 * and an unreachable server still surfaces as the engine's `TypeError`.
 *
 * ── Why this composes signals by hand ───────────────────────────────────────
 *
 * `AbortSignal.any` and `AbortSignal.timeout` are missing in Safari before
 * 17.4, and this runs in browsers. One `AbortController`, a timer, and a
 * forwarding listener are four lines and work everywhere `fetch` does.
 *
 * Pure: no React, no Next, no Node-only API — safe to import from client
 * components, server code and plain Node services alike.
 */

/**
 * The bound applied to a READ (GET / HEAD) that does not choose its own — a
 * list, a panel, a preview. Past this the honest answer is the caller's
 * "couldn't load — retry" state.
 */
export const DEFAULT_FETCH_DEADLINE_MS = 30_000;

/**
 * The bound applied to a WRITE (every other method) that does not choose its
 * own. Longer on purpose: a client timeout on a mutation is AMBIGUOUS — the
 * server may have committed it — so the client waits out anything that could
 * plausibly still be working before it tells the user the action failed.
 */
export const DEFAULT_WRITE_DEADLINE_MS = 60_000;

/**
 * The default bound for a request: `DEFAULT_WRITE_DEADLINE_MS` when its method
 * can change state, `DEFAULT_FETCH_DEADLINE_MS` otherwise. Exported so a
 * wrapper states the same rule rather than its own.
 */
export function defaultDeadlineFor(input: RequestInfo | URL, init?: RequestInit): number {
    const method = (
        init?.method ??
        (typeof Request !== 'undefined' && input instanceof Request ? input.method : 'GET')
    ).toUpperCase();
    return method === 'GET' || method === 'HEAD' ? DEFAULT_FETCH_DEADLINE_MS : DEFAULT_WRITE_DEADLINE_MS;
}

/**
 * Thrown when a call was aborted because it ran past its deadline.
 *
 * `message` is written for a person. It is the same sentence regardless of
 * what was being requested, because this layer does not know — and a form's
 * failure modal may show a thrown error's `message` verbatim, so a developer
 * string here would end up on someone's screen. A surface that knows what it
 * was doing should catch `isFetchTimeout(e)` and say something more specific.
 */
export class FetchTimeoutError extends Error {
    readonly timeoutMs: number;

    constructor(timeoutMs: number) {
        super(
            'The server took too long to respond. Check your connection and try again — ' +
                'if you were saving something, reload first to see whether it went through.',
        );
        // `name` is the contract (see the file header), so it is set here
        // rather than left to the class name, which a minifier may rewrite.
        this.name = 'TimeoutError';
        this.timeoutMs = timeoutMs;
    }
}

/**
 * True for a `FetchTimeoutError` — and for any other `TimeoutError` (the DOM's
 * own, from an `AbortSignal.timeout` further down), so a caller has one check.
 */
export function isFetchTimeout(error: unknown): boolean {
    return (
        typeof error === 'object' &&
        error !== null &&
        (error as { name?: unknown }).name === 'TimeoutError'
    );
}

export interface DeadlineInit extends RequestInit {
    /**
     * How long the whole exchange may take, in ms. Default: by method —
     * `DEFAULT_FETCH_DEADLINE_MS` for GET / HEAD, `DEFAULT_WRITE_DEADLINE_MS`
     * for anything else (see `defaultDeadlineFor`). `false` disables the bound
     * entirely (a streamed or deliberately long-lived response) — say why at
     * the call site.
     */
    timeoutMs?: number | false;
    /**
     * The `fetch` to call. Defaults to `globalThis.fetch`, resolved at call
     * time so a test that stubs the global after import is still seen.
     */
    fetchImpl?: typeof fetch;
}

/**
 * `fetch(input, init)`, aborted with a `FetchTimeoutError` if the exchange —
 * headers AND body — has not finished within `timeoutMs`.
 *
 * - A caller-supplied `init.signal` keeps working: aborting it aborts the
 *   request and surfaces as the caller's own abort (`AbortError`), never as a
 *   timeout.
 * - Rejections that are not the deadline pass through untouched.
 */
export function fetchWithDeadline(input: RequestInfo | URL, init: DeadlineInit = {}): Promise<Response> {
    const { timeoutMs: requestedTimeoutMs, fetchImpl, ...requestInit } = init;
    const timeoutMs = requestedTimeoutMs ?? defaultDeadlineFor(input, requestInit);
    const doFetch = fetchImpl ?? globalThis.fetch;

    // Unbounded by request: hand the caller's init through exactly as given.
    if (timeoutMs === false) return doFetch(input, requestInit);

    const callerSignal = requestInit.signal ?? undefined;
    const controller = new AbortController();
    const timeoutError = new FetchTimeoutError(timeoutMs);
    let timedOut = false;

    const forwardCallerAbort = () => controller.abort(callerSignal?.reason);
    if (callerSignal) {
        if (callerSignal.aborted) forwardCallerAbort();
        else callerSignal.addEventListener('abort', forwardCallerAbort, { once: true });
    }

    // Deliberately NOT cleared when the headers arrive — the body read is part
    // of the exchange. Firing after the body has been fully read aborts a
    // finished request, which is a no-op.
    const timer = setTimeout(() => {
        timedOut = true;
        controller.abort(timeoutError);
    }, timeoutMs);
    // In Node, a pending timer keeps the process alive; this one must not.
    (timer as { unref?: () => void }).unref?.();

    const release = () => {
        clearTimeout(timer);
        callerSignal?.removeEventListener('abort', forwardCallerAbort);
    };

    return doFetch(input, { ...requestInit, signal: controller.signal }).then(
        (response) => guardBody(response, () => timedOut, timeoutError, release),
        (error: unknown) => {
            release();
            // Whatever the engine rejected with, a deadline abort is reported
            // as the deadline. Some engines surface a plain `AbortError` and
            // drop the reason; the flag is the source of truth.
            throw timedOut ? timeoutError : error;
        },
    );
}

/** The body-consuming methods of a `Response`. */
const BODY_READERS = ['json', 'text', 'blob', 'arrayBuffer', 'formData'] as const;

/**
 * Keep the deadline armed over the body read, and report a deadline abort
 * during that read as the deadline.
 *
 * The timer is released when a body reader settles. A response whose body the
 * caller never reads (a `204`, a caller that only looks at `res.ok`) keeps the
 * timer until it fires on the already-finished request — harmless, and unref'd.
 *
 * Wrapping rather than re-throwing from one place is needed because the body
 * is read by the CALLER, after this function has returned. Engines differ on
 * whether an aborted body read rejects with the abort reason or with a bare
 * `AbortError`; without this the second kind would reach the "superseded —
 * say nothing" branches the file header warns about.
 */
function guardBody(
    response: Response,
    didTimeOut: () => boolean,
    timeoutError: FetchTimeoutError,
    release: () => void,
): Response {
    // Nothing to guard on something that is not an object (a `fetchImpl` double
    // that resolved `undefined`): hand it back and let the caller's own code
    // fail on it the way it would have without this wrapper.
    if (typeof response !== 'object' || response === null) {
        release();
        return response;
    }
    for (const method of BODY_READERS) {
        const original = (response as unknown as Record<string, unknown>)[method];
        if (typeof original !== 'function') continue;
        try {
            Object.defineProperty(response, method, {
                configurable: true,
                writable: true,
                value: (...args: unknown[]) =>
                    Promise.resolve((original as (...a: unknown[]) => unknown).apply(response, args)).then(
                        (value) => {
                            release();
                            return value;
                        },
                        (error: unknown) => {
                            release();
                            throw didTimeOut() ? timeoutError : error;
                        },
                    ),
            });
        } catch {
            // A frozen / non-configurable response (some test doubles): leave
            // the reader as it is. The request itself is still bounded; only
            // the "report a body-read abort as the deadline" refinement is lost.
        }
    }
    return response;
}
