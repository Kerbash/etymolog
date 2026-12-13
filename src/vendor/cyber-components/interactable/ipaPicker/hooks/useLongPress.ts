/**
 * Long-press on touch / pen pointers only.
 *
 * A press held for `delay` ms (default 450) without moving more than
 * `moveTolerance` px fires `onLongPress` and arms a one-shot click suppressor,
 * so the click that a touch release synthesises does NOT also insert the symbol
 * — a long press DESCRIBES, a tap INSERTS. Mouse pointers are ignored entirely
 * (they hover to describe instead).
 *
 * @module cyber-components/interactable/ipaPicker/hooks/useLongPress
 */

import { useCallback, useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react';

export interface UseLongPressOptions {
    enabled?: boolean;
    delay?: number;
    moveTolerance?: number;
}

export interface LongPressHandlers {
    onPointerDown?: (e: ReactPointerEvent) => void;
    onPointerMove?: (e: ReactPointerEvent) => void;
    onPointerUp?: (e: ReactPointerEvent) => void;
    onPointerCancel?: (e: ReactPointerEvent) => void;
    onPointerLeave?: (e: ReactPointerEvent) => void;
}

export interface UseLongPressResult {
    handlers: LongPressHandlers;
    /** Call in onClick: returns true (and disarms) if the click should be swallowed. */
    consumeClick: () => boolean;
}

export function useLongPress(
    onLongPress: () => void,
    { enabled = true, delay = 450, moveTolerance = 8 }: UseLongPressOptions = {},
): UseLongPressResult {
    const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const start = useRef<{ x: number; y: number } | null>(null);
    const suppress = useRef(false);

    const clear = useCallback(() => {
        if (timer.current) {
            clearTimeout(timer.current);
            timer.current = null;
        }
    }, []);

    useEffect(() => () => clear(), [clear]);

    const onPointerDown = useCallback(
        (e: ReactPointerEvent) => {
            if (e.pointerType === 'mouse') return;
            start.current = { x: e.clientX, y: e.clientY };
            suppress.current = false;
            clear();
            timer.current = setTimeout(() => {
                suppress.current = true;
                onLongPress();
            }, delay);
        },
        [clear, delay, onLongPress],
    );

    const onPointerMove = useCallback(
        (e: ReactPointerEvent) => {
            const s = start.current;
            if (!s) return;
            if (Math.abs(e.clientX - s.x) > moveTolerance || Math.abs(e.clientY - s.y) > moveTolerance) {
                clear();
            }
        },
        [clear, moveTolerance],
    );

    const stop = useCallback(() => {
        start.current = null;
        clear();
    }, [clear]);

    const consumeClick = useCallback(() => {
        if (suppress.current) {
            suppress.current = false;
            return true;
        }
        return false;
    }, []);

    const handlers: LongPressHandlers = enabled
        ? {
              onPointerDown,
              onPointerMove,
              onPointerUp: stop,
              onPointerCancel: stop,
              onPointerLeave: stop,
          }
        : {};

    return { handlers, consumeClick };
}
