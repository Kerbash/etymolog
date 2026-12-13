/**
 * IPAChartPage — `/script-maker/chart`, the "Sounds & letters" page.
 *
 * A browse page for the sounds a language can have and the letters the user has
 * drawn for them. Three tabs:
 *  - **Your letters** — the user's sounds that already have a letter (grouped
 *    Consonants / Vowels / Other), or an empty state with a first step.
 *  - **English sounds** — the ~38 sounds an English speaker already knows.
 *  - **Everything** — the full chart, built from the picker's browse parts.
 *
 * Clicking a sound opens a details panel (wide-screen aside ≥ 1280px, otherwise a bottom
 * sheet) that says what the sound IS and carries the ONE way off the page: draw a
 * letter for it, or edit the letter it already has. A key never navigates.
 *
 * The FLAVOUR guide lives here too: the picker in the header, a {@link FlavourBar}
 * above the chart (tier key + "only this flavour's sounds" filter + coverage +
 * links), and the tier painted onto every key as a badge + aria suffix + data
 * attribute (never colour alone).
 *
 * @module ipaChart/IPAChartPage
 */

import { useCallback, useId, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import {
    defaultTranslationMap,
    type KeyModel,
    type PanelApi,
    type StripState,
    type Translate,
} from '@vendor/cyber-components/interactable/ipaPicker';
import { translationMapHelper } from '@vendor/utils-func/localization';

import { GuidePicker, guideTooltipLine, useGuidePreset } from '../../../display/ipaChart';
import { GUIDE_PICKER_LABEL } from '../../../display/ipaChart/guideTiers';
import { useEtymolog } from '../../../../db';
import type { GraphemeComplete } from '../../../../db/types';
import { ROUTES, resolveUrl } from '../../../../url_mapping';
import { useMediaQuery } from '../../../shared';
import GlyphSpellingDisplay from '../../../display/spelling/GlyphSpellingDisplay';
import ChartPageLayout from '../chartPage/ChartPageLayout';

import ChartTabs from './components/ChartTabs';
import FlavourBar from './components/FlavourBar';
import YourLettersPanel from './components/YourLettersPanel';
import EnglishSoundsPanel from './components/EnglishSoundsPanel';
import EverythingPanel from './components/EverythingPanel';
import SoundDetailsPanel from './components/SoundDetailsPanel';
import HoverStrip from './components/HoverStrip';
import { useChartTab } from './model/useChartTab';
import { useLetterIndex } from './model/useLetterIndex';
import { TIER_ICON, useGuideTier } from './model/useGuideTier';
import { friendlyTitle, technicalName } from './model/soundFacts';

import styles from './ipaChartPage.module.scss';

export default function IPAChartPage() {
    const navigate = useNavigate();
    const { api, isReady, error } = useEtymolog();

    /** Bumped by Retry to re-run the phoneme lookup. */
    const [attempt, setAttempt] = useState(0);
    const [aboutOpen, setAboutOpen] = useState(false);
    const aboutId = useId();

    const phonemeMap = useMemo(() => {
        if (!isReady) return new Map<string, GraphemeComplete>();
        void attempt;
        const result = api.grapheme.getPhonemeMap();
        return result.success && result.data
            ? result.data
            : new Map<string, GraphemeComplete>();
    }, [api, isReady, attempt]);

    const { preset, guide, coverage, coreFact } = useGuidePreset(phonemeMap);
    const presetId = preset?.id ?? null;

    const index = useLetterIndex(phonemeMap);
    const { tierFor } = useGuideTier(guide);

    const [tab, setTab] = useChartTab();
    const [selected, setSelected] = useState<string | null>(null);
    const openerRef = useRef<HTMLElement | null>(null);
    const pageRef = useRef<HTMLDivElement | null>(null);

    /**
     * "Only this flavour's sounds" — on by default when a flavour is chosen, and
     * reset to on whenever the flavour changes (a fresh flavour means a fresh
     * "show me what it is made of"). Not persisted on purpose.
     */
    const [onlyFlavour, setOnlyFlavour] = useState(true);
    const [flavourSeen, setFlavourSeen] = useState(presetId);
    if (flavourSeen !== presetId) {
        // Adjusting state while rendering (React's documented reset-on-change).
        setFlavourSeen(presetId);
        setOnlyFlavour(true);
    }

    const [strip, setStrip] = useState<StripState | null>(null);

    /** Changing tab closes the details panel (its opener key may be gone). */
    const [tabSeen, setTabSeen] = useState(tab);
    if (tabSeen !== tab) {
        setTabSeen(tab);
        setSelected(null);
    }

    // The full consonant chart needs ~820px. Beside a 16rem details column that
    // only fits from ~1280px; below that the panel is the bottom sheet, so the
    // chart keeps the whole width instead of scrolling sideways.
    const isWide = useMediaQuery('(min-width: 1280px)');

    const t = useMemo(
        () => translationMapHelper({}, defaultTranslationMap) as Translate,
        [],
    );

    // --- key handlers (stable) -------------------------------------------------

    const onActivateModel = useCallback((model: KeyModel) => {
        // Remember the key that opened the panel so focus can return to it.
        const active = document.activeElement;
        openerRef.current = active instanceof HTMLElement ? active : null;
        setSelected(model.ipa);
    }, []);

    const onDescribeModel = useCallback((model: KeyModel) => {
        setStrip({
            glyph: model.display,
            name: friendlyTitle(model.ipa),
            hint: technicalName(model.ipa),
        });
    }, []);

    // --- key decoration + flavour filter --------------------------------------

    const decorateKey = useCallback(
        (model: KeyModel) => {
            const letter = index.letterFor(model.ipa);
            const tier = tierFor(model.ipa);
            const ariaSuffix =
                [
                    letter ? `has a letter: ${letter.name}` : null,
                    tier ? guideTooltipLine(preset?.name, tier) : null,
                ]
                    .filter(Boolean)
                    .join(' — ') || undefined;
            return {
                content: letter ? (
                    <GlyphSpellingDisplay
                        glyphs={letter.glyphs}
                        strategy="ltr"
                        config={{ glyphWidth: 28, glyphHeight: 28, spacing: 0, padding: 0 }}
                        showVirtualGlyphStyling={false}
                        className={styles.keyGlyph}
                    />
                ) : undefined,
                tone: letter ? ('has-letter' as const) : tier === 'avoid' ? ('dim' as const) : undefined,
                badge: tier ? TIER_ICON[tier] : undefined,
                tier: tier ?? undefined,
                selected: model.ipa === selected,
                ariaSuffix,
            };
        },
        [index, tierFor, selected, preset],
    );

    const isVisible = useCallback(
        (model: KeyModel) => !(preset && onlyFlavour) || tierFor(model.ipa) !== null,
        [preset, onlyFlavour, tierFor],
    );

    /** The base api: no `isVisible`, so the user's OWN letters are never hidden. */
    const apiBase = useMemo<PanelApi>(
        () => ({
            t,
            labelMode: 'friendly',
            tie: true,
            layout: 'wide',
            editing: false,
            isMember: () => false,
            onActivateModel,
            onDescribeModel,
            onTie: () => {},
            showCommonMarks: false,
            showImpossible: false,
            plainFirst: true,
            decorateKey,
        }),
        [t, onActivateModel, onDescribeModel, decorateKey],
    );

    /** The filtered api (English + Everything honour the flavour filter). */
    const apiFiltered = useMemo<PanelApi>(
        () => ({ ...apiBase, isVisible }),
        [apiBase, isVisible],
    );

    // --- selection + navigation ------------------------------------------------

    const letter = selected ? index.letterFor(selected) : null;
    const tier = selected ? tierFor(selected) : null;

    const onAct = useCallback(() => {
        if (!selected) return;
        navigate(
            letter
                ? resolveUrl(ROUTES.graphemeEdit, { id: letter.id })
                : `${ROUTES.scriptMakerCreate}?phoneme=${encodeURIComponent(selected)}`,
        );
    }, [navigate, selected, letter]);

    const onClose = useCallback(() => {
        setSelected(null);
        const opener = openerRef.current;
        if (opener && opener.isConnected && typeof opener.focus === 'function') {
            opener.focus();
        } else {
            const activeTab = pageRef.current?.querySelector<HTMLElement>(
                '[role="tab"][aria-selected="true"]',
            );
            activeTab?.focus?.();
        }
    }, []);

    const onPageKeyDown = useCallback(
        (e: React.KeyboardEvent) => {
            if (e.key === 'Escape' && selected) {
                e.preventDefault();
                onClose();
            }
        },
        [selected, onClose],
    );

    const handlePickFlavour = useCallback(() => {
        setTab('all');
        const select = document.querySelector<HTMLElement>(
            `select[aria-label="${GUIDE_PICKER_LABEL}"]`,
        );
        select?.focus?.();
    }, [setTab]);

    const showWhy = useCallback(() => {
        setAboutOpen(true);
        const explainer = document.getElementById(aboutId);
        explainer?.focus?.({ preventScroll: true });
        explainer?.scrollIntoView?.({ block: 'nearest' });
    }, [aboutId]);

    return (
        <ChartPageLayout
            title="Sounds & letters"
            description="Pick a sound to see what it is and give it a letter."
            back={{ to: ROUTES.scriptMaker, label: 'Graphemes' }}
            actions={<GuidePicker />}
            facts={[
                { label: 'Sounds with a letter', value: phonemeMap.size, big: true },
                ...(coreFact
                    ? [{ label: 'Core sounds in script', value: coreFact, big: true }]
                    : []),
            ]}
            isReady={isReady}
            error={error ?? null}
            onRetry={() => setAttempt((n) => n + 1)}
            frame="plain"
            aboutId={aboutId}
            aboutOpen={aboutOpen}
            onAboutOpenChange={setAboutOpen}
            aboveChart={
                <>
                    <ChartTabs active={tab} onSelect={setTab} />
                    {preset && coverage && (
                        <FlavourBar
                            preset={preset}
                            coverage={coverage}
                            onlyFlavour={onlyFlavour}
                            onOnlyFlavourChange={setOnlyFlavour}
                            onShowWhy={showWhy}
                            whyOpen={aboutOpen}
                            whyTargetId={aboutId}
                        />
                    )}
                </>
            }
            about={
                <>
                    <h4>How to read this page</h4>
                    <ul>
                        <li>
                            Each key is a <strong>sound</strong>. Click one to see what it is and
                            draw a letter for it — clicking never leaves the page on its own.
                        </li>
                        <li>
                            In the consonant table, columns are <strong>where</strong> in the mouth a
                            sound is made and rows are <strong>how</strong>. In a pair, the left key
                            has no voice and the right one is voiced.
                        </li>
                        <li>
                            A <strong>flavour</strong> marks the sounds that build a style:
                            <strong> ★ Core</strong> the sounds it is built from,
                            <strong> ◇ Extra</strong> optional colour, and
                            <strong> ✕ Avoid</strong> the ones that break the illusion — nothing
                            stops you using any of them.
                        </li>
                    </ul>
                    {preset && (
                        <>
                            <h4>{preset.name}</h4>
                            <p>{preset.why}</p>
                        </>
                    )}
                </>
            }
        >
            <div ref={pageRef} className={styles.layout} onKeyDown={onPageKeyDown}>
                <div className={styles.chartColumn}>
                    {tab === 'letters' && (
                        <YourLettersPanel
                            index={index}
                            api={apiBase}
                            flavourOn={!!preset}
                            onBrowseAll={() => setTab('all')}
                            onPickFlavour={handlePickFlavour}
                        />
                    )}
                    {tab === 'english' && <EnglishSoundsPanel api={apiFiltered} />}
                    {tab === 'all' && <EverythingPanel api={apiFiltered} />}
                    <HoverStrip strip={strip} t={t} />
                </div>

                {isWide && !selected && (
                    <aside className={styles.detailsPlaceholder} data-details-placeholder="">
                        Pick a sound to see what it is and give it a letter.
                    </aside>
                )}
                {selected && isWide && (
                    <SoundDetailsPanel
                        ipa={selected}
                        letter={letter}
                        tier={tier}
                        flavourName={preset?.name}
                        placement="aside"
                        onClose={onClose}
                        onAct={onAct}
                    />
                )}
            </div>

            {selected && !isWide && (
                <SoundDetailsPanel
                    ipa={selected}
                    letter={letter}
                    tier={tier}
                    flavourName={preset?.name}
                    placement="sheet"
                    onClose={onClose}
                    onAct={onAct}
                />
            )}
        </ChartPageLayout>
    );
}
