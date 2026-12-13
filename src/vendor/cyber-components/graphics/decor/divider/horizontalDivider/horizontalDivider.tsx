import styles from './horizontalDivider.module.scss';
import classNames from "classnames";
import React, {type HTMLAttributes} from 'react';

type DecorationStyle = 'solid' | 'dashed' | 'dotted';

interface HorizontalDividerProps extends Omit<HTMLAttributes<HTMLDivElement>, 'style'> {
    /** CSS color value for the divider line */
    lineColor?: string;
    /** Height of the divider line */
    lineHeight?: string;
    /** Style decoration for the line */
    decoration?: DecorationStyle;
    /** Margin around the divider */
    margin?: string;
    /** Additional CSS classes to apply */
    className?: string;
}

/**
 * HorizontalDivider - A customizable horizontal line divider component
 *
 * ╔══════════════════════════════════════════════════════════════╗
 * ║                                                              ║
 * ║    ──────────────────────────────────────────────────       ║
 * ║    ┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈       ║
 * ║    ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌       ║
 * ║                                                              ║
 * ║  Creates a horizontal divider line with customizable        ║
 * ║  color, height, and decoration style. Perfect for          ║
 * ║  separating content sections, form groups, or visual       ║
 * ║  breaks.                                                    ║
 * ║                                                              ║
 * ╚══════════════════════════════════════════════════════════════╝
 *
 * @component
 * @param lineColor
 * @param lineHeight
 * @param decoration
 * @param className
 * @param props - Component props
 * @returns A styled horizontal divider
 *
 * @example
 * // Basic usage
 * <HorizontalDivider />
 *
 * @example
 * // With custom styling and decoration
 * <HorizontalDivider
 *   lineColor="#ff6b6b"
 *   lineHeight="2px"
 *   decoration="dashed"
 *   className="my-custom-divider"
 * />
 *
 * @example
 * // With dotted decoration
 * <HorizontalDivider
 *   decoration="dotted"
 *   lineColor="rgba(0, 0, 0, 0.3)"
 *   data-testid="section-divider"
 *   onClick={handleDividerClick}
 * />
 */
export default function HorizontalDivider({
                                              lineColor = 'var(--border-secondary)',
                                              lineHeight = '1px',
                                              decoration = 'solid',
                                              margin = "0.5rem 0",
                                              className = '',
                                              ...props
                                          }: HorizontalDividerProps) {
    return (
        <div
            style={{
                "--line-color": lineColor,
                "--line-height": lineHeight,
                "--margin": margin,
            } as React.CSSProperties}
            className={classNames(
                styles.horizontalDivider,
                styles[decoration],
                className
            )}
            {...props}
        />
    );
}