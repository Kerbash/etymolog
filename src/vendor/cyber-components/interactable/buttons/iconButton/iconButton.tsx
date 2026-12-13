import Button from "../button";
import type {buttonStyle, buttonThemeType} from "../button";
import classNames from "classnames";
import React from "react";
import type {ComponentPropsWithoutRef, ElementType, ReactNode} from "react";
import IconSpan from "../../../text/iconSpan/iconSpan";
import SvgIcon from "../../../graphics/decor/svgIcon/svgIcon";

/**
 * Props interface for the IconButton component
 */
type IconButtonProps<T extends ElementType = 'button'> = {
    /** Child elements to render alongside the icon */
    children?: ReactNode;
    /** Bootstrap icon name for the icon to display */
    iconName?: string;
    /** Size of the icon (passed to SvgIcon) */
    iconSize?: string | number;
    /** Position of the icon relative to text ('left' or 'right') */
    iconPosition?: 'left' | 'right';
    /** Optional color for the icon */
    iconColor?: string;
    /** Additional CSS class names */
    className?: string;
    /** Theme type for styling (passed through to Button) */
    themeType?: buttonThemeType;
    /** Inline styles */
    style?: buttonStyle;
} & ComponentPropsWithoutRef<T>;

/**
 * IconButton Component
 *
 * A button component that displays an icon alongside text content.
 * Built on top of the polymorphic Button component with consistent
 * alignment and spacing between icon and text.
 *
 * @param props - The component props
 * @param props.children - Content to display next to the icon (usually text)
 * @param props.iconName - Bootstrap icon name (defaults to 'bounding-box-circles')
 * @param props.className - Additional CSS classes to apply
 * @param props.as - Element type to render as (passed through to Button)
 * @param props...rest - Additional props passed through to the Button component
 *
 * @returns JSX element representing the icon button
 *
 * @example
 * ```tsx
 * // Basic usage with text
 * <IconButton iconName="house">
 *   Home
 * </IconButton>
 *
 * // Icon only (no children)
 * <IconButton iconName="search" />
 *
 * // With click handler
 * <IconButton
 *   iconName="trash"
 *   onClick={() => console.log('Delete clicked')}
 * >
 *   Delete Item
 * </IconButton>
 *
 * // Render as link
 * <IconButton
 *   as="a"
 *   href="/profile"
 *   iconName="person"
 * >
 *   Profile
 * </IconButton>
 *
 * // Custom styling
 * <IconButton
 *   iconName="star"
 *   className="featured-button"
 * >
 *   Featured
 * </IconButton>
 * ```
 */
export default function IconButton<T extends ElementType = 'button'>({
                                                                         children,
                                                                         iconName = 'bounding-box-circles',
                                                                         iconPosition="left",
                                                                         iconColor,
                                                                         iconSize,
                                                                         className,
                                                                         themeType = 'basic',
                                                                         ...props
                                                                     }: IconButtonProps<T> & Omit<React.ComponentPropsWithoutRef<typeof Button>, keyof IconButtonProps<T>>) {
    const renderContent = () => {
        // If children is empty/null/undefined, render just the SvgIcon
        if (!children) {
            return <SvgIcon iconName={iconName} color={iconColor} size={iconSize}/>;
        }

        // If iconName is empty/null/undefined, render just the children
        if (!iconName) {
            return children;
        }

        // If both children and iconName exist, render IconSpan
        return <IconSpan
            iconName={iconName}
            text={children}
            iconColor={iconColor}
            iconSize={iconSize}
            iconPosition={iconPosition}
        />;
    };

    return (
        <Button
            themeType={themeType}
            className={classNames(
                className
            )}
            {...props}
        >
            {renderContent()}
        </Button>
    );
}