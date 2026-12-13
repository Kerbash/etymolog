/**
 * The quick row of common marks (ː ʰ ̃ ̩ ˈ ˌ) shown above the Consonant and
 * Vowel charts. Combining marks are shown on a dotted circle and insert the bare
 * mark; the strip previews them on the cluster before the caret.
 *
 * @module cyber-components/interactable/ipaPicker/components/CommonMarksRow
 */

import { useMemo } from 'react';

import styles from '../ipaPicker.module.scss';
import ChartGrid from './ChartGrid';
import { COMMON_MARKS } from '../data/ipaSymbols';
import { modelForRaw } from '../keyModel';
import type { PanelApi } from '../panelApi';

export interface CommonMarksRowProps {
    api: PanelApi;
}

export default function CommonMarksRow({ api }: CommonMarksRowProps) {
    const models = useMemo(() => COMMON_MARKS.map((m) => modelForRaw(m, api.tie)), [api.tie]);

    return (
        <div className={styles.commonMarks}>
            <span className={styles.rowLabel}>{api.t('commonMarks')}</span>
            <ChartGrid models={models} api={api} ariaLabel={api.t('commonMarks')} />
        </div>
    );
}
