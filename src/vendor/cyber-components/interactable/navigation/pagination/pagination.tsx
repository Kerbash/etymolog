"use client";

/**
 * @fileoverview Pagination — a standalone, controlled page navigator.
 *
 * The canonical "‹‹ ‹  Page X of Y  › ››" control: first / previous / next /
 * last buttons around a page indicator. The indicator is either a static
 * "Page X of Y" status (default) or, with `editablePage`, a type-a-number input
 * that clamps to range — the same affordance the DataGallery pager has always
 * had (which now delegates here).
 *
 * Purely presentational + fully controlled: the parent owns `currentPage` and
 * reacts to `onPageChange`. The component renders nothing when there's a single
 * page (`totalPages <= 1`), so callers can mount it unconditionally.
 *
 * Follows the library conventions: `defaultTranslationMap` + `translationMap`
 * (via `translationMapHelper`), Parts API merged with `mergeProps`, semantic
 * CSS tokens only, and real `<button>`/`<nav>` ARIA.
 */

import {
    useCallback,
    useEffect,
    useRef,
    useState,
    type ChangeEvent,
    type KeyboardEvent,
    type ReactElement,
    type ReactNode,
} from "react";
import classNames from "classnames";
import { mergeProps } from "@vendor/utils-func/graphic";
import translationMapHelper from "@vendor/utils-func/localization/function/translationWithDefaultHelper";

import SvgIcon from "../../../graphics/decor/svgIcon/svgIcon";

import styles from "./pagination.module.scss";

// ============================================================================
// TRANSLATION MAP
// ============================================================================

export const defaultPaginationTranslationMap = {
    /** Accessible name of the pagination `<nav>`. */
    paginationLabel: "Pagination",
    /** First-page button (aria-label + title). */
    firstPage: "First page",
    /** Previous-page button. */
    previousPage: "Previous page",
    /** Next-page button. */
    nextPage: "Next page",
    /** Last-page button. */
    lastPage: "Last page",
    /** Static page indicator. `%{current}` / `%{max}` are interpolated. */
    pageStatus: "Page %{current} of %{max}",
    /** Accessible label of the editable page input (`editablePage` mode). */
    currentPage: "Current page",
    /** Suffix beside the editable input. `%{max}` is interpolated. */
    ofMax: "of %{max}",
} as const;

// Widen the `as const` literal values to plain `string` so consumers can pass
// runtime translator output (`t('foo')`) without a cast — follows the
// library's translationMap convention.
export type PaginationTranslationMap = Partial<
    Record<keyof typeof defaultPaginationTranslationMap, string>
>;

// ============================================================================
// PARTS
// ============================================================================

/** Permissive prop bag for one visual part — merged via `mergeProps`. */
type PartProps = Record<string, unknown>;

export interface PaginationParts {
    /** The outer `<nav>`. */
    root?: PartProps;
    /** Every navigation `<button>` (first / prev / next / last). */
    button?: PartProps;
    /** The static "Page X of Y" `<span>` (default indicator). */
    status?: PartProps;
    /** The editable page `<input>` (`editablePage` mode). */
    input?: PartProps;
}

// ============================================================================
// COMPONENT PROPS
// ============================================================================

export interface PaginationProps {
    /** Current page, 1-based (controlled). */
    currentPage: number;
    /** Total number of pages. The component renders `null` when `<= 1`. */
    totalPages: number;
    /** Fired with the requested page (already clamped to `[1, totalPages]`). */
    onPageChange: (page: number) => void;

    /** Disable every control (e.g. while the next page loads). */
    disabled?: boolean;
    /** Show the first / last jump buttons (default `true`). */
    showFirstLast?: boolean;
    /**
     * Render the page indicator as an editable input ("[ X ] of Y") instead of
     * the static "Page X of Y" status. Matches the legacy DataGallery pager.
     * Default `false`.
     */
    editablePage?: boolean;
    /**
     * Mark the static "Page X of Y" status as an `aria-live` region so page
     * changes are announced (default `true`). Set `false` when the host already
     * owns a live region that announces the page (e.g. a combined
     * sort+page announcer, or a page-level results-status region) — avoids a
     * double announcement.
     */
    statusLive?: boolean;

    /** Shorthand for `parts.root.className`. */
    className?: string;
    parts?: PaginationParts;
    translationMap?: PaginationTranslationMap;
}

// ============================================================================
// COMPONENT
// ============================================================================

