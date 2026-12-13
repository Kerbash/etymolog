/**
 * The "Everything" tab: the full chart, assembled from the package browse parts —
 * the consonant table (wide) or manner chips (compact), the vowel trapezoid, and
 * the "More sounds" groups (affricates, ejectives, implosives, clicks, other
 * consonants, other vowels).
 *
 * The panel measures its OWN width and picks the layout, so the chart goes
 * compact on a phone without the page having to know its own width. Plain words
 * lead the headers (`plainFirst`), the common-marks row is off and impossible
 * cells are unshaded — all via the PanelApi the page built.
 *
 * @module ipaChart/components/EverythingPanel
 */

import { useRef } from 'react';

import {
    ConsonantChart,
    VowelChart,
    MorePanel,
    useContainerWidth,
    COMPACT_MAX_WIDTH,
    type PanelApi,
} from '@vendor/cyber-components/interactable/ipaPicker';

import styles from '../ipaChartPage.module.scss';

export interface EverythingPanelProps {
    api: PanelApi;
}

export default function EverythingPanel({ api }: EverythingPanelProps) {
    const rootRef = useRef<HTMLDivElement | null>(null);
    const width = useContainerWidth(rootRef);
    // A measured width BELOW the threshold goes compact; `null` (no
    // ResizeObserver) and `0` (not yet laid out / detached) both mean "unknown",
    // and the wide table is the safe default for those.
    const layout: 'wide' | 'compact' =
        width != null && width > 0 && width < COMPACT_MAX_WIDTH ? 'compact' : 'wide';

    const panelApi: PanelApi = { ...api, layout };

    return (
        <div className={styles.panel} ref={rootRef}>
            <section className={styles.section}>
                <h3 className={styles.sectionHeading}>Consonants</h3>
                <p className={styles.sectionNote}>
                    {/* The phone layout has no columns or rows — it is one kind of
                        sound at a time — so its note says that instead. */}
                    {layout === 'compact'
                        ? 'Pick a kind of sound above, then a sound. Each key is labelled with where in the mouth it is made. Left key in a pair = no voice, right key = voiced.'
                        : 'Columns are where in the mouth the sound is made; rows are how. Left key in a pair = no voice, right key = voiced.'}
                </p>
                <ConsonantChart api={panelApi} />
            </section>
            <section className={styles.section}>
                <h3 className={styles.sectionHeading}>Vowels</h3>
                <VowelChart api={panelApi} />
            </section>
            <section className={styles.section}>
                <h3 className={styles.sectionHeading}>More sounds</h3>
                <MorePanel api={panelApi} />
            </section>
        </div>
    );
}
