import { describe, it, expect } from 'vitest';

import {
    CHART_TABS,
    CHART_TAB_PARAM,
    parseChartTab,
    type ChartTabId,
} from '../chartTabs';

describe('chartTabs', () => {
    it('lists the three views in order', () => {
        expect(CHART_TABS.map((tab) => tab.id)).toEqual(['letters', 'english', 'all']);
        expect(CHART_TABS.map((tab) => tab.label)).toEqual([
            'Your letters',
            'English sounds',
            'Everything',
        ]);
    });

    it('names the query param', () => {
        expect(CHART_TAB_PARAM).toBe('tab');
    });

    it('parses a known tab', () => {
        expect(parseChartTab('letters')).toBe('letters');
        expect(parseChartTab('english')).toBe('english');
        expect(parseChartTab('all')).toBe('all');
    });

    it('falls back to letters for anything unknown or missing', () => {
        expect(parseChartTab('bogus')).toBe('letters');
        expect(parseChartTab('')).toBe('letters');
        expect(parseChartTab(null)).toBe('letters');
    });

    it('every id is a valid ChartTabId', () => {
        const ids: ChartTabId[] = CHART_TABS.map((tab) => tab.id);
        expect(ids).toHaveLength(3);
    });
});
