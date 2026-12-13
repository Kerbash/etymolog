/**
 * IPA Chart Component Types
 *
 * @module display/ipaChart/types
 */

import type { GraphemeComplete } from '../../../db/types';
import type { GuideMap } from '../../../generator';

/**
 * The flavour-guide overlay, shared by every chart.
 *
 * It is PRESENTATION and nothing else: a chart looks each of its symbols up in
 * `guide` and paints the tier it finds. No chart knows what a preset is, which
 * is why the label arrives as a string — the cell needs the preset's NAME for
 * its tooltip and has no business importing the preset registry to get it.
 */
export interface GuideOverlayProps {
    /**
     * Base symbol to tier, from `guideMapFor(preset)`. `null` / absent = no
     * overlay, which is the default state of every chart.
     */
    guide?: GuideMap | null;
    /** The preset's display name, for the cell tooltips ("Elvish / flowing: core sound"). */
    guideLabel?: string;
}

/**
 * Props for syllabary chart component.
 */
export interface IPASyllabaryChartProps extends GuideOverlayProps {
    /** Map of phonemes to graphemes for lookup */
    phonemeMap: Map<string, GraphemeComplete>;
    /** Click handler for IPA cells */
    onCellClick?: (ipa: string, grapheme?: GraphemeComplete | null) => void;
    /** Whether the chart is loading */
    isLoading?: boolean;
    /** Optional class name */
    className?: string;
}
