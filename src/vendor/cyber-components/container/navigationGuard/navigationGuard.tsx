"use client";

import styles from './navigationGuard.module.scss';

import React, { useEffect, useState, useCallback, useRef } from 'react';
import classNames from 'classnames';
import { flex } from '@vendor/utils-styles';
import { translationMapHelper } from '@vendor/utils-func/localization';
import { mergeProps } from '@vendor/utils-func/graphic';
import Modal from '../modal/modal';
import IconButton from '../../interactable/buttons/iconButton/iconButton';

export const defaultTranslationMap = {
    title: "Unsaved Changes",
    message: "You have unsaved changes. Are you sure you want to leave?",
    leaveButton: "Leave",
    stayButton: "Stay",
};

export const translationMapKeys = Object.keys(defaultTranslationMap);

/**
 * How long a confirmed "Leave" keeps the guard stood down before it re-arms
 * itself. Long enough to cover the UA's unload of a same-origin document,
 * short enough that a navigation which never happened leaves the user
 * unprotected only briefly. See `isLeavingRef`.
 */
export const LEAVE_REARM_FALLBACK_MS = 2000;

/**
 * How long the module-level sentinel-pop suppression stays armed if the
 * `popstate` it is waiting for never arrives. See `expectingSentinelPop`.
 *
 * Normally the very next `popstate` (caught by any OTHER mounted guard still
 * armed) clears the flag immediately. But a lone guard that disarms with no
 * sibling armed removes its own `popstate` listener BEFORE it pops, so nothing
 * is listening to clear the flag — this timeout is the backstop that does.
 */
export const SENTINEL_POP_SUPPRESS_MS = 1000;

/**
 * Module-level (shared by EVERY guard instance, deliberately NOT a ref): true
 * for the brief window between a disarming guard calling `window.history.back()`
 * to remove its own sentinel and the resulting `popstate` landing.
 *
 * The pop we issue to clean up our own history entry is NOT a user Back press.
 * Without this flag the `popstate` it fires would be seen by:
 *   - any OTHER mounted-and-armed guard on the page → it would open ITS modal, and
 *   - this same guard, had it re-armed in the same tick → it would open its modal,
 * i.e. a phantom "unsaved changes?" dialog from a navigation the user never made.
 * Every guard's `handlePopState` returns early (and clears the flag) while it is
 * set. It must be shared across instances because the guard that sets it is
 * usually not the one that observes the `popstate`.
 */
let expectingSentinelPop = false;
let sentinelPopSuppressTimer: ReturnType<typeof setTimeout> | null = null;

/** Arm the suppression window around a sentinel self-pop. */
function beginExpectSentinelPop() {
    expectingSentinelPop = true;
    if (sentinelPopSuppressTimer) clearTimeout(sentinelPopSuppressTimer);
    sentinelPopSuppressTimer = setTimeout(() => {
        expectingSentinelPop = false;
        sentinelPopSuppressTimer = null;
    }, SENTINEL_POP_SUPPRESS_MS);
}

/** Clear the suppression window (first popstate consumed it, or we are done). */
function endExpectSentinelPop() {
    expectingSentinelPop = false;
    if (sentinelPopSuppressTimer) {
        clearTimeout(sentinelPopSuppressTimer);
        sentinelPopSuppressTimer = null;
    }
}

/**
 * TEST-ONLY. The sentinel-pop suppression is module-level and intentionally
 * outlives any single guard instance (a sibling guard must be able to observe
 * the flag). That means it also outlives a single TEST: a suite that drives a
 * disarm-pop with real timers leaves the flag set until its bounded timeout, and
 * the next test in the same module would then swallow its first popstate. Tests
 * call this in a `beforeEach` to start from a clean slate. It is a no-op in
 * production code paths.
 */
export function resetSentinelPopSuppressionForTests() {
    endExpectSentinelPop();
}

/** Monotonic source of per-instance sentinel ids (see `sentinelIdRef`). */
let navGuardInstanceCounter = 0;

