"use client";

import { useCallback, useEffect, useRef, useState, useMemo } from "react";
import type { KeyboardNavigationOptions, VirtualizationOptions, CategoryGroup, GalleryElement } from "./types";

// ============================================================================
// useKeyboardNavigation Hook
// ============================================================================

interface UseKeyboardNavigationProps {
    itemCount: number;
    options?: KeyboardNavigationOptions;
    columnsPerRow?: number;
    containerRef: React.RefObject<HTMLElement>;
    onItemActivate?: (index: number) => void;
}

interface UseKeyboardNavigationReturn {
    focusedIndex: number;
    setFocusedIndex: (index: number) => void;
    getItemProps: (index: number) => {
        tabIndex: number;
        'data-focused': boolean;
        onKeyDown: (e: React.KeyboardEvent) => void;
        onFocus: () => void;
        onClick: () => void;
        ref: (el: HTMLElement | null) => void;
    };
    containerProps: {
        role: string;
        'aria-activedescendant'?: string;
        onKeyDown: (e: React.KeyboardEvent) => void;
    };
}

/**
 * Hook for managing keyboard navigation in a grid/list of items
 * Supports arrow keys, Home/End, Page Up/Down, and Enter/Space activation
 */
export function useKeyboardNavigation({
    itemCount,
    options = {},
    columnsPerRow = 1,
    containerRef: _containerRef,
    onItemActivate,
}: UseKeyboardNavigationProps): UseKeyboardNavigationReturn {
    const {
        enabled = true,
        mode = 'roving',
        wrapAround = true,
        homeEndKeys = true,
        pageUpDownKeys = true,
        pageJumpSize,
    } = options;

    const [focusedIndex, setFocusedIndex] = useState(-1);
    const itemRefs = useRef<Map<number, HTMLElement>>(new Map());

    // Calculate actual page jump size
    const actualPageJumpSize = useMemo(() => {
        return pageJumpSize ?? Math.max(columnsPerRow, 5);
    }, [pageJumpSize, columnsPerRow]);

    // Focus the element at the given index
    const focusItem = useCallback((index: number) => {
        if (index < 0 || index >= itemCount) return;

        setFocusedIndex(index);
        const element = itemRefs.current.get(index);
        if (element && mode === 'roving') {
            element.focus();
        }
    }, [itemCount, mode]);

    // Navigation helpers
    const navigateUp = useCallback(() => {
        if (focusedIndex < 0) {
            focusItem(0);
            return;
        }

        const newIndex = focusedIndex - columnsPerRow;
        if (newIndex >= 0) {
            focusItem(newIndex);
        } else if (wrapAround) {
            // Wrap to last row, same column
            const lastRowStart = Math.floor((itemCount - 1) / columnsPerRow) * columnsPerRow;
            const targetIndex = Math.min(lastRowStart + (focusedIndex % columnsPerRow), itemCount - 1);
            focusItem(targetIndex);
        }
    }, [focusedIndex, columnsPerRow, itemCount, wrapAround, focusItem]);

    const navigateDown = useCallback(() => {
        if (focusedIndex < 0) {
            focusItem(0);
            return;
        }

        const newIndex = focusedIndex + columnsPerRow;
        if (newIndex < itemCount) {
            focusItem(newIndex);
        } else if (wrapAround) {
            // Wrap to first row, same column
            const targetIndex = focusedIndex % columnsPerRow;
            focusItem(Math.min(targetIndex, itemCount - 1));
        }
    }, [focusedIndex, columnsPerRow, itemCount, wrapAround, focusItem]);

    const navigateLeft = useCallback(() => {
        if (focusedIndex < 0) {
            focusItem(0);
            return;
        }

        if (focusedIndex > 0) {
            focusItem(focusedIndex - 1);
        } else if (wrapAround) {
            focusItem(itemCount - 1);
        }
    }, [focusedIndex, itemCount, wrapAround, focusItem]);

    const navigateRight = useCallback(() => {
        if (focusedIndex < 0) {
            focusItem(0);
            return;
        }

        if (focusedIndex < itemCount - 1) {
            focusItem(focusedIndex + 1);
        } else if (wrapAround) {
            focusItem(0);
        }
    }, [focusedIndex, itemCount, wrapAround, focusItem]);

    const navigateToStart = useCallback(() => {
        focusItem(0);
    }, [focusItem]);

    const navigateToEnd = useCallback(() => {
        focusItem(itemCount - 1);
    }, [focusItem, itemCount]);

    const navigatePageUp = useCallback(() => {
        const newIndex = Math.max(0, focusedIndex - actualPageJumpSize);
        focusItem(newIndex);
    }, [focusedIndex, actualPageJumpSize, focusItem]);

    const navigatePageDown = useCallback(() => {
        const newIndex = Math.min(itemCount - 1, focusedIndex + actualPageJumpSize);
        focusItem(newIndex);
    }, [focusedIndex, itemCount, actualPageJumpSize, focusItem]);

    const activateItem = useCallback(() => {
        if (focusedIndex >= 0 && onItemActivate) {
            onItemActivate(focusedIndex);
        }
    }, [focusedIndex, onItemActivate]);

    // Container keyboard handler
    const handleContainerKeyDown = useCallback((e: React.KeyboardEvent) => {
        if (!enabled) return;

        switch (e.key) {
            case 'ArrowUp':
                e.preventDefault();
                navigateUp();
                break;
            case 'ArrowDown':
                e.preventDefault();
                navigateDown();
                break;
            case 'ArrowLeft':
                e.preventDefault();
                navigateLeft();
                break;
            case 'ArrowRight':
                e.preventDefault();
                navigateRight();
                break;
            case 'Home':
                if (homeEndKeys) {
                    e.preventDefault();
                    navigateToStart();
                }
                break;
            case 'End':
                if (homeEndKeys) {
                    e.preventDefault();
                    navigateToEnd();
                }
                break;
            case 'PageUp':
                if (pageUpDownKeys) {
                    e.preventDefault();
                    navigatePageUp();
                }
                break;
            case 'PageDown':
                if (pageUpDownKeys) {
                    e.preventDefault();
                    navigatePageDown();
                }
                break;
            case 'Enter':
            case ' ':
                if (focusedIndex >= 0) {
                    e.preventDefault();
                    activateItem();
                }
                break;
        }
    }, [
        enabled, navigateUp, navigateDown, navigateLeft, navigateRight,
        navigateToStart, navigateToEnd, navigatePageUp, navigatePageDown,
        homeEndKeys, pageUpDownKeys, focusedIndex, activateItem
    ]);

    // Item keyboard handler (for roving tabindex)
    const handleItemKeyDown = useCallback((_index: number) => (e: React.KeyboardEvent) => {
        if (!enabled || mode !== 'roving') return;
        handleContainerKeyDown(e);
    }, [enabled, mode, handleContainerKeyDown]);

    // Get props for each item
    const getItemProps = useCallback((index: number) => ({
        tabIndex: mode === 'roving' ? (focusedIndex === index ? 0 : -1) : 0,
        'data-focused': focusedIndex === index,
        onKeyDown: handleItemKeyDown(index),
        onFocus: () => setFocusedIndex(index),
        onClick: () => {
            setFocusedIndex(index);
            if (onItemActivate) onItemActivate(index);
        },
        ref: (el: HTMLElement | null) => {
            if (el) {
                itemRefs.current.set(index, el);
            } else {
                itemRefs.current.delete(index);
            }
        },
    }), [mode, focusedIndex, handleItemKeyDown, onItemActivate]);

    // Container props
    const containerProps = useMemo(() => ({
        role: 'grid',
        'aria-activedescendant': focusedIndex >= 0 ? `gallery-item-${focusedIndex}` : undefined,
        onKeyDown: mode === 'tab-only' ? handleContainerKeyDown : () => {},
    }), [focusedIndex, mode, handleContainerKeyDown]);

    // Reset focus when item count changes
    useEffect(() => {
        if (focusedIndex >= itemCount) {
            setFocusedIndex(Math.max(0, itemCount - 1));
        }
    }, [itemCount, focusedIndex]);

    return {
        focusedIndex,
        setFocusedIndex,
        getItemProps,
        containerProps,
    };
}

