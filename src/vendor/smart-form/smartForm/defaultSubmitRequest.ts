/**
 * @fileoverview The network call behind SmartForm's DEFAULT submit — the POST a
 * form makes when it supplies an `action` and no `submitFunc` of its own.
 *
 * It is its own module for one reason: it must be BOUNDED, and that has to be
 * provable against a server that stalls without mounting a form.
 *
 * ── Why the bound lives here ────────────────────────────────────────────────
 *
 * While a submit is in flight SmartForm holds a full-screen processing lock the
 * user cannot dismiss, the submit guard stays `in-flight` (so the button is
 * dead), and a `beforeunload` guard warns on leaving. That is correct for a
 * submit that will finish. For one that never does — a server that accepted the
 * request and went quiet — it was a trap with no exit: the default submit was a
 * bare `fetch`, which has no timeout, so the lock stayed up for as long as the
 * socket lived — a spinner that never resolves is one of the worst things an
 * app can do to a person.
 *
 * `fetchWithDeadline` aborts the exchange — headers AND body — and rejects with
 * a `TimeoutError` whose message is a sentence written for a person. SmartForm's
 * submit pipeline already turns any rejection into its dismissible failure
 * modal showing `error.message` and releases the guard for a retry, so the
 * bound needs no new UI: the user is told, and can try again.
 *
 * ── What this does NOT cover ────────────────────────────────────────────────
 *
 * A form that passes its own `submitFunc` owns its own request; SmartForm cannot
 * abort a call it did not make. Those go through the app's bounded fetch
 * (`fetchWithDeadline`).
 */
import { fetchWithDeadline } from '@vendor/utils-func/network/fetchWithDeadline';

/**
 * How long the default submit waits. A submit is a WRITE: a client timeout is
 * ambiguous (the server may have committed), so this is deliberately longer
 * than a read's bound — the client should outlast anything still working before
 * it tells the user the save may not have gone through. Matches
 * `DEFAULT_WRITE_DEADLINE_MS` in `fetchWithDeadline`.
 */
export const DEFAULT_SUBMIT_TIMEOUT_MS = 60_000;

export interface DefaultSubmitRequest {
    action: string;
    method: string | undefined;
    headers: HeadersInit;
    credentials: RequestCredentials;
    body: BodyInit;
    /**
     * A host-injected fetch-compatible interceptor (e.g. a re-authentication
     * wrapper) for just this request. It is still called under the deadline.
     */
    fetchImpl?: typeof fetch;
    /** Overrides `DEFAULT_SUBMIT_TIMEOUT_MS` — present for tests. */
    timeoutMs?: number;
}

/** Send the default submit, bounded. Resolves with the `Response`. */
export function sendDefaultSubmit(request: DefaultSubmitRequest): Promise<Response> {
    return fetchWithDeadline(request.action, {
        method: request.method,
        headers: request.headers,
        credentials: request.credentials,
        body: request.body,
        fetchImpl: request.fetchImpl,
        timeoutMs: request.timeoutMs ?? DEFAULT_SUBMIT_TIMEOUT_MS,
    });
}
