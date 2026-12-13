/**
 * The pulmonic consonant chart.
 *
 * Wide layout: a real `<table>` — `<th scope="col">` places (with friendly
 * plain-word subtitles), `<th scope="row">` manners, every cell a voiceless +
 * voiced slot so pairs stay aligned, impossible cells shaded. Compact layout:
 * manner chips (a tablist) + a wrapping list of the selected manner's sounds
 * with a place caption under each.
 *
 * Browse consumers (see `PanelApi`) can decorate keys, hide keys (`isVisible`),
 * suppress the common-marks row (`showCommonMarks`) and the impossible-cell
 * shading (`showImpossible`), and put the plain word first (`plainFirst`) — all
 * optional, with today's rendering as the default, so the picker is unchanged.
 *
 * @module cyber-components/interactable/ipaPicker/components/ConsonantChart
 */

import { useMemo, useState } from 'react';
import classNames from 'classnames';

import styles from '../ipaPicker.module.scss';
import KeyButton from './KeyButton';
import CommonMarksRow from './CommonMarksRow';
import { useRovingGrid } from '../hooks/useRovingGrid';
import {
    IPA_CONSONANT_CHART,
    MANNERS_OF_ARTICULATION,
    PLACES_OF_ARTICULATION,
    isImpossibleCell,
    type MannerOfArticulation,
    type PlaceOfArticulation,
} from '../data/ipaChart';
import { MANNER_SUB_KEY, PLACE_SUB_KEY } from '../labels';
import { modelForRaw } from '../keyModel';
import type { PanelApi } from '../panelApi';

// A chart cell's symbol is always a known IPA symbol; modelForRaw looks it up.
const modelFor = modelForRaw;

export interface ConsonantChartProps {
    api: PanelApi;
}

export default function ConsonantChart({ api }: ConsonantChartProps) {
    if (api.layout === 'compact') return <CompactConsonants api={api} />;
    return <WideConsonants api={api} />;
}

// -----------------------------------------------------------------------------
// WIDE — the table
// -----------------------------------------------------------------------------

