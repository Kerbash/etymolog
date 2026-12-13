"use client";

import { useCallback, useRef, useMemo } from "react";
import type { CSSProperties } from "react";
import classNames from "classnames";
import styles from "./dataGallery.module.scss";
import type { GalleryContentProps } from "./types";
import { useKeyboardNavigation, useVirtualization, useGridColumns, useGroupedData } from "./hooks";
import CategoryHeader from "./CategoryHeader";
import ItemErrorBoundary from "../itemErrorBoundary/itemErrorBoundary";

/**
 * GalleryContent Component
 *
 * Renders the grid/list of items with optional virtualization and keyboard navigation.
 *
 * ## Grid Layout
 *
 * The grid layout is controlled via CSS custom properties:
 * - `--gallery-min-width`: Minimum item width (from minItemWidth prop)
 * - `--gallery-max-width`: Maximum item width (from maxItemWidth prop)
 * - `--gallery-gap`: Gap between items (from itemGap prop)
 *
 * The CSS uses `repeat(auto-fill, minmax(var(--min), var(--max)))` which:
 * - Creates as many columns as fit within the container
 * - Each column is at least minWidth and at most maxWidth
 * - With maxWidth='1fr' (default), items grow infinitely
 * - With a fixed maxWidth (e.g., '200px'), items have bounded growth
 *
 * ## Category Grouping
 *
 * When `groupBy` is provided, items are organized into collapsible categories
 * with optional custom headers.
 *
 * @template T - The type of data items being rendered
 */
