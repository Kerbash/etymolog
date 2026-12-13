'use client';

/**
 * IpaPicker — a presentational IPA symbol picker.
 *
 * A sibling of `customKeyboard` built for conlang hobbyists: the user's own
 * charts first (Mine), then the pulmonic Consonant chart (place × manner),
 * Vowels (the trapezoid), Marks (diacritics on a dotted circle + stress/length/
 * tone + "Join last two"), and More (affricates, ejectives, implosives, clicks,
 * other consonants), then ABC (the plain Latin alphabet, lowercase and capitals,
 * for spellings and romanisations). A single search box matches symbols, names, example words,
 * lay spellings and X-SAMPA; a polite description strip explains the hovered /
 * focused / inserted symbol and previews a mark on the cluster before the caret.
 *
 * The picker is purely presentational: it never touches the text field itself.
 * It emits {@link IpaPickerCommand}s and the consumer applies them. It fills its container with the body as the one scroller — a
 * popover or bottom-sheet wrapper caps the height.
 *
 * @module cyber-components/interactable/ipaPicker/ipaPicker
 */

import React, { useCallback, useMemo, useRef, useState } from 'react';
import classNames from 'classnames';

import { translationMapHelper } from '@vendor/utils-func/localization';
import { mergeProps } from '@vendor/utils-func/graphic';

import styles from './ipaPicker.module.scss';
import SectionTabs from './components/SectionTabs';
import OptionsMenu from './components/OptionsMenu';
import SearchResults from './components/SearchResults';
import DescriptionStrip, { type StripState } from './components/DescriptionStrip';
import MinePanel from './components/MinePanel';
import ConsonantChart from './components/ConsonantChart';
import VowelChart from './components/VowelChart';
import MarksPanel from './components/MarksPanel';
import MorePanel from './components/MorePanel';
import LatinPanel from './components/LatinPanel';
import { usePickerPrefs } from './hooks/usePickerPrefs';
import { useContainerWidth } from './hooks/useContainerWidth';
import { searchIpa } from './search';
import { clusterBeforeCaret, tieLastTwo } from './textEdits';
import { modelForSymbol, type KeyModel } from './keyModel';
import type { PanelApi } from './panelApi';
import {
    COMPACT_MAX_WIDTH,
    defaultTranslationMap,
    IPA_PICKER_SECTIONS,
    type IpaPickerBasicChart,
    type IpaPickerProps,
    type IpaPickerSectionId,
    type IpaPickerTranslationKey,
    type Translate,
} from './types';

/** Section id → its label translation key (was in SectionTabs before it went generic). */
const SECTION_LABEL_KEY: Record<IpaPickerSectionId, IpaPickerTranslationKey> = {
    mine: 'section_mine',
    consonants: 'section_consonants',
    vowels: 'section_vowels',
    marks: 'section_marks',
    more: 'section_more',
    latin: 'section_latin',
};

export { defaultTranslationMap } from './types';
export type {
    IpaPickerProps,
    IpaPickerCommand,
    IpaPickerChart,
    IpaPickerBasicChart,
    IpaPickerParts,
    IpaPickerLayout,
    IpaPickerSectionId,
    IpaPickerTranslationMap,
} from './types';

export const translationMapKeys = Object.keys(defaultTranslationMap);

