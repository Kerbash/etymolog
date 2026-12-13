/**
 * The More section: affricates (honouring the tie preference), ejectives,
 * implosives, clicks and other consonants — grouped in `MORE_GROUPS` order. The
 * plain Latin alphabet lives in its own ABC section (`LatinPanel`).
 *
 * @module cyber-components/interactable/ipaPicker/components/MorePanel
 */

import { useMemo } from 'react';

import styles from '../ipaPicker.module.scss';
import ChartGrid from './ChartGrid';
import { IPA_SYMBOLS, MORE_GROUPS } from '../data/ipaSymbols';
import { modelForSymbol } from '../keyModel';
import type { PanelApi } from '../panelApi';

export interface MorePanelProps {
    api: PanelApi;
}

export default function MorePanel({ api }: MorePanelProps) {
    const { tie } = api;
    const isVisible = api.isVisible;

    const groups = useMemo(
        () =>
            MORE_GROUPS.map((g) => {
                const all = IPA_SYMBOLS.filter((s) => s.group === g.key).map((s) => modelForSymbol(s, tie));
                return { group: g, models: isVisible ? all.filter((m) => isVisible(m)) : all };
            }).filter((g) => g.models.length > 0),
        [tie, isVisible],
    );

    return (
        <div className={styles.morePanel}>
            {groups.map(({ group, models }) => (
                <section className={styles.markGroup} key={group.key}>
                    <h3 className={styles.groupHeading}>{group.label}</h3>
                    <ChartGrid models={models} api={api} ariaLabel={group.label} />
                </section>
            ))}
        </div>
    );
}
