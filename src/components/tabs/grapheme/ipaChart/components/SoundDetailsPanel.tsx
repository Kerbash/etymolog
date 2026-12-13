/**
 * SoundDetailsPanel — what one sound IS, and the single way off this page.
 *
 * Opened by clicking / Enter / Space on a chart key; it never navigates on its
 * own. Two forms:
 *  - `aside` (desktop ≥ 1280px): a non-modal column beside the chart whose heading
 *    receives focus on open.
 *  - `sheet` (phone): a `role="dialog" aria-modal` bottom sheet with a scrim, a
 *    focus trap, Escape / scrim close, and the page body locked from scrolling.
 *
 * Top to bottom: the symbol big, a reserved audio slot, the friendly title, the
 * technical name, a plain explanation, the user's letter (96×96 glyph) or "No
 * letter yet", the flavour line (when a flavour is on), the ONE primary button
 * (Draw a letter / Edit letter), and Close.
 *
 * @module ipaChart/components/SoundDetailsPanel
 */

import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';

import Button, { buttonStyles } from '@vendor/cyber-components/interactable/buttons/button';

import GlyphSpellingDisplay from '../../../../display/spelling/GlyphSpellingDisplay';
import type { GraphemeComplete } from '../../../../../db/types';
import type { GuideTier } from '../../../../../generator';
import { GUIDE_TIER_LABELS } from '../../../../display/ipaChart/guideTiers';
import { friendlyTitle, plainExplanation, technicalName } from '../model/soundFacts';

import styles from '../ipaChartPage.module.scss';

export interface SoundDetailsPanelProps {
    ipa: string;
    letter: GraphemeComplete | null;
    tier: GuideTier | null;
    flavourName?: string;
    placement: 'aside' | 'sheet';
    onClose: () => void;
    /** Navigate: edit the existing letter, or draw a new one for this sound. */
    onAct: () => void;
}

export default function SoundDetailsPanel({
    ipa,
    letter,
    tier,
    flavourName,
    placement,
    onClose,
    onAct,
}: SoundDetailsPanelProps) {
    const headingId = useId();
    const headingRef = useRef<HTMLHeadingElement | null>(null);
    const closeRef = useRef<HTMLButtonElement | null>(null);
    const dialogRef = useRef<HTMLDivElement | null>(null);

    // Opening the panel (or changing which sound it shows) moves focus into it:
    // the heading on desktop, the Close button in the sheet. `focus` can be
    // absent in happy-dom, so it is called optionally.
    useEffect(() => {
        if (placement === 'sheet') closeRef.current?.focus?.();
        else headingRef.current?.focus?.();
    }, [ipa, placement]);

    // The sheet is modal: lock the page body from scrolling behind it.
    useEffect(() => {
        if (placement !== 'sheet') return;
        const previous = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => {
            document.body.style.overflow = previous;
        };
    }, [placement]);

    const explanation = plainExplanation(ipa);
    const flavourLine =
        tier && flavourName ? `${GUIDE_TIER_LABELS[tier]} sound in ${flavourName}` : null;

    const body = (
        <div className={styles.detailsBody}>
            <span className={styles.detailsSymbol} aria-hidden="true">
                {ipa}
            </span>

            {/* Reserved for audio playback (out of scope). */}
            <div className={styles.audioSlot} />

            <h3 id={headingId} ref={headingRef} tabIndex={-1} className={styles.detailsTitle}>
                {friendlyTitle(ipa)}
            </h3>
            <p className={styles.detailsTechnical}>{technicalName(ipa)}</p>
            {explanation && <p className={styles.detailsExplain}>{explanation}</p>}

            <div className={styles.detailsLetter}>
                {letter ? (
                    <>
                        <span className={styles.detailsGlyphBox}>
                            <GlyphSpellingDisplay
                                glyphs={letter.glyphs}
                                strategy="ltr"
                                config={{ glyphWidth: 96, glyphHeight: 96, spacing: 0, padding: 0 }}
                                showVirtualGlyphStyling={false}
                            />
                        </span>
                        <span className={styles.detailsLetterName}>Letter: {letter.name}</span>
                    </>
                ) : (
                    <span className={styles.detailsNoLetter}>No letter yet</span>
                )}
            </div>

            {flavourLine && <p className={styles.detailsFlavour}>{flavourLine}</p>}

            <div className={styles.detailsActions}>
                <Button type="button" className={buttonStyles.primary} onClick={onAct}>
                    {letter ? 'Edit letter' : 'Draw a letter for this sound'}
                </Button>
                <button
                    type="button"
                    ref={closeRef}
                    className={styles.detailsClose}
                    onClick={onClose}
                >
                    Close
                </button>
            </div>
        </div>
    );

    if (placement === 'aside') {
        return (
            <aside aria-labelledby={headingId} className={styles.details}>
                {body}
            </aside>
        );
    }

    // --- phone bottom sheet: modal, focus-trapped, scrim + Escape to close ---
    const onKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Escape') {
            e.preventDefault();
            onClose();
            return;
        }
        if (e.key !== 'Tab') return;
        const root = dialogRef.current;
        if (!root) return;
        const focusable = Array.from(
            root.querySelectorAll<HTMLElement>(
                'button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
            ),
        ).filter((el) => !el.hasAttribute('disabled'));
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        const active = document.activeElement as HTMLElement | null;
        if (e.shiftKey && active === first) {
            e.preventDefault();
            last.focus?.();
        } else if (!e.shiftKey && active === last) {
            e.preventDefault();
            first.focus?.();
        }
    };

    return createPortal(
        <>
            <div className={styles.scrim} onClick={onClose} aria-hidden="true" />
            <div
                ref={dialogRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby={headingId}
                className={styles.sheet}
                onKeyDown={onKeyDown}
            >
                {body}
            </div>
        </>,
        document.body,
    );
}
