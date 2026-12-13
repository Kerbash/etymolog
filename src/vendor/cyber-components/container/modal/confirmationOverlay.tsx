"use client";

import styles from './confirmationOverlay.module.scss';

import classNames from 'classnames';
import React, {useCallback, useEffect, useId, useRef} from 'react';
import { createPortal } from 'react-dom';
import IconButton from '../../interactable/buttons/iconButton/iconButton';
import { translationMapHelper } from '@vendor/utils-func/localization';
import { flex } from '@vendor/utils-styles';

/**
 * Elements inside the dialog that can hold keyboard focus, in document order.
 *
 * Deliberately NOT filtered by visibility (`offsetParent`, `offsetWidth`,
 * `getComputedStyle`): everything inside a mounted confirm dialog is visible by
 * construction, and layout-based filters are unreliable under the happy-dom
 * test environment (it reports `offsetWidth`/`offsetHeight` as `0` and
 * `offsetParent` as `undefined` for every element, so such a filter would
 * silently drop the entire dialog and turn the focus trap into a no-op).
 */
const FOCUSABLE_SELECTOR = [
    'a[href]',
    'area[href]',
    'button:not([disabled])',
    'input:not([disabled]):not([type="hidden"])',
    'select:not([disabled])',
    'textarea:not([disabled])',
    '[contenteditable=""]',
    '[contenteditable="true"]',
    '[tabindex]:not([tabindex="-1"])',
].join(',');

/**
 * Marks the dialog root so stacked overlays can agree on which one owns a
 * keypress, and so the Cancel control can be located without a ref (the
 * `IconButton` → `Button` chain is not `forwardRef`-wrapped under React 18).
 */
const OVERLAY_MARKER = 'data-confirmation-overlay';
const ACTION_MARKER = 'data-confirmation-action';

/**
 * Default translation map for the confirmation overlay.
 * Provides fallback text for all UI strings.
 */
export const confirmCloseDefaultTranslationMap = {
    confirmTitle: 'Are you sure?',
    confirmMessage: 'Are you sure you want to close? Any unsaved changes will be lost.',
    confirmButton: 'Yes, close',
    cancelButton: 'Cancel',
};

export interface ConfirmationOverlayProps {
    /** Called when user confirms the close */
    onConfirm: () => void;
    /** Called when user cancels the close */
    onCancel: () => void;
    /** Custom translation map for localization */
    translationMap?: Partial<typeof confirmCloseDefaultTranslationMap>;
    /**
     * Render the overlay through a portal to `document.body`. Default `false`
     * (renders in place). Set `true` when the overlay's host can sit inside a
     * `transform`/`overflow` ancestor — e.g. a virtualized list positions its
     * rows with CSS `transform`, which becomes the containing block for the
     * overlay's `position: fixed`, mispositioning/clipping it. Portaling to
     * `<body>` escapes that so the overlay covers the true viewport.
     */
    portalToBody?: boolean;
    /**
     * How much chrome the dialog draws around itself.
     *
     * - `'overlay'` (default): the historical standalone shape — a
     *   `position: fixed` layer covering the viewport, its own scrim, and its
     *   own entrance animation. Use when the confirmation is opened from a
     *   plain page control with nothing else on top.
     * - `'inline'`: the PANEL ALONE — no fixed layer, no scrim, no entrance
     *   animation. Use when a host `<Modal>` is already supplying the
     *   backdrop, the viewport centering and the open/close transition, i.e.
     *   when the confirmation IS the modal's entire content. Rendering the
     *   `'overlay'` shape there would double the scrim and nest a
     *   `position: fixed` box inside the modal panel — whose `transform`
     *   during the open/close transition becomes its containing block, so the
     *   dialog collapses to the panel's (empty) box.
     *
     * Identical in both framings: the `role="alertdialog"` semantics, the
     * title/message aria wiring, the focus trap, Escape-cancels, and
     * focus restore. `portalToBody` is meaningless under `'inline'` (the
     * point of inline is to stay inside the host modal) and is ignored.
     */
    frame?: 'overlay' | 'inline';
    /**
     * Visual weight of the confirm action.
     *
     * - `'neutral'` (default): the historical amber treatment — a `check-lg`
     *   confirm button in `--status-warning`. Right for "are you sure you want
     *   to close / discard / leave".
     * - `'danger'`: a `trash` confirm button in the persistent `--status-bad`
     *   family. Right for destructive, irreversible operations (delete an
     *   entity, wipe a database, replace data on import) — the icon states
     *   WHAT will happen and the colour states that it cannot be undone.
     *
     * Only the confirm control changes. Cancel keeps its own styling (it is
     * the safe action and the initial focus target in both tones), and every
     * a11y wire — `role="alertdialog"`, `aria-labelledby`/`aria-describedby`,
     * the focus trap, Escape-cancels — is identical.
     */
    tone?: 'neutral' | 'danger';
    /**
     * Override the confirm button's icon (a Bootstrap-icon name). Defaults to
     * the tone's icon — `check-lg` for `'neutral'`, `trash` for `'danger'`.
     * Use it when the action is irreversible (so it wants the `'danger'`
     * colour) but is NOT a deletion, e.g. archiving a record: the trash can
     * would misdescribe what confirming does. Colour still follows `tone`.
     */
    confirmIcon?: string;
    /**
     * Optional extra content rendered between the message and the action
     * buttons — e.g. an "also do X" checkbox or an optional reason
     * field that modifies what confirming means. Omitted by default, so every
     * existing consumer is unchanged. Keep it light: a confirm dialog with a
     * whole form inside wants a real Modal instead.
     */
    children?: React.ReactNode;
}

