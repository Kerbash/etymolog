'use client';

import {display, flex, sizing} from "@vendor/utils-styles";
import styles from './dropDownSmall.module.scss';

import React, {useState, useRef, useEffect, useLayoutEffect, useId} from "react";
import type {ReactNode, CSSProperties} from "react";
import classNames from "classnames";
import SvgIcon from "../../graphics/decor/svgIcon/svgIcon";
import {motion, AnimatePresence} from "motion/react"
import getThemeHelper from "@vendor/utils-func/graphic/theme/getThemeHelper";
import {dropDownThemeLib} from "./theme";
import {mergeProps} from "@vendor/utils-func/graphic";

/** Floating UI imports */
import {
    autoUpdate,
    flip,
    FloatingPortal,
    offset,
    shift,
    size,
    useClick,
    useDismiss,
    useFloating,
    useInteractions,
    useRole
} from "@floating-ui/react";

/**
 * What counts as "an item was selected" for `closeOnItemSelect`.
 *
 * Deliberately NARROWER than the keyboard-navigation query in
 * `getFocusableElements` below: a dropdown may host a search box, a filter
 * select or a switch, and clicking one of those must not dismiss the panel.
 * Only activation-shaped controls — the things a menu row actually is —
 * close it.
 */
const ITEM_ACTIVATION_SELECTOR =
    'button:not([disabled]), a[href], [role="menuitem"]:not([aria-disabled="true"])';

/**
 * Props interface for the DropDownSmall component
 */
export interface dropDownSmallProps extends React.HTMLAttributes<HTMLElement> {
    /** The button or element that toggles the dropdown. If not provided, defaults to a three-dots icon */
    toggleBtn?: ReactNode;
    /** The HTML element type for the toggle button. Defaults to "button" */
    toggleBtnAs?: keyof JSX.IntrinsicElements;
    /** Whether to show a caret icon next to the toggle button. Defaults to true */
    showCaret?: boolean;
    /** Positioning of the dropdown content relative to the toggle button. Defaults to "bottom-end" */
    // use a permissive type to avoid package conflicts in different environments
    contentPin?: any;
    /** Whether to match the dropdown width to the toggle button width. Defaults to false */
    toggleWidth?: boolean;
    /** Maximum height of the dropdown content. Defaults to "200px" */
    maxHeight?: string;
    /** The content to be displayed inside the dropdown */
    children?: ReactNode;
    /** Accessible label for the dropdown trigger button. Defaults to "Toggle dropdown menu" */
    ariaLabel?: string;
    /** Whether the dropdown is disabled. When true, prevents all interactions. Defaults to false */
    disabled?: boolean;
    /** Theme type for styling and animations. Defaults to "basic" */
    themeType?: "basic" | "nekotech";
    /** Additional class names for the root dropdown container */
    className?: string;
    /** Inline styles for the root dropdown container */
    style?: CSSProperties;
    /** Controlled mode: external isOpen state. If provided, component becomes controlled */
    isOpen?: boolean;
    /** Controlled mode: callback when open state changes */
    onOpenChange?: (isOpen: boolean) => void;
    /**
     * Close the dropdown when an item inside the content is activated.
     * Defaults to false — a menu whose items mutate their own label in place
     * (an item that flashes "Copied!") must stay open to show it.
     * Opt in for action menus whose items navigate or open a modal.
     */
    closeOnItemSelect?: boolean;
    /**
     * Parts system to customize sub-elements of the component.
     * Example:
     * parts={{
     *   toggleBtn: { className: 'my-toggle', onClick: () => {} },
     *   caret: { className: 'my-caret' },
     *   contentDiv: { className: 'my-content', style: { maxHeight: '150px' } }
     * }}
     */
    parts?: {
        toggleBtn?: Record<string, any>;
        caret?: Record<string, any>;
        contentDiv?: Record<string, any>;
        contentContainer?: Record<string, any>;
        root?: Record<string, any>;
        [key: string]: any;
    };
}

/**
 * DropDownSmall Component
 *
 * A fully accessible, animated dropdown component with a small API surface. Visual
 * parts (toggle, caret, content) can be customized via the `parts` prop. The parts
 * prop accepts arbitrary props that will be merged (className, style, event handlers,
 * and other attributes). Uses `mergeProps` helper to combine defaults, theme values,
 * and user overrides.
 */
