/**
 * Search results — the body when the search box is non-empty. Reuses ChartGrid
 * so results behave exactly like any other key grid; an empty result set shows
 * the "try a name or a spelling" guidance.
 *
 * @module cyber-components/interactable/ipaPicker/components/SearchResults
 */

import { useMemo } from 'react';

import styles from '../ipaPicker.module.scss';
import ChartGrid from './ChartGrid';
import { searchIpa } from '../search';
import { modelForSymbol } from '../keyModel';
import type { PanelApi } from '../panelApi';

export interface SearchResultsProps {
    query: string;
    api: PanelApi;
}

export default function SearchResults({ query, api }: SearchResultsProps) {
    const models = useMemo(
        () => searchIpa(query).map((s) => modelForSymbol(s, api.tie)),
        [query, api.tie],
    );

    if (models.length === 0) {
        return (
            <div className={styles.emptyMessage} role="status">
                {api.t('noResults', { query })}
            </div>
        );
    }

    return <ChartGrid models={models} api={api} ariaLabel={api.t('searchAriaLabel')} />;
}