// ============================================================================
// useVirtualization Hook
// ============================================================================

interface UseVirtualizationProps<T> {
    items: T[];
    options?: VirtualizationOptions;
    containerRef: React.RefObject<HTMLElement>;
    columnsPerRow?: number;
}

interface VirtualItem {
    index: number;
    start: number;
    size: number;
    lane: number;
}

interface UseVirtualizationReturn<_T> {
    virtualItems: VirtualItem[];
    totalSize: number;
    isVirtualized: boolean;
    scrollToIndex: (index: number) => void;
    measureElement: (index: number) => (el: HTMLElement | null) => void;
}

/**
 * Hook for virtualizing large lists/grids
 * Only renders items visible in the viewport plus overscan
 */
export function useVirtualization<T>({
    items,
    options = {},
    containerRef,
    columnsPerRow = 1,
}: UseVirtualizationProps<T>): UseVirtualizationReturn<T> {
    const {
        enabled,
        autoEnableThreshold = 100,
        estimatedItemHeight = 200,
        overscan = 3,
    } = options;

    // Determine if virtualization should be active
    const isVirtualized = useMemo(() => {
        if (enabled !== undefined) return enabled;
        return items.length > autoEnableThreshold;
    }, [enabled, items.length, autoEnableThreshold]);

    const [scrollTop, setScrollTop] = useState(0);
    const [containerHeight, setContainerHeight] = useState(0);
    const measuredSizes = useRef<Map<number, number>>(new Map());

    // Handle scroll events
    useEffect(() => {
        if (!isVirtualized || !containerRef.current) return;

        const container = containerRef.current;

        const handleScroll = () => {
            setScrollTop(container.scrollTop);
        };

        const handleResize = () => {
            setContainerHeight(container.clientHeight);
        };

        // Initial measurement
        handleResize();

        container.addEventListener('scroll', handleScroll, { passive: true });
        window.addEventListener('resize', handleResize);

        return () => {
            container.removeEventListener('scroll', handleScroll);
            window.removeEventListener('resize', handleResize);
        };
    }, [isVirtualized, containerRef]);

    // Calculate row count
    const rowCount = useMemo(() => {
        return Math.ceil(items.length / columnsPerRow);
    }, [items.length, columnsPerRow]);

    // Calculate virtual items
    const { virtualItems, totalSize } = useMemo(() => {
        if (!isVirtualized) {
            // Return all items if not virtualized
            return {
                virtualItems: items.map((_, index) => ({
                    index,
                    start: 0,
                    size: estimatedItemHeight,
                    lane: index % columnsPerRow,
                })),
                totalSize: rowCount * estimatedItemHeight,
            };
        }

        // Calculate which rows are visible
        const rowHeight = estimatedItemHeight;
        const startRow = Math.max(0, Math.floor(scrollTop / rowHeight) - overscan);
        const endRow = Math.min(
            rowCount - 1,
            Math.ceil((scrollTop + containerHeight) / rowHeight) + overscan
        );

        const virtual: VirtualItem[] = [];

        for (let row = startRow; row <= endRow; row++) {
            for (let col = 0; col < columnsPerRow; col++) {
                const index = row * columnsPerRow + col;
                if (index < items.length) {
                    virtual.push({
                        index,
                        start: row * rowHeight,
                        size: measuredSizes.current.get(index) ?? rowHeight,
                        lane: col,
                    });
                }
            }
        }

        return {
            virtualItems: virtual,
            totalSize: rowCount * rowHeight,
        };
    }, [
        isVirtualized, items, scrollTop, containerHeight,
        estimatedItemHeight, overscan, columnsPerRow, rowCount
    ]);

    // Scroll to specific index
    const scrollToIndex = useCallback((index: number) => {
        if (!containerRef.current) return;

        const row = Math.floor(index / columnsPerRow);
        const targetScroll = row * estimatedItemHeight;

        containerRef.current.scrollTo({
            top: targetScroll,
            behavior: 'smooth',
        });
    }, [containerRef, columnsPerRow, estimatedItemHeight]);

    // Measure element size (for variable heights)
    const measureElement = useCallback((index: number) => (el: HTMLElement | null) => {
        if (el) {
            const size = el.getBoundingClientRect().height;
            if (measuredSizes.current.get(index) !== size) {
                measuredSizes.current.set(index, size);
            }
        }
    }, []);

    return {
        virtualItems,
        totalSize,
        isVirtualized,
        scrollToIndex,
        measureElement,
    };
}

