"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import classNames from "classnames";

import SvgIcon from "../../../graphics/decor/svgIcon/svgIcon";
import { useBannerStackNode } from "../bannerStack/bannerStack";
import { bannerThemeLib, type BannerTheme } from "../floatingBanner/theme";

/**
 * What the enter/exit transition becomes under `prefers-reduced-motion: reduce`.
 *
 * The banner slides and fades through motion/react, i.e. through INLINE STYLES
 * updated on every frame — a global `@media (prefers-reduced-motion)` block that
 * zeroes CSS `transition-duration` cannot touch it, so an app can look like it
 * honours the preference everywhere and still slide this banner in. Duration 0
 * makes the states swap instantly; the banner still appears and disappears, it
 * just does not travel.
 */
const INSTANT_TRANSITION = { duration: 0 } as const;
import styles from "./notificationBanner.module.scss";

/**
 * Default translation strings. Callers can override any subset via the
 * `translationMap` prop.
 */
export const defaultTranslationMap = {
    dismiss: "Dismiss",
} as const;

/**
 * Override map. `Partial<typeof defaultTranslationMap>` would inherit the
 * `as const` LITERAL types, so a runtime-resolved string (`t('dismiss')`) is
 * rejected — the one thing the prop exists for. Widened to `string` per the
 * `TabContainerTranslationMap` precedent in this package.
 */
export type NotificationBannerTranslationMap = Partial<
    Record<keyof typeof defaultTranslationMap, string>
>;

export type NotificationBannerSeverity = "error" | "warning" | "success" | "info";

export interface NotificationBannerAction {
    /** Visible button label. */
    label: string;
    /** Click handler. Can be async — banner does not auto-disable; pass `disabled` when in flight. */
    onClick: () => void | Promise<void>;
    /** Visual variant. Default 'secondary' (outlined). */
    variant?: "primary" | "secondary";
    /** Disable the button (e.g. while a request is in flight). */
    disabled?: boolean;
    /** Extra props for the underlying <button>. Use for `type`, `data-*`, etc. */
    buttonProps?: React.ButtonHTMLAttributes<HTMLButtonElement>;
}

export interface NotificationBannerParts {
    root?: Record<string, unknown>;
    header?: Record<string, unknown>;
    title?: Record<string, unknown>;
    message?: Record<string, unknown>;
    actionRow?: Record<string, unknown>;
    actionButton?: Record<string, unknown>;
    /** Merged AFTER `actionButton` for primary-variant buttons. */
    primaryActionButton?: Record<string, unknown>;
    closeBtn?: Record<string, unknown>;
}

export interface NotificationBannerProps {
    /**
     * Visibility flag — controlled by the caller. The component handles its own
     * enter/exit animation when this flips. Auto-hide can also drive the exit
     * even when the parent leaves this `true`.
     */
    visible: boolean;
    /** Optional bold title shown above the message. */
    title?: string;
    /** Body message. */
    message?: string;
    /** Severity drives the color scheme. Default: 'info'. */
    severity?: NotificationBannerSeverity;
    /** Action buttons, rendered right-aligned. Omit/empty array for none. */
    actions?: NotificationBannerAction[];
    /**
     * Close (X) button callback. Omit to hide the close affordance entirely
     * (e.g. when the banner must be acknowledged via an action).
     */
    onDismiss?: () => void;
    /**
     * Auto-hide the banner after this many ms. Drives the exit animation via
     * an internal hidden flag, so it works even when `onDismiss` is NOT wired
     * up. When `onDismiss` IS provided it fires alongside the auto-hide so
     * parent state stays in sync (typical: parent sets `visible={false}` in
     * the callback). The internal flag resets whenever `visible` flips back
     * to true, so re-showing the banner restarts the timer.
     */
    autoHideMs?: number | null;
    /**
     * When true, pauses the auto-hide timer while the pointer is over the
     * banner; the remaining time resumes on pointer-leave. No-op when
     * `autoHideMs` is unset. Default: false.
     */
    pauseAutoHideOnHover?: boolean;
    /** Distance from the top of the viewport in px. Default: 16. */
    offsetTop?: number;
    /** Theme variant for the motion preset. Default: 'basic'. */
    themeType?: keyof typeof bannerThemeLib;
    /** i18n overrides. */
    translationMap?: NotificationBannerTranslationMap;
    /** Parts API for per-element style overrides. */
    parts?: NotificationBannerParts;
    /** Extra className merged onto the container. */
    className?: string;
}

