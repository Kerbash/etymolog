import "bootstrap-icons/font/bootstrap-icons.css";

import classNames from "classnames";
import type {CSSProperties, HTMLAttributes} from "react";

/**
 * Props interface for the SvgIcon component
 */
interface SvgIconProps extends Omit<HTMLAttributes<HTMLElement>, 'color'> {
    /** The Bootstrap icon name (with or without 'bi-' prefix) */
    iconName: string;
    /** Size of the icon (CSS value or 'inherit') */
    size?: string | number;
    /** Color of the icon (CSS color value or 'inherit') */
    color?: string;
    /** Font size of the icon (overrides size if provided) */
    fontSize?: string;
    /** Additional CSS class names */
    className?: string;
    /** Inline styles object */
    style?: CSSProperties;
    /** Accessible label — when provided, the icon is announced by screen readers. Otherwise it is treated as decorative (aria-hidden). */
    ariaLabel?: string;
}

/**
 * SvgIcon Component
 *
 * A flexible React component for rendering Bootstrap Icons with customizable styling.
 * Automatically handles the 'bi-' prefix for Bootstrap icon names and provides
 * consistent styling options.
 *
 * @param props - The component props
 * @param props.iconName - The Bootstrap icon name (e.g., 'house' or 'bi-house')
 * @param props.size - Size of the icon, defaults to 'inherit'
 * @param props.color - Color of the icon, defaults to 'inherit'
 * @param props.fontSize - Font size override (takes precedence over size)
 * @param props.className - Additional CSS classes to apply
 * @param props.style - Inline CSS styles
 * @param props...rest - Additional HTML attributes passed to the icon element
 *
 * @returns JSX element representing the Bootstrap icon
 *
 * @example
 * ```tsx
 * // Basic usage
 * <SvgIcon iconName="house" />
 *
 * // With custom styling
 * <SvgIcon
 *   iconName="star-fill"
 *   size="24px"
 *   color="gold"
 *   className="my-icon"
 * />
 *
 * // With event handlers
 * <SvgIcon
 *   iconName="heart"
 *   onClick={() => console.log('Icon clicked')}
 *   style={{ cursor: 'pointer' }}
 * />
 * ```
 */
export default function SvgIcon({
                                    iconName = 'bounding-box-circles',
                                    size = "inherit",
                                    color = "inherit",
                                    fontSize,
                                    className,
                                    style,
                                    ariaLabel,
                                    ...props
                                }: SvgIconProps) {
    // Ensure the icon name starts with 'bi-'
    let processedIconName = iconName;
    if (!iconName.startsWith("bi-")) {
        processedIconName = "bi-" + iconName;
    }

    return (
        <i
            className={classNames(processedIconName, className)}
            style={{
                display: "flex",
                alignItems: "center",
                fontSize: fontSize || size,
                color: color,
                ...style
            }}
            aria-hidden={ariaLabel ? undefined : true}
            aria-label={ariaLabel}
            role={ariaLabel ? "img" : undefined}
            {...props}
        />
    );
}