export default function Pagination({
    currentPage,
    totalPages,
    onPageChange,
    disabled = false,
    showFirstLast = true,
    editablePage = false,
    statusLive = true,
    className,
    parts,
    translationMap,
}: PaginationProps): ReactElement | null {
    const t = translationMapHelper(translationMap ?? {}, defaultPaginationTranslationMap);

    const navRef = useRef<HTMLElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    // Records which directional button the user just activated, so that — if the
    // resulting page change disables that button (a boundary was reached) — we can
    // restore focus instead of letting the browser drop it to <body>. Null when a
    // page change was NOT button-initiated (parent/programmatic), so we never
    // steal focus then.
    const focusIntentRef = useRef<"first" | "prev" | "next" | "last" | null>(null);

    // Local buffer for the editable input so the user can type freely without
    // navigating on every keystroke. Re-synced when the page changes externally
    // OR when totalPages shrinks below the buffered value — but never while the
    // field is focused (that would yank the value out from under the typist).
    const [inputValue, setInputValue] = useState(String(currentPage));
    useEffect(() => {
        if (inputRef.current && document.activeElement === inputRef.current) return;
        const safeMax = Math.max(1, totalPages);
        setInputValue(String(Math.min(Math.max(1, currentPage), safeMax)));
    }, [currentPage, totalPages]);

    // Focus restoration: after a button-initiated page change, if the button that
    // was clicked is now disabled (boundary), move focus to the same control when
    // it re-enables, else to the nearest still-enabled control. Keyed on the
    // boundary inputs so it re-runs when a transient `disabled` (e.g. a loading
    // host) clears. Does nothing unless a button set the intent.
    useEffect(() => {
        const intent = focusIntentRef.current;
        const root = navRef.current;
        if (!intent || !root) return;
        const active = document.activeElement;
        // Focus already on an enabled control in the pager → nothing to restore.
        if (active instanceof HTMLButtonElement && root.contains(active) && !active.disabled) {
            focusIntentRef.current = null;
            return;
        }
        const want = root.querySelector<HTMLButtonElement>(`[data-page-nav="${intent}"]`);
        if (want && !want.disabled) {
            focusIntentRef.current = null;
            want.focus();
            return;
        }
        const enabled = Array.from(
            root.querySelectorAll<HTMLButtonElement>("button"),
        ).filter((b) => !b.disabled);
        if (enabled.length === 0) return; // all still disabled (e.g. loading) — wait for re-enable
        focusIntentRef.current = null;
        // Clicked the end side (next/last) → nearest enabled is the rightmost;
        // clicked the start side (first/prev) → the leftmost.
        const target = intent === "next" || intent === "last" ? enabled[enabled.length - 1] : enabled[0];
        target.focus();
    }, [currentPage, disabled, totalPages]);

    const goToPage = useCallback(
        (page: number) => {
            const clamped = Math.min(Math.max(1, Math.floor(page)), Math.max(1, totalPages));
            // Don't fire a no-op (avoids redundant fetches/history entries).
            if (clamped !== currentPage) onPageChange(clamped);
        },
        [currentPage, totalPages, onPageChange],
    );

    const submitInput = useCallback(() => {
        const num = parseInt(inputValue, 10);
        if (Number.isNaN(num)) {
            // Non-numeric → snap the buffer back to the real page.
            setInputValue(String(currentPage));
            return;
        }
        const clamped = Math.min(Math.max(1, num), Math.max(1, totalPages));
        setInputValue(String(clamped));
        if (clamped !== currentPage) onPageChange(clamped);
    }, [inputValue, currentPage, totalPages, onPageChange]);

    const handleKeyDown = useCallback(
        (e: KeyboardEvent<HTMLInputElement>) => {
            if (e.key === "Enter") {
                submitInput();
                (e.target as HTMLInputElement).blur();
            }
        },
        [submitInput],
    );

    // Single page (or none) → no chrome. Mount-unconditionally friendly.
    if (totalPages <= 1) return null;

    const atFirst = disabled || currentPage <= 1;
    const atLast = disabled || currentPage >= totalPages;

    const navButton = (
        kind: "first" | "prev" | "next" | "last",
        iconName: string,
        onClick: () => void,
        isDisabled: boolean,
        label: string,
    ): ReactNode => (
        <button
            {...mergeProps(
                {
                    type: "button",
                    "data-page-nav": kind,
                    className: styles.button,
                    onClick: () => {
                        // Mark intent BEFORE the (possibly async) page change so the
                        // focus-restore effect can recover focus if this button
                        // disables itself at the boundary.
                        focusIntentRef.current = kind;
                        onClick();
                    },
                    disabled: isDisabled,
                    "aria-label": label,
                    title: label,
                },
                parts?.button,
            )}
        >
            <SvgIcon iconName={iconName} size="1rem" />
        </button>
    );

    const rootProps = mergeProps(
        {
            className: classNames(styles.pagination, className),
            "aria-label": t("paginationLabel"),
        },
        parts?.root,
    );

    return (
        <nav ref={navRef} {...(rootProps as Record<string, unknown>)}>
            {showFirstLast &&
                navButton("first", "chevron-bar-left", () => goToPage(1), atFirst, t("firstPage"))}
            {navButton("prev", "chevron-left", () => goToPage(currentPage - 1), atFirst, t("previousPage"))}

            {editablePage ? (
                <span className={styles.inputWrapper}>
                    <input
                        ref={inputRef}
                        {...mergeProps(
                            {
                                type: "text",
                                inputMode: "numeric",
                                className: styles.input,
                                value: inputValue,
                                disabled,
                                "aria-label": t("currentPage"),
                                onChange: (e: ChangeEvent<HTMLInputElement>) =>
                                    setInputValue(e.target.value),
                                onBlur: submitInput,
                                onKeyDown: handleKeyDown,
                            },
                            parts?.input,
                        )}
                    />
                    <span>{t("ofMax", { max: totalPages })}</span>
                </span>
            ) : (
                <span
                    {...mergeProps(
                        {
                            className: styles.status,
                            ...(statusLive ? { "aria-live": "polite" as const } : {}),
                        },
                        parts?.status,
                    )}
                >
                    {t("pageStatus", { current: currentPage, max: totalPages })}
                </span>
            )}

            {navButton("next", "chevron-right", () => goToPage(currentPage + 1), atLast, t("nextPage"))}
            {showFirstLast &&
                navButton("last", "chevron-bar-right", () => goToPage(totalPages), atLast, t("lastPage"))}
        </nav>
    );
}
