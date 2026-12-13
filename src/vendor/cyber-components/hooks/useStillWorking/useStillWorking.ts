'use client';

/**
 * @fileoverview "Slow is shown as slow" — the shared timer behind every
 * still-working hint.
 *
 * No silent failures: progress that has stopped moving must
 * say so. After a few seconds of an action still being in flight, the UI tells
 * the user it is taking longer than usual. This hook owns the "few seconds"
 * part; `StillWorkingHint` renders the line.
 */

import { useEffect, useState } from 'react';

/**
 * How long a user-triggered action may run before the "still working" line
 * appears — 8 seconds everywhere. Well short of any request
 * ceiling so a slow-but-alive request is acknowledged on screen long before it
 * is aborted.
 */
export const STILL_WORKING_DELAY_MS = 8_000;

/**
 * True once `active` has stayed continuously true for `delayMs` — the signal to
 * render a "this is taking longer than usual" line beside the control the user
 * is waiting on. Resets to false the moment `active` goes false (the request
 * settled, success or failure), so it never lingers after a fast result; the
 * timer is cleared on unmount and re-armed whenever `active` flips false → true.
 */
export function useStillWorking(active: boolean, delayMs: number = STILL_WORKING_DELAY_MS): boolean {
    const [stillWorking, setStillWorking] = useState(false);
    useEffect(() => {
        if (!active) {
            setStillWorking(false);
            return;
        }
        const id = setTimeout(() => setStillWorking(true), delayMs);
        return () => clearTimeout(id);
    }, [active, delayMs]);
    return stillWorking;
}
