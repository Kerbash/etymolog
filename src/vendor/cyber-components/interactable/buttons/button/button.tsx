"use client";

import styles from "./button.module.scss";

export {buttonStyles} from "./button.styles";

import {display, flex, sizing} from "@vendor/utils-styles";

import {motion} from 'motion/react';
import type {Transition, Variants} from 'motion/react';
import React, {useMemo} from 'react';
import type {ElementType, ComponentPropsWithoutRef, ReactNode} from 'react';
import classNames from "classnames";

import {buttonThemeLib} from "./theme";

import getThemeHelper from "@vendor/utils-func/graphic/theme/getThemeHelper";

export type buttonThemeType = 'basic' | 'nekotech' | 'bounce' | 'none';
export type buttonStyle = React.CSSProperties & {
        "--color-button-background"?: string;
        "--color-button-border"?: string;
        "--color-button-text"?: string;
    }

/**
 * Polymorphic component props that allow rendering as different HTML elements
 */
export type PolymorphicProps<T extends ElementType> = {
    /** The HTML element or component to render as */
    as?: T;
    /** Child elements */
    children?: ReactNode;
    /** Theme type for styling */
    themeType?: buttonThemeType;
    /** Additional CSS class names for the inner wrapper */
    wrapperClassName?: string;
    /** Disable the button */
    disabled?: boolean;
    /**
     * Render the disabled APPEARANCE (greyscale, no hover/press animation,
     * not-allowed cursor) WITHOUT actually disabling the element. Unlike
     * `disabled`, the button stays interactive — clicks fire and bubble.
     *
     * Use for the "guided" pattern: a submit button that looks disabled
     * while a form is incomplete, but whose click is caught (by the button
     * or a surrounding wrapper) to scroll the user to what's missing
     * instead of going inert. A native-`disabled` button can't do this —
     * it swallows its own clicks and removes itself from the tab order.
     *
     * Implies `aria-disabled="true"` (overridable via an explicit
     * `aria-disabled` prop). Ignored when `disabled` is also set —
     * a truly-disabled button is already greyscaled.
     */
    appearDisabled?: boolean;
    /** Inline styles */
    style?: buttonStyle;
    /** Button type attribute (only applies if `as` is 'button' or undefined) */
    type?: 'button' | 'submit' | 'reset';
    /** Additional CSS class names */
    className?: string;
} & ComponentPropsWithoutRef<T>;

/**
 * Button Component
 *
 * A polymorphic button component that can render as different HTML elements
 * while maintaining consistent styling and behavior. Uses Framer Motion's
 * variant system for smooth animations where only the visual content moves,
 * keeping the interactive hit area stable.
 *
 * Animation Features:
 * - Hover/tap animations applied only to inner content
 * - Stable interaction area that doesn't move during animations
 * - Smooth transitions with configurable spring physics
 * - Theme-based animation configurations
 *
 * @param props - The component props
 * @param props.as - The element type to render (defaults to 'button')
 * @param props.children - Child elements to render inside the component
 * @param props.themeType - Theme configuration for animations ('basic' | 'nekotech')
 * @param props.wrapperClassName - Additional classes for the inner content wrapper
 * @param props.className - Additional classes for the outer container
 * @param props...rest - All other props are passed through to the rendered element
 *
 * @returns JSX element of the specified type with button styling and animations
 *
 * @example
 * ```tsx
 * import Link from 'next/link';
 *
 * // NOTE: The `buttonType` prop has been removed. Import `buttonStyles` from this module
 * // and pass the desired variant class via `className`, e.g. `className={buttonStyles.primary}`.
 * // This keeps styling explicit and decouples visual variants from component props.
 *
 * // Default button with basic theme
 * <Button onClick={() => console.log('clicked')}>
 *   Click me
 * </Button>
 *
 * // Button with nekotech theme and primary styling — import the CSS module and pass a variant class via `className`
 * import { buttonStyles } from './button';
 * <Button themeType="nekotech" className={buttonStyles.primary} onClick={() => console.log('clicked')}>
 *   Fancy Animation
 * </Button>
 *
 * // Render as a link
 * <Button as="a" href="/home">
 *   Go Home
 * </Button>
 *
 * // Render as a div
 * <Button as="div" onClick={() => console.log('div clicked')}>
 *   Custom Div Button
 * </Button>
 *
 * // Render as Next.js Link - href gets passed to Link component
 * <Button as={Link} href="/dashboard">
 *   Dashboard
 * </Button>
 *
 * // Next.js Link with additional Link props
 * <Button as={Link} href="/profile" prefetch={false} replace>
 *   Profile
 * </Button>
 * ```
 *
 * @remarks
 * The animation system uses Framer Motion variants where:
 * - The outer container (MotionComponent) orchestrates hover/tap states
 * - The inner motion.div responds to these states with visual animations
 * - This keeps the clickable area stable while allowing smooth visual feedback
 * - Animations are defined in the theme configuration (buttonThemeLib)
 *
 * When using with Next.js Link:
 * - All Link props (href, prefetch, replace, etc.) are properly forwarded
 * - The component maintains its styling and animation behavior
 * - Click handlers and other interactive props work as expected
 */
