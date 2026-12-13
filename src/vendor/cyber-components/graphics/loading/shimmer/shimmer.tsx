import classNames from "classnames";
import type { CSSProperties } from "react";
import styles from "./shimmer.module.scss";

/**
 * Props for {@link Shimmer}.
 */
export interface ShimmerProps {
    /** CSS length or px number. Default `'100%'` — fills the parent. */
    width?: number | string;
    /** CSS length or px number. Default `'100%'` — fills the parent. */
    height?: number | string;
    /**
     * border-radius passthrough. Default `var(--shimmer-radius, 4px)`.
     * Pass `'50%'` for avatar circles, `0` for full-bleed overlays.
     */
    radius?: number | string;
    /** Full sweep duration, in seconds. Default 1.5. */
    durationSec?: number;
    /**
     * When set, the element announces itself (`role="status"` + label). When
     * omitted (the default) it is DECORATIVE (`aria-hidden`): skeletons render
     * in groups, and the loading region containing them — not each bar — is
     * what should announce.
     */
    ariaLabel?: string;
    className?: string;
    style?: CSSProperties;
    'data-testid'?: string;
}

/** number → `${n}px`; string passes through. */
const toCss = (v: number | string): string =>
    typeof v === 'number' ? `${v}px` : v;

/**
 * Shimmer — a "wiping" gradient sweep for loading placeholders.
 *
 * The single skeleton primitive: one block whose background sweeps a highlight
 * across a themed base, sized by props (or filling its parent) so composite
 * skeletons are built by laying out several Shimmers rather than re-writing
 * the keyframes per surface. Percent-based `background-size` keeps the sweep
 * edge-to-edge at any width, and `prefers-reduced-motion` settles it to a
 * static dimmed box. Theming rides `--shimmer-base` / `--shimmer-highlight`
 * (defaults: `--bg-secondary` / `--surface-raised`).
 */
export default function Shimmer({
    width = '100%',
    height = '100%',
    radius,
    durationSec,
    ariaLabel,
    className,
    style,
    'data-testid': dataTestId,
}: ShimmerProps) {
    const inline: CSSProperties = {
        width: toCss(width),
        height: toCss(height),
        ...(radius !== undefined ? { borderRadius: toCss(radius) } : {}),
        // Custom property so the SCSS animation shorthand keeps its keyframe
        // name — an inline `animationDuration` would be stomped by it instead.
        ...(durationSec !== undefined
            ? ({ '--shimmer-duration': `${durationSec}s` } as CSSProperties)
            : {}),
        ...style,
    };

    return (
        <span
            className={classNames(styles.shimmer, className)}
            style={inline}
            data-testid={dataTestId}
            {...(ariaLabel
                ? { role: 'status', 'aria-label': ariaLabel }
                : { 'aria-hidden': true })}
        />
    );
}
