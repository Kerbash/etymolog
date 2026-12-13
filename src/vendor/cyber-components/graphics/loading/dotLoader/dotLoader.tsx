import classNames from "classnames";
import type { CSSProperties } from "react";
import styles from "./dotLoader.module.scss";

/**
 * Props for {@link DotLoader}.
 */
export interface DotLoaderProps {
    /** Number of dots. Default 3. */
    count?: number;
    /** Dot diameter (any CSS length). Default "0.4em". */
    size?: string;
    /** Dot colour. Default "currentColor" (inherits the surrounding text colour). */
    color?: string;
    /** Full animation cycle, in seconds. Default 1.2. */
    durationSec?: number;
    className?: string;
    style?: CSSProperties;
    /** Screen-reader label. Default "Loading". */
    ariaLabel?: string;
}

/**
 * DotLoader — a row of dots that light up ONE AT A TIME (a looping "…" wave).
 *
 * The staggered look is a single pulse keyframe run by every dot with a per-dot
 * `animation-delay` of `durationSec / count * index`, so each peaks a beat after
 * the last. Respects `prefers-reduced-motion` (the dots settle to a static, dimmed
 * row). Themeable via `color` (defaults to `currentColor`, so it picks up the
 * text colour of wherever it sits).
 */
export default function DotLoader({
    count = 3,
    size = "0.4em",
    color = "currentColor",
    durationSec = 1.2,
    className,
    style,
    ariaLabel = "Loading",
}: DotLoaderProps) {
    const dots = Math.max(1, Math.floor(count));

    return (
        <span
            className={classNames(styles.dots, className)}
            style={style}
            role="status"
            aria-label={ariaLabel}
        >
            {Array.from({ length: dots }).map((_, i) => (
                <span
                    key={i}
                    className={styles.dot}
                    aria-hidden="true"
                    style={{
                        width: size,
                        height: size,
                        background: color,
                        animationDuration: `${durationSec}s`,
                        // Peak a beat after the previous dot → a one-at-a-time wave.
                        // Rounded to keep the DOM clean (1.2/3 is 0.3999…in float).
                        animationDelay: `${Math.round((durationSec / dots) * i * 1000) / 1000}s`,
                    }}
                />
            ))}
        </span>
    );
}
