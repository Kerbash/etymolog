/**
 * The ABC section: the plain Latin alphabet — lowercase AND capitals, both on
 * screen at once — in the familiar QWERTY rows, plus the few punctuation marks
 * romanisations use.
 *
 * The IPA charts already hold every lowercase letter that IS an IPA symbol, but
 * scattered by sound — nobody looks for "q" under Uvular. And because the field
 * suppresses the device keyboard on touch (`inputMode="none"`), a phone user has
 * no other way to type an ordinary letter, a capital, or an apostrophe. Both
 * cases are shown side by side (no Shift toggle) because spellings and
 * romanisations mix them, and a hidden mode is one more thing to get wrong.
 *
 * One roving group spans every row, so Up/Down cross the staggered rows like a
 * real keyboard (geometric navigation in `useRovingGrid`).
 *
 * @module cyber-components/interactable/ipaPicker/components/LatinPanel
 */

import { useMemo } from 'react';

import styles from '../ipaPicker.module.scss';
import KeyButton from './KeyButton';
import { useRovingGrid } from '../hooks/useRovingGrid';
import type { KeyModel } from '../keyModel';
import type { PanelApi } from '../panelApi';
import type { IpaPickerTranslationKey } from '../types';

/** QWERTY letter rows, lowercase (the capitals block maps them up). */
export const LATIN_ROWS: readonly string[] = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];

/** Punctuation that turns up in romanisations and word lists, with its name key. */
export const LATIN_PUNCTUATION: readonly { ch: string; nameKey: IpaPickerTranslationKey }[] = [
    { ch: "'", nameKey: 'latinApostrophe' },
    { ch: '-', nameKey: 'latinHyphen' },
    { ch: '.', nameKey: 'latinFullStop' },
    { ch: ',', nameKey: 'latinComma' },
    { ch: '?', nameKey: 'latinQuestionMark' },
    { ch: '!', nameKey: 'latinExclamationMark' },
];

interface LatinBlock {
    key: 'lower' | 'upper' | 'punctuation';
    heading: string;
    rows: KeyModel[][];
}

export interface LatinPanelProps {
    api: PanelApi;
}

export default function LatinPanel({ api }: LatinPanelProps) {
    const { t } = api;
    const roving = useRovingGrid();

    const blocks = useMemo<LatinBlock[]>(() => {
        const letterRows = (upper: boolean): KeyModel[][] =>
            LATIN_ROWS.map((row) =>
                Array.from(row).map((lower) => {
                    const ch = upper ? lower.toUpperCase() : lower;
                    return {
                        ipa: ch,
                        display: ch,
                        inserted: ch,
                        name: t(upper ? 'latinCapitalName' : 'latinSmallName', { letter: ch }),
                        isMark: false,
                    };
                }),
            );
        return [
            { key: 'lower', heading: t('latinLowercase'), rows: letterRows(false) },
            { key: 'upper', heading: t('latinCapitals'), rows: letterRows(true) },
            {
                key: 'punctuation',
                heading: t('latinPunctuation'),
                rows: [
                    LATIN_PUNCTUATION.map(({ ch, nameKey }) => ({
                        ipa: ch,
                        display: ch,
                        inserted: ch,
                        name: t(nameKey),
                        isMark: false,
                    })),
                ],
            },
        ];
    }, [t]);

    // One running index across every row so the roving group spans the panel.
    let index = 0;

    return (
        <div
            ref={roving.containerRef}
            role="group"
            aria-label={t('section_latin')}
            className={styles.latinPanel}
            onKeyDown={roving.onKeyDown}
        >
            {blocks.map((block) => (
                <section className={styles.latinBlock} key={block.key}>
                    <h3 className={styles.groupHeading}>{block.heading}</h3>
                    {block.rows.map((row, r) => {
                        const visible = api.isVisible ? row.filter((m) => api.isVisible!(m)) : row;
                        return (
                            <div key={r} className={styles.latinRow}>
                                {visible.map((model) => {
                                    const i = index++;
                                    return (
                                        <KeyButton
                                            key={model.ipa}
                                            model={model}
                                            t={t}
                                            editing={api.editing}
                                            pressed={api.editing ? api.isMember(model.ipa) : undefined}
                                            tabIndex={roving.tabIndexFor(i)}
                                            rovingItemProps={roving.itemProps}
                                            onActivate={(fromKeyboard) => api.onActivateModel(model, fromKeyboard)}
                                            onDescribe={() => api.onDescribeModel(model)}
                                            decoration={api.decorateKey?.(model)}
                                        />
                                    );
                                })}
                            </div>
                        );
                    })}
                </section>
            ))}
        </div>
    );
}