// ============================================================================
// useDebounce Hook
// ============================================================================

/**
 * Hook for debouncing a value
 */
export function useDebounce<T>(value: T, delay: number): T {
    const [debouncedValue, setDebouncedValue] = useState(value);

    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedValue(value);
        }, delay);

        return () => {
            clearTimeout(timer);
        };
    }, [value, delay]);

    return debouncedValue;
}

// ============================================================================
// useGridColumns Hook
// ============================================================================

interface UseGridColumnsProps {
    containerRef: React.RefObject<HTMLElement>;
    minItemWidth: number;
    gap: number;
}

/**
 * Hook for calculating how many columns fit in a grid container
 */
export function useGridColumns({
    containerRef,
    minItemWidth,
    gap,
}: UseGridColumnsProps): number {
    const [columns, setColumns] = useState(1);

    useEffect(() => {
        if (!containerRef.current) return;

        const calculateColumns = () => {
            if (!containerRef.current) return;
            const containerWidth = containerRef.current.clientWidth;
            // Account for gaps: containerWidth = columns * itemWidth + (columns - 1) * gap
            // columns = (containerWidth + gap) / (minItemWidth + gap)
            const cols = Math.max(1, Math.floor((containerWidth + gap) / (minItemWidth + gap)));
            setColumns(cols);
        };

        calculateColumns();

        const resizeObserver = new ResizeObserver(calculateColumns);
        resizeObserver.observe(containerRef.current);

        return () => resizeObserver.disconnect();
    }, [containerRef, minItemWidth, gap]);

    return columns;
}

