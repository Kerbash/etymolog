"use client";

import {useState, useRef, useId, useEffect} from "react";
import {motion, AnimatePresence} from "motion/react";
import styles from "./hoverToolTip.module.scss";
import classNames from "classnames";
import {tooltipThemeLib} from "./theme";
import getThemeHelper from "@vendor/utils-func/graphic/theme/getThemeHelper";
import {
    arrow,
    autoUpdate,
    flip,
    FloatingArrow,
    FloatingPortal,
    shift,
    useFloating,
    useHover,
    useInteractions,
    useFocus,
    useRole,
    useDismiss,
    useClick,
    offset
} from "@floating-ui/react";
import type {Placement} from "@floating-ui/react";
import React from "react";

interface HoverToolTipProps {
    /**
     * Position where the tooltip should appear relative to the trigger element
     * @default 'bottom'
     */
    contentPin?: Placement;
    /**
     * Theme variant for the tooltip styling
     * @default 'nekotech'
     */
    themeType?: keyof typeof tooltipThemeLib;
    /**
     * Delay in seconds before showing tooltip on hover
     * @default 0.5
     */
    hoverCountdown?: number;
    /**
     * Custom styles to apply to the tooltip container
     */
    tooltipStyles?: React.CSSProperties;
    /**
     * The trigger element that will show the tooltip on hover/focus
     */
    children: React.ReactNode;
    /**
     * The content to display inside the tooltip
     */
    content: React.ReactNode;
    /**
     * Whether the tooltip is disabled and should not show
     * @default false
     */
    disabled?: boolean;
    /**
     * Delay in milliseconds before showing tooltip
     */
    showDelay?: number;
    /**
     * Delay in milliseconds before hiding tooltip
     */
    hideDelay?: number;
    /**
     * Whether tooltip should be visible by default
     * @default false
     */
    defaultIsOpen?: boolean;
    /**
     * Controlled open state. When set, the tooltip shows exactly this and
     * hover/focus/dismiss only REPORT through `onOpenChange` — the parent decides.
     * Use it to open the tooltip programmatically (e.g. a timed "this is here"
     * hint on page load). Leave undefined for the normal self-managed tooltip.
     */
    isOpen?: boolean;
    /**
     * Called whenever hover/focus/click/dismiss want the tooltip opened or
     * closed. Fires in both controlled and uncontrolled mode.
     */
    onOpenChange?: (open: boolean) => void;
    /**
     * Optional ARIA label for the trigger element
     */
    ariaLabel?: string;
    /**
     * Whether the tooltip content describes the trigger (true) or labels it (false)
     * @default true - uses aria-describedby
     */
    isDescription?: boolean;
    /**
     * Custom className for the wrapper div
     */
    className?: string;
    /**
     * Custom inline styles for the wrapper div
     */
    style?: React.CSSProperties;
    /**
     * Optional click handler for the trigger wrapper (forwarded to the root div)
     */
    onClick?: React.MouseEventHandler<HTMLDivElement>;
    /**
     * Also toggle the tooltip on click/tap.
     *
     * The default hover+focus interactions are pointer-and-keyboard only:
     * `useHover` never fires on a touch device, and `useFocus` opens on
     * `:focus-visible`, which a tap does not produce. So without this a touch
     * user has NO way to read the tooltip. Opt in when the trigger must be
     * reachable on touch (e.g. a "?" help affordance). `useDismiss` (already
     * wired) closes it again on an outside tap or Escape.
     * @default false
     */
    openOnClick?: boolean;
    /**
     * Tab-index for the wrapper element.
     *
     * By default the wrapper is given `tabIndex=0` UNLESS its child already
     * declares one — so a focusable child (a `<button>`, say) does not produce
     * two tab stops, one of them a role-less div. Pass `false` to force the
     * wrapper out of the tab order entirely when the child is the real control.
     * @default undefined (auto: 0 only when the child sets none)
     */
    triggerTabIndex?: number | false;
}

/**
 * HoverToolTip component that displays a tooltip when hovering over or focusing on a trigger element.
 * Uses floating-ui for smart positioning and renders in a portal to avoid z-index issues.
 *
 * Simple explanation:
 * This component wraps around any element (like a button) and shows a helpful tooltip
 * when you hover your mouse over it or focus on it with your keyboard. The tooltip
 * automatically positions itself so it stays visible on screen.
 */
