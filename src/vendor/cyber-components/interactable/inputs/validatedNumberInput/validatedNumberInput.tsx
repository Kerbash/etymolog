'use client';

/**
 * @fileoverview `ValidatedNumberInput` — a number field that says what is wrong as you type.
 *
 * `type="text"` + `inputMode`: no spinner, no mouse-wheel changes, no "e". PURE CONTROLLED: `value` is the caller's STRING
 * (a half-typed entry is never rewritten) and `onChange` reports the new string. The caller commits with
 * `parseNumberInput(value, rules)` — the same check this component uses for its message.
 *
 * No layout shift: the message lives in a PERMANENT line under the input (`reserveLine`, default) or, for fields in a
 * one-line row, floats under the input and takes no space (`reserveLine={false}`). The input never moves either way.
 */

import { useId, useMemo } from 'react';
import type { ChangeEvent } from 'react';
import classNames from 'classnames';

import styles from './validatedNumberInput.module.scss';
import {
    defaultNumberInputMessages,
    parseNumberInput,
    type NumberInputMessages,
    type NumberInputRules,
} from './parseNumberInput';

export type ValidatedNumberInputTranslationMap = NumberInputMessages;

export const defaultValidatedNumberInputTranslationMap: ValidatedNumberInputTranslationMap = defaultNumberInputMessages;

export interface ValidatedNumberInputProps extends NumberInputRules {
    value: string;
    onChange: (value: string) => void;
    disabled?: boolean;
    /** Class for the `<input>` itself (the app's own input style). */
    className?: string;
    /** Class for the wrapper. */
    wrapperClassName?: string;
    id?: string;
    ariaLabel?: string;
    /** true (default): a permanent message line. false: an overlay under the input that takes no space. */
    reserveLine?: boolean;
    /** Overlay mode only: which edge of the input the floating message lines up with (default "start"). */
    overlayAlign?: 'start' | 'end';
    /** Sets `data-testid` on the input; the message gets `<testId>-message`. */
    testId?: string;
    translationMap?: Partial<ValidatedNumberInputTranslationMap>;
}

export function ValidatedNumberInput({
    value,
    onChange,
    min,
    max,
    integer = true,
    disabled,
    className,
    wrapperClassName,
    id,
    ariaLabel,
    reserveLine = true,
    overlayAlign = 'start',
    testId,
    translationMap,
}: ValidatedNumberInputProps) {
    const messageId = useId();
    const messages = useMemo(
        () => ({ ...defaultValidatedNumberInputTranslationMap, ...translationMap }),
        [translationMap],
    );
    const checked = parseNumberInput(value, { min, max, integer }, messages);
    const message = checked.ok ? '' : checked.message;

    return (
        <span className={classNames(styles.wrap, wrapperClassName)} data-reserve={reserveLine ? 'line' : 'overlay'} data-align={overlayAlign}>
            <input
                id={id}
                className={className}
                type="text"
                inputMode={integer ? 'numeric' : 'decimal'}
                autoComplete="off"
                value={value}
                disabled={disabled}
                aria-label={ariaLabel}
                aria-invalid={!checked.ok}
                aria-describedby={message === '' ? undefined : messageId}
                data-testid={testId}
                onChange={(event: ChangeEvent<HTMLInputElement>) => onChange(event.target.value)}
            />
            <small
                id={messageId}
                className={styles.message}
                role={message === '' ? undefined : 'alert'}
                data-testid={testId ? `${testId}-message` : undefined}
            >
                {message}
            </small>
        </span>
    );
}

export default ValidatedNumberInput;
