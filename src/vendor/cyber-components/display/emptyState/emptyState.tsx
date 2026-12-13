import classNames from 'classnames';
import React, { type ReactNode } from 'react';

import { mergeProps } from '@vendor/utils-func/graphic';

import SvgIcon from '../../graphics/decor/svgIcon/svgIcon';
import styles from './emptyState.module.scss';

type PartProps = Record<string, unknown>;

/**
 * Parts API for {@link EmptyState}.
 *
 * | Part          | DOM target                                   |
 * |---------------|----------------------------------------------|
 * | `root`        | Outer `<div>` (the surface)                  |
 * | `icon`        | The `SvgIcon` wrapper `<div>`                |
 * | `title`       | The `<p class="title">` headline             |
 * | `description` | The `<p class="description">` supporting text|
 * | `action`      | The `<div>` holding the CTA slot             |
 *
 * Merge contract: defaults → consumer `parts.*`, via `mergeProps` (className
 * concatenates, style shallow-merges, `on*` handlers chain).
 */
export interface EmptyStateParts {
    root?: PartProps;
    icon?: PartProps;
    title?: PartProps;
    description?: PartProps;
    action?: PartProps;
}

export interface EmptyStateProps {
    /**
     * Bootstrap icon name (with or without the `bi-` prefix), rendered large
     * and DECORATIVE above the title — the title already carries the meaning,
     * so the icon is `aria-hidden` and never the only signal.
     */
    icon?: string;
    /** The headline. Say what is missing, not "No data". */
    title: ReactNode;
    /** Optional supporting line. Say what the user can do about it. */
    description?: ReactNode;
    /**
     * Optional call-to-action slot — typically a `Button`/`Link`. Rendered
     * below the description with its own spacing.
     */
    action?: ReactNode;
    /**
     * Announcement politeness. When set the root becomes `role="status"` with
     * the matching `aria-live`, so an empty state that REPLACES content (a
     * search that filtered everything out) is announced to screen readers.
     *
     * Leave unset (the default) for an empty state that is simply how the page
     * renders on first paint — announcing that is noise, because the user is
     * about to read it anyway.
     *
     * `'off'` keeps the `role="status"` semantics while suppressing the live
     * announcement, for a region that is polled rather than pushed.
     */
    ariaLive?: 'polite' | 'off';
    /** Extra class on the root surface. */
    className?: string;
    /**
     * Visual density.
     *
     * - `'default'` (the default) — the full centred panel shown above.
     * - `'compact'` — a single-line row (icon · title · description laid out
     *   horizontally, left-aligned, with tighter padding), for use inline in a
     *   list where a full panel would be too heavy (e.g. a per-item error
     *   placeholder). Only layout/size changes; colours are untouched.
     */
    size?: 'default' | 'compact';
    /** Parts API for sub-element customisation. See {@link EmptyStateParts}. */
    parts?: EmptyStateParts;
}

/**
 * EmptyState — the canonical "there is nothing here (yet)" surface.
 *
 *      ┌──────────────────────────────┐
 *      │             ✎                │  icon      (decorative)
 *      │      No words yet            │  title
 *      │  Add your first word to      │  description
 *      │  start the lexicon.          │
 *      │        [ New word ]          │  action
 *      └──────────────────────────────┘
 *
 * Two distinct situations both land here, and the copy is what separates them:
 * "nothing exists yet" (offer the CTA that creates the first one) and "your
 * filter matched nothing" (offer the action that clears the filter). Passing
 * an `action` for the first case and not the second is the single most common
 * mistake — a dead-end empty state.
 *
 * Semantic tokens only; no hardcoded colours, radii or shadows.
 *
 * @example
 * ```tsx
 * <EmptyState
 *     icon="journal-text"
 *     title="No words yet"
 *     description="Add your first word to start the lexicon."
 *     action={<Button as={Link} to={ROUTES.lexiconCreate}>New word</Button>}
 * />
 * ```
 */
export default function EmptyState({
    icon,
    title,
    description,
    action,
    ariaLive,
    className,
    size = 'default',
    parts,
}: EmptyStateProps) {
    const rootProps = mergeProps(
        {
            className: classNames(styles.root, size === 'compact' && styles.compact, className),
            // `role="status"` only when the consumer opted in — see `ariaLive`.
            ...(ariaLive ? { role: 'status' as const, 'aria-live': ariaLive } : {}),
        },
        parts?.root,
    );

    const iconProps = mergeProps({ className: styles.icon }, parts?.icon);
    const titleProps = mergeProps({ className: styles.title }, parts?.title);
    const descriptionProps = mergeProps({ className: styles.description }, parts?.description);
    const actionProps = mergeProps({ className: styles.action }, parts?.action);

    return (
        <div {...(rootProps as React.HTMLAttributes<HTMLDivElement>)}>
            {icon && (
                <div {...(iconProps as React.HTMLAttributes<HTMLDivElement>)}>
                    {/* Decorative: the title carries the meaning. */}
                    <SvgIcon iconName={icon} aria-hidden="true" />
                </div>
            )}
            <p {...(titleProps as React.HTMLAttributes<HTMLParagraphElement>)}>{title}</p>
            {description != null && (
                <p {...(descriptionProps as React.HTMLAttributes<HTMLParagraphElement>)}>
                    {description}
                </p>
            )}
            {action != null && (
                <div {...(actionProps as React.HTMLAttributes<HTMLDivElement>)}>{action}</div>
            )}
        </div>
    );
}