/**
 * ConfirmationOverlay - An overlay dialog shown inside a modal to confirm close actions.
 *
 * By default (`frame="overlay"`) it renders as a fixed-positioned overlay with
 * its own backdrop, presenting the user with a confirmation dialog before the
 * modal closes. Pass `frame="inline"` when a host `<Modal>` already supplies
 * the backdrop, centering and open/close transition and the confirmation is
 * the modal's entire content — then only the panel is drawn.
 *
 * Keyboard / assistive-tech behaviour (applies in BOTH render modes — in place
 * and `portalToBody`):
 * - focus moves to the **Cancel** button when the dialog opens (the safer of
 *   the two actions, since this gate fronts destructive operations);
 * - Tab / Shift+Tab cycle within the dialog and cannot reach the page behind;
 * - Escape cancels;
 * - focus returns to the element that opened the dialog on unmount.
 *
 * Calling `onCancel` more than once is harmless — the handler is invoked once
 * per Escape press, and consumers that also run their own Escape listener will
 * simply see an idempotent second call.
 *
 * @example
 * ```tsx
 * {showConfirmation && (
 *     <ConfirmationOverlay
 *         onConfirm={handleConfirm}
 *         onCancel={handleCancel}
 *         translationMap={{
 *             confirmTitle: 'Discard changes?',
 *         }}
 *     />
 * )}
 * ```
 */
