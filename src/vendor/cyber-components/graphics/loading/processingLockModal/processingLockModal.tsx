// LoadingModalContext.tsx
"use client";
import {flex} from "@vendor/utils-styles";
import styles from './processingLockModal.module.scss';

import classNames from "classnames";
import {createContext, useContext, useState, useEffect, useRef, useCallback, useMemo} from 'react';
import type {ReactNode} from 'react';

import {translationMapHelper} from "@vendor/utils-func/localization";
import SvgIcon from "../../decor/svgIcon/svgIcon";
import Modal from '../../../container/modal/modal';
import {AnimatePresence, motion} from "motion/react";
import StillWorkingHint from '../stillWorkingHint';

/**
 * Shape of the context value that will be available to consuming components
 */
interface processingLockModalContextType {
    /** Shows the modal */
    showProcessingLockModal: () => void;
    /** Hides the modal */
    hideProcessingLockModal: () => void;
    /** Set arbitrary content inside the modal */
    setContent: (content: ReactNode, opts?: {
        autoHide?: number | null;
        allowManualDismiss?: boolean;
        /** Fires when the modal is dismissed via any path: backdrop click, clearContent(), or hideProcessingLockModal(). */
        onDismiss?: () => void;
    }) => void;
    /** Clear any custom content and hide the modal */
    clearContent: () => void;
    /** Dynamically update whether the backdrop click / escape key closes the modal after setContent() */
    setAllowManualDismiss: (allow: boolean) => void;
}

/**
 * Context for managing the global loading modal state
 */
const ProcessingLockModalContext = createContext<processingLockModalContextType | undefined>(undefined);

/** Translation key -------------------------------------- */

export const defaultTranslationMap = {
    processing: "Processing...",
    success: "Success",
    failure: "Failure",
    dismiss: "Dismiss",
}

export const translationMapKeys = Object.keys(defaultTranslationMap);

export interface ModalCardTemplateProps {
    closeModal: () => void;
    children: ReactNode;
    /** Whether the user is allowed to close/dismiss. When false, hide close buttons. */
    allowClose?: boolean;
}

interface processingLockModalProviderProps {
    TranslationMaps?: Partial<typeof defaultTranslationMap>;
    children: ReactNode;
    warnBeforeNavigation?: boolean;
    navigationWarningMessage?: string;
    /** Optional card wrapper component for theming the modal content */
    modalCardTemplate?: React.ComponentType<ModalCardTemplateProps>;
}

