"use client";

import { useState, useCallback, useRef, useEffect } from 'react';

/**
 * Hook return type for useConfirmationDialog
 */
export interface UseConfirmationDialogReturn {
    /** Whether the confirmation dialog is currently visible */
    isVisible: boolean;
    /**
     * Shows the confirmation dialog and returns a promise that resolves to:
     * - true if user confirms
     * - false if user cancels, if the host unmounts while the dialog is open,
     *   or if a later `confirm()` supersedes this one (only one dialog can be
     *   on screen, so the newest call owns the answer — see the implementation
     *   note). A pending promise is never left unresolved.
     */
    confirm: () => Promise<boolean>;
    /** Called when user confirms the action */
    onConfirm: () => void;
    /** Called when user cancels the action */
    onCancel: () => void;
}

/**
 * Hook for managing a confirmation dialog with promise-based resolution.
 *
 * This hook provides a clean way to show a confirmation dialog and await
 * the user's response. When `confirm()` is called, it shows the dialog
 * and returns a promise that resolves to true (confirmed) or false (cancelled).
 *
 * @example
 * ```tsx
 * function MyComponent() {
 *     const { isVisible, confirm, onConfirm, onCancel } = useConfirmationDialog();
 *
 *     const handleDelete = async () => {
 *         const confirmed = await confirm();
 *         if (confirmed) {
 *             deleteItem();
 *         }
 *     };
 *
 *     return (
 *         <>
 *             <button onClick={handleDelete}>Delete</button>
 *             {isVisible && (
 *                 <ConfirmationOverlay onConfirm={onConfirm} onCancel={onCancel} />
 *             )}
 *         </>
 *     );
 * }
 * ```
 */
export default function useConfirmationDialog(): UseConfirmationDialogReturn {
    const [isVisible, setIsVisible] = useState(false);

    // Store the resolve function for the current confirmation promise
    const resolveRef = useRef<((value: boolean) => void) | null>(null);

    /**
     * Shows the confirmation dialog and returns a promise.
     * The promise resolves to true when user confirms, false when cancelled.
     *
     * SUPERSEDING SEMANTICS — calling `confirm()` while another confirmation is
     * still pending (two destructive buttons activated in quick succession)
     * resolves the FIRST promise as `false` before arming the second.
     *
     * Rationale: only one dialog can be on screen, and it is the newest call's
     * question that is being displayed — so the newest call must own the user's
     * answer. That leaves the superseded caller needing a value, and `false` is
     * the only safe one: the user never saw, let alone approved, that first
     * question, so its (destructive) action must not proceed. It is reported as
     * a plain cancellation rather than a rejection so callers keep working with
     * the documented `Promise<boolean>` contract and existing
     * `if (!confirmed) return;` guards handle it without a try/catch.
     *
     * What must NOT happen is the previous behaviour: overwriting `resolveRef`
     * dropped the first resolver on the floor, so its `await confirm()` hung
     * forever, the action was silently lost, and the closure leaked.
     */
    const confirm = useCallback((): Promise<boolean> => {
        // Settle the superseded caller first. Clear the ref BEFORE resolving so
        // a re-entrant `confirm()` from the resolution path can't clobber the
        // resolver we are about to install below.
        const superseded = resolveRef.current;
        if (superseded) {
            resolveRef.current = null;
            superseded(false);
        }
        return new Promise<boolean>((resolve) => {
            resolveRef.current = resolve;
            setIsVisible(true);
        });
    }, []);

    /**
     * Called when user confirms - resolves the promise with true.
     */
    const onConfirm = useCallback(() => {
        setIsVisible(false);
        if (resolveRef.current) {
            resolveRef.current(true);
            resolveRef.current = null;
        }
    }, []);

    /**
     * Called when user cancels - resolves the promise with false.
     */
    const onCancel = useCallback(() => {
        setIsVisible(false);
        if (resolveRef.current) {
            resolveRef.current(false);
            resolveRef.current = null;
        }
    }, []);

    // Unmount safety: if the host component unmounts while a confirmation is
    // pending (the canonical case being a virtualized list card that scrolls
    // out of the window mid-dialog), resolve the outstanding `confirm()`
    // promise as cancelled rather than leaving the `await confirm()` caller
    // suspended forever (orphaned promise + leaked closure). Cancel is the
    // correct semantic — the dialog is gone, so the action did not proceed.
    useEffect(() => {
        return () => {
            if (resolveRef.current) {
                resolveRef.current(false);
                resolveRef.current = null;
            }
        };
    }, []);

    return {
        isVisible,
        confirm,
        onConfirm,
        onCancel,
    };
}