const SEVERITY_CLASS_MAP: Record<NotificationBannerSeverity, string> = {
    error: styles.severityError,
    warning: styles.severityWarning,
    success: styles.severitySuccess,
    info: styles.severityInfo,
};

/**
 * NotificationBanner — fixed-position notification banner with optional title
 * and a row of action buttons. Sibling to `FloatingBanner` (single-line w/ X
 * only); reach for this one when the user has to *do* something (retry,
 * confirm, accept terms, etc.).
 *
 * Features:
 * - Enter/exit animation via motion/react (controlled by `bannerThemeLib`).
 * - Severity-driven color scheme (error / warning / success / info).
 * - 0 - N action buttons with primary/secondary variants.
 * - Optional close (X). Optional auto-hide (`autoHideMs`) drives the exit
 *   animation on its own — works standalone OR alongside an `onDismiss`
 *   callback that the parent can use to sync its own state.
 * - Optional pause-auto-hide-on-hover for forgiving toast UX.
 * - Parts API for per-element overrides.
 * - Translation map for "Dismiss" aria-label.
 * - Semantic CSS tokens only — no hardcoded colors.
 *
 * Contrast safety: severity is an ACCENT (colored border, 4px left bar, button
 * outline/fill, faint surface tint) layered over a neutral `--surface-raised`
 * body — the title and message stay `--text-primary`, so they read on every
 * theme even when a status hue sits close to the page background (e.g. amber
 * `warning` on a tan theme). The primary button fills with a tint of
 * `--banner-accent` behind the `--text-primary` label, so the dominant action
 * never depends on the (possibly pale) status hue for its own text contrast.
 */
