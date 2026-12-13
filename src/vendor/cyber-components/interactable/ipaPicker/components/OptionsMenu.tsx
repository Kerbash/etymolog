/**
 * The ⋯ options menu in the header: the friendly/expert label toggle and the
 * affricate tie-bar toggle. Lives INSIDE the picker (so a popover consumer's
 * outside-press dismiss does not close it when it is opened), as two checkbox
 * rows in a `role="menu"` panel.
 *
 * @module cyber-components/interactable/ipaPicker/components/OptionsMenu
 */

import { useEffect, useRef, useState } from 'react';
import classNames from 'classnames';

import styles from '../ipaPicker.module.scss';
import type { IpaPickerLabelMode, Translate } from '../types';

export interface OptionsMenuProps {
    labelMode: IpaPickerLabelMode;
    onLabelModeChange: (mode: IpaPickerLabelMode) => void;
    tie: boolean;
    onTieChange: (tie: boolean) => void;
    t: Translate;
}

export default function OptionsMenu({ labelMode, onLabelModeChange, tie, onTieChange, t }: OptionsMenuProps) {
    const [open, setOpen] = useState(false);
    const wrapRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        if (!open) return;
        const onDocPointer = (e: PointerEvent) => {
            if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
        };
        document.addEventListener('pointerdown', onDocPointer);
        return () => document.removeEventListener('pointerdown', onDocPointer);
    }, [open]);

    return (
        <div className={styles.optionsWrap} ref={wrapRef}>
            <button
                type="button"
                className={styles.optionsButton}
                aria-label={t('optionsAriaLabel')}
                aria-haspopup="menu"
                aria-expanded={open}
                onClick={() => setOpen((o) => !o)}
            >
                {'⋯'}
            </button>
            {open && (
                <div className={classNames(styles.optionsMenu)} role="menu">
                    <label className={styles.optionsRow} role="menuitemcheckbox" aria-checked={labelMode === 'friendly'}>
                        <input
                            type="checkbox"
                            checked={labelMode === 'friendly'}
                            onChange={(e) => onLabelModeChange(e.target.checked ? 'friendly' : 'expert')}
                        />
                        <span>{t('labelModeOption')}</span>
                    </label>
                    <label className={styles.optionsRow} role="menuitemcheckbox" aria-checked={tie}>
                        <input type="checkbox" checked={tie} onChange={(e) => onTieChange(e.target.checked)} />
                        <span>{t('tieBarOption')}</span>
                    </label>
                </div>
            )}
        </div>
    );
}
