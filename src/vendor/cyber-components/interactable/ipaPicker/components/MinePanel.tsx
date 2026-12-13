/**
 * The Mine section (first / default): the conlang inventory, recents, and the
 * viewer's custom charts, each as a small key grid. Basic charts carry an Edit
 * button; grid (syllabary) charts are read-only. Offers "New chart" and "Manage
 * charts". When nothing exists yet it shows the empty state with a way forward.
 *
 * @module cyber-components/interactable/ipaPicker/components/MinePanel
 */

import { useMemo, useState } from 'react';

import styles from '../ipaPicker.module.scss';
import ChartGrid from './ChartGrid';
import { modelForRaw } from '../keyModel';
import type { PanelApi } from '../panelApi';
import type { IpaPickerBasicChart, IpaPickerChart } from '../types';

export interface MinePanelProps {
    api: PanelApi;
    inventory: string[];
    recent: string[];
    charts: IpaPickerChart[];
    canCreate: boolean;
    canEdit: boolean;
    onManageCharts?: () => void;
    onStartEdit: (chart: IpaPickerBasicChart) => void;
    /** Resolves when the new chart is created (main then enters edit mode); rejects with a message. */
    onCreate: (name: string) => Promise<void>;
    editingChartId: string | null;
    /** Live optimistic membership of the chart being edited (so its grid updates). */
    editMembers: string[];
}

export default function MinePanel({
    api,
    inventory,
    recent,
    charts,
    canCreate,
    canEdit,
    onManageCharts,
    onStartEdit,
    onCreate,
    editingChartId,
    editMembers,
}: MinePanelProps) {
    const { t, tie } = api;

    const inventoryModels = useMemo(() => inventory.map((s) => modelForRaw(s, tie)), [inventory, tie]);
    const recentModels = useMemo(() => recent.map((s) => modelForRaw(s, tie)), [recent, tie]);

    const isEmpty = inventory.length === 0 && recent.length === 0 && charts.length === 0;

    return (
        <div className={styles.minePanel}>
            {isEmpty ? (
                <div className={styles.mineEmpty}>
                    <p className={styles.mineEmptyTitle}>{t('mineEmptyTitle')}</p>
                    <p className={styles.mineEmptyBody}>{t('mineEmptyBody')}</p>
                    {canCreate && <NewChart onCreate={onCreate} t={t} />}
                    <p className={styles.mineEmptyHint}>{t('mineEmptyHint')}</p>
                </div>
            ) : (
                <>
                    {inventoryModels.length > 0 && (
                        <section className={styles.mineSection}>
                            <h3 className={styles.groupHeading}>{t('inThisConlang')}</h3>
                            <ChartGrid models={inventoryModels} api={api} ariaLabel={t('inThisConlang')} />
                        </section>
                    )}

                    {recentModels.length > 0 && (
                        <section className={styles.mineSection}>
                            <h3 className={styles.groupHeading}>{t('recent')}</h3>
                            <ChartGrid models={recentModels} api={api} ariaLabel={t('recent')} />
                        </section>
                    )}

                    {charts.map((chart) => (
                        <ChartBlock
                            key={chart.id}
                            chart={chart}
                            api={api}
                            canEdit={canEdit}
                            onStartEdit={onStartEdit}
                            onManageCharts={onManageCharts}
                            isEditing={chart.id === editingChartId}
                            editMembers={editMembers}
                        />
                    ))}

                    <div className={styles.mineActions}>
                        {canCreate && <NewChart onCreate={onCreate} t={t} />}
                        {onManageCharts && (
                            <button type="button" className={styles.linkButton} onClick={onManageCharts}>
                                {t('manageCharts')}
                            </button>
                        )}
                    </div>
                </>
            )}
        </div>
    );
}

// -----------------------------------------------------------------------------

interface ChartBlockProps {
    chart: IpaPickerChart;
    api: PanelApi;
    canEdit: boolean;
    onStartEdit: (chart: IpaPickerBasicChart) => void;
    onManageCharts?: () => void;
    isEditing: boolean;
    editMembers: string[];
}

function ChartBlock({ chart, api, canEdit, onStartEdit, onManageCharts, isEditing, editMembers }: ChartBlockProps) {
    const { t, tie } = api;

    if (chart.type === 'grid') {
        const cells: string[] = [];
        for (const row of chart.rows) for (const col of chart.columns) cells.push(row + col);
        const models = cells.map((c) => modelForRaw(c, tie));
        return (
            <section className={styles.mineSection}>
                <h3 className={styles.groupHeading}>{chart.name}</h3>
                <ChartGrid models={models} api={api} ariaLabel={chart.name} />
                {onManageCharts && <p className={styles.chartHint}>{t('gridChartHint')}</p>}
            </section>
        );
    }

    const symbols = isEditing ? editMembers : chart.symbols;
    const models = symbols.map((s) => modelForRaw(s, tie));
    return (
        <section className={styles.mineSection}>
            <div className={styles.mineSectionHead}>
                <h3 className={styles.groupHeading}>{chart.name}</h3>
                {canEdit && !isEditing && (
                    <button type="button" className={styles.linkButton} onClick={() => onStartEdit(chart)}>
                        {t('edit')}
                    </button>
                )}
            </div>
            {models.length > 0 ? (
                <ChartGrid models={models} api={api} ariaLabel={chart.name} />
            ) : (
                <p className={styles.chartHint}>
                    {isEditing ? t('emptyChartEditing') : canEdit ? t('emptyChart') : t('emptyChartReadOnly')}
                </p>
            )}
        </section>
    );
}

// -----------------------------------------------------------------------------

interface NewChartProps {
    onCreate: (name: string) => Promise<void>;
    t: PanelApi['t'];
}

function NewChart({ onCreate, t }: NewChartProps) {
    const [open, setOpen] = useState(false);
    const [name, setName] = useState('');
    const [pending, setPending] = useState(false);
    const [error, setError] = useState<string | null>(null);

    if (!open) {
        return (
            <button
                type="button"
                className={styles.newChartButton}
                onClick={() => {
                    setName(t('newChartDefaultName'));
                    setOpen(true);
                    setError(null);
                }}
            >
                {t('newChart')}
            </button>
        );
    }

    const submit = () => {
        if (pending) return;
        setPending(true);
        setError(null);
        onCreate(name.trim() || t('newChartDefaultName'))
            // Created: the new chart now renders in the list (in edit mode), so
            // the form closes instead of offering to create it a second time.
            .then(() => setOpen(false))
            .catch((e: unknown) => {
                const message = e instanceof Error ? e.message : String(e);
                setError(t('createFailed', { error: message }));
            })
            .finally(() => setPending(false));
    };

    return (
        <div className={styles.newChartForm}>
            <input
                className={styles.textInput}
                value={name}
                aria-label={t('newChartNameLabel')}
                placeholder={t('newChartNameLabel')}
                onChange={(e) => setName(e.target.value)}
                onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                        e.preventDefault();
                        submit();
                    }
                }}
            />
            <button type="button" className={styles.primaryButton} onClick={submit} disabled={pending}>
                {pending ? t('creatingChart') : t('createChart')}
            </button>
            {error && (
                <p className={styles.inlineError} role="alert">
                    {error}
                </p>
            )}
        </div>
    );
}
