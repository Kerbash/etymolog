'use client';

/**
 * @fileoverview CharCounter — shared "count / max" readout for SmartForm text
 * inputs. Unifies the markup, the format,
 * and the accessible label; the LOOK + placement stay caller-owned via
 * `className` (each input passes its own `.wordCounter`).
 */

import classNames from 'classnames';
import { formatCharCount, charCountAriaLabel } from '../../charLimit/charLimit';

export interface CharCounterProps {
    /** Current character count (each input computes this from its own source). */
    count: number;
    /** Cap, if any. Drives the `/ N` suffix and the at-limit state. */
    maxLength?: number;
    /** Optional id for `aria-describedby` wiring (FancyTextInput uses this). */
    id?: string;
    /** Counter styling — placement/colour is owned by the consuming input. */
    className?: string;
    /** Extra class applied once `count` reaches/exceeds `maxLength`. */
    atLimitClassName?: string;
}

/**
 * Renders `"<count> / <max>"` (or `"<count> / ∞"` uncapped) with an accessible
 * label. Logic only — pass `className` for the look.
 */
export default function CharCounter({
    count,
    maxLength,
    id,
    className,
    atLimitClassName,
}: CharCounterProps) {
    const atLimit = maxLength != null && count >= maxLength;
    return (
        <span
            id={id}
            className={classNames(className, atLimit && atLimitClassName)}
            aria-label={charCountAriaLabel(count, maxLength)}
        >
            {formatCharCount(count, maxLength)}
        </span>
    );
}