export default function NotificationBanner({
    visible,
    title,
    message,
    severity = "info",
    actions,
    onDismiss,
    autoHideMs = null,
    pauseAutoHideOnHover = false,
    offsetTop = 16,
    themeType = "basic",
    translationMap,
    parts,
    className,
}: NotificationBannerProps) {
    const t = (key: keyof typeof defaultTranslationMap): string =>
        translationMap?.[key] ?? defaultTranslationMap[key];

    const theme: BannerTheme = bannerThemeLib[themeType] ?? bannerThemeLib.basic;
    const prefersReducedMotion = useReducedMotion();

    // When a BannerStack host is mounted above, portal into it and drop the
    // self-positioning (`.floating`): the host owns placement so concurrent
    // banners stack instead of overlapping. No host → standalone fixed banner.
    const stackNode = useBannerStackNode();
    const stacked = !!stackNode;

    // Internal "user already saw it long enough" flag. Toggled by the auto-hide
    // timer so the exit animation fires through AnimatePresence even when the
    // parent isn't listening for onDismiss.
    const [autoHidden, setAutoHidden] = useState(false);

    // Pause/resume state for hover-pause. We track when the current timer
    // started + how much time elapsed before pause so the remaining duration
    // is preserved across multiple hover cycles.
    const [isPaused, setIsPaused] = useState(false);
    const elapsedBeforePauseRef = useRef(0);
    const timerStartedAtRef = useRef<number | null>(null);

    // Reset auto-hide bookkeeping every time the parent flips `visible` back
    // on. Without this, a parent that toggles visibility off→on would never
    // re-show the banner because the autoHidden flag would still be true.
    useEffect(() => {
        if (visible) {
            setAutoHidden(false);
            setIsPaused(false);
            elapsedBeforePauseRef.current = 0;
            timerStartedAtRef.current = null;
        }
    }, [visible]);

    // Latest onDismiss in a ref so the auto-hide effect doesn't re-arm when
    // the parent passes a new inline callback every render.
    const onDismissRef = useRef(onDismiss);
    useEffect(() => { onDismissRef.current = onDismiss; }, [onDismiss]);

    // Auto-hide timer. Re-arms whenever inputs that genuinely change the
    // timing change — but NOT on every parent render (onDismiss is held in a
    // ref).
    useEffect(() => {
        if (!visible || autoHidden || !autoHideMs || isPaused) return;
        const remaining = Math.max(0, autoHideMs - elapsedBeforePauseRef.current);
        timerStartedAtRef.current = Date.now();
        const timer = setTimeout(() => {
            setAutoHidden(true);
            onDismissRef.current?.();
        }, remaining);
        return () => {
            clearTimeout(timer);
            // Snapshot how long this run got before unmount/re-arm, so the
            // next arm uses the correct remaining time on resume.
            if (timerStartedAtRef.current != null) {
                elapsedBeforePauseRef.current += Date.now() - timerStartedAtRef.current;
                timerStartedAtRef.current = null;
            }
        };
    }, [visible, autoHidden, autoHideMs, isPaused]);

    // Errors / warnings → role="alert" (assertive). Success / info → role="status" (polite).
    const ariaRole: "alert" | "status" =
        severity === "error" || severity === "warning" ? "alert" : "status";

    const rootParts = parts?.root ?? {};
    const rootClassName = (rootParts as { className?: string }).className;
    const rootStyle = (rootParts as { style?: React.CSSProperties }).style;

    const hasHeader = !!title || !!onDismiss;
    const effectivelyVisible = visible && !autoHidden;

    const handlePointerEnter = pauseAutoHideOnHover && autoHideMs
        ? () => setIsPaused(true)
        : undefined;
    const handlePointerLeave = pauseAutoHideOnHover && autoHideMs
        ? () => setIsPaused(false)
        : undefined;

    const content = (
        <AnimatePresence>
            {effectivelyVisible && (
                <motion.div
                    {...rootParts}
                    className={classNames(
                        styles.container,
                        // Self-position only when NOT stacked; inside a stack the
                        // host places it.
                        !stacked && styles.floating,
                        SEVERITY_CLASS_MAP[severity],
                        className,
                        rootClassName,
                    )}
                    style={{
                        // Ignored when stacked (host sets the top offset); still
                        // drives the standalone `.floating` position.
                        ["--notification-banner-offset" as string]: `${offsetTop}px`,
                        ...(rootStyle ?? {}),
                    }}
                    role={ariaRole}
                    variants={theme.banner}
                    initial="hidden"
                    animate="visible"
                    exit="hidden"
                    transition={prefersReducedMotion ? INSTANT_TRANSITION : theme.transition}
                    onPointerEnter={handlePointerEnter}
                    onPointerLeave={handlePointerLeave}
                >
                    {hasHeader && (
                        <div className={styles.headerRow} {...(parts?.header ?? {})}>
                            {title && (
                                <strong className={styles.title} {...(parts?.title ?? {})}>
                                    {title}
                                </strong>
                            )}
                            {onDismiss && (
                                <button
                                    type="button"
                                    className={styles.closeBtn}
                                    onClick={onDismiss}
                                    aria-label={t("dismiss")}
                                    {...(parts?.closeBtn ?? {})}
                                >
                                    <SvgIcon iconName="x-lg" size="14px" />
                                </button>
                            )}
                        </div>
                    )}

                    {message && (
                        <span className={styles.message} {...(parts?.message ?? {})}>
                            {message}
                        </span>
                    )}

                    {actions && actions.length > 0 && (
                        <div className={styles.actionRow} {...(parts?.actionRow ?? {})}>
                            {actions.map((action, idx) => {
                                const isPrimary = action.variant === "primary";
                                const baseParts = parts?.actionButton ?? {};
                                const primaryParts = isPrimary
                                    ? parts?.primaryActionButton ?? {}
                                    : {};
                                const baseClassName = (baseParts as { className?: string }).className;
                                const primaryClassName = (primaryParts as { className?: string })
                                    .className;
                                return (
                                    <button
                                        key={`${action.label}-${idx}`}
                                        type="button"
                                        {...(action.buttonProps ?? {})}
                                        {...baseParts}
                                        {...primaryParts}
                                        className={classNames(
                                            styles.actionButton,
                                            isPrimary && styles.actionPrimary,
                                            action.buttonProps?.className,
                                            baseClassName,
                                            primaryClassName,
                                        )}
                                        onClick={action.onClick}
                                        disabled={action.disabled}
                                    >
                                        {action.label}
                                    </button>
                                );
                            })}
                        </div>
                    )}
                </motion.div>
            )}
        </AnimatePresence>
    );

    // Portal into the shared stack when present. AnimatePresence lives inside
    // the portal so the exit animation still plays as the banner leaves.
    return stackNode ? createPortal(content, stackNode) : content;
}

export { NotificationBanner };
