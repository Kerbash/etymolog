"use client";

import {Dialog, DialogPanel, DialogBackdrop} from '@headlessui/react';
import {useEffect, useRef, useState, useCallback, createContext, useContext, useMemo} from 'react';
import type {ReactNode} from 'react';
import styles from './modal.module.scss';
import classNames from 'classnames';
import useConfirmationDialog from './useConfirmationDialog';
import ConfirmationOverlay, {confirmCloseDefaultTranslationMap} from './confirmationOverlay';

/**
 * Watchdog timeout (ms) after which a modal that is still closed force-unmounts
 * its entire Dialog subtree. The leave transition is 300ms in
 * modal.module.scss; 2× margin. See the "Close watchdog" note on the component.
 */
const CLOSE_UNMOUNT_TIMEOUT_MS = 600;

// ============================================================================
// Modal Close Context — lets children (e.g. DefaultModal) request a guarded close
// ============================================================================

interface ModalCloseContextType {
    /** Request the modal to close. Goes through the full guarded close path
     *  (allowClose → shouldConfirmClose → preClose → onClose). */
    requestClose: () => void;
}

const ModalCloseContext = createContext<ModalCloseContextType | undefined>(undefined);

/**
 * Hook for child components to request a guarded modal close.
 *
 * When called, the returned `requestClose` function goes through the full close
 * pipeline (allowClose check → built-in confirm overlay → preClose callback → onClose).
 *
 * @example
 * ```tsx
 * function MyModalContent() {
 *     const { requestClose } = useModalClose();
 *     return <button onClick={requestClose}>Close</button>;
 * }
 * ```
 */
export function useModalClose(): ModalCloseContextType {
    const ctx = useContext(ModalCloseContext);
    if (!ctx) {
        console.warn('useModalClose must be used inside a <Modal>. Returning no-op.');
        return { requestClose: () => {} };
    }
    return ctx;
}

// ============================================================================
// Modal Props
// ============================================================================

export interface modalProps {
    /** Controls whether the modal is visible */
    isOpen: boolean;
    /** Function to set the modal's open state */
    setIsOpen: (isOpen: boolean) => void;
    /** Callback function called when the modal close */
    onClose?: () => void;
    /** Callback function called when the modal has finished opening (after transition) */
    onOpen?: () => void;
    /** Whether clicking the background should close the modal. Default is true. */
    allowClose?: boolean;
    /**
     * Pre-close callback that is called before the modal closes.
     * Return true to allow the close, false to prevent it.
     * Can be async (return a Promise<boolean>).
     * Only called when allowClose is true.
     * Runs **after** the built-in confirm-close overlay (if enabled).
     *
     * @example
     * ```tsx
     * preClose={() => true}
     *
     * preClose={async () => {
     *   return await showConfirmDialog();
     * }}
     *
     * preClose={async () => {
     *   if (!formIsDirty) return true;
     *   return await showConfirmDialog();
     * }}
     * ```
     */
    preClose?: () => Promise<boolean> | boolean;
    /**
     * Whether to show a built-in confirmation overlay before closing.
     * - `false` (default): no confirmation, behaves like before.
     * - `true`: always show confirmation.
     * - `() => boolean`: dynamically decide (e.g. check form dirty state).
     *
     * @example
     * ```tsx
     * shouldConfirmClose={true}
     * shouldConfirmClose={() => formIsDirty}
     * ```
     */
    shouldConfirmClose?: boolean | (() => boolean);
    /**
     * Translation overrides for the built-in confirmation overlay.
     * Uses the `translationMap` pattern (built-in English defaults, overridable per key).
     *
     * Keys: `confirmTitle`, `confirmMessage`, `confirmButton`, `cancelButton`
     *
     * @example
     * ```tsx
     * confirmCloseTranslationMap={{
     *   confirmTitle: 'Discard changes?',
     *   confirmMessage: 'Your progress will not be saved.',
     * }}
     * ```
     */
    confirmCloseTranslationMap?: Partial<typeof confirmCloseDefaultTranslationMap>;
    /** Additional CSS classes for the modal panel */
    className?: string;
    /** The content to render inside the modal */
    children: ReactNode;
}

// ============================================================================
// Modal Component
// ============================================================================

