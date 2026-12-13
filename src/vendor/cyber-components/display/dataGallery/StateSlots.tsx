"use client";

import { useMemo } from "react";
import type { ReactNode } from "react";
import classNames from "classnames";
import styles from "./dataGallery.module.scss";
import type {
    DataGalleryStylingProps,
    EmptyStateRenderProps,
    LoadingStateRenderProps,
    ErrorStateRenderProps
} from "./types";
import SvgIcon from "../../graphics/decor/svgIcon/svgIcon";
import Button from "../../interactable/buttons/button";

// ============================================================================
// Loading State
// ============================================================================

interface LoadingSlotProps {
    loadingSlot?: ReactNode | ((props: LoadingStateRenderProps) => ReactNode);
    progress?: number;
    styling?: Pick<DataGalleryStylingProps, 'loadingState'>;
}

export function LoadingSlot({ loadingSlot, progress, styling }: LoadingSlotProps) {
    // If custom slot provided
    if (loadingSlot) {
        if (typeof loadingSlot === 'function') {
            return (
                <div
                    className={classNames(styles.stateSlot, styles.loadingSlot, styling?.loadingState?.className)}
                    style={styling?.loadingState?.style}
                    role="status"
                    aria-busy="true"
                    aria-live="polite"
                >
                    {loadingSlot({ progress })}
                </div>
            );
        }
        return (
            <div
                className={classNames(styles.stateSlot, styles.loadingSlot, styling?.loadingState?.className)}
                style={styling?.loadingState?.style}
                role="status"
                aria-busy="true"
                aria-live="polite"
            >
                {loadingSlot}
            </div>
        );
    }

    // Default loading state
    return (
        <div
            className={classNames(styles.stateSlot, styles.loadingSlot, styling?.loadingState?.className)}
            style={styling?.loadingState?.style}
            role="status"
            aria-busy="true"
            aria-live="polite"
        >
            <div className={styles.loadingSpinner} aria-hidden="true" />
            <span className={styles.loadingText}>Loading...</span>
            {progress !== undefined && (
                <div className={styles.loadingProgress}>
                    <div
                        className={styles.loadingProgressBar}
                        style={{ width: `${Math.round(progress * 100)}%` }}
                        role="progressbar"
                        aria-valuenow={Math.round(progress * 100)}
                        aria-valuemin={0}
                        aria-valuemax={100}
                    />
                </div>
            )}
        </div>
    );
}

// ============================================================================
// Error State
// ============================================================================

interface ErrorSlotProps {
    error: Error;
    errorSlot?: ReactNode | ((props: ErrorStateRenderProps) => ReactNode);
    onRetry?: () => void;
    styling?: Pick<DataGalleryStylingProps, 'errorState'>;
}

export function ErrorSlot({ error, errorSlot, onRetry, styling }: ErrorSlotProps) {
    // If custom slot provided
    if (errorSlot) {
        if (typeof errorSlot === 'function') {
            return (
                <div
                    className={classNames(styles.stateSlot, styles.errorSlot, styling?.errorState?.className)}
                    style={styling?.errorState?.style}
                    role="alert"
                >
                    {errorSlot({ error, onRetry })}
                </div>
            );
        }
        return (
            <div
                className={classNames(styles.stateSlot, styles.errorSlot, styling?.errorState?.className)}
                style={styling?.errorState?.style}
                role="alert"
            >
                {errorSlot}
            </div>
        );
    }

    // Default error state
    return (
        <div
            className={classNames(styles.stateSlot, styles.errorSlot, styling?.errorState?.className)}
            style={styling?.errorState?.style}
            role="alert"
        >
            <SvgIcon
                iconName="exclamation-triangle-fill"
                className={styles.errorIcon}
                size="2.5rem"
            />
            <p className={styles.errorMessage}>
                {error.message || 'An error occurred while loading data.'}
            </p>
            {onRetry && (
                <Button
                    onClick={onRetry}
                    className={styles.retryButton}
                >
                    Try Again
                </Button>
            )}
        </div>
    );
}

// ============================================================================
// Empty State
// ============================================================================

interface EmptySlotProps {
    emptySlot?: ReactNode | ((props: EmptyStateRenderProps) => ReactNode);
    emptyMessage?: string;
    noResultsMessage?: string;
    searchQuery?: string;
    hasActiveFilters?: boolean;
    styling?: Pick<DataGalleryStylingProps, 'emptyState'>;
}

export function EmptySlot({
    emptySlot,
    emptyMessage = 'No items found',
    noResultsMessage,
    searchQuery,
    hasActiveFilters = false,
    styling,
}: EmptySlotProps) {
    // Determine if this is a "no results" state or a true "empty" state
    const isNoResults = !!(searchQuery?.trim() || hasActiveFilters);

    // Build empty state render props
    const renderProps: EmptyStateRenderProps = useMemo(() => ({
        searchQuery,
        hasActiveFilters,
    }), [searchQuery, hasActiveFilters]);

    // If custom slot provided
    if (emptySlot) {
        if (typeof emptySlot === 'function') {
            return (
                <div
                    className={classNames(styles.stateSlot, styles.emptySlot, styling?.emptyState?.className)}
                    style={styling?.emptyState?.style}
                    role="status"
                >
                    {emptySlot(renderProps)}
                </div>
            );
        }
        return (
            <div
                className={classNames(styles.stateSlot, styles.emptySlot, styling?.emptyState?.className)}
                style={styling?.emptyState?.style}
                role="status"
            >
                {emptySlot}
            </div>
        );
    }

    // Default empty state
    const iconName = isNoResults ? 'search' : 'inbox';
    const message = isNoResults
        ? (noResultsMessage || `No results found${searchQuery ? ` for "${searchQuery}"` : ''}`)
        : emptyMessage;
    const subMessage = isNoResults
        ? 'Try adjusting your search or filters'
        : 'Items will appear here once added';

    return (
        <div
            className={classNames(styles.stateSlot, styles.emptySlot, styling?.emptyState?.className)}
            style={styling?.emptyState?.style}
            role="status"
        >
            <SvgIcon
                iconName={iconName}
                className={styles.emptyIcon}
                size="3rem"
            />
            <p className={styles.emptyMessage}>{message}</p>
            <p className={styles.emptySubMessage}>{subMessage}</p>
        </div>
    );
}