export default function HoverToolTip({
                                         contentPin = 'bottom',
                                         themeType = 'basic',
                                         hoverCountdown = 0.5,
                                         tooltipStyles = {},
                                         children,
                                         content,
                                         disabled = false,
                                         showDelay,
                                         hideDelay,
                                         defaultIsOpen = false,
                                         isOpen,
                                         onOpenChange,
                                         ariaLabel,
                                         isDescription = true,
                                         openOnClick = false,
                                         triggerTabIndex,
                                         className,
                                         style,
                                         ...props
                                     }: HoverToolTipProps) {
    const [uncontrolledVisible, setUncontrolledVisible] = useState(defaultIsOpen);
    const isControlled = isOpen !== undefined;
    const isVisible = isControlled ? isOpen && !disabled : uncontrolledVisible;
    const setIsVisible = (open: boolean) => {
        if (!isControlled) setUncontrolledVisible(open);
        onOpenChange?.(open);
    };

    // Force-close the tooltip when disabled transitions to true
    useEffect(() => {
        if (disabled) {
            setUncontrolledVisible(false);
        }
    }, [disabled]);

    // Generate unique IDs for accessibility
    const tooltipId = useId();
    const triggerId = useId();

    /** Setting up the float-ui/react library */
    const arrowRef = useRef(null);
    const {refs, floatingStyles, context} = useFloating({
        open: isVisible,
        onOpenChange: setIsVisible,
        placement: contentPin,
        middleware: [offset({mainAxis: 10}), flip(), shift({padding: 16}), arrow({element: arrowRef})],
        whileElementsMounted: autoUpdate,
    });

    // Accessibility and interaction hooks
    const hover = useHover(context, {
        enabled: !disabled,
        restMs: showDelay || (hoverCountdown * 1000),
        delay: {
            open: showDelay || (hoverCountdown * 1000),
            close: hideDelay || 0,
        }
    });

    const focus = useFocus(context, {
        enabled: !disabled,
    });

    const dismiss = useDismiss(context, {
        enabled: !disabled,
    });

    // Touch/tap toggle — opt-in (see `openOnClick`). Off by default so the
    // existing consumers keep their exact pointer+keyboard behaviour.
    const click = useClick(context, {
        enabled: openOnClick && !disabled,
    });

    const role = useRole(context, {
        role: 'tooltip',
    });

    const {getReferenceProps, getFloatingProps} = useInteractions([
        hover,
        focus,
        dismiss,
        click,
        role
    ]);

    /** Setting up the theme animation */
    const theme = getThemeHelper(tooltipThemeLib, themeType, {});

    // if content is a string, wrap it in a span for better semantics
    let tooltipContent = content;
    if (typeof content === 'string') {
        tooltipContent = <span className={classNames(styles.tooltipText)}>{content}</span>;
    }

    // Build accessibility props for the trigger
    const triggerProps = {
        ...getReferenceProps(),
        id: triggerId,
        ...(ariaLabel && {'aria-label': ariaLabel}),
        ...(isVisible && {
            [isDescription ? 'aria-describedby' : 'aria-labelledby']: tooltipId
        }),
        // Keyboard reachability for the wrapper. Explicit `triggerTabIndex`
        // wins: `false` keeps the wrapper OUT of the tab order (the child is
        // the real focusable control — no double tab stop), a number sets it
        // verbatim. With nothing passed, fall back to the legacy heuristic:
        // give the wrapper `tabIndex=0` only when the child declares none.
        // (`=== undefined` rather than a truthiness test, so a child that
        // explicitly sets `tabIndex={0}` is respected instead of double-stopped.)
        ...(triggerTabIndex === false
            ? {}
            : triggerTabIndex !== undefined
              ? {tabIndex: triggerTabIndex}
              : (React.isValidElement(children) &&
                 (children.props as {tabIndex?: number}).tabIndex === undefined
                    ? {tabIndex: 0}
                    : {}))
    };

    // Determine if the tooltip is edge-aligned for potential styling adjustments
    const isEdgeAligned = contentPin.includes('-start') || contentPin.includes('-end');

    return (
        <>
            {/* Trigger element */}
            <div
                ref={refs.setReference}
                {...triggerProps}
                className={className}
                style={style}
                {...props}
            >
                {children}
            </div>

            {/* Tooltip portal - FloatingPortal renders at document.body by default */}
            <FloatingPortal>
                <div
                    className={classNames(styles.tooltipContainer)}
                    ref={refs.setFloating}
                    {...getFloatingProps()}
                    style={floatingStyles}
                >
                    {/** the animated portion */}
                    <AnimatePresence>
                        {isVisible && (
                            <motion.div
                                id={tooltipId}
                                className={classNames(styles.tooltip)}
                                style={{
                                    maxWidth: '200px',
                                    textWrap: 'wrap',
                                    ...tooltipStyles
                                }}
                                key="tooltip"
                                role="tooltip"
                                aria-live="polite"
                                initial="hidden"
                                animate="visible"
                                exit="hidden"
                                variants={theme.tooltip}
                                transition={theme.transition}
                            >
                                <FloatingArrow
                                    ref={arrowRef}
                                    context={context}
                                    fill={'var(--border-primary, white)'}
                                    aria-hidden="true"
                                    staticOffset={isEdgeAligned ? "45%" : null}
                                />
                                {tooltipContent}
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>
            </FloatingPortal>
        </>
    );
}