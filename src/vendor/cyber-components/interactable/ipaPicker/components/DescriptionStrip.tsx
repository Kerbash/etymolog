/**
 * The polite live region under the body: the big glyph, name, a friendly
 * sound-alike hint, and (for a mark) the preview of the mark on the cluster
 * before the caret, or the "put the cursor after a sound" note.
 *
 * @module cyber-components/interactable/ipaPicker/components/DescriptionStrip
 */

import classNames from 'classnames';

import styles from '../ipaPicker.module.scss';
import type { IpaPickerLabelMode, Translate } from '../types';

export interface StripState {
    /** Big glyph (dotted-circle form for marks). */
    glyph: string;
    name: string;
    /** Friendly sound-alike hint ("sh in ship"). Hidden in expert mode. */
    hint?: string;
    /** Mark preview ("a → ã") or the no-base note. */
    note?: string;
}

export interface DescriptionStripProps {
    strip: StripState | null;
    labelMode: IpaPickerLabelMode;
    t: Translate;
    className?: string;
}

export default function DescriptionStrip({ strip, labelMode, t, className }: DescriptionStripProps) {
    return (
        <div
            className={classNames(styles.strip, className)}
            aria-live="polite"
            aria-label={t('descriptionStripLabel')}
        >
            {!strip && <span className={styles.stripHint}>{t('stripIdle')}</span>}
            {strip && (
                <>
                    <span className={styles.stripGlyph} aria-hidden="true">
                        {strip.glyph}
                    </span>
                    <span className={styles.stripText}>
                        <span className={styles.stripName}>{strip.name}</span>
                        {labelMode === 'friendly' && strip.hint && (
                            <span className={styles.stripHint}>{strip.hint}</span>
                        )}
                        {strip.note && <span className={styles.stripNote}>{strip.note}</span>}
                    </span>
                </>
            )}
        </div>
    );
}
