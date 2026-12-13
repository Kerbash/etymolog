import styles from './backgroundComponent.module.scss';
import React from "react";
import classNames from "classnames";
import {flex} from "@vendor/utils-styles";

interface BackgroundComponentProps {
    children?: React.ReactNode;

    // Gradient colors
    gradientDark?: string;
    gradientLight?: string;

    // Dot grid properties
    dotColor?: string;
    dotSize?: string;
    gridSize?: string;

    // Layout options
    className?: string;
    style?: React.CSSProperties;
    /**
     * Element to render as. Defaults to `main` — the historical behaviour, kept
     * so every existing consumer is unchanged.
     *
     * Pass `"div"` when the background is a full-page SHELL that also contains
     * a `<main>` of its own (e.g. via `BasicBody`): `<main>` must not be nested
     * inside another `<main>`, and two main landmarks leave assistive tech with
     * no single "the content" target.
     */
    as?: 'main' | 'div' | 'section';
}

/**
 * BackgroundComponent creates a background with dotted grid and gradient.
 * Customizable via CSS variables or props.
 */
export default function BackgroundComponent({
    children,
    gradientDark = 'var(--page-background-secondary, #203a43)',
    gradientLight = 'var(--page-background-primary, #0f2027)',
    dotColor = 'var(--color-main-bg-cross-color, rgba(255, 255, 255, 1))',
    dotSize = 'var(--page-background-decor-radius, 0.5px)',
    gridSize = 'var(--page-background-decor-spacing, 35px)',
    className,
    style,
    as: Element = 'main'
}: BackgroundComponentProps) {
    const containerStyle: React.CSSProperties = {
        '--color-main-bg-grd-dark': gradientDark,
        '--color-main-bg-grd-light': gradientLight,
        '--color-bg-cross-color': dotColor,
        '--dot-size': dotSize,
        '--grid-size': gridSize,
        ...style
    } as React.CSSProperties;

    return (
        <Element
            className={classNames(styles.background, flex.flexColumn, className)}
            style={containerStyle}
        >
            {children}
        </Element>
    );
}