export function ProcessingLockModalProvider({
                                                TranslationMaps,
                                                children,
                                                warnBeforeNavigation = true,
                                                navigationWarningMessage = "Changes you made may not be saved.",
                                                modalCardTemplate: CardTemplate,
                                            }: processingLockModalProviderProps) {
    const t = translationMapHelper(TranslationMaps, defaultTranslationMap);

    const [isModalOpen, setIsModalOpen] = useState(false);

    // Whether a custom content allows manual dismissal
    const [allowManualDismiss, setAllowManualDismiss] = useState<boolean>(false);

    // Custom content that overrides the default loading view
    const [customContent, setCustomContent] = useState<ReactNode | null>(null);

    // Timer ref for auto-hide behavior
    const autoHideTimerRef = useRef<number | null>(null);

    // onDismiss callback ref — stores the callback for the current content session.
    // Using a ref (not state) because firing it is a side effect, not a rendering concern.
    const onDismissRef = useRef<(() => void) | null>(null);

    useEffect(() => {
        if (!warnBeforeNavigation || !isModalOpen) {
            return;
        }

        const handleBeforeUnload = (e: BeforeUnloadEvent) => {
            e.preventDefault();
            e.returnValue = navigationWarningMessage;
            return navigationWarningMessage;
        };

        window.addEventListener('beforeunload', handleBeforeUnload);
        return () => {
            window.removeEventListener('beforeunload', handleBeforeUnload);
        };
    }, [isModalOpen, warnBeforeNavigation, navigationWarningMessage]);

    useEffect(() => {
        // set page-level cursor to progress while modal is open
        const originalCursor = document.body.style.cursor;
        if (isModalOpen) {
            document.body.style.cursor = 'progress';
        } else {
            document.body.style.cursor = originalCursor || '';
        }
        return () => {
            // restore
            document.body.style.cursor = originalCursor || '';
        };
    }, [isModalOpen]);

    useEffect(() => {
        // cleanup on unmount
        return () => {
            if (autoHideTimerRef.current) {
                window.clearTimeout(autoHideTimerRef.current);
                autoHideTimerRef.current = null;
            }
        }
    }, []);

    // All four context functions are memoized (they only touch refs and
    // stable setState functions). The provider re-renders on every modal
    // state change; without stable identities, every consumer holding these
    // in a hook dependency re-runs its effects on each show/hide. That
    // instability turned a consumer's auth-check effect into an infinite
    // fetch loop (show lock → re-render → new fn identities → effect re-fires
    // → fetch → hide → re-render → …).
    const showModal = useCallback(() => {
        setIsModalOpen(true);
        setAllowManualDismiss(false);
        // when opening in loading state, clear any previous custom content and stale callbacks
        setCustomContent(null);
        onDismissRef.current = null;
        if (autoHideTimerRef.current) {
            window.clearTimeout(autoHideTimerRef.current);
            autoHideTimerRef.current = null;
        }
    }, []);

    const hideModal = useCallback(() => {
        // Fire onDismiss if set — clear ref before calling to prevent re-entrant double-fire
        if (onDismissRef.current) {
            const cb = onDismissRef.current;
            onDismissRef.current = null;
            cb();
        }
        setIsModalOpen(false);
    }, []);

    const clearContent = useCallback(() => {
        // clear timers
        if (autoHideTimerRef.current) {
            window.clearTimeout(autoHideTimerRef.current);
            autoHideTimerRef.current = null;
        }
        // Fire onDismiss if set — clear before calling to prevent double-fire
        if (onDismissRef.current) {
            const cb = onDismissRef.current;
            onDismissRef.current = null;
            cb();
        }
        setCustomContent(null);
        setAllowManualDismiss(false);
        // Use setIsModalOpen directly (not hideModal) to avoid double-firing onDismiss
        setIsModalOpen(false);
    }, []);

    const setContent = useCallback((content: ReactNode, opts?: {
        autoHide?: number | null;
        allowManualDismiss?: boolean;
        onDismiss?: () => void;
    }) => {
        // Clear any existing timer
        if (autoHideTimerRef.current) {
            window.clearTimeout(autoHideTimerRef.current);
            autoHideTimerRef.current = null;
        }

        // Store the onDismiss callback for this content session
        onDismissRef.current = opts?.onDismiss ?? null;

        setCustomContent(content);
        // If opts allowManualDismiss explicitly true, reflect it
        setAllowManualDismiss(!!opts?.allowManualDismiss);

        setIsModalOpen(true);

        // Schedule auto-hide if provided as a number
        if (typeof opts?.autoHide === 'number') {
            autoHideTimerRef.current = window.setTimeout(() => {
                clearContent();
            }, opts!.autoHide);
        }
    }, [clearContent]);

    // Stable context value — consumers must be able to hold this (or its
    // members) in dependency arrays without re-triggering on every render.
    const contextValue = useMemo(() => ({
        showProcessingLockModal: showModal,
        hideProcessingLockModal: hideModal,
        setContent,
        clearContent,
        setAllowManualDismiss,
    }), [showModal, hideModal, setContent, clearContent]);

    /** Render Function  ---------------------------------------------------- */
    const modalContent = (
        <AnimatePresence mode="wait">
            {customContent !== null ? (
                <motion.div
                    key="custom"
                    initial={{opacity: 0, scale: 0.8}}
                    animate={{opacity: 1, scale: 1}}
                    exit={{opacity: 0}}
                    className={classNames(flex.flexCenter, flex.flexRow, flex.flexGapM)}
                >
                    {customContent}
                </motion.div>
            ) : (
                <motion.div
                    key="loading"
                    initial={{opacity: 0}}
                    animate={{opacity: 1}}
                    exit={{opacity: 0}}
                    className={classNames(flex.flexCenter, flex.flexColumn, flex.flexGapS)}
                >
                    <div className={classNames(flex.flexCenter, flex.flexRow, flex.flexGapM)}>
                        <div className={styles.spinner}/>
                        <p className={styles.loadingText}>{t('processing')}</p>
                    </div>
                    {/* A bare `showProcessingLockModal()` (no custom content) is a
                        full-screen spinner with nothing else on it: after 8 s it
                        says so. Custom content owns its own slow signal — the
                        progress content renders this same line off its
                        inactivity watchdog. */}
                    <StillWorkingHint active={isModalOpen} align="center"/>
                </motion.div>
            )}
        </AnimatePresence>
    );

    return (
        <ProcessingLockModalContext.Provider
            value={contextValue}
        >
            {children}
            <Modal
                isOpen={isModalOpen}
                setIsOpen={setIsModalOpen}
                onClose={hideModal}
                allowClose={allowManualDismiss}
            >
                {CardTemplate
                    ? <CardTemplate closeModal={hideModal} allowClose={allowManualDismiss}>{modalContent}</CardTemplate>
                    : modalContent
                }
            </Modal>
        </ProcessingLockModalContext.Provider>
    );
}

