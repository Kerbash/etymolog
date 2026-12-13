/**
 * The active chart tab, synced to `?tab=`.
 *
 * Writes with `replace: true` so switching tabs does not grow the history stack
 * (the phone back button should leave the page, not step back through every tab
 * the user looked at), and preserves any other query params already on the URL.
 *
 * @module ipaChart/model/useChartTab
 */

import { useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';

import { CHART_TAB_PARAM, parseChartTab, type ChartTabId } from './chartTabs';

export function useChartTab(): [ChartTabId, (next: ChartTabId) => void] {
    const [params, setParams] = useSearchParams();
    const tab = parseChartTab(params.get(CHART_TAB_PARAM));

    const setTab = useCallback(
        (next: ChartTabId) => {
            setParams(
                (prev) => {
                    const merged = new URLSearchParams(prev);
                    merged.set(CHART_TAB_PARAM, next);
                    return merged;
                },
                { replace: true },
            );
        },
        [setParams],
    );

    return [tab, setTab];
}