// ============================================================================
// useGroupedData Hook
// ============================================================================

interface UseGroupedDataProps<T> {
    data: T[];
    groupBy?: (item: T) => string;
    categoryOrder?: 'natural' | 'alphabetical' | string[];
    collapsedCategories: Set<string>;
}

interface UseGroupedDataReturn<T> {
    categoryGroups: CategoryGroup<T>[];
    elements: GalleryElement<T>[];
    visibleItemCount: number;
    headerIndices: Set<number>;
}

/**
 * Hook for grouping data by category
 * Returns interleaved headers and items for flat rendering
 */
export function useGroupedData<T>({
    data,
    groupBy,
    categoryOrder = 'natural',
    collapsedCategories,
}: UseGroupedDataProps<T>): UseGroupedDataReturn<T> {
    return useMemo(() => {
        // If no groupBy, return flat data
        if (!groupBy) {
            return {
                categoryGroups: [],
                elements: data.map((item, index) => ({ type: 'item' as const, item, index })),
                visibleItemCount: data.length,
                headerIndices: new Set<number>(),
            };
        }

        // Group items by category
        const groupMap = new Map<string, T[]>();
        const categoryOrderArray: string[] = [];

        data.forEach((item) => {
            const category = groupBy(item);
            if (!groupMap.has(category)) {
                groupMap.set(category, []);
                categoryOrderArray.push(category);
            }
            groupMap.get(category)!.push(item);
        });

        // Sort categories based on categoryOrder
        let sortedCategories: string[];
        if (categoryOrder === 'natural') {
            sortedCategories = categoryOrderArray;
        } else if (categoryOrder === 'alphabetical') {
            sortedCategories = [...categoryOrderArray].sort((a, b) => a.localeCompare(b));
        } else {
            // Explicit order - categories in array come first in that order
            const orderSet = new Set(categoryOrder);
            const inOrder = categoryOrder.filter(cat => groupMap.has(cat));
            const notInOrder = categoryOrderArray.filter(cat => !orderSet.has(cat));
            sortedCategories = [...inOrder, ...notInOrder];
        }

        // Build category groups
        const categoryGroups: CategoryGroup<T>[] = sortedCategories.map(category => ({
            category,
            items: groupMap.get(category) || [],
        }));

        // Build interleaved elements array
        const elements: GalleryElement<T>[] = [];
        const headerIndices = new Set<number>();
        let itemIndex = 0;

        for (const group of categoryGroups) {
            const isCollapsed = collapsedCategories.has(group.category);

            // Add header
            headerIndices.add(elements.length);
            elements.push({
                type: 'header',
                category: group.category,
                items: group.items,
                isCollapsed,
            });

            // Add items if not collapsed
            if (!isCollapsed) {
                for (const item of group.items) {
                    elements.push({ type: 'item', item, index: itemIndex });
                    itemIndex++;
                }
            } else {
                // Still increment itemIndex for collapsed items to maintain correct indices
                itemIndex += group.items.length;
            }
        }

        // Count visible items
        const visibleItemCount = elements.filter(el => el.type === 'item').length;

        return {
            categoryGroups,
            elements,
            visibleItemCount,
            headerIndices,
        };
    }, [data, groupBy, categoryOrder, collapsedCategories]);
}