export default function DropDownSmall({
                                          toggleBtn,
                                          toggleBtnAs = "button",
                                          showCaret = true,
                                          contentPin = "bottom-end",
                                          toggleWidth = false,
                                          maxHeight = "200px",
                                          children,
                                          ariaLabel,
                                          disabled = false,
                                          themeType = "nekotech",
                                          className,
                                          style,
                                          isOpen: controlledIsOpen,
                                          onOpenChange,
                                          closeOnItemSelect = false,
                                          parts,
                                          ...props
                                      }: dropDownSmallProps) {
    // Determine if component is controlled or uncontrolled
    const isControlled = controlledIsOpen !== undefined;
    const [internalIsOpen, setInternalIsOpen] = useState(false);
    const isOpen = isControlled ? controlledIsOpen : internalIsOpen;

    // Handler for state changes that works in both controlled and uncontrolled modes
    const handleOpenChange = (newIsOpen: boolean) => {
        if (!isControlled) {
            setInternalIsOpen(newIsOpen);
        }
        onOpenChange?.(newIsOpen);
    };

    const innerContainerRef = useRef<HTMLDivElement>(null);
    const isOpenRef = useRef(isOpen);
    isOpenRef.current = isOpen;

    /**
     * ── PORTAL HOST: this component OWNS the node its panel is portalled into ──
     *
     * The panel is rendered through `<FloatingPortal>`, i.e. into a container
     * appended to `document.body` — DOM that is outside this component's own
     * subtree, so React's unmount only ever removes the CHILDREN it rendered,
     * never the container. Removing the container is `useFloatingPortalNode`'s
     * job, and in @floating-ui/react 0.27.19 it does that from a layout-effect
     * cleanup keyed on the container held in REACT STATE
     * (`dist/floating-ui.react.mjs` ~L1531: `useModernLayoutEffect(() => () =>
     * portalNode?.remove(), [portalNode])`), while the container is created
     * imperatively and tracked in a REF (~L1550 / ~L1577) whose reset is
     * deferred to a `queueMicrotask` (their fix for floating-ui#2454). Teardown
     * is therefore correct only while that state and that ref agree; on any
     * commit where they don't — an unmount that lands before `setPortalNode`
     * commits, a re-created container after the microtask has nulled the ref —
     * the container is stranded in `document.body` with whatever was inside it,
     * and nothing will ever remove it.
     *
     * A stranded panel is a real failure mode: rows remounting under an OPEN
     * menu left dead, un-dismissable menus behind in the body (several at
     * once, observed live) — no
     * outside-press hook, no working item handlers, because the React tree that
     * owned them is gone.
     *
     * So we do not depend on that at all. We create ONE host element here, hold
     * it by direct reference in the effect closure, hand it to FloatingPortal as
     * its `root`, and remove it in the SAME effect's cleanup. `useLayoutEffect`
     * means the removal runs during React's mutation phase — synchronously, on
     * the commit that unmounts this dropdown, with no dependency on state, on a
     * ref, or on an exit animation getting the chance to finish. (Skipping the
     * exit animation on unmount is the correct behaviour: there is nothing left
     * to animate for.) React then removes its portal children from a container
     * that is already detached, which is a no-op it handles fine.
     *
     * The host must be STATE, not a ref: FloatingPortal only reacts to a `root`
     * it can re-render on, and `root === null` is its documented "wait for the
     * root" signal — so the first commit renders no portal at all, and the
     * layout effect below flushes the real one before paint.
     */
    const [portalHost, setPortalHost] = useState<HTMLElement | null>(null);
    useLayoutEffect(() => {
        const host = document.createElement("div");
        host.setAttribute("data-dropdown-portal-host", "");
        document.body.appendChild(host);
        setPortalHost(host);
        return () => {
            host.remove();
        };
    }, []);
    const [focusedIndex, setFocusedIndex] = useState(-1);
    const contentRef = useRef<HTMLDivElement>(null);

    // Generate unique IDs for accessibility
    const toggleId = useId();
    const contentId = useId();

    /** Setting up the floating-ui library */
    const {refs, floatingStyles, context, update, elements} = useFloating({
        open: isOpen,
        onOpenChange: handleOpenChange,
        placement: contentPin,
        middleware: [
            offset(8),
            flip(),
            shift({padding: 16}),
            ...(toggleWidth ? [size({
                apply({rects, elements}: any) {
                    Object.assign(elements.floating.style, {
                        width: `${rects.reference.width}px`,
                    });
                },
            })] : [])
        ],
    });

    /**
     * Only run autoUpdate (scroll/resize/element-resize listeners) while the
     * dropdown is open. This prevents every closed dropdown on the page from
     * registering listeners on every scrollable ancestor — a major source of
     * scroll jank in feeds.
     *
     * autoUpdate is what makes the panel VIEWPORT-AWARE, and it is load-bearing
     * for any `top-*` `contentPin`. On the frame the panel opens it is
     * `max-height: 0` and measures ~2px, so Floating UI's first solve anchors a
     * 2px box (for `top-end`: `top = trigger.top − offset − 2`). It is
     * autoUpdate's `elementResize` ResizeObserver — firing as the open animation
     * grows the panel — that re-anchors it to `trigger.top − offset − height`
     * and lets `flip()`/`shift()` see real dimensions. Verified live on an
     * upward-opening footer panel: driving that observer callback moved the panel
     * from y=759 to y=645 for a 116px panel under a trigger at y=769. A
     * dropdown that loses this subscription silently reverts to "positioned
     * once, while it had no size" — which for an upward pin paints it straight
     * through the trigger and off the bottom of the viewport.
     *
     * ── WHY `elements`, NOT `refs.*.current` ───────────────────────────────
     *
     * Guarding on `refs.reference.current` / `refs.floating.current` while
     * depending on `[refs.reference, refs.floating]` is a dep list that can
     * never invalidate: both ref OBJECTS are stable identities, so if the guard
     * ever bails the effect will not re-run when the elements do arrive. It
     * happens to be safe today only because the floating wrapper below is
     * rendered UNCONDITIONALLY (`isOpen` gates its children, not the wrapper),
     * so both elements are attached from mount. Making that wrapper conditional
     * — the obvious "don't render a closed panel" tidy-up — would silently kill
     * autoUpdate and reintroduce the frozen-position behaviour described above,
     * with no failing type or test to say so.
     *
     * `elements.reference` / `elements.floating` are STATE-backed (Floating UI
     * re-renders when either is attached), so the effect re-runs when the
     * elements actually arrive. Behaviour today is identical; the subscription
     * simply can no longer be lost by an unrelated render change.
     */
    useEffect(() => {
        const reference = elements.reference;
        const floating = elements.floating;
        if (!isOpen || !reference || !floating) return;
        return autoUpdate(reference as Element, floating, update);
    }, [isOpen, elements.reference, elements.floating, update]);

    // Interaction hooks
    const click = useClick(context, {
        enabled: !disabled,
    });

    const dismiss = useDismiss(context, {
        enabled: !disabled,
    });

    const role = useRole(context, {
        role: 'menu',
    });

    const {getReferenceProps, getFloatingProps} = useInteractions([
        click,
        dismiss,
        role
    ]);

    // create the themed styles
    const theme = getThemeHelper(dropDownThemeLib, themeType, {maxHeight: maxHeight, isOpen: isOpen});

    // Get all focusable elements in the dropdown content
    const getFocusableElements = (): HTMLElement[] => {
        if (!contentRef.current) return [];
        const focusableQuery = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"]):not([disabled])';
        return Array.from(contentRef.current.querySelectorAll(focusableQuery));
    };

    /**
     * `closeOnItemSelect` — dismiss the panel once one of its items is chosen.
     *
     * Bound on the content wrapper in the BUBBLE phase, never capture: the
     * item's own onClick has to run first, so a row that opens a modal opens
     * it before the panel it lives in unmounts. Native buttons and links also
     * emit a click for Enter / Space activation, so the keyboard path needs no
     * separate keydown branch.
     */
    const handleItemSelect = (event: React.MouseEvent<HTMLElement>) => {
        const target = event.target as Element | null;
        if (!target?.closest?.(ITEM_ACTIVATION_SELECTOR)) return;
        handleOpenChange(false);
        setFocusedIndex(-1);
    };

    // Handle keyboard navigation
    useEffect(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
            if (disabled) return;

            const focusableElements = getFocusableElements();
            const referenceElement = refs.reference.current as HTMLElement;

            switch (event.key) {
                case 'Escape':
                    if (isOpen) {
                        event.preventDefault();
                        handleOpenChange(false);
                        setFocusedIndex(-1);
                        referenceElement?.focus();
                    }
                    break;

                case 'ArrowDown':
                    if (isOpen) {
                        event.preventDefault();
                        const nextIndex = focusedIndex < focusableElements.length - 1 ? focusedIndex + 1 : 0;
                        setFocusedIndex(nextIndex);
                        focusableElements[nextIndex]?.focus();
                    } else if (document.activeElement === referenceElement) {
                        event.preventDefault();
                        handleOpenChange(true);
                        // Focus first element when dropdown opens via arrow key
                        setTimeout(() => {
                            const elements = getFocusableElements();
                            if (elements.length > 0) {
                                setFocusedIndex(0);
                                elements[0].focus();
                            }
                        }, 100);
                    }
                    break;

                case 'ArrowUp':
                    if (isOpen) {
                        event.preventDefault();
                        const prevIndex = focusedIndex > 0 ? focusedIndex - 1 : focusableElements.length - 1;
                        setFocusedIndex(prevIndex);
                        focusableElements[prevIndex]?.focus();
                    }
                    break;

                case 'Home':
                    if (isOpen && focusableElements.length > 0) {
                        event.preventDefault();
                        setFocusedIndex(0);
                        focusableElements[0].focus();
                    }
                    break;

                case 'End':
                    if (isOpen && focusableElements.length > 0) {
                        event.preventDefault();
                        const lastIndex = focusableElements.length - 1;
                        setFocusedIndex(lastIndex);
                        focusableElements[lastIndex].focus();
                    }
                    break;

                case 'Tab':
                    // Allow normal tab behavior but close dropdown when tabbing out
                    if (isOpen) {
                        /**
                         * FIRST Tab out of the trigger: hand focus to the panel.
                         *
                         * The panel is rendered through `<FloatingPortal>`, i.e.
                         * appended at the END of <body>. Sequential focus
                         * navigation follows DOM order, not visual or logical
                         * order, so a native Tab from the trigger jumps to
                         * whatever markup FOLLOWS the trigger — for a footer
                         * menu that is whatever control sits right next to it —
                         * and the tab-out branch below then closes
                         * the dropdown behind the user. Net effect: the panel's
                         * contents (e.g. a dark/light `role="switch"`,
                         * which is correctly `tabindex="0"`) were reachable by
                         * pointer and by ArrowDown, but NEVER by Tab.
                         *
                         * Redirecting the first forward Tab is the whole fix:
                         * once focus is inside the panel, its children are
                         * sequential in DOM order and native Tab walks them,
                         * with the existing tab-out check closing the dropdown
                         * when focus finally leaves. Shift+Tab is deliberately
                         * left native — going BACKWARDS from the trigger should
                         * land before the trigger, which is what a user asking
                         * to leave expects.
                         */
                        const activeElement = document.activeElement;
                        const focusOnReference = !!referenceElement
                            && (referenceElement === activeElement || referenceElement.contains(activeElement));
                        if (!event.shiftKey && focusOnReference && focusableElements.length > 0) {
                            event.preventDefault();
                            setFocusedIndex(0);
                            focusableElements[0].focus();
                            break;
                        }
                        // Use setTimeout to check focus after tab completes
                        setTimeout(() => {
                            const activeElement = document.activeElement;
                            const floatingElement = refs.floating.current;
                            const isInFloating = floatingElement?.contains(activeElement);
                            const isInReference = referenceElement?.contains(activeElement);
                            const isTabOut = !isInFloating && !isInReference;
                            if (isTabOut) {
                                handleOpenChange(false);
                                setFocusedIndex(-1);
                            }
                        }, 0);
                    }
                    break;
            }
        };

        if (isOpen) {
            document.addEventListener('keydown', handleKeyDown);
        }

        return () => {
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, [isOpen, focusedIndex, disabled, refs]);

    // On close: synchronously hide scrollbar before paint, and reset focus index.
    // Guard the setState to avoid a redundant re-render when index is already -1.
    useLayoutEffect(() => {
        if (!isOpen) {
            if (innerContainerRef.current) {
                innerContainerRef.current.style.overflow = 'hidden';
            }
            setFocusedIndex(prev => prev === -1 ? prev : -1);
        }
    }, [isOpen]);

    // Default toggle button if not provided
    const defaultToggleBtn = (
        <SvgIcon
            iconName={"three-dots"}
            aria-hidden="true"
        />
    );

    // Create the toggle element dynamically using React.createElement
    const toggleElementProps: any = {
        ref: refs.setReference,
        ...getReferenceProps(),
        id: toggleId,
        className: classNames(
            flex.flex,
            flex.alignItemsCenter,
            display.cursorPointer,
            sizing.fitContent,
            flex.flexGapS,
            // apply user-provided root className here to keep compatibility with existing usage
            className
        ),
        style: {
            ...toggleBtnAs === "button" ? {} : {},
            ...style
        },
        'aria-expanded': isOpen,
        'aria-haspopup': 'true' as const,
        'aria-controls': contentId,
        'aria-label': ariaLabel || "Toggle dropdown menu",
        ...(toggleBtnAs === "button" && { disabled, type: "button" as const }),
        ...props
    };

    const finalToggleProps = mergeProps(toggleElementProps, parts?.toggleBtn ?? {});

    return (
        <>
            {/* Toggle button (reference element) */}
            {React.createElement(
                toggleBtnAs,
                finalToggleProps,
                <>
                    {toggleBtn || defaultToggleBtn}

                    {showCaret && (() => {
                        const caretMerged = mergeProps(theme.caret || {}, parts?.caret ?? {});
                        return (
                            <motion.div
                                {...caretMerged}
                                aria-hidden="true"
                            >
                                <SvgIcon iconName={"caret-down"}/>
                            </motion.div>
                        );
                    })()}
                </>
            )}

            {/* Floating dropdown content. `root` is the host created above —
              * see the PORTAL HOST note for why this component owns that node
              * rather than letting the portal default to `document.body`. */}
            <FloatingPortal root={portalHost}>
                <div
                    ref={refs.setFloating}
                    {...getFloatingProps()}
                    style={{
                        ...floatingStyles,
                        zIndex: 10000, // Ensure dropdown appears above modals
                        pointerEvents: isOpen ? 'auto' : 'none', // Let events pass through when closed
                    }}
                >
                    <AnimatePresence>
                        {isOpen && (() => {
                            const defaultContentProps = {
                                ref: contentRef,
                                id: contentId,
                                role: "group",
                                "aria-labelledby": toggleId,
                                className: classNames(
                                    flex.flexColumn,
                                    styles.dropdownContent,
                                ),
                                style: {overflow: 'hidden'},
                                "aria-live": "polite",
                                // Opt-in only — the default panel keeps exactly the
                                // props (and the DOM listeners) it has always had.
                                ...(closeOnItemSelect ? {onClick: handleItemSelect} : {})
                            };

                            const contentMerged = mergeProps(defaultContentProps, theme.content ?? {}, parts?.contentDiv ?? {});

                            return (
                                <motion.div
                                    {...contentMerged}
                                    onAnimationComplete={() => {
                                        if (isOpenRef.current && innerContainerRef.current) {
                                            innerContainerRef.current.style.overflow = 'auto';
                                        }
                                    }}
                                >
                                    <div
                                        ref={innerContainerRef}
                                        {...mergeProps({className: styles.contentContainer, style: {maxHeight: maxHeight, overflow: 'hidden'}}, parts?.contentContainer ?? {})}
                                    >
                                        {children}
                                    </div>
                                </motion.div>
                            );
                        })()}
                    </AnimatePresence>
                </div>
            </FloatingPortal>
        </>
    );
}