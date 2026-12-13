/**
 * The three views of the "Sounds & letters" page, as a tiny data table plus the
 * URL-param glue.
 *
 * Kept in a `.ts` module (no component export) so the page and the tab strip can
 * both read `CHART_TABS`, and so `react-refresh/only-export-components` is never
 * tripped. The tab is the ONE piece of page state that lives in the URL (the
 * selected sound deliberately does not).
 *
 * @module ipaChart/model/chartTabs
 */

export const CHART_TABS = [
    { id: 'letters', label: 'Your letters' },
    { id: 'english', label: 'English sounds' },
    { id: 'all', label: 'Everything' },
] as const;

export type ChartTabId = (typeof CHART_TABS)[number]['id'];

/** The query-string key the active tab is written to (`?tab=all`). */
export const CHART_TAB_PARAM = 'tab';

const TAB_IDS: ReadonlySet<string> = new Set(CHART_TABS.map((tab) => tab.id));

/**
 * Coerce a raw `?tab=` value to a known tab id. Anything unknown (or missing)
 * falls back to the default `letters` tab, so a hand-edited or stale URL never
 * leaves the page on no tab at all.
 */
export function parseChartTab(value: string | null): ChartTabId {
    return value !== null && TAB_IDS.has(value) ? (value as ChartTabId) : 'letters';
}