export default function Button<T extends ElementType = 'button'>({
    as,
    children,
    className,
    themeType = "basic",
    wrapperClassName,
    style,
    disabled = false,
    appearDisabled = false,
    type,
    ...props
}: PolymorphicProps<T>) {
    // Drives the disabled VISUAL (greyscale + suppressed hover/tap motion).
    // A real `disabled` always looks disabled; `appearDisabled` opts into
    // the same look while leaving the element interactive.
    const visuallyDisabled = disabled || appearDisabled;
    // Memoize theme calculation
    const theme = useMemo(() =>
        getThemeHelper(buttonThemeLib, themeType, {}),
        [themeType]
    );

    // Memoize component creation
    const MotionComponent = useMemo(() => {
        const Component = as || 'button';
        return motion.create(Component);
    }, [as]);

    // Memoize variants for parent-child communication
    const variants: Variants = useMemo(() => ({
        initial: {},
        hover: theme.whileHover || {},
        tap: theme.whileTap || {},
    }), [theme.whileHover, theme.whileTap]);

    // Hover/tap variants for the OUTER element — empty bodies; their only
    // job is to give the parent a "hover"/"tap" gesture state to propagate
    // down to the inner motion.div (which carries the theme's scale). The
    // disabled LOOK (greyscale + dim + not-allowed) is pure CSS (the
    // `.disabled` class / `:disabled` rule in button.module.scss), NOT
    // motion: a variant/`animate`-driven filter did not re-apply on this
    // `motion.create(...)` component when toggled, leaving the greyscale
    // stuck. A className toggle is reliable and CSS-transitioned.
    const gestureVariants: Variants = useMemo(() => ({
        "hover": {},
        "tap": {},
    }), []);

    // Memoize transition settings
    const defaultTransition: Transition = useMemo(() => ({
        type: "spring" as const,
        stiffness: 400,
        damping: 10,
    }), []);

    // Hover/tap stay as variant LABELS: the parent doesn't animate scale
    // itself — it propagates "hover"/"tap" to the inner motion.div (below),
    // whose `variants` carry the theme's scale. Suppressed when visually
    // disabled so the button doesn't bounce.
    const whileHover = visuallyDisabled ? undefined : "hover";
    const whileTap = visuallyDisabled ? undefined : "tap";

    // Memoize className computation. `styles.disabled` paints the disabled
    // LOOK (greyscale + dim + not-allowed) for BOTH a native-`disabled`
    // button (via the `:disabled` rule) and an `appearDisabled` one (via
    // this class) — a plain, reliably-toggling CSS class instead of a
    // motion-driven filter.
    const buttonClassName = useMemo(() => classNames(
        styles.button,
        visuallyDisabled && styles.disabled,
        className
    ), [visuallyDisabled, className]);

    // Memoize wrapper className computation
    const wrapperClasses = useMemo(() => classNames(
        flex.flexRow,
        flex.flexCenter,
        flex.flexGapS,
        sizing.paddingS,
        display.positionRelative,
        wrapperClassName
    ), [wrapperClassName]);

    // Ensure native <button> elements default to type="button" to avoid accidental form submissions
    const effectiveType = (as === undefined || as === 'button') ? (type ?? 'button') : undefined;

    return (
        <MotionComponent
            className={buttonClassName}
            initial={false}
            whileHover={whileHover}
            whileTap={whileTap}
            variants={gestureVariants}
            transition={{ duration: 0.3 }}
            disabled={disabled}
            // `appearDisabled` keeps the element interactive but should
            // still announce as disabled to assistive tech. Placed before
            // `...props` so an explicit consumer `aria-disabled` wins.
            aria-disabled={appearDisabled || undefined}
            style={style}
            type={effectiveType}
            {...props}
        >
            <motion.div
                className={wrapperClasses}
                variants={variants}
                style={{
                    pointerEvents: 'none',
                }}
                transition={theme.transition || defaultTransition}
            >
                {children}
            </motion.div>
        </MotionComponent>
    );
}