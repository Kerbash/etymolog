'use client';

/**
 * @fileoverview StillWorkingHint — the shared "this is taking longer than
 * usual" line for a user-triggered action that has not settled yet.
 *
 * No silent failures: progress that has stopped moving must
 * say so. After {@link STILL_WORKING_DELAY_MS} of an action still being in
 * flight, this tells the user it is taking longer than usual.
 *
 * ## Why this is NOT a banner
 *
 * It is NOT `FloatingBanner` / `NotificationBanner`: those are fixed
 * top-centre portals, and this line must sit NEXT TO the control the user
 * pressed — and, in a list, inside the pending row — so the user looks in one
 * place for the thing they are waiting on. It is a plain inline/block element,
 * not a portal.
 *
 * ## Two exports, one look
 *
 * - {@link StillWorkingLine} — purely presentational (no timer). The
 *   processing-lock modal renders THIS directly off its own inactivity
 *   watchdog, so the modal and the buttons share ONE line implementation.
 * - {@link StillWorkingHint} (default) — owns the timer (calls
 *   {@link useStillWorking}) and renders the line once the action has been
 *   pending long enough. Owning the timer is what makes per-row lists work: a
 *   hook cannot be called inside `.map()`, a component can, so a caller writes
 *   `<StillWorkingHint active={busyId === row.id} />` and never touches a timer.
 */

import type { JSX } from 'react';
import classNames from 'classnames';
import { translationMapHelper } from '@vendor/utils-func/localization';

import { useStillWorking, STILL_WORKING_DELAY_MS } from '../../../hooks/useStillWorking';
import styles from './StillWorkingHint.module.scss';

/**
 * Default copy. Overridable via the `translationMap` prop (the translationMap
 * pattern) so each app localises it in one place.
 */
export const defaultTranslationMap = {
    stillWorking: 'This is taking longer than usual. Still working…',
};

/** Layout knobs shared by the line and the hint — there is no `className`. */
type StillWorkingVariant = 'block' | 'inline';
type StillWorkingAlign = 'start' | 'center';

export interface StillWorkingLineProps {
    translationMap?: Partial<typeof defaultTranslationMap>;
    /** 'block' (default): its own line. 'inline': sits inside a row of controls. */
    variant?: StillWorkingVariant;
    /** 'start' (default) or 'center'. */
    align?: StillWorkingAlign;
}

export interface StillWorkingHintProps extends StillWorkingLineProps {
    /** True while the request the user is waiting on is pending. */
    active: boolean;
    /** Defaults to {@link STILL_WORKING_DELAY_MS}. Do not pass it from app code. */
    delayMs?: number;
}

/**
 * The line itself — no timer. One `role="status"` element a screen reader
 * announces politely without stealing focus. No caller may restyle it; the only
 * knobs are `variant` and `align`.
 */
export function StillWorkingLine({
    translationMap = {},
    variant = 'block',
    align = 'start',
}: StillWorkingLineProps): JSX.Element {
    const t = translationMapHelper(translationMap, defaultTranslationMap);
    return (
        <span
            role="status"
            aria-live="polite"
            data-testid="still-working-hint"
            className={classNames(
                styles.line,
                variant === 'inline' ? styles.inline : styles.block,
                align === 'center' && styles.center,
            )}
        >
            {t('stillWorking')}
        </span>
    );
}

/**
 * The timer + the line. Renders `null` until the action has been pending for
 * {@link STILL_WORKING_DELAY_MS}, then the shared {@link StillWorkingLine}.
 */
export default function StillWorkingHint({
    active,
    delayMs = STILL_WORKING_DELAY_MS,
    translationMap,
    variant,
    align,
}: StillWorkingHintProps): JSX.Element | null {
    const show = useStillWorking(active, delayMs);
    if (!show) return null;
    return <StillWorkingLine translationMap={translationMap} variant={variant} align={align} />;
}
