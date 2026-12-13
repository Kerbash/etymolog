import classNames from "classnames";
import React, {forwardRef} from "react";
import type {CSSProperties, ElementType} from "react";

import {display, flex} from "@vendor/utils-styles";
import SvgIcon from "../../graphics/decor/svgIcon/svgIcon";

interface IconSpanProps {
    /** Name of the icon to display (optional) */
    iconName?: string;
    /** Color of the icon */
    iconColor?: string;
    /** Size of the icon */
    iconSize?: string | number;
    /** Position of the icon relative to the text ('left' or 'right' or 'both') */
    iconPosition?: 'left' | 'right' | 'both';
    /** Text to display next to the icon */
    text: React.ReactNode | string;
    /** Color of the text */
    textColor?: string;
    /** Size of the text */
    textSize?: string | number;
    /** Additional CSS classes */
    className?: string;
    /** Inline styles */
    style?: CSSProperties;
    /** Element type for the text wrapper (defaults to 'span') */
    as?: ElementType;
}

/**
 * IconSpan - A component that displays an icon alongside text
 * Uses forwardRef to allow parent components to access the underlying DOM element
 */
const IconSpan = forwardRef<HTMLDivElement, IconSpanProps>(({
                                                                iconName,
                                                                iconColor,
                                                                iconSize,
                                                                iconPosition = 'left',
                                                                text,
                                                                textColor,
                                                                textSize,
                                                                className,
                                                                style,
                                                                as: TextComponent = 'span',
                                                                ...props
                                                            }, ref) => {
    const icon = iconName ? (
        <SvgIcon
            iconName={iconName}
            color={iconColor}
            size={iconSize}
        />
    ) : null;

    return (
        <TextComponent
            ref={ref}
            className={classNames(flex.flex, flex.alignItemsCenter, flex.flexGapS, display.transformStylePreserve3d, className)}
            style={{
                ...style,
                color: textColor,
                fontSize: textSize
            }}
            {...props}
        >
            {icon && (iconPosition === 'left' || iconPosition === 'both') && icon}
            {text}
            {icon && (iconPosition === 'right' || iconPosition === 'both') && icon}
        </TextComponent>
    );
});

// Set display name for better debugging
IconSpan.displayName = 'IconSpan';

export default IconSpan;