/**
 * The vowel trapezoid.
 *
 * Seven height rows, front / central / back columns, unrounded-left /
 * rounded-right within each cell, and each successive row indented one step so
 * the left edge slants like the IPA trapezoid. All 28 cardinal vowels.
 *
 * Browse consumers (see `PanelApi`) can decorate / hide keys, drop the
 * common-marks row, put the plain word first (`plainFirst` adds a backness
 * header row and height subtitles), and request the compact stacked layout —
 * all optional, with today's rendering as the default, so the picker is
 * unchanged.
 *
 * @module cyber-components/interactable/ipaPicker/components/VowelChart
 */

import classNames from 'classnames';

import styles from '../ipaPicker.module.scss';
import KeyButton from './KeyButton';
import CommonMarksRow from './CommonMarksRow';
import { useRovingGrid } from '../hooks/useRovingGrid';
import {
    IPA_VOWEL_CHART,
    VOWEL_HEIGHT_LABELS,
    VOWEL_BACKNESS_LABELS,
    type VowelBackness,
    type VowelHeight,
} from '../data/ipaChart';
import { BACKNESS_SUB_KEY, HEIGHT_SUB_KEY } from '../labels';
import { modelForRaw } from '../keyModel';
import type { PanelApi } from '../panelApi';

export interface VowelChartProps {
    api: PanelApi;
}

export default function VowelChart({ api }: VowelChartProps) {
    const { t, tie } = api;
    const friendly = api.labelMode === 'friendly';
    const plainFirst = !!api.plainFirst;
    const compact = api.layout === 'compact';
    const isVisible = api.isVisible;
    // The trapezoid slant is dropped in compact (labels stack over keys) and
    // when plainFirst adds a shared backness header row that must line up.
    const indent = !compact && !plainFirst;
    const roving = useRovingGrid();
    let keyIndex = 0;

    return (
        <div className={styles.vowelChart}>
            {api.showCommonMarks !== false && <CommonMarksRow api={api} />}
            <div
                className={classNames(styles.vowelRows, compact && styles.vowelCompact)}
                ref={roving.containerRef}
                onKeyDown={roving.onKeyDown}
            >
                {plainFirst && (
                    <div className={styles.vowelHeader} aria-hidden="true">
                        <span className={styles.vowelRowLabel} />
                        <div className={styles.vowelCells}>
                            {VOWEL_BACKNESS_LABELS.map((backHeader) => (
                                <span className={styles.vowelHeadCell} key={backHeader.key}>
                                    <span className={styles.vowelHeadLabel}>{backHeader.label}</span>
                                    {friendly && (
                                        <span className={styles.backnessSub}>
                                            {t(BACKNESS_SUB_KEY[backHeader.key])}
                                        </span>
                                    )}
                                </span>
                            ))}
                        </div>
                    </div>
                )}
                {VOWEL_HEIGHT_LABELS.map((heightHeader, rowIdx) => {
                    const height = heightHeader.key as VowelHeight;
                    return (
                        <div
                            className={styles.vowelRow}
                            key={height}
                            style={indent ? { paddingLeft: `${rowIdx * 1.1}rem` } : undefined}
                        >
                            <span className={styles.vowelRowLabel}>
                                {heightHeader.label}
                                {plainFirst && friendly && (
                                    <span className={styles.heightSub}>{t(HEIGHT_SUB_KEY[height])}</span>
                                )}
                            </span>
                            <div className={styles.vowelCells}>
                                {VOWEL_BACKNESS_LABELS.map((backHeader) => {
                                    const backness = backHeader.key as VowelBackness;
                                    let cell = IPA_VOWEL_CHART.filter(
                                        (v) => v.height === height && v.backness === backness,
                                    );
                                    if (isVisible) cell = cell.filter((v) => isVisible(modelForRaw(v.ipa, tie)));
                                    return (
                                        <div className={styles.vowelCell} key={backness}>
                                            {cell.map((v) => {
                                                const model = modelForRaw(v.ipa, tie);
                                                const i = keyIndex++;
                                                return (
                                                    <KeyButton
                                                        key={v.ipa}
                                                        model={model}
                                                        t={t}
                                                        editing={api.editing}
                                                        pressed={api.editing ? api.isMember(model.ipa) : undefined}
                                                        tabIndex={roving.tabIndexFor(i)}
                                                        rovingItemProps={roving.itemProps}
                                                        onActivate={(fk) => api.onActivateModel(model, fk)}
                                                        onDescribe={() => api.onDescribeModel(model)}
                                                        decoration={api.decorateKey?.(model)}
                                                    />
                                                );
                                            })}
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
