/**
 * The "English sounds" tab: the ~38 sounds an English speaker already knows,
 * grouped Consonants / Vowels, each key carrying its "as in …" example word as a
 * caption under the symbol.
 *
 * It is given the FILTERED PanelApi (so the flavour filter applies here too), and
 * wraps its `decorateKey` to add the example-word caption on top of whatever the
 * page's decoration already supplies.
 *
 * @module ipaChart/components/EnglishSoundsPanel
 */

import { useMemo } from 'react';

import {
    ChartGrid,
    IPA_SYMBOL_BY_IPA,
    modelForRaw,
    type KeyModel,
    type PanelApi,
} from '@vendor/cyber-components/interactable/ipaPicker';

import { ENGLISH_CONSONANTS, ENGLISH_VOWELS, exampleWordOf } from '../model/englishSounds';

import styles from '../ipaChartPage.module.scss';

export interface EnglishSoundsPanelProps {
    api: PanelApi;
}

export default function EnglishSoundsPanel({ api }: EnglishSoundsPanelProps) {
    const englishApi = useMemo<PanelApi>(
        () => ({
            ...api,
            decorateKey: (model: KeyModel) => {
                const base = api.decorateKey?.(model) ?? undefined;
                const caption = exampleWordOf(IPA_SYMBOL_BY_IPA.get(model.ipa)?.soundsLike);
                return { ...base, caption };
            },
        }),
        [api],
    );

    const consonants = useMemo(
        () => ENGLISH_CONSONANTS.map((raw) => modelForRaw(raw, true)),
        [],
    );
    const vowels = useMemo(() => ENGLISH_VOWELS.map((raw) => modelForRaw(raw, true)), []);

    return (
        <div className={styles.panel}>
            <p className={styles.intro}>
                Sounds an English speaker already knows. Tap one to see it and give it a letter.
            </p>
            <section className={styles.section}>
                <h3 className={styles.sectionHeading}>Consonants</h3>
                <ChartGrid models={consonants} api={englishApi} ariaLabel="Consonants" />
            </section>
            <section className={styles.section}>
                <h3 className={styles.sectionHeading}>Vowels</h3>
                <ChartGrid models={vowels} api={englishApi} ariaLabel="Vowels" />
            </section>
        </div>
    );
}
