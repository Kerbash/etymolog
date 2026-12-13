/**
 * The "Your letters" tab: the user's own sounds that already have a letter,
 * grouped Consonants / Vowels / Other sounds, each key showing the drawn letter
 * large with the IPA symbol as a small caption.
 *
 * With no letters yet it shows an {@link EmptyState} with a first step; while any
 * of the ten starter sounds still lacks a letter, the "Start with these" block
 * sits underneath with its progress line. The user's own letters are NEVER
 * hidden by the flavour filter, so this panel is given the un-filtered PanelApi.
 *
 * @module ipaChart/components/YourLettersPanel
 */

import { useMemo } from 'react';

import { ChartGrid, modelForRaw, type PanelApi } from '@vendor/cyber-components/interactable/ipaPicker';
import EmptyState from '@vendor/cyber-components/display/emptyState';
import Button, { buttonStyles } from '@vendor/cyber-components/interactable/buttons/button';

import type { LetterIndex } from '../model/useLetterIndex';
import { STARTER_SOUNDS } from '../model/starterSounds';

import styles from '../ipaChartPage.module.scss';

export interface YourLettersPanelProps {
    index: LetterIndex;
    /** The un-filtered PanelApi (the user's letters are never hidden). */
    api: PanelApi;
    /** Whether a flavour is on (unused for now; reserved for a future hint). */
    flavourOn: boolean;
    /** Switch to the Everything tab. */
    onBrowseAll: () => void;
    /** Switch to the Everything tab and focus the flavour picker. */
    onPickFlavour: () => void;
}

export default function YourLettersPanel({
    index,
    api,
    onBrowseAll,
    onPickFlavour,
}: YourLettersPanelProps) {
    const { groups, starter } = index;
    const hasAny = groups.consonants.length + groups.vowels.length + groups.other.length > 0;

    const starterModels = useMemo(
        () => STARTER_SOUNDS.map((raw) => modelForRaw(raw, true)),
        [],
    );

    const starterBlock = starter.todo.length > 0 && (
        <section className={styles.starter}>
            <h3 className={styles.starterHeading}>Start with these</h3>
            <ChartGrid models={starterModels} api={api} ariaLabel="Starter sounds" />
            <p className={styles.starterProgress}>
                {starter.done.length} of {STARTER_SOUNDS.length} starter sounds have a letter
            </p>
        </section>
    );

    if (!hasAny) {
        return (
            <div className={styles.panel}>
                <EmptyState
                    icon="pencil"
                    title="No letters yet"
                    description="Pick a sound, then press “Draw a letter for this sound”. Start with the ten common sounds below, pick a flavour, or browse all sounds."
                    action={
                        <span className={styles.emptyActions}>
                            <Button
                                type="button"
                                className={buttonStyles.primary}
                                onClick={onBrowseAll}
                            >
                                Browse all sounds
                            </Button>
                            <Button type="button" onClick={onPickFlavour}>
                                Pick a flavour
                            </Button>
                        </span>
                    }
                />
                {starterBlock}
            </div>
        );
    }

    const renderGroup = (heading: string, keys: string[]) =>
        keys.length > 0 && (
            <section className={styles.section}>
                <h3 className={styles.sectionHeading}>{heading}</h3>
                <ChartGrid
                    models={keys.map((raw) => modelForRaw(raw, true))}
                    api={api}
                    ariaLabel={heading}
                />
            </section>
        );

    return (
        <div className={styles.panel}>
            {renderGroup('Consonants', groups.consonants)}
            {renderGroup('Vowels', groups.vowels)}
            {renderGroup('Other sounds', groups.other)}
            {starterBlock}
        </div>
    );
}
