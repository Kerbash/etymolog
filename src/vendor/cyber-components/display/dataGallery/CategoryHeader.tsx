"use client";

import React, { useCallback } from "react";
import type { ReactNode } from "react";
import classNames from "classnames";
import styles from "./dataGallery.module.scss";
import type { DataGalleryStylingProps } from "./types";

interface CategoryHeaderProps<T> {
    category: string;
    items: T[];
    isCollapsed: boolean;
    collapsible: boolean;
    onToggle?: (category: string, isCollapsed: boolean) => void;
    showCount: boolean;
    renderCustomHeader?: (category: string, items: T[], isCollapsed: boolean) => ReactNode;
    styling?: Pick<DataGalleryStylingProps, 'categoryHeader'>;
}

/**
 * CategoryHeader Component
 * Renders a category header with optional collapse/expand functionality
 */
export default function CategoryHeader<T>({
    category,
    items,
    isCollapsed,
    collapsible,
    onToggle,
    showCount,
    renderCustomHeader,
    styling = {},
}: CategoryHeaderProps<T>) {
    const handleToggle = useCallback(() => {
        if (collapsible && onToggle) {
            onToggle(category, !isCollapsed);
        }
    }, [collapsible, onToggle, category, isCollapsed]);

    const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
        if (collapsible && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            handleToggle();
        }
    }, [collapsible, handleToggle]);

    // Custom renderer
    if (renderCustomHeader) {
        return (
            <div
                className={classNames(styles.categoryHeader, styling.categoryHeader?.className)}
                style={styling.categoryHeader?.style}
                role="rowheader"
                aria-expanded={collapsible ? !isCollapsed : undefined}
                aria-controls={collapsible ? `category-items-${category}` : undefined}
                tabIndex={collapsible ? 0 : undefined}
                onClick={collapsible ? handleToggle : undefined}
                onKeyDown={collapsible ? handleKeyDown : undefined}
            >
                {renderCustomHeader(category, items, isCollapsed)}
            </div>
        );
    }

    // Default header rendering
    return (
        <div
            className={classNames(styles.categoryHeader, styling.categoryHeader?.className)}
            style={styling.categoryHeader?.style}
            role="rowheader"
            aria-expanded={collapsible ? !isCollapsed : undefined}
            aria-controls={collapsible ? `category-items-${category}` : undefined}
        >
            {collapsible ? (
                <button
                    type="button"
                    className={classNames(styles.categoryToggle, styling.categoryHeader?.toggleClassName)}
                    onClick={handleToggle}
                    onKeyDown={handleKeyDown}
                    aria-label={`${isCollapsed ? 'Expand' : 'Collapse'} ${category}`}
                >
                    <svg
                        className={classNames(styles.categoryChevron, isCollapsed && styles.categoryChevronCollapsed)}
                        width="16"
                        height="16"
                        viewBox="0 0 16 16"
                        fill="none"
                        aria-hidden="true"
                    >
                        <path
                            d="M4 6L8 10L12 6"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        />
                    </svg>
                    <h3 className={classNames(styles.categoryTitle, styling.categoryHeader?.titleClassName)}>
                        {category}
                    </h3>
                    {showCount && (
                        <span className={styles.categoryCount}>
                            ({items.length})
                        </span>
                    )}
                </button>
            ) : (
                <>
                    <h3 className={classNames(styles.categoryTitle, styling.categoryHeader?.titleClassName)}>
                        {category}
                    </h3>
                    {showCount && (
                        <span className={styles.categoryCount}>
                            ({items.length})
                        </span>
                    )}
                </>
            )}
        </div>
    );
}