export default function GalleryContent<T>({
    data,
    keyExtractor,
    renderItem,
    viewMode,
    itemGrow = false,
    minItemWidth = '160px',
    maxItemWidth = '1fr',
    itemGap = '1rem',

    // Keyboard navigation
    keyboardNavigation,
    onItemFocus,
    onItemActivate,

    // Virtualization
    virtualization,

    // Category grouping
    groupBy,
    renderCategoryHeader,
    categoryOrder = 'natural',
    collapsibleCategories = true,
    collapsedCategories = new Set<string>(),
    onCategoryToggle,
    showCategoryCount = true,

    contentHeader,

    // Styling
    styling = {},
}: GalleryContentProps<T>) {
    const containerRef = useRef<HTMLDivElement>(null);

    // Parse min width for calculations (remove 'px' or other units)
    const minWidthPx = useMemo(() => {
        const match = minItemWidth.match(/^(\d+(?:\.\d+)?)/);
        return match ? parseFloat(match[1]) : 160;
    }, [minItemWidth]);

    // Parse gap for calculations
    const gapPx = useMemo(() => {
        const match = itemGap.match(/^(\d+(?:\.\d+)?)/);
        if (!match) return 16; // Default 1rem = 16px
        const value = parseFloat(match[1]);
        // If it's rem, convert to px (assuming 16px base)
        if (itemGap.includes('rem')) return value * 16;
        return value;
    }, [itemGap]);

    // Calculate columns for keyboard navigation
    const columnsPerRow = useGridColumns({
        containerRef,
        minItemWidth: minWidthPx,
        gap: gapPx,
    });

    // Effective columns (1 for detailed view)
    const effectiveColumns = viewMode === 'detailed' ? 1 : columnsPerRow;

    // Grouped data
    const { elements, visibleItemCount, headerIndices: _headerIndices } = useGroupedData({
        data,
        groupBy,
        categoryOrder,
        collapsedCategories,
    });

    // Determine if we're in grouped mode
    const isGrouped = !!groupBy;

    // Handle item activation
    const handleItemActivate = useCallback((index: number) => {
        if (onItemActivate && data[index]) {
            onItemActivate(data[index], index);
        }
    }, [onItemActivate, data]);

    // Handle item focus
    const handleItemFocus = useCallback((index: number) => {
        if (onItemFocus && data[index]) {
            onItemFocus(data[index], index);
        }
    }, [onItemFocus, data]);

    // Keyboard navigation - use visible item count when grouped
    const {
        getItemProps,
        containerProps,
    } = useKeyboardNavigation({
        itemCount: isGrouped ? visibleItemCount : data.length,
        options: {
            ...keyboardNavigation,
            onItemActivate: handleItemActivate,
        },
        columnsPerRow: effectiveColumns,
        containerRef,
    });

    // Virtualization
    const {
        virtualItems,
        totalSize,
        isVirtualized,
    } = useVirtualization({
        items: data,
        options: virtualization,
        containerRef,
        columnsPerRow: effectiveColumns,
    });

    // CSS custom properties for grid
    const gridStyle = useMemo((): CSSProperties => ({
        '--gallery-min-width': minItemWidth,
        '--gallery-max-width': maxItemWidth,
        '--gallery-gap': itemGap,
    } as CSSProperties), [minItemWidth, maxItemWidth, itemGap]);

    // Render a single item
    const renderGalleryItem = useCallback((item: T, index: number, virtualStart?: number) => {
        const key = keyExtractor(item, index);
        const navEnabled = keyboardNavigation?.enabled !== false;
        const itemProps = navEnabled ? getItemProps(index) : null;

        const itemStyle: CSSProperties = virtualStart !== undefined ? {
            position: 'absolute',
            top: virtualStart,
            left: 0,
            right: 0,
        } : {};

        return (
            <div
                key={key}
                id={`gallery-item-${index}`}
                className={classNames(
                    styles.galleryItem,
                    itemGrow && styles.galleryItemGrow,
                    onItemActivate && styles.galleryItemClickable,
                    styling.card?.className
                )}
                style={{
                    ...itemStyle,
                    ...styling.card?.style,
                }}
                role="gridcell"
                aria-rowindex={Math.floor(index / effectiveColumns) + 1}
                aria-colindex={(index % effectiveColumns) + 1}
                // With keyboard nav OFF the wrapper is focusable only when the
                // gallery itself activates items; otherwise the rendered item
                // (a link card, a row with buttons) owns focus — a focusable
                // wrapper around it would be an invisible extra tab stop.
                tabIndex={itemProps ? itemProps.tabIndex : (onItemActivate ? 0 : undefined)}
                data-focused={itemProps?.['data-focused'] ?? false}
                onKeyDown={itemProps?.onKeyDown}
                ref={itemProps?.ref}
                onFocus={() => {
                    handleItemFocus(index);
                    itemProps?.onFocus?.();
                }}
                onClick={() => {
                    itemProps?.onClick?.();
                }}
            >
                <ItemErrorBoundary
                    resetKey={item}
                    label="gallery"
                    size={viewMode === 'compact' ? 'block' : 'compact'}
                    render={() => renderItem(item, index)}
                />
            </div>
        );
    }, [
        keyExtractor, getItemProps, keyboardNavigation, itemGrow,
        onItemActivate, styling, effectiveColumns, handleItemFocus, renderItem, viewMode
    ]);

    // If virtualized, render only visible items
    if (isVirtualized) {
        return (
            <div
                ref={containerRef}
                className={classNames(styles.content, styling.content?.className)}
                style={styling.content?.style}
                {...containerProps}
            >
                {contentHeader}
                <div
                    className={styles.virtualContainer}
                    style={{ height: totalSize }}
                >
                    <div
                        className={classNames(
                            styles.grid,
                            viewMode === 'compact' ? styles.gridCompact : styles.gridDetailed
                        )}
                        style={gridStyle}
                    >
                        {virtualItems.map((virtualItem) => {
                            const item = data[virtualItem.index];
                            return renderGalleryItem(item, virtualItem.index, virtualItem.start);
                        })}
                    </div>
                </div>
            </div>
        );
    }

    // Non-virtualized rendering with optional grouping
    if (isGrouped) {
        // Track the visible item index separately for keyboard navigation
        let visibleItemIdx = 0;

        return (
            <div
                ref={containerRef}
                className={classNames(styles.content, styling.content?.className)}
                style={styling.content?.style}
                {...containerProps}
            >
                {contentHeader}
                <div
                    className={classNames(
                        styles.grid,
                        viewMode === 'compact' ? styles.gridCompact : styles.gridDetailed
                    )}
                    style={gridStyle}
                    role="grid"
                    aria-rowcount={Math.ceil(visibleItemCount / effectiveColumns)}
                    aria-colcount={effectiveColumns}
                >
                    {elements.map((element) => {
                        if (element.type === 'header') {
                            return (
                                <CategoryHeader
                                    key={`header-${element.category}`}
                                    category={element.category}
                                    items={element.items}
                                    isCollapsed={element.isCollapsed}
                                    collapsible={collapsibleCategories}
                                    onToggle={onCategoryToggle}
                                    showCount={showCategoryCount}
                                    renderCustomHeader={renderCategoryHeader}
                                    styling={styling}
                                />
                            );
                        }
                        // element.type === 'item'
                        const currentVisibleIdx = visibleItemIdx++;
                        return renderGalleryItem(element.item, currentVisibleIdx);
                    })}
                </div>
            </div>
        );
    }

    // Non-grouped rendering
    return (
        <div
            ref={containerRef}
            className={classNames(styles.content, styling.content?.className)}
            style={styling.content?.style}
            {...containerProps}
        >
            {contentHeader}
            <div
                className={classNames(
                    styles.grid,
                    viewMode === 'compact' ? styles.gridCompact : styles.gridDetailed
                )}
                style={gridStyle}
                role="grid"
                aria-rowcount={Math.ceil(data.length / effectiveColumns)}
                aria-colcount={effectiveColumns}
            >
                {data.map((item, index) => renderGalleryItem(item, index))}
            </div>
        </div>
    );
}
