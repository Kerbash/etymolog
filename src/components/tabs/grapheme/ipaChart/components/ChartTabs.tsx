/**
 * The three-view tab strip for the "Sounds & letters" page: Your letters /
 * English sounds / Everything.
 *
 * A thin wrapper over the package {@link SectionTabs} (same `role="tablist"`,
 * automatic activation, arrow-key navigation and one-line phone scroller) driven
 * by {@link CHART_TABS}. Keeping it a wrapper means the chart tabs and the
 * picker's section tabs share one implementation.
 *
 * @module ipaChart/components/ChartTabs
 */

import { SectionTabs } from '@vendor/cyber-components/interactable/ipaPicker';

import { CHART_TABS, type ChartTabId } from '../model/chartTabs';

export interface ChartTabsProps {
    active: ChartTabId;
    onSelect: (tab: ChartTabId) => void;
}

export default function ChartTabs({ active, onSelect }: ChartTabsProps) {
    return (
        <SectionTabs
            items={CHART_TABS}
            active={active}
            onSelect={(id) => onSelect(id as ChartTabId)}
            ariaLabel="Sound views"
        />
    );
}