/**
 * The state key our sentinel entry carries so a disarming guard can recognise
 * ITS OWN entry before popping it — and refuse to pop if a `router.replace` /
 * `router.push` has since replaced or covered it.
 */
export const NAV_GUARD_SENTINEL_KEY = '__navGuardSentinel';

export interface ModalCardTemplateProps {
    closeModal: () => void;
    children: React.ReactNode;
}

export interface NavigationGuardProps {
    /** Whether the guard is active (e.g. form has unsaved changes) */
    active: boolean;
    /** Translation overrides for UI strings */
    translationMap?: Partial<typeof defaultTranslationMap>;
    /**
     * Optional modal card wrapper component. Receives `closeModal` and `children`.
     * Use this to provide an app-specific card template (background, border, close button, etc.)
     * since the underlying Modal is headless.
     */
    modalCardTemplate?: React.ComponentType<ModalCardTemplateProps>;
    /**
     * Parts system to customize sub-elements.
     * Keys: modal, title, message, buttonContainer, leaveButton, stayButton
     */
    parts?: {
        modal?: Record<string, any>;
        title?: Record<string, any>;
        message?: Record<string, any>;
        buttonContainer?: Record<string, any>;
        leaveButton?: Record<string, any>;
        stayButton?: Record<string, any>;
        [key: string]: any;
    };
}

