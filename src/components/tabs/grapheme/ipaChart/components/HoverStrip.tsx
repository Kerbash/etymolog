/**
 * The hover / focus strip under the chart column: a desktop user previews a
 * sound (big glyph, friendly title, technical name) before clicking it.
 *
 * A thin wrapper over the package {@link DescriptionStrip} pinned to friendly
 * label mode. The idle text ("Point at a sound …") is the package default.
 *
 * @module ipaChart/components/HoverStrip
 */

import {
    DescriptionStrip,
    type StripState,
    type Translate,
} from '@vendor/cyber-components/interactable/ipaPicker';

import styles from '../ipaChartPage.module.scss';

export interface HoverStripProps {
    strip: StripState | null;
    t: Translate;
}

export default function HoverStrip({ strip, t }: HoverStripProps) {
    return (
        <DescriptionStrip
            strip={strip}
            labelMode="friendly"
            t={t}
            className={styles.hoverStrip}
        />
    );
}
