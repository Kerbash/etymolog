import classNames from 'classnames';
import type { HTMLAttributes, ReactNode } from 'react';
import styles from './quickFactsRow.module.scss';

export interface QuickFact {
    /** Short uppercase label for this fact (e.g. "Origin", "Year"). */
    label: ReactNode;
    /** The value/content to render under the label. */
    value: ReactNode;
    /** When true, renders the value at a larger weight/size — for headline numbers. */
    big?: boolean;
}

type PartProps = Record<string, unknown>;

export interface QuickFactsRowParts {
    root?: PartProps;
    cell?: PartProps;
    label?: PartProps;
    value?: PartProps;
}

export interface QuickFactsRowProps extends HTMLAttributes<HTMLDivElement> {
    /** Ordered list of facts to display. Renders as N equal columns. */
    items: QuickFact[];
    /** Parts API for sub-element customization. */
    parts?: QuickFactsRowParts;
    className?: string;
}

/**
 * QuickFactsRow — horizontal label+value strip used under hero titles.
 *
 *  ┌─────────────┬─────────────┬─────────────┐
 *  │ ORIGIN      │ YEAR        │ ENTRIES     │
 *  │ Survey · TH │ 1970        │ 3           │
 *  └─────────────┴─────────────┴─────────────┘
 *
 * Each item gets its own column with a small uppercase label above its value.
 * Use `big: true` on a fact to render its value at headline size (good for
 * single-number stats). Cells are separated by dashed dividers and wrap to a
 * single column on narrow viewports.
 *
 * @example
 * <QuickFactsRow items={[
 *   { label: 'Origin',  value: 'Survey · Thailand' },
 *   { label: 'Year',    value: 1970, big: true },
 *   { label: 'Entries', value: 3, big: true },
 * ]} />
 */
export default function QuickFactsRow({
    items,
    parts,
    className,
    style,
    ...props
}: QuickFactsRowProps) {
    if (!items || items.length === 0) return null;

    return (
        <div
            className={classNames(styles.row, className)}
            style={{
                // Equal columns based on item count
                gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))`,
                ...style,
            }}
            {...props}
            {...parts?.root}
        >
            {items.map((item, idx) => (
                <div key={idx} className={styles.cell} {...parts?.cell}>
                    <div className={styles.label} {...parts?.label}>
                        {item.label}
                    </div>
                    <div
                        className={classNames(styles.value, item.big && styles.big)}
                        {...parts?.value}
                    >
                        {item.value}
                    </div>
                </div>
            ))}
        </div>
    );
}