export default function NavigationGuard({
    active,
    translationMap: translationMapProp = {},
    modalCardTemplate: CardTemplate,
    parts,
}: NavigationGuardProps) {
    const t = translationMapHelper(translationMapProp, defaultTranslationMap);
    const [showModal, setShowModal] = useState(false);
    const pendingNavigationRef = useRef<(() => void) | null>(null);
    // Prevents duplicate modals from rapid back/forward clicks.
    // Set to true when a popstate handler is already showing a modal.
    const isHandlingPopstateRef = useRef(false);
    /**
     * Whether this guard instance currently holds its back-button sentinel
     * history entry — the single source of truth for "is a sentinel out there
     * that WE pushed and still owe a pop for".
     *
     * LIFECYCLE (fixes the never-removed-sentinel bug): the sentinel is pushed when the guard ARMS and popped when it
     * DISARMS while still mounted (see the arm/disarm effect below). The arm
     * effect's cleanup runs on every `active`/deps change AND on unmount and
     * cannot tell those apart, so the pop canNOT live in cleanup — it lives in
     * the effect body's `!active` branch, which only runs on a real
     * armed→disarmed transition (never on unmount).
     *
     * A form host typically cycles `active` (`isChanged && !isSubmitting`), so a
     * submit disarms the guard at submit START and the pipeline's
     * `finally { setIsSubmitting(false) }` re-arms it. This latch makes arming
     * push EXACTLY ONE entry per armed period and makes disarming pop EXACTLY
     * the one we pushed:
     *   - true  → we hold a sentinel; arming again must not stack another, and
     *             disarming owes a pop.
     *   - false → we hold none; arming pushes a fresh one.
     *
     * THE BUG THIS REPLACES: the sentinel used to be pushed once and NEVER
     * removed. After Save/Cancel cleaned the form the duplicate same-URL entry
     * stayed, so Back "did nothing"; and for a form that `router.replace`s after
     * save, the replace only overwrote the sentinel while the original form
     * entry survived underneath — Back returned to the stale form.
     */
    const hasHistorySentinelRef = useRef(false);
    /**
     * This instance's sentinel marker value, stamped into the pushed history
     * state under {@link NAV_GUARD_SENTINEL_KEY}. Per-instance so a disarming
     * guard pops ONLY its own entry, and so that if a router navigation has
     * replaced/covered our entry we can detect that (the current state no longer
     * carries OUR id) and decline to pop someone else's entry.
     */
    const sentinelIdRef = useRef<string | null>(null);
    if (sentinelIdRef.current === null) {
        sentinelIdRef.current = `navGuardSentinel-${++navGuardInstanceCounter}`;
    }
    /**
     * True from the instant the user answers "Leave" until the document is
     * actually gone (or the re-arm fallback below decides it never will be).
     *
     * THE BUG THIS FIXES: the guard's own `beforeunload` handler stays attached
     * while the modal is open, because `active` is derived from the form's
     * dirty state and answering "Leave" does not clean the form. So the leave
     * path — `window.location.href = href` — is a cross-document navigation
     * started by a page that is still calling `preventDefault()` in
     * `beforeunload`. The UA is then REQUIRED to run "prompt to unload": the
     * user is asked a second time by a native dialog they never asked for, and
     * any environment that answers that dialog with "stay" (browser automation
     * answers it for you; a confused user clicks Cancel) CANCELS the
     * navigation. Observed symptom: the modal closes, the URL never changes,
     * the edits are still dirty — the Leave button looks dead.
     *
     * The in-app modal IS the prompt. Once it has been answered the native one
     * must not fire, and the click/popstate traps must not re-swallow the
     * navigation they just released.
     */
    const isLeavingRef = useRef(false);
    /** Handle for the re-arm fallback, so unmount/disarm cannot leak a timer. */
    const leaveFallbackRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const openModal = useCallback((onLeave: () => void) => {
        pendingNavigationRef.current = onLeave;
        setShowModal(true);
    }, []);

    const handleStay = useCallback(() => {
        pendingNavigationRef.current = null;
        isHandlingPopstateRef.current = false;
        setShowModal(false);
    }, []);

    const handleLeave = useCallback(() => {
        setShowModal(false);
        isHandlingPopstateRef.current = false;
        const nav = pendingNavigationRef.current;
        pendingNavigationRef.current = null;
        if (!nav) return;

        // Stand the guard down BEFORE the navigation is issued — see
        // `isLeavingRef`. Everything the guard does is suppressed from here
        // on, so the confirmed navigation runs exactly as an unguarded page's
        // would.
        isLeavingRef.current = true;
        if (leaveFallbackRef.current) clearTimeout(leaveFallbackRef.current);
        /**
         * Re-arm fallback. A confirmed leave normally ends with this document
         * being discarded, and the timer dies with it. If we are STILL here
         * afterwards the navigation did not happen (unreachable target, a
         * download response, a cancelled request) — and leaving the guard
         * permanently stood down would silently strip the protection from a
         * page that still holds unsaved work. Re-arming mid-flight is harmless:
         * `beforeunload` is only consulted once per navigation attempt, before
         * this fires.
         */
        leaveFallbackRef.current = setTimeout(() => {
            leaveFallbackRef.current = null;
            isLeavingRef.current = false;
        }, LEAVE_REARM_FALLBACK_MS);

        nav();
    }, []);

    // Never leak the fallback timer past this guard's lifetime.
    useEffect(() => () => {
        if (leaveFallbackRef.current) clearTimeout(leaveFallbackRef.current);
    }, []);

    /**
     * Push the sentinel history entry the popstate trap intercepts — WITHOUT
     * touching the router.
     *
     * `window.history.state` is passed back in rather than `null`, and that is
     * the whole point of this helper. Next.js's App Router PATCHES
     * `window.history.pushState` and treats any call whose state lacks its
     * `__NA` marker as an EXTERNAL url change
     * (next/dist/client/components/app-router.js):
     *
     *     window.history.pushState = function pushState(data, _unused, url) {
     *         if (data?.__NA || data?._N) return originalPushState(data, _unused, url);
     *         data = copyNextJsInternalHistoryState(data);
     *         if (url) applyUrlFromHistoryPushReplace(url);   // ← dispatches ACTION_RESTORE
     *         return originalPushState(data, _unused, url);
     *     };
     *
     * `applyUrlFromHistoryPushReplace` dispatches `ACTION_RESTORE` with the
     * CURRENT href, and `restoreReducer` answers it by re-anchoring
     * `canonicalUrl` to that href, setting `pushRef.pendingPush = false` and
     * re-spawning requests for it — i.e. it CANCELS a `router.push()` that is
     * still in flight and replays the stale URL. Arming an unsaved-changes
     * guard must never be able to do that: the guard re-arms the moment a
     * submit finishes, and a submit's `postSubmit` navigation is exactly the
     * push that would be cancelled (observed live: the push to the next
     * page was fetched by the server and then thrown away by this dispatch).
     *
     * Re-sending the router's own state (spread in) takes the `data?.__NA`
     * short-circuit, so the entry is added and the router is left alone. Outside
     * Next (`history.state === null`) the spread of `null` is just `{}`.
     *
     * We ALSO stamp this instance's {@link NAV_GUARD_SENTINEL_KEY} marker into
     * the state so the disarm path can recognise the entry as ours and pop it
     * (and only it) — while still spreading the existing state first so the
     * router's `__NA` marker is preserved and the short-circuit above holds.
     */
    const pushHistorySentinel = useCallback(() => {
        const prevState = (window.history.state ?? {}) as Record<string, unknown>;
        window.history.pushState(
            { ...prevState, [NAV_GUARD_SENTINEL_KEY]: sentinelIdRef.current },
            '',
            window.location.href,
        );
    }, []);

    /**
     * Is OUR sentinel still the current history entry? Only then may the disarm
     * path pop it — if a `router.replace`/`router.push` has replaced or covered
     * it, the current state no longer carries our id and we must leave history
     * alone.
     */
    const sentinelIsCurrent = useCallback(() => {
        const state = window.history.state as Record<string, unknown> | null;
        return state?.[NAV_GUARD_SENTINEL_KEY] === sentinelIdRef.current;
    }, []);

    // Resolve translation string outside the effect so the unstable `t`
    // closure doesn't cause event listeners to be torn down and re-attached
    // on every render.
    const messageText = t('message');

    useEffect(() => {
        if (!active) {
            // DISARM WHILE MOUNTED. If we pushed a sentinel during the armed
            // period just ending, remove it now so it does not linger as a dead
            // same-URL duplicate (Back "does nothing") or sit under a
            // post-submit `router.replace` (Back returns to the stale form).
            //
            // Never here on first mount with a clean form (`hasHistorySentinelRef`
            // is false), never during a confirmed leave (`isLeavingRef` — the
            // leave's own `history.back()` is in flight), and never on unmount
            // (unmount runs only the cleanup below, not this body).
            if (hasHistorySentinelRef.current && !isLeavingRef.current) {
                const canPop = sentinelIsCurrent();
                // We no longer owe a pop for this sentinel either way: if it is
                // ours we pop it now; if a router navigation replaced/covered it
                // we abandon it. A later re-arm then pushes a fresh one.
                hasHistorySentinelRef.current = false;
                if (canPop) {
                    // The pop fires a `popstate`; suppress it module-wide so no
                    // sibling guard (or this one, if it re-arms) mistakes it for
                    // a user Back press and opens a modal. Cleared by the first
                    // subsequent popstate, or by the bounded timeout.
                    beginExpectSentinelPop();
                    window.history.back();
                }
            }
            return;
        }

        // Browser tab close / refresh — native dialog (uncontrollable UI).
        // NOT for a navigation the user already confirmed in the modal: the UA
        // would prompt a second time and a "stay" answer there cancels the
        // navigation outright (see `isLeavingRef`).
        const handleBeforeUnload = (e: BeforeUnloadEvent) => {
            if (isLeavingRef.current) return;
            e.preventDefault();
            e.returnValue = messageText;
            return messageText;
        };

        // Intercept same-origin link clicks (SPA navigation)
        const handleLinkClick = (e: MouseEvent) => {
            // A confirmed leave is already under way — re-trapping the clicks
            // it produces would put the user back behind the same modal.
            if (isLeavingRef.current) return;
            const anchor = (e.target as HTMLElement).closest('a');
            if (!anchor || !anchor.href) return;
            if (anchor.origin !== window.location.origin) return;
            if (anchor.pathname === window.location.pathname) return;
            // A link that opens ELSEWHERE unloads nothing: `target="_blank"`
            // (or any named frame) leaves this document, and its unsaved work,
            // exactly where it is. Prompting there is a false alarm — the user
            // asked to look at something in a new tab and got a "you have
            // unsaved changes, leave?" dialog about a page they are not
            // leaving. `_self` is spelled out because it is the one target
            // value that DOES navigate here.
            const target = anchor.target?.trim();
            if (target && target !== '_self') return;
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;

            e.preventDefault();
            e.stopPropagation();

            const href = anchor.href;
            openModal(() => {
                window.location.href = href;
            });
        };

        // Intercept browser back/forward
        // Guard prevents duplicate modal opens from rapid back/forward clicks
        // before the first modal has fully rendered.
        const handlePopState = () => {
            // A sentinel self-pop (some guard disarming removed its own history
            // entry) is not a user Back press — swallow exactly this one popstate
            // and clear the window so the NEXT real Back is honoured.
            if (expectingSentinelPop) {
                endExpectSentinelPop();
                return;
            }
            // The `history.back()` a confirmed leave just issued — let it land.
            if (isLeavingRef.current) return;
            if (isHandlingPopstateRef.current) return;
            isHandlingPopstateRef.current = true;
            // Re-push the sentinel the back-press just consumed, so the user
            // stays on the current page while the modal decides. We still hold
            // one afterwards, so `hasHistorySentinelRef` stays true.
            pushHistorySentinel();
            openModal(() => {
                window.history.back();
            });
        };

        window.addEventListener('beforeunload', handleBeforeUnload);
        document.addEventListener('click', handleLinkClick, true);
        window.addEventListener('popstate', handlePopState);
        // Push the sentinel ONCE per guard instance so we can intercept the
        // back button. Re-arming (see `hasHistorySentinelRef`) must not stack
        // another entry: the cleanup below cannot pop one back off.
        if (!hasHistorySentinelRef.current) {
            hasHistorySentinelRef.current = true;
            pushHistorySentinel();
        }

        return () => {
            window.removeEventListener('beforeunload', handleBeforeUnload);
            document.removeEventListener('click', handleLinkClick, true);
            window.removeEventListener('popstate', handlePopState);
        };
    }, [active, messageText, openModal, pushHistorySentinel, sentinelIsCurrent]);

    // Merge parts with defaults
    const titleProps = mergeProps(
        { className: styles.title },
        parts?.title ?? {},
    );
    const messageProps = mergeProps(
        { className: styles.message },
        parts?.message ?? {},
    );
    const buttonContainerProps = mergeProps(
        { className: classNames(styles.buttonContainer, flex.flexRow, flex.flexGapS) },
        parts?.buttonContainer ?? {},
    );
    const stayButtonProps = mergeProps(
        { className: styles.stayButton },
        parts?.stayButton ?? {},
    );
    const leaveButtonProps = mergeProps(
        { className: styles.leaveButton },
        parts?.leaveButton ?? {},
    );
    const modalProps = mergeProps(
        { className: styles.modalContent },
        parts?.modal ?? {},
    );

    const content = (
        <div {...modalProps}>
            <div className={classNames(flex.flexColumn, flex.flexGapM, flex.flexCenter)}>
                <h3 {...titleProps}>{t('title')}</h3>
                <p {...messageProps}>{t('message')}</p>
                <div {...buttonContainerProps}>
                    <IconButton
                        iconName="x-lg"
                        iconColor="var(--status-error)"
                        onClick={handleStay}
                        themeType="basic"
                        {...stayButtonProps}
                    >
                        {t('stayButton')}
                    </IconButton>
                    <IconButton
                        iconName="box-arrow-right"
                        iconColor="var(--status-warning)"
                        onClick={handleLeave}
                        themeType="basic"
                        {...leaveButtonProps}
                    >
                        {t('leaveButton')}
                    </IconButton>
                </div>
            </div>
        </div>
    );

    return (
        <Modal
            isOpen={showModal}
            setIsOpen={setShowModal}
            onClose={handleStay}
            allowClose={true}
        >
            {CardTemplate
                ? <CardTemplate closeModal={handleStay}>{content}</CardTemplate>
                : content
            }
        </Modal>
    );
}