/**
 * Modal component that displays content in an overlay dialog.
 *
 * Uses Headless UI's Dialog component for accessibility and behavior.
 * Supports a built-in confirm-close overlay via `shouldConfirmClose` and
 * `confirmCloseTranslationMap` — no wrapper component needed.
 *
 * Child components can call `useModalClose()` to trigger a guarded close
 * that goes through the full pipeline (allowClose → confirm → preClose → onClose).
 *
 * ## Close watchdog (lifecycle safety)
 *
 * Headless UI plays a leave transition on close and only unmounts the Dialog
 * subtree once that transition's `transitionend` fires. A consumer that keeps
 * the Modal permanently mounted and gates only its children on the same state
 * (`<Modal isOpen={x}>{x && <Form/>}</Modal>`) empties the panel in the very
 * commit that flips `open` to false — the content-less panel then never emits a
 * `transitionend`, so the leave never resolves and the whole subtree stays
 * mounted with `data-headlessui-state="open"`: an invisible, full-viewport,
 * `pointer-events:auto` overlay that swallows every real pointer click while the
 * page looks idle (synthetic `.click()` still lands, so tests miss it).
 *
 * To make the Modal safe regardless of how a consumer gates its children, a
 * watchdog force-unmounts the subtree when `isOpen` has been false for longer
 * than {@link CLOSE_UNMOUNT_TIMEOUT_MS}. Rendering `null` is exactly Headless
 * UI's own steady state after a *completed* leave, so a well-behaved consumer
 * (children gated with the Modal, or the Modal itself gated) sees zero
 * behavioral change; a stranded shell is guaranteed gone ≤600ms after close.
 * `isOpen` flipping back true at any time cancels the timer and renders
 * immediately, so a rapid close→reopen never flickers or loses the dialog.
 *
 * @example
 * ```tsx
 * // Basic modal
 * <Modal isOpen={show} setIsOpen={setShow}>
 *   <div>Hello</div>
 * </Modal>
 *
 * // With built-in confirm close
 * <Modal
 *   isOpen={show}
 *   setIsOpen={setShow}
 *   shouldConfirmClose={() => formIsDirty}
 *   confirmCloseTranslationMap={{
 *     confirmTitle: 'Discard changes?',
 *     confirmMessage: 'Unsaved data will be lost.',
 *   }}
 * >
 *   <form>...</form>
 * </Modal>
 * ```
 */