function WideConsonants({ api }: ConsonantChartProps) {
    const { t, tie } = api;
    const friendly = api.labelMode === 'friendly';
    const plainFirst = !!api.plainFirst;
    const roving = useRovingGrid();
    let keyIndex = 0;

    return (
        <div className={styles.consonantWide}>
            {api.showCommonMarks !== false && <CommonMarksRow api={api} />}
            <p className={styles.legend}>{t('consonantLegend')}</p>
            <div className={styles.tableScroll} ref={roving.containerRef} onKeyDown={roving.onKeyDown}>
                <table className={styles.chartTable}>
                    <thead>
                        <tr>
                            <td className={styles.corner} aria-hidden="true" />
                            {PLACES_OF_ARTICULATION.map((place) => {
                                const subText = friendly ? t(PLACE_SUB_KEY[place.key]) : undefined;
                                const main = plainFirst && subText ? subText : place.label;
                                const sub = plainFirst && subText ? place.label : subText;
                                return (
                                    <th scope="col" key={place.key} className={styles.placeHead}>
                                        <span className={styles.placeLabel}>{main}</span>
                                        {sub && <span className={styles.placeSub}>{sub}</span>}
                                    </th>
                                );
                            })}
                        </tr>
                    </thead>
                    <tbody>
                        {MANNERS_OF_ARTICULATION.map((manner) => {
                            const m = manner.key as MannerOfArticulation;
                            return (
                                <tr key={m}>
                                    <th scope="row" className={styles.mannerHead}>
                                        {manner.label}
                                        {plainFirst && friendly && (
                                            <span className={styles.mannerSub}>{t(MANNER_SUB_KEY[m])}</span>
                                        )}
                                    </th>
                                    {PLACES_OF_ARTICULATION.map((place) => {
                                        const p = place.key as PlaceOfArticulation;
                                        const cell = IPA_CONSONANT_CHART[m][p];
                                        const impossible = isImpossibleCell(m, p);
                                        return (
                                            <td
                                                key={p}
                                                className={classNames(
                                                    styles.cell,
                                                    impossible &&
                                                        api.showImpossible !== false &&
                                                        styles.cellImpossible,
                                                )}
                                            >
                                                <div className={styles.pair}>
                                                    {renderSlot(cell.voiceless, false)}
                                                    {renderSlot(cell.voiced, true)}
                                                </div>
                                            </td>
                                        );
                                    })}
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        </div>
    );

    function renderSlot(ipa: string | null, voiced: boolean) {
        if (!ipa) return <span className={styles.slotEmpty} aria-hidden="true" />;
        const model = modelFor(ipa, tie);
        // Hidden by the flavour filter: keep the slot so pairs stay aligned.
        if (api.isVisible && !api.isVisible(model)) {
            return <span className={styles.slotEmpty} aria-hidden="true" />;
        }
        const i = keyIndex++;
        return (
            <KeyButton
                model={model}
                t={t}
                editing={api.editing}
                pressed={api.editing ? api.isMember(model.ipa) : undefined}
                tabIndex={roving.tabIndexFor(i)}
                rovingItemProps={roving.itemProps}
                onActivate={(fromKeyboard) => api.onActivateModel(model, fromKeyboard)}
                onDescribe={() => api.onDescribeModel(model)}
                className={voiced ? styles.keyVoiced : undefined}
                decoration={api.decorateKey?.(model)}
            />
        );
    }
}

// -----------------------------------------------------------------------------
// COMPACT — manner chips + the selected manner's sounds
// -----------------------------------------------------------------------------

function CompactConsonants({ api }: ConsonantChartProps) {
    const { t, tie } = api;
    const friendly = api.labelMode === 'friendly';
    const plainFirst = !!api.plainFirst;
    const [manner, setManner] = useState<MannerOfArticulation>('plosive');
    const roving = useRovingGrid();
    let keyIndex = 0;

    const isVisible = api.isVisible;
    const groups = useMemo(() => {
        return PLACES_OF_ARTICULATION.map((place) => {
            const p = place.key as PlaceOfArticulation;
            const cell = IPA_CONSONANT_CHART[manner][p];
            let sounds = [cell.voiceless, cell.voiced].filter((x): x is string => !!x);
            if (isVisible) sounds = sounds.filter((ipa) => isVisible(modelFor(ipa, tie)));
            return { place, sounds };
        }).filter((g) => g.sounds.length > 0);
    }, [manner, isVisible, tie]);

    return (
        <div className={styles.consonantCompact}>
            {api.showCommonMarks !== false && <CommonMarksRow api={api} />}
            <div className={styles.chips} role="tablist" aria-label={t('mannersAriaLabel')}>
                {MANNERS_OF_ARTICULATION.map((mn) => {
                    const key = mn.key as MannerOfArticulation;
                    const active = key === manner;
                    return (
                        <button
                            key={key}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            className={classNames(styles.chip, active && styles.chipActive)}
                            onClick={() => setManner(key)}
                        >
                            {mn.label}
                            {plainFirst && friendly && (
                                <span className={styles.mannerSub}>{t(MANNER_SUB_KEY[key])}</span>
                            )}
                        </button>
                    );
                })}
            </div>
            <div className={styles.compactGroups} ref={roving.containerRef} onKeyDown={roving.onKeyDown}>
                {groups.map(({ place, sounds }) => {
                    const subText = friendly ? t(PLACE_SUB_KEY[place.key]) : undefined;
                    const caption =
                        subText && plainFirst
                            ? `${subText} · ${place.label}`
                            : subText
                              ? `${place.label} · ${subText}`
                              : place.label;
                    return (
                        <div className={styles.compactGroup} key={place.key}>
                            <div className={styles.compactKeys}>
                                {sounds.map((ipa) => {
                                    const model = modelFor(ipa, tie);
                                    const i = keyIndex++;
                                    return (
                                        <KeyButton
                                            key={ipa}
                                            model={model}
                                            t={t}
                                            editing={api.editing}
                                            pressed={api.editing ? api.isMember(model.ipa) : undefined}
                                            tabIndex={roving.tabIndexFor(i)}
                                            rovingItemProps={roving.itemProps}
                                            onActivate={(fromKeyboard) => api.onActivateModel(model, fromKeyboard)}
                                            onDescribe={() => api.onDescribeModel(model)}
                                            decoration={api.decorateKey?.(model)}
                                        />
                                    );
                                })}
                            </div>
                            <span className={styles.compactCaption}>{caption}</span>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
