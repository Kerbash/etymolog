/**
 * One IPA key.
 *
 * A `<button type="button">` (never a submit button — the picker lives inside
 * `<form>`s) carrying `data-ipa` (the inserted string) and an
 * aria-label of "symbol, name". Click reports `fromKeyboard` from
 * `event.detail === 0` (Enter / Space synthesise a click with detail 0). A long
 * press (touch / pen only) describes instead of inserting and swallows the
 * click. In edit mode it reflects membership via `aria-pressed` and a check.
 *
 * @module cyber-components/interactable/ipaPicker/components/KeyButton
 */

import React from 'react';
import classNames from 'classnames';

import styles from '../ipaPicker.module.scss';
import { useLongPress } from '../hooks/useLongPress';
import type { KeyModel } from '../keyModel';
import type { KeyDecoration } from '../panelApi';
import type { Translate } from '../types';

export interface KeyButtonProps {
    model: KeyModel;
    t: Translate;
    /** Edit mode: whether this symbol is in the chart being edited. */
    pressed?: boolean;
    editing?: boolean;
    tabIndex?: number;
    rovingItemProps?: Record<string, string>;
    onActivate: (fromKeyboard: boolean) => void;
    onDescribe: () => void;
    className?: string;
    /** Browse decoration (the picker passes none; plain key when absent/null). */
    decoration?: KeyDecoration | null;
}

function KeyButton({
    model,
    t,
    pressed,
    editing = false,
    tabIndex,
    rovingItemProps,
    onActivate,
    onDescribe,
    className,
    decoration,
}: KeyButtonProps) {
    const { handlers, consumeClick } = useLongPress(onDescribe);

    const deco = decoration ?? undefined;
    const baseLabel = t('keyAriaLabel', { symbol: model.display, name: model.name });
    const ariaLabel = deco?.ariaSuffix ? `${baseLabel} — ${deco.ariaSuffix}` : baseLabel;

    return (
        <button
            type="button"
            className={classNames(
                styles.key,
                pressed && styles.keyPressed,
                deco?.tone === 'has-letter' && styles.keyHasLetter,
                deco?.tone === 'dim' && styles.keyDim,
                deco?.selected && styles.keySelected,
                className,
            )}
            data-ipa={model.inserted}
            aria-label={ariaLabel}
            aria-pressed={editing ? !!pressed : undefined}
            aria-current={deco?.selected ? 'true' : undefined}
            tabIndex={tabIndex}
            title={model.name}
            onClick={(e) => {
                if (consumeClick()) return;
                onActivate(e.detail === 0);
            }}
            onMouseEnter={onDescribe}
            onFocus={onDescribe}
            {...(deco?.tier ? { 'data-guide': deco.tier } : {})}
            {...handlers}
            {...rovingItemProps}
        >
            {deco?.content != null ? (
                <span className={styles.keyContent}>{deco.content}</span>
            ) : (
                <span className={styles.keyGlyph}>{model.display}</span>
            )}
            {deco?.content != null && !deco.hideCaption && (
                <span className={styles.keyCaption} aria-hidden="true">
                    {model.display}
                </span>
            )}
            {deco?.caption && (
                <span className={styles.keyCaption} aria-hidden="true">
                    {deco.caption}
                </span>
            )}
            {deco?.badge && (
                <span className={styles.keyBadge} aria-hidden="true">
                    {deco.badge}
                </span>
            )}
            {editing && pressed && (
                <span className={styles.keyCheck} aria-hidden="true">
                    ✓
                </span>
            )}
        </button>
    );
}

export default React.memo(KeyButton);
