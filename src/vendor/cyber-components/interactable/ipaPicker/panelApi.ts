/**
 * The small, read-only API the {@link IpaPicker} passes down to each section
 * panel so the panels stay presentational: they build key models from the chart
 * data and ask this API to activate / describe them, without owning any of the
 * insert / edit / preference state.
 *
 * @module cyber-components/interactable/ipaPicker/panelApi
 */

import type { ReactNode } from 'react';

import type { KeyModel } from './keyModel';
import type { IpaPickerLabelMode, Translate } from './types';

/**
 * Optional per-key decoration supplied by a browse consumer through
 * {@link PanelApi.decorateKey}. Every field is optional; returning `null` /
 * `undefined` leaves the key exactly as the picker draws it. The picker itself
 * never supplies decorations, so its keys are unchanged.
 */
export interface KeyDecoration {
    /** Replaces the glyph (e.g. the user's drawn letter). The glyph is then shown as a small caption unless `hideCaption`. */
    content?: ReactNode;
    hideCaption?: boolean;
    /** Small badge glyph in the key's corner (★ ◇ ✕ …), aria-hidden; its meaning goes into `ariaSuffix`. */
    badge?: string;
    /** Appended to the aria-label after an em dash: "ʃ, sh in ship — has a letter: esh — Elvish: core sound". */
    ariaSuffix?: string;
    /** Visual state class: 'has-letter' (solid), 'dim' (avoid). */
    tone?: 'has-letter' | 'dim';
    /** Sets `aria-current="true"` + the selected ring. */
    selected?: boolean;
    /** Mirrors to `data-guide` (consumers' tests read it). */
    tier?: string;
    /** Caption under the glyph (English tab: "ship"). */
    caption?: string;
}

export interface PanelApi {
    t: Translate;
    labelMode: IpaPickerLabelMode;
    /** Affricate tie-bar preference (for building affricate key labels). */
    tie: boolean;
    /** Resolved layout for this render (wide table vs compact chips). */
    layout: 'wide' | 'compact';
    /** True while a chart is being edited — keys toggle membership, not insert. */
    editing: boolean;
    /** Whether `ipa` is in the chart currently being edited. */
    isMember: (ipa: string) => boolean;
    /** Activate a key: insert, or (in edit mode) toggle membership. */
    onActivateModel: (model: KeyModel, fromKeyboard: boolean) => void;
    /** Describe a key on the strip (hover / focus / long-press). */
    onDescribeModel: (model: KeyModel) => void;
    /** The "Join last two" command (tie bar). Pre-checks and may show a note. */
    onTie: (fromKeyboard: boolean) => void;

    // --- optional browse extensions (the picker passes none; defaults = today) ---

    /** Browse consumers: decorate a key. Return null/undefined for a plain key. */
    decorateKey?: (model: KeyModel) => KeyDecoration | null | undefined;
    /** Hide a key entirely (flavour filter). In the wide consonant table the slot stays (alignment); elsewhere the key is omitted. */
    isVisible?: (model: KeyModel) => boolean;
    /** Default true. The browse page turns the quick marks row off. */
    showCommonMarks?: boolean;
    /** Default true. False renders impossible cells as plain empty cells (no shading). */
    showImpossible?: boolean;
    /** Default false. True puts the plain word first in headers/captions ("Lips" big, "Bilabial" small) and shows manner plain words. */
    plainFirst?: boolean;
}
