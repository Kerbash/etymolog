/**
 * The Marks section: diacritics on a dotted circle, grouped (voicing, place,
 * release, co-articulation, syllabicity, nasal/other), then a "Stress, length &
 * tone" group (suprasegmentals + Chao tone letters + tone diacritics), then the
 * tie bar surfaced as a "Join last two" command key.
 *
 * @module cyber-components/interactable/ipaPicker/components/MarksPanel
 */

import { useMemo } from 'react';

import styles from '../ipaPicker.module.scss';
import ChartGrid from './ChartGrid';
import { IPA_SYMBOLS, MARK_GROUPS } from '../data/ipaSymbols';
import { modelForSymbol } from '../keyModel';
import type { PanelApi } from '../panelApi';

export interface MarksPanelProps {
    api: PanelApi;
}

export default function MarksPanel({ api }: MarksPanelProps) {
    const { t, tie } = api;

    const groups = useMemo(
        () =>
            MARK_GROUPS.map((g) => ({
                group: g,
                models: IPA_SYMBOLS.filter((s) => s.kind === 'diacritic' && s.group === g.key).map((s) =>
                    modelForSymbol(s, tie),
                ),
            })).filter((g) => g.models.length > 0),
        [tie],
    );

    const stressLengthTone = useMemo(
        () =>
            IPA_SYMBOLS.filter((s) => s.kind === 'suprasegmental' || s.kind === 'tone').map((s) =>
                modelForSymbol(s, tie),
            ),
        [tie],
    );

    return (
        <div className={styles.marksPanel}>
            {groups.map(({ group, models }) => (
                <section className={styles.markGroup} key={group.key}>
                    <h3 className={styles.groupHeading}>{group.label}</h3>
                    <ChartGrid models={models} api={api} ariaLabel={group.label} />
                </section>
            ))}

            <section className={styles.markGroup}>
                <h3 className={styles.groupHeading}>{t('stressLengthTone')}</h3>
                <ChartGrid models={stressLengthTone} api={api} ariaLabel={t('stressLengthTone')} />
            </section>

            <section className={styles.markGroup}>
                <button
                    type="button"
                    className={styles.commandKey}
                    aria-label={t('joinLastTwoAriaLabel')}
                    onClick={(e) => api.onTie(e.detail === 0)}
                >
                    {'◌͡◌'} {t('joinLastTwo')}
                </button>
            </section>
        </div>
    );
}