export default function IpaPicker({
    onCommand,
    onDone,
    getTextBeforeCaret,
    inventory = [],
    charts = [],
    onCreateChart,
    onChartChange,
    onManageCharts,
    storageKeyPrefix = 'ipaPicker',
    layout = 'auto',
    className,
    parts,
    translationMap = {},
    style,
}: IpaPickerProps) {
    const t = translationMapHelper(translationMap, defaultTranslationMap) as Translate;
    const prefs = usePickerPrefs(storageKeyPrefix);

    const rootRef = useRef<HTMLDivElement | null>(null);
    const width = useContainerWidth(rootRef);
    const resolvedLayout: 'wide' | 'compact' =
        layout === 'wide' || layout === 'compact'
            ? layout
            : width != null && width < COMPACT_MAX_WIDTH
              ? 'compact'
              : 'wide';

    const [query, setQuery] = useState('');
    const [strip, setStrip] = useState<StripState | null>(null);

    // --- edit mode state ---
    const [editingChart, setEditingChart] = useState<IpaPickerBasicChart | null>(null);
    const [editMembers, setEditMembers] = useState<string[]>([]);
    const membersRef = useRef<string[]>([]);
    const [banner, setBanner] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);
    const saveChainRef = useRef<Promise<void>>(Promise.resolve());
    const pendingRef = useRef(0);

    // ---------------------------------------------------------------------------
    // DESCRIBE — update the strip for a hovered / focused / activated key
    // ---------------------------------------------------------------------------
    const describe = useCallback(
        (model: KeyModel) => {
            if (model.isMark) {
                const before = getTextBeforeCaret?.() ?? '';
                const cluster = clusterBeforeCaret({ value: before, start: before.length, end: before.length });
                const note = cluster ? `${cluster} → ${cluster}${model.inserted}` : t('markPreviewNoBase');
                setStrip({ glyph: model.display, name: model.name, hint: model.soundsLike, note });
            } else {
                setStrip({ glyph: model.display, name: model.name, hint: model.soundsLike });
            }
        },
        [getTextBeforeCaret, t],
    );

    // ---------------------------------------------------------------------------
    // EDIT MODE — optimistic, serialized saves with on-screen failure
    // ---------------------------------------------------------------------------
    const startEdit = useCallback((chart: IpaPickerBasicChart) => {
        membersRef.current = [...chart.symbols];
        setEditMembers(membersRef.current);
        setEditingChart(chart);
        setBanner(null);
    }, []);

    const exitEdit = useCallback(() => {
        setEditingChart(null);
        setEditMembers([]);
        membersRef.current = [];
        setBanner(null);
    }, []);

    const toggleMember = useCallback(
        (ipa: string) => {
            const chart = editingChart;
            if (!chart || !onChartChange) return;
            const has = membersRef.current.includes(ipa);
            const next = has ? membersRef.current.filter((x) => x !== ipa) : [...membersRef.current, ipa];
            membersRef.current = next;
            setEditMembers(next);
            setBanner(null);

            const updated: IpaPickerBasicChart = { ...chart, symbols: next };
            pendingRef.current += 1;
            setSaving(true);
            saveChainRef.current = saveChainRef.current
                .then(async () => {
                    try {
                        await onChartChange(updated);
                    } catch {
                        // Revert THIS toggle only.
                        const reverted = has
                            ? membersRef.current.includes(ipa)
                                ? membersRef.current
                                : [...membersRef.current, ipa]
                            : membersRef.current.filter((x) => x !== ipa);
                        membersRef.current = reverted;
                        setEditMembers(reverted);
                        setBanner(t('saveFailed', { name: chart.name }));
                    }
                })
                .finally(() => {
                    pendingRef.current -= 1;
                    if (pendingRef.current === 0) setSaving(false);
                });
        },
        [editingChart, onChartChange, t],
    );

    // ---------------------------------------------------------------------------
    // ACTIVATE — insert, or toggle membership while editing
    // ---------------------------------------------------------------------------
    const activate = useCallback(
        (model: KeyModel, fromKeyboard: boolean) => {
            if (editingChart) {
                toggleMember(model.ipa);
                describe(model);
                return;
            }
            onCommand({ type: 'insert', text: model.inserted, fromKeyboard });
            prefs.pushRecent(model.inserted);
            describe(model);
        },
        [editingChart, toggleMember, describe, onCommand, prefs],
    );

    const onTie = useCallback(
        (fromKeyboard: boolean) => {
            const before = getTextBeforeCaret?.() ?? '';
            const res = tieLastTwo({ value: before, start: before.length, end: before.length });
            if (!res.ok) {
                setStrip({ glyph: '◌͡◌', name: t('joinLastTwo'), note: t('tieNeedTwo') });
                return;
            }
            onCommand({ type: 'tie', fromKeyboard });
        },
        [getTextBeforeCaret, onCommand, t],
    );

    // ---------------------------------------------------------------------------
    // CREATE — resolve id then enter edit mode (errors surface in MinePanel)
    // ---------------------------------------------------------------------------
    const handleCreate = useCallback(
        async (name: string) => {
            if (!onCreateChart) return;
            const id = await onCreateChart(name);
            startEdit({ id, name, type: 'basic', symbols: [] });
        },
        [onCreateChart, startEdit],
    );

    // ---------------------------------------------------------------------------
    // SEARCH
    // ---------------------------------------------------------------------------
    const onSearchKeyDown = useCallback(
        (e: React.KeyboardEvent<HTMLInputElement>) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                const top = searchIpa(query)[0];
                if (top) {
                    activate(modelForSymbol(top, prefs.tie), true);
                    setQuery('');
                }
            }
        },
        [query, activate, prefs.tie],
    );

    const onRootKeyDown = useCallback(
        (e: React.KeyboardEvent) => {
            if (e.key === 'Escape') {
                if (query) {
                    e.preventDefault();
                    setQuery('');
                } else {
                    e.preventDefault();
                    onDone?.();
                }
            }
        },
        [query, onDone],
    );

    // ---------------------------------------------------------------------------
    // PANEL API
    // ---------------------------------------------------------------------------
    const api: PanelApi = useMemo(
        () => ({
            t,
            labelMode: prefs.labelMode,
            tie: prefs.tie,
            layout: resolvedLayout,
            editing: !!editingChart,
            isMember: (ipa: string) => editMembers.includes(ipa),
            onActivateModel: activate,
            onDescribeModel: describe,
            onTie,
        }),
        [t, prefs.labelMode, prefs.tie, resolvedLayout, editingChart, editMembers, activate, describe, onTie],
    );

    const searching = query.trim().length > 0;

    const rootProps = mergeProps(
        {
            className: classNames(styles.root, className),
            style,
        },
        parts?.root,
    );

    return (
        <div ref={rootRef} {...rootProps} onKeyDown={onRootKeyDown}>
            <div className={styles.header} {...(parts?.header ?? {})}>
                <input
                    className={styles.search}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    onKeyDown={onSearchKeyDown}
                    placeholder={t('searchPlaceholder')}
                    aria-label={t('searchAriaLabel')}
                    {...(parts?.search ?? {})}
                />
                <OptionsMenu
                    labelMode={prefs.labelMode}
                    onLabelModeChange={prefs.setLabelMode}
                    tie={prefs.tie}
                    onTieChange={prefs.setTie}
                    t={t}
                />
            </div>

            {!searching && (
                <SectionTabs
                    items={IPA_PICKER_SECTIONS.map((id) => ({ id, label: t(SECTION_LABEL_KEY[id]) }))}
                    active={prefs.section}
                    onSelect={(id) => prefs.setSection(id as IpaPickerSectionId)}
                    ariaLabel={t('sectionsAriaLabel')}
                    {...(parts?.tabs ?? {})}
                />
            )}

            {editingChart && (
                <div className={styles.editBar}>
                    <span className={styles.editBanner}>{t('editingBanner', { name: editingChart.name })}</span>
                    {saving && (
                        <span className={styles.editSaving} role="status">
                            {t('saving')}
                        </span>
                    )}
                    <button type="button" className={styles.primaryButton} onClick={exitEdit}>
                        {t('editExit')}
                    </button>
                </div>
            )}

            {banner && (
                <div className={styles.errorBanner} role="alert">
                    {banner}
                </div>
            )}

            <div className={styles.body} {...(parts?.body ?? {})}>
                {searching ? (
                    <SearchResults query={query} api={api} />
                ) : prefs.section === 'mine' ? (
                    <MinePanel
                        api={api}
                        inventory={inventory}
                        recent={prefs.recent}
                        charts={charts}
                        canCreate={!!onCreateChart}
                        canEdit={!!onChartChange}
                        onManageCharts={onManageCharts}
                        onStartEdit={startEdit}
                        onCreate={handleCreate}
                        editingChartId={editingChart?.id ?? null}
                        editMembers={editMembers}
                    />
                ) : prefs.section === 'consonants' ? (
                    <ConsonantChart api={api} />
                ) : prefs.section === 'vowels' ? (
                    <VowelChart api={api} />
                ) : prefs.section === 'marks' ? (
                    <MarksPanel api={api} />
                ) : prefs.section === 'more' ? (
                    <MorePanel api={api} />
                ) : (
                    <LatinPanel api={api} />
                )}
            </div>

            <DescriptionStrip strip={strip} labelMode={prefs.labelMode} t={t} {...(parts?.strip ?? {})} />

            <div className={styles.keyRow} {...(parts?.keyRow ?? {})}>
                <button
                    type="button"
                    className={classNames(styles.actionKey, styles.spaceKey)}
                    aria-label={t('spaceAriaLabel')}
                    onClick={(e) => onCommand({ type: 'space', fromKeyboard: e.detail === 0 })}
                >
                    {t('space')}
                </button>
                <button
                    type="button"
                    className={styles.actionKey}
                    aria-label={t('backspaceAriaLabel')}
                    onClick={(e) => onCommand({ type: 'backspace', fromKeyboard: e.detail === 0 })}
                >
                    {t('backspace')}
                </button>
                <button
                    type="button"
                    className={classNames(styles.actionKey, styles.doneKey)}
                    aria-label={t('doneAriaLabel')}
                    onClick={() => onDone?.()}
                >
                    {t('done')}
                </button>
            </div>
        </div>
    );
}
