import classNames from 'classnames';
import type { HTMLAttributes, ReactNode } from 'react';
import styles from './numberedSectionHeader.module.scss';

type PartProps = Record<string, unknown>;

export interface NumberedSectionHeaderParts {
    root?: PartProps;
    number?: PartProps;
    slash?: PartProps;
    title?: PartProps;
    sub?: PartProps;
}

export interface NumberedSectionHeaderProps
    extends Omit<HTMLAttributes<HTMLElement>, 'title'> {
    /** Leading section number (e.g. "01"). Pass empty string to hide the number chip. */
    number?: string;
    /** Section title — uppercase, monospace-feeling. */
    title: ReactNode;
    /** Optional right-aligned subtitle (e.g. "8 fields", "2 parents · depth 2"). */
    sub?: ReactNode;
    /** Custom separator. Defaults to "//". */
    separator?: ReactNode;
    /** Parts API for sub-element customization. */
    parts?: NumberedSectionHeaderParts;
    className?: string;
}

/**
 * NumberedSectionHeader
 *
 *  ┌────────────────────────────────────────────────────────────┐
 *  │ [01] // SECTION TITLE                          8 fields    │
 *  ├────────────────────────────────────────────────────────────┤
 *
 * Renders a "numbered terminal section" header. Pairs a number chip, a slash
 * separator, an uppercase title, and an optional right-aligned subtitle.
 *
 * Typical use:
 * ```tsx
 * <section>
 *   <NumberedSectionHeader number="01" title="Item Details" sub="8 fields" />
 *   <div>...body...</div>
 * </section>
 * ```
 *
 * Static (no animation, no state). Reusable on any long-form detail page.
 */
export default function NumberedSectionHeader({
    number,
    title,
    sub,
    separator = '//',
    parts,
    className,
    ...props
}: NumberedSectionHeaderProps) {
    const showNumber = number !== undefined && number !== '';

    return (
        <header
            className={classNames(styles.head, className)}
            // Stable styling hook for a wrapping container (section-card pattern).
            data-tb-section-header=""
            {...props}
            {...parts?.root}
        >
            {showNumber && (
                <span className={styles.number} {...parts?.number}>
                    {number}
                </span>
            )}
            <span className={styles.slash} {...parts?.slash}>
                {separator}
            </span>
            <h2 className={styles.title} {...parts?.title}>
                {title}
            </h2>
            {sub && (
                <span className={styles.sub} {...parts?.sub}>
                    {sub}
                </span>
            )}
        </header>
    );
}