export default function Modal({
                                  isOpen,
                                  setIsOpen,
                                  onClose,
                                  onOpen,
                                  allowClose = true,
                                  preClose,
                                  shouldConfirmClose = false,
                                  confirmCloseTranslationMap,
                                  className,
                                  children
                              }: modalProps) {
    // Track previous isOpen state to detect transitions
    const prevIsOpenRef = useRef(isOpen);
    // Track if we're in the middle of a close check to prevent multiple triggers
    // Using a ref instead of state to keep handleClose's identity stable across renders,
    // which avoids unnecessary re-creation of the ModalCloseContext value.
    const isClosingRef = useRef(false);

    // Close watchdog (see the "Close watchdog" note on the component). When the
    // modal has been closed long enough that any leave transition must have
    // finished, `forceClosed` renders `null` to guarantee the Dialog subtree is
    // gone even if Headless UI's leave stranded.
    //
    // MUST initialise to `false`, NOT `!isOpen`. `forceClosed` may only ever be
    // driven true by the close-watchdog effect below (i.e. AFTER a real close);
    // it is never a function of `isOpen` at mount. Seeding it from `isOpen`
    // (`() => !isOpen`) is value-identical when open, yet it deterministically
    // perturbs Headless UI's portal-mount timing on the OPEN path: a consumer
    // that renders the modal open and reads the portal SYNCHRONOUSLY — before
    // any passive effect flushes, e.g. `flushSync(root.render(...))` then an
    // immediate `document.body.querySelector` — finds the panel content missing.
    // That regressed a downstream consumer's "render children when isOpen is
    // true" test (it needs a deeper consumer tree + flushSync render to
    // surface; a minimal repro in isolation did not reproduce it).
    // A real browser flushes effects before paint so users never saw it, but
    // the sync-read contract must hold. Leaving it `false` means a modal that
    // MOUNTS closed renders an inert `<Dialog open={false}>` (Headless UI paints
    // nothing) for one watchdog window before going `null` — behaviourally
    // invisible.
    const [forceClosed, setForceClosed] = useState<boolean>(false);
    const unmountTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    // Built-in confirmation dialog hook
    const { isVisible: isConfirmVisible, confirm, onConfirm, onCancel } = useConfirmationDialog();

    useEffect(() => {
        // Only call onOpen when transitioning from closed to open
        if (isOpen && !prevIsOpenRef.current && onOpen) {
            requestAnimationFrame(() => {
                onOpen();
            });
        }
        prevIsOpenRef.current = isOpen;
    }, [isOpen, onOpen]);

    // Close watchdog: arm on close, cancel on open.
    useEffect(() => {
        if (isOpen) {
            // Opening (or reopening within the close window): cancel any pending
            // force-unmount and render the Dialog immediately.
            if (unmountTimerRef.current !== null) {
                clearTimeout(unmountTimerRef.current);
                unmountTimerRef.current = null;
            }
            setForceClosed(false);
        } else {
            // Closing: give Headless UI's leave transition its normal window to
            // resolve, then force-unmount the (possibly stranded) subtree.
            if (unmountTimerRef.current !== null) {
                clearTimeout(unmountTimerRef.current);
            }
            unmountTimerRef.current = setTimeout(() => {
                unmountTimerRef.current = null;
                setForceClosed(true);
            }, CLOSE_UNMOUNT_TIMEOUT_MS);
        }
        return () => {
            if (unmountTimerRef.current !== null) {
                clearTimeout(unmountTimerRef.current);
                unmountTimerRef.current = null;
            }
        };
    }, [isOpen]);

    /**
     * Evaluates whether the built-in confirmation overlay should be shown.
     */
    const requiresConfirmation = useCallback((): boolean => {
        if (typeof shouldConfirmClose === 'function') {
            return shouldConfirmClose();
        }
        return shouldConfirmClose;
    }, [shouldConfirmClose]);

    /**
     * Full close pipeline:
     * 1. Check allowClose
     * 2. Guard against concurrent close attempts
     * 3. If shouldConfirmClose → show overlay, wait for user
     * 4. If preClose → call it, wait for result
     * 5. Finally close
     */
    const handleClose = useCallback(async () => {
        if (!allowClose) return;
        if (isClosingRef.current) return;

        isClosingRef.current = true;

        try {
            // Step 1: Built-in confirmation overlay
            if (requiresConfirmation()) {
                const confirmed = await confirm();
                if (!confirmed) return;
            }

            // Step 2: User-supplied preClose callback
            if (preClose) {
                const allowed = await Promise.resolve(preClose());
                if (!allowed) return;
            }

            // Step 3: Close
            onClose?.();
            setIsOpen(false);
        } finally {
            isClosingRef.current = false;
        }
    }, [allowClose, requiresConfirmation, confirm, preClose, onClose, setIsOpen]);

    // Context value for child components
    const closeCtx = useMemo<ModalCloseContextType>(
        () => ({ requestClose: handleClose }),
        [handleClose]
    );

    // Watchdog force-unmount: only ever `null` while the modal is closed, so no
    // path can strand a closed dialog's click-eating overlay. `isOpen === true`
    // (including while the confirmation overlay is up, which happens with
    // `isOpen` still true) always renders the Dialog, never null.
    if (!isOpen && forceClosed) {
        return null;
    }

    return (
        <ModalCloseContext.Provider value={closeCtx}>
            <Dialog open={isOpen} onClose={handleClose} className={styles.dialog}>
                <DialogBackdrop
                    transition
                    className={styles.backdrop}
                />

                <div className={styles.container}>
                    <DialogPanel
                        transition
                        className={classNames(styles.panel, className)}
                    >
                        {children}

                        {/* Built-in confirmation overlay */}
                        {isConfirmVisible && (
                            <ConfirmationOverlay
                                onConfirm={onConfirm}
                                onCancel={onCancel}
                                translationMap={confirmCloseTranslationMap}
                            />
                        )}
                    </DialogPanel>
                </div>
            </Dialog>
        </ModalCloseContext.Provider>
    );
}