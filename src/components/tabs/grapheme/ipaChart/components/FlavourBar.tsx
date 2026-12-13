/**
 * FlavourBar — the flavour key shown directly above the chart on every tab when
 * a flavour is chosen.
 *
 * ```
 *  Elvish / flowing — Liquid consonants, open vowels
 *  ★ Core — the sounds it is built from · ◇ Extra — optional colour · ✕ Avoid — …
 *  [x] Only this flavour's sounds        You have 4 of 13 core sounds
 *  Generate words with this flavour · Why it sounds like this
 * ```
 *
 * The three tiers are shown as WORD + ICON (never colour alone — the chart keys
 * carry the same icon as a badge and the suffix in their aria-label). The
 * "Only this flavour's sounds" checkbox is a real `<input type="checkbox">`.
 *
 * @module ipaChart/components/FlavourBar
 */

import { Link } from 'react-router-dom';

import type { FlavourPreset, PresetCoverage } from '../../../../../generator';
import { ROUTES } from '../../../../../url_mapping';
import {
    GUIDE_GENERATE_LINK_LABEL,
    GUIDE_TIERS,
    GUIDE_TIER_DESCRIPTIONS,
    GUIDE_TIER_LABELS,
    GUIDE_WHY_LABEL,
} from '../../../../display/ipaChart/guideTiers';
import { TIER_ICON } from '../model/useGuideTier';

import styles from '../ipaChartPage.module.scss';

export interface FlavourBarProps {
    preset: FlavourPreset;
    coverage: PresetCoverage;
    /** Whether only the flavour's own sounds are shown (on by default). */
    onlyFlavour: boolean;
    onOnlyFlavourChange: (next: boolean) => void;
    /** Opens the page explainer at the preset's `why` paragraph. */
    onShowWhy: () => void;
    /** Whether that explainer is open — drives `aria-expanded` on the toggle. */
    whyOpen: boolean;
    /** The id of the element `onShowWhy` reveals, for `aria-controls`. */
    whyTargetId?: string;
}

export default function FlavourBar({
    preset,
    coverage,
    onlyFlavour,
    onOnlyFlavourChange,
    onShowWhy,
    whyOpen,
    whyTargetId,
}: FlavourBarProps) {
    const coreTotal = coverage.core.present.length + coverage.core.missing.length;

    return (
        <aside className={styles.flavourBar} aria-label={`${preset.name} flavour`}>
            <p className={styles.flavourName}>
                <strong>{preset.name}</strong>
                <span className={styles.flavourTagline}> — {preset.tagline}</span>
            </p>

            <ul className={styles.tierKey}>
                {GUIDE_TIERS.map((tier) => (
                    <li key={tier} className={styles.tierKeyItem}>
                        <span className={styles.tierIcon} aria-hidden="true">
                            {TIER_ICON[tier]}
                        </span>
                        {GUIDE_TIER_LABELS[tier]} — {GUIDE_TIER_DESCRIPTIONS[tier]}
                    </li>
                ))}
            </ul>

            <div className={styles.flavourControls}>
                <label className={styles.onlyLabel}>
                    <input
                        type="checkbox"
                        checked={onlyFlavour}
                        onChange={(e) => onOnlyFlavourChange(e.target.checked)}
                    />
                    Only this flavour&apos;s sounds
                </label>
                <span className={styles.coverage}>
                    You have {coverage.core.present.length} of {coreTotal} core sounds
                </span>
            </div>

            <p className={styles.flavourActions}>
                <Link
                    className={styles.flavourLink}
                    to={`${ROUTES.lexiconGenerate}?preset=${encodeURIComponent(preset.id)}`}
                >
                    {GUIDE_GENERATE_LINK_LABEL}
                </Link>
                <button
                    type="button"
                    className={styles.flavourWhy}
                    onClick={onShowWhy}
                    aria-controls={whyTargetId}
                    aria-expanded={whyOpen}
                >
                    {GUIDE_WHY_LABEL}
                </button>
            </p>
        </aside>
    );
}