export default function ConfirmationOverlay({
    onConfirm,
    onCancel,
    translationMap = {},
    portalToBody = false,
    frame = 'overlay',
    tone = 'neutral',
    confirmIcon,
    children,
}: ConfirmationOverlayProps) {
    const t = translationMapHelper(translationMap, confirmCloseDefaultTranslationMap);
    const uniqueId = useId();
    const titleId = `${uniqueId}-confirmation-title`;
    const messageId = `${uniqueId}-confirmation-message`;

    const dialogRef = useRef<HTMLDivElement | null>(null);

    // Latest-value ref for `onCancel`: the key listener below is installed once
    // for the dialog's lifetime, so it must not close over the first render's
    // handler (consumers routinely pass a fresh arrow function every render).
    const onCancelRef = useRef(onCancel);
    useEffect(() => {
        onCancelRef.current = onCancel;
    });

    /** Focusable controls inside the dialog, in document order. */
    const getFocusable = useCallback((): HTMLElement[] => {
        const dialog = dialogRef.current;
        if (!dialog) return [];
        return Array.from(
            dialog.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
        ).filter((el) => el.getAttribute('aria-hidden') !== 'true');
    }, []);

    // ── Focus management ───────────────────────────────────────────────────
    // The dialog announces itself as `role="alertdialog"` + `aria-modal="true"`
    // and its backdrop covers the viewport, so mouse users are already gated.
    // Without the effects below, keyboard and screen-reader users were not:
    // focus never entered the dialog, so every control behind it stayed in the
    // tab order and Enter/Space-activatable — a user could tab straight past
    // the gate and fire the destructive action it exists to guard.

    // Move focus in on open, and hand it back on unmount.
    useEffect(() => {
        const dialog = dialogRef.current;
        // Whatever opened the dialog (the delete/confirm trigger) currently
        // holds focus; remember it so the user is returned to their place.
        const previouslyFocused = document.activeElement as HTMLElement | null;

        // INITIAL FOCUS TARGET: the Cancel button — deliberately the SAFER of
        // the two actions. This overlay gates destructive, often irreversible
        // operations (deletions, overwriting imports, settings changes).
        // Whatever holds focus when the
        // dialog opens is one Enter/Space away from firing, so a stray keypress
        // must dismiss the gate — never execute the thing being guarded.
        // Fallback chain: Cancel → first focusable (covers a `children` slot
        // that renders its own controls, or a test double that drops unknown
        // props) → the dialog element itself, which carries `role="alertdialog"`
        // and the aria-labelledby/describedby pair, so assistive tech still
        // announces the title and message even in the degenerate case.
        const cancelButton = dialog?.querySelector<HTMLElement>(
            `[${ACTION_MARKER}="cancel"]`,
        );
        const initialTarget = cancelButton ?? getFocusable()[0] ?? dialog;
        initialTarget?.focus();

        return () => {
            const active = document.activeElement as HTMLElement | null;
            // Only hand focus back if nothing else has claimed it. Tearing down
            // the dialog drops focus to <body>, so body/null is the signal that
            // focus is genuinely ownerless; if the confirm handler deliberately
            // moved focus elsewhere (e.g. onto a replacement view), leave it be
            // rather than yanking the user backwards.
            const focusIsOwnerless =
                active === null ||
                active === document.body ||
                (dialog !== null && dialog.contains(active));
            if (!focusIsOwnerless) return;

            if (
                previouslyFocused &&
                previouslyFocused !== document.body &&
                previouslyFocused.isConnected &&
                typeof previouslyFocused.focus === 'function'
            ) {
                previouslyFocused.focus();
            }
        };
    }, [getFocusable]);

    // Escape cancels; Tab / Shift+Tab cycle within the dialog.
    useEffect(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key !== 'Escape' && event.key !== 'Tab') return;
            const dialog = dialogRef.current;
            if (!dialog) return;

            // Stacking guard: if more than one confirmation is mounted, only the
            // last one in document order (the most recently opened, i.e. the one
            // actually on top) reacts — so a single Escape doesn't collapse the
            // whole stack.
            const overlays = document.querySelectorAll(`[${OVERLAY_MARKER}]`);
            if (overlays.length > 1 && overlays[overlays.length - 1] !== dialog) {
                return;
            }

            if (event.key === 'Escape') {
                // A modal alertdialog with no Escape route is a keyboard trap —
                // it covers the viewport, so there is nothing else to click.
                // Claim the event so an ANCESTOR dialog (this overlay is usually
                // rendered inside the Headless UI <Modal>, which closes on
                // Escape) doesn't also act on the same keypress and tear down
                // the whole modal behind the confirmation.
                event.preventDefault();
                event.stopPropagation();
                onCancelRef.current();
                return;
            }

            // Tab is handled exhaustively rather than only at the two edges:
            // cycling is then fully deterministic (no reliance on the host's
            // native tab order) and the trap holds even if focus has already
            // escaped the dialog.
            const focusable = getFocusable();
            event.preventDefault();
            event.stopPropagation();

            if (focusable.length === 0) {
                // Nothing to land on — park focus on the dialog itself rather
                // than letting it fall through to the page behind.
                dialog.focus();
                return;
            }

            const active = document.activeElement as HTMLElement | null;
            const currentIndex =
                active !== null && dialog.contains(active)
                    ? focusable.indexOf(active)
                    : -1;

            if (currentIndex === -1) {
                // Focus was outside the dialog (or on the dialog element itself)
                // — pull it back to the appropriate end of the cycle.
                (event.shiftKey
                    ? focusable[focusable.length - 1]
                    : focusable[0]
                ).focus();
                return;
            }

            const delta = event.shiftKey ? -1 : 1;
            const nextIndex =
                (currentIndex + delta + focusable.length) % focusable.length;
            focusable[nextIndex].focus();
        };

        // CAPTURE phase on `document`, not a React `onKeyDown` on the overlay:
        // this sees the key wherever focus currently is — including after an
        // ancestor focus-trap has pulled focus out of a `portalToBody` overlay,
        // where a handler bound to the overlay subtree would never fire — and it
        // lets this dialog claim Escape before any ancestor handler downstream
        // in the propagation path sees it. Runs client-side only (effects never
        // execute during SSR), so no `typeof document` guard is needed here.
        document.addEventListener('keydown', handleKeyDown, true);
        return () => document.removeEventListener('keydown', handleKeyDown, true);
    }, [getFocusable]);

    // Prevent clicks on the overlay from propagating to the modal backdrop
    const handleOverlayClick = (e: React.MouseEvent) => {
        e.stopPropagation();
    };

    const isDanger = tone === 'danger';

    // The dialog's actual content — identical in both framings. Only the
    // chrome around it differs (see the `frame` prop), so it is built once.
    const panelContent = (
        <>
            <h3 id={titleId} className={styles.confirmationTitle}>
                {t('confirmTitle')}
            </h3>
            <p id={messageId} className={styles.confirmationMessage}>
                {t('confirmMessage')}
            </p>
            {children != null && (
                <div className={styles.confirmationExtra}>{children}</div>
            )}
            <div className={classNames(styles.buttonContainer, flex.flexRow, flex.flexGapS)}>
                <IconButton
                    iconName="x-lg"
                    iconColor="var(--status-error)"
                    onClick={onCancel}
                    themeType="basic"
                    className={styles.cancelButton}
                    // Located by the initial-focus effect. An attribute
                    // rather than a ref because IconButton → Button is not
                    // forwardRef-wrapped (React 18: `ref` is not a prop on
                    // function components), and it survives the `children`
                    // slot changing DOM order.
                    {...{ [ACTION_MARKER]: 'cancel' }}
                >
                    {t('cancelButton')}
                </IconButton>
                <IconButton
                    iconName={confirmIcon ?? (isDanger ? 'trash' : 'check-lg')}
                    iconColor={isDanger ? 'var(--status-bad)' : 'var(--status-warning)'}
                    onClick={onConfirm}
                    themeType="basic"
                    className={classNames(styles.confirmButton, {
                        [styles.confirmDanger]: isDanger,
                    })}
                    {...{ [ACTION_MARKER]: 'confirm' }}
                >
                    {t('confirmButton')}
                </IconButton>
            </div>
        </>
    );

    // ── `inline` framing ───────────────────────────────────────────────────
    // The panel IS the dialog root: it carries the ref the focus trap and the
    // Escape stacking guard resolve against, the alertdialog semantics and the
    // overlay marker, exactly as the fixed layer does below. No scrim and no
    // fixed layer, because the host <Modal> already draws both — and no
    // portal, because staying inside the host modal is the entire point.
    if (frame === 'inline') {
        return (
            <div
                ref={dialogRef}
                className={classNames(
                    styles.confirmationPanel,
                    styles.confirmationPanelInline,
                    flex.flexColumn,
                    flex.flexGapM,
                )}
                onClick={handleOverlayClick}
                role="alertdialog"
                aria-modal="true"
                aria-labelledby={titleId}
                aria-describedby={messageId}
                tabIndex={-1}
                {...{ [OVERLAY_MARKER]: '' }}
            >
                {panelContent}
            </div>
        );
    }

    // ── `overlay` framing (default) ────────────────────────────────────────
    const overlay = (
        <div
            ref={dialogRef}
            className={styles.confirmationOverlay}
            onClick={handleOverlayClick}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby={titleId}
            aria-describedby={messageId}
            // Programmatic-only focus target: the fallback landing spot when the
            // dialog has no focusable controls. `-1` keeps it out of the tab
            // cycle (and out of FOCUSABLE_SELECTOR).
            tabIndex={-1}
            {...{ [OVERLAY_MARKER]: '' }}
        >
            <div className={styles.confirmationBackdrop} onClick={onCancel} />
            <div className={classNames(styles.confirmationPanel, flex.flexColumn, flex.flexGapM)}>
                {panelContent}
            </div>
        </div>
    );

    // Portal to <body> on request (SSR-guarded). Default renders in place, so
    // every existing consumer is unchanged.
    return portalToBody && typeof document !== "undefined"
        ? createPortal(overlay, document.body)
        : overlay;
}

