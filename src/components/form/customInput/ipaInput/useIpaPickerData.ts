'use client';

/**
 * `useIpaPickerData` — bridges the app's Etymolog store to the presentational
 * {@link IpaPicker} (cyber-components).
 *
 * It supplies the four things the picker's Mine section needs and nothing it
 * does not: the conlang inventory, the viewer's custom charts (mapped to the
 * picker's wire shape), and the three callbacks that create / edit a chart and
 * open the Custom charts page.
 *
 * Design notes:
 *  - **Inventory refresh.** The inventory is the keys of
 *    `api.grapheme.getPhonemeMap()`. It must recompute when the graphemes
 *    change; the store exposes exactly such a change signal — `data.graphemesComplete`
 *    is a fresh array on every grapheme mutation (see
 *    `EtymologContext`/`graphemeService`). We depend on it rather than invent a
 *    polling loop or an `attempt` counter.
 *  - **Ordering.** Keys that appear in `IPA_SYMBOLS` sort by that chart order
 *    (so the inventory reads place × manner, like the charts); everything else
 *    follows, sorted with `localeCompare`.
 *  - **Current-at-call-time writes.** `onCreateChart` / `onChartChange` read the
 *    CURRENT charts from `api.settings.get()` (synchronous + authoritative) at
 *    the moment they run, not from a captured render value — two quick saves
 *    from the picker therefore cannot clobber each other.
 *  - **No silent failures.** `api.settings.update` returns an `ApiResponse` and
 *    does not throw; on `success:false` we throw its message so the picker
 *    surfaces it. A genuine thrown exception from `update` is normalised to a
 *    rejected promise (both callbacks are `async`).
 *  - **Defensive reads.** The hook runs on every render of a pronunciation
 *    field even when the picker is closed. Missing API slices (seen in partial
 *    test doubles) degrade to an empty inventory / no charts instead of
 *    crashing the form.
 *
 * @module components/form/customInput/ipaInput/useIpaPickerData
 */

import { useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';

import { IPA_SYMBOLS } from '@vendor/cyber-components/interactable/ipaPicker';
import type {
    IpaPickerChart,
    IpaPickerBasicChart,
} from '@vendor/cyber-components/interactable/ipaPicker';

import { useEtymolog } from '../../../../db';
import type {
    BasicChartDefinition,
    CustomChartDefinition,
} from '../../../../db/api/types';
import { ROUTES, resolveUrl } from '../../../../url_mapping';

/** `ipa → position in IPA_SYMBOLS`, built once: the inventory's primary sort. */
const IPA_ORDER: ReadonlyMap<string, number> = new Map(
    IPA_SYMBOLS.map((symbol, index) => [symbol.ipa, index] as const),
);

/** What {@link useIpaPickerData} hands to {@link IpaPicker}. */
export interface IpaPickerData {
    /** "In this conlang" — the sounds the graphemes use, chart-ordered. */
    inventory: string[];
    /** The viewer's custom charts in the picker's wire shape. */
    charts: IpaPickerChart[];
    /** Create a new empty basic chart; resolves the new id. */
    onCreateChart: (name: string) => Promise<string>;
    /** Persist an edited basic chart (never touches syllabary charts). */
    onChartChange: (chart: IpaPickerBasicChart) => Promise<void>;
    /** Open the full Custom charts page. */
    onManageCharts: () => void;
}

/** The default name a brand-new chart gets when the field was left blank. */
const DEFAULT_CHART_NAME = 'My sounds';
/** Fallback message when an update fails without one (should not happen). */
const GENERIC_SAVE_ERROR = 'Could not save your chart.';

export function useIpaPickerData(): IpaPickerData {
    const { api, data, settings, isReady } = useEtymolog();
    const navigate = useNavigate();

    // React compiler: read members into locals before using them as deps.
    const graphemesComplete = data?.graphemesComplete;
    const customCharts = settings?.customCharts;

    /**
     * The conlang inventory. Recomputed whenever `graphemesComplete` changes
     * (the store's grapheme change signal) and only while the db is ready.
     */
    const inventory = useMemo<string[]>(() => {
        if (!isReady) return [];
        // Touch the change signal so a grapheme mutation re-runs this memo.
        void graphemesComplete;

        const getPhonemeMap = api?.grapheme?.getPhonemeMap;
        if (typeof getPhonemeMap !== 'function') return [];

        const result = getPhonemeMap();
        if (!result.success || !result.data) return [];

        return Array.from(result.data.keys()).sort((a, b) => {
            const orderA = IPA_ORDER.get(a);
            const orderB = IPA_ORDER.get(b);
            if (orderA != null && orderB != null) return orderA - orderB;
            if (orderA != null) return -1;
            if (orderB != null) return 1;
            return a.localeCompare(b);
        });
    }, [api, isReady, graphemesComplete]);

    /** The custom charts mapped to the picker's wire shape. */
    const charts = useMemo<IpaPickerChart[]>(() => {
        const list = customCharts ?? [];
        return list.map((chart): IpaPickerChart =>
            chart.type === 'basic'
                ? { id: chart.id, name: chart.name, type: 'basic', symbols: chart.ipaCharacters }
                : { id: chart.id, name: chart.name, type: 'grid', rows: chart.yAxis, columns: chart.xAxis },
        );
    }, [customCharts]);

    /** Read the authoritative current charts at call time (never a stale render value). */
    const readCurrentCharts = useCallback((): CustomChartDefinition[] => {
        const settingsApi = api?.settings;
        if (!settingsApi || typeof settingsApi.get !== 'function') return [];
        const result = settingsApi.get();
        return result.success && result.data ? result.data.customCharts ?? [] : [];
    }, [api]);

    const onCreateChart = useCallback(
        async (name: string): Promise<string> => {
            const chart: BasicChartDefinition = {
                id: crypto.randomUUID(),
                name: name.trim() || DEFAULT_CHART_NAME,
                createdAt: new Date().toISOString(),
                type: 'basic',
                ipaCharacters: [],
            };

            const next = [...readCurrentCharts(), chart];

            let result;
            try {
                result = api.settings.update({ customCharts: next });
            } catch (error) {
                // A thrown exception must still become a rejected promise with a
                // useful message (the picker shows it).
                throw error instanceof Error ? error : new Error(GENERIC_SAVE_ERROR);
            }
            if (!result.success) {
                throw new Error(result.error?.message ?? GENERIC_SAVE_ERROR);
            }
            return chart.id;
        },
        [api, readCurrentCharts],
    );

    const onChartChange = useCallback(
        async (chart: IpaPickerBasicChart): Promise<void> => {
            // Replace by id, preserving id/name/createdAt and writing the new
            // symbol set. Never mutate a syllabary chart from the picker.
            const next = readCurrentCharts().map((existing) => {
                if (existing.id !== chart.id || existing.type !== 'basic') return existing;
                return { ...existing, type: 'basic' as const, ipaCharacters: chart.symbols };
            });

            let result;
            try {
                result = api.settings.update({ customCharts: next });
            } catch (error) {
                throw error instanceof Error ? error : new Error(GENERIC_SAVE_ERROR);
            }
            if (!result.success) {
                throw new Error(result.error?.message ?? GENERIC_SAVE_ERROR);
            }
        },
        [api, readCurrentCharts],
    );

    const onManageCharts = useCallback(() => {
        navigate(resolveUrl(ROUTES.scriptMakerCustomCharts));
    }, [navigate]);

    return { inventory, charts, onCreateChart, onChartChange, onManageCharts };
}

export default useIpaPickerData;