export function ProcessingLockModalSuccessContent({
    message, iconName, className, onDismiss, dismissLabel,
}: {
    message?: string;
    iconName?: string;
    className?: string;
    /** When provided, renders a dismiss button that closes the modal and fires this callback. */
    onDismiss?: () => void;
    dismissLabel?: string;
}) {
    const { clearContent } = useProcessingLockModal();
    return (
        <div className={classNames(flex.flexColumn, flex.flexCenter, flex.flexGapM)}>
            <SvgIcon iconName={iconName || 'check'} className={styles.successIcon} size={60}/>
            <p className={className || styles.messageText}>{message || defaultTranslationMap.success}</p>
            {onDismiss !== undefined && (
                <button
                    type="button"
                    className={styles.dismissButton}
                    onClick={() => {
                        clearContent();
                        onDismiss();
                    }}
                >
                    {dismissLabel ?? defaultTranslationMap.dismiss}
                </button>
            )}
        </div>
    );
}

export function ProcessingLockModalFailureContent({
    message, iconName, className, onDismiss, dismissLabel,
}: {
    message?: string;
    iconName?: string;
    className?: string;
    /** Optional callback fired after the modal is dismissed. */
    onDismiss?: () => void;
    dismissLabel?: string;
}) {
    const { clearContent } = useProcessingLockModal();
    return (
        <div className={classNames(flex.flexColumn, flex.flexCenter, flex.flexGapM)}>
            <SvgIcon iconName={iconName || 'x'} className={styles.failureIcon} size={60}/>
            <p className={className || styles.messageText}>{message || defaultTranslationMap.failure}</p>
            <button
                type="button"
                className={styles.dismissButton}
                onClick={() => {
                    clearContent();
                    onDismiss?.();
                }}
            >
                {dismissLabel ?? defaultTranslationMap.dismiss}
            </button>
        </div>
    );
}

export function useProcessingLockModal(): processingLockModalContextType {
    const context = useContext(ProcessingLockModalContext);

    if (context === undefined) {
        // Soft fail rather than throw — callers (notably smart-form's
        // submit pipeline) rely on this hook being available everywhere,
        // and a missing provider should NOT crash a submit that would
        // otherwise succeed without the visual lock. But the no-op
        // result IS surprising — a form's "Submitting…" modal silently
        // never appears, which devs invariably mistake for a broken
        // submit. Warn loudly with a fix hint.
        console.warn(
            '[cyber-components] useProcessingLockModal() called outside a ProcessingLockModalProvider. ' +
            'Returning no-op handlers — modal will NOT render. ' +
            'Add `<ProcessingLockModalProvider>{children}</ProcessingLockModalProvider>` near the root ' +
            'of your app so forms and other consumers can mount the lock modal.'
        );
        // Return no-op functions instead of throwing
        return {
            showProcessingLockModal: () => {},
            hideProcessingLockModal: () => {},
            setContent: () => {},
            clearContent: () => {},
            setAllowManualDismiss: () => {},
        };
    }

    return context;
}
