"use client";

import React, { useState, useCallback, useEffect, useMemo } from "react";
import classNames from "classnames";
import styles from "./dataGallery.module.scss";
import type { GalleryToolbarProps, GalleryViewMode } from "./types";
import { useDebounce } from "./hooks";

// Cyber-components imports
import SvgIcon from "../../graphics/decor/svgIcon/svgIcon";
import IconButton from "../../interactable/buttons/iconButton/iconButton";
import DropDownSmall from "../../container/dropDownSmall/dropDownSmall";
import ExpandableContainer from "../../container/expandableContainer/expandableContainer";

/**
 * GalleryToolbar Component
 * Renders the search, filter, sort, view toggle, and results-per-page controls
 */
export default function GalleryToolbar({
    // Search props
    searchFn,
    searchQuery: controlledSearchQuery,
    onSearchQueryChange,
    searchPlaceholder = "Search...",
    searchDebounceMs = 300,
    showSearchIcon = true,

    // Filter props
    filterMenu,
    filterMenuRef,
    filterButtonLabel = "Filter options",

    // Sort props
    sortOptions,
    sortBy,
    setSortBy,
    sortLabel = "Sort by:",

    // View toggle props
    showViewToggle = false,
    viewMode,
    setViewMode,
    detailedViewLabel = "List view",
    compactViewLabel = "Grid view",

    // Results per page props
    showResultsPerPage = false,
    maxResultPerPage,
    setMaxResultPerPage,
    maxResultOptions = [],

    // Result count props
    totalCount,
    totalCountIsLowerBound = false,
    filteredCount,

    // Toolbar slots
    toolbarStartSlot,
    toolbarEndSlot,

    // Styling
    styling = {},
}: GalleryToolbarProps) {
    // Internal search state for uncontrolled mode
    const [internalSearchQuery, setInternalSearchQuery] = useState("");
    const [isFilterOpen, setIsFilterOpen] = useState(false);

    // Determine controlled vs uncontrolled
    const searchQuery = controlledSearchQuery ?? internalSearchQuery;
    const setSearchQuery = onSearchQueryChange ?? setInternalSearchQuery;

    // Debounced search value
    const debouncedSearchQuery = useDebounce(searchQuery, searchDebounceMs);

    // Trigger search when debounced value changes
    useEffect(() => {
        if (searchFn) {
            const filterValue = filterMenuRef?.current?.getValue?.();
            searchFn(debouncedSearchQuery, filterValue);
        }
    }, [debouncedSearchQuery, searchFn, filterMenuRef]);

    // Handle search input change
    const handleSearchChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
        setSearchQuery(e.target.value);
    }, [setSearchQuery]);

    // Handle filter apply
    const handleFilterApply = useCallback(() => {
        if (searchFn && filterMenuRef?.current) {
            const filterValue = filterMenuRef.current.getValue();
            searchFn(searchQuery, filterValue);
        }
        setIsFilterOpen(false);
    }, [searchFn, filterMenuRef, searchQuery]);

    // Handle sort change
    const handleSortChange = useCallback((value: string) => {
        if (setSortBy) {
            setSortBy(value);
        }
    }, [setSortBy]);

    // Handle view mode change
    const handleViewModeChange = useCallback((mode: GalleryViewMode) => {
        if (setViewMode) {
            setViewMode(mode);
        }
    }, [setViewMode]);

    // Handle results per page change
    const handleResultsPerPageChange = useCallback((value: number) => {
        if (setMaxResultPerPage) {
            setMaxResultPerPage(value);
        }
    }, [setMaxResultPerPage]);

    // Compute result count text
    const resultCountText = useMemo(() => {
        // A capped count is a lower bound: say so rather than print it as exact.
        const total = totalCountIsLowerBound ? `${totalCount}+` : `${totalCount}`;
        if (filteredCount !== undefined && totalCount !== undefined) {
            return `${filteredCount} of ${total}`;
        }
        if (totalCount !== undefined) {
            return `${total} items`;
        }
        return null;
    }, [filteredCount, totalCount, totalCountIsLowerBound]);

    // Find selected sort option for display
    const selectedSortOption = useMemo(() => {
        return sortOptions?.find(opt => opt.value === sortBy);
    }, [sortOptions, sortBy]);

    return (
        <div
            className={classNames(styles.toolbar, styling.toolbar?.className)}
            style={styling.toolbar?.style}
        >
            {/* Start slot: Custom content before search */}
            {toolbarStartSlot}

            {/* Left section: Search + Filter */}
            <div className={styles.toolbarLeft}>
                {/* Search Input */}
                {searchFn && (
                    <div
                        className={classNames(styles.searchContainer, styling.searchInput?.className)}
                        style={styling.searchInput?.style}
                    >
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={handleSearchChange}
                            placeholder={searchPlaceholder}
                            className={classNames(styles.searchInput, styling.searchInput?.inputClassName)}
                            style={styling.searchInput?.inputStyle}
                            aria-label={searchPlaceholder}
                        />
                        {showSearchIcon && (
                            <SvgIcon
                                iconName="search"
                                size="1rem"
                                className={styles.searchIcon}
                            />
                        )}
                    </div>
                )}

                {/* Filter Button with Expandable Menu */}
                {filterMenu && (
                    <div
                        className={classNames(
                            styles.filterButton,
                            styling.filterButton?.className
                        )}
                        style={styling.filterButton?.style}
                    >
                        <ExpandableContainer
                            main={
                                <IconButton
                                    iconName="funnel"
                                    aria-label={filterButtonLabel}
                                    aria-expanded={isFilterOpen}
                                    onClick={(e) => {
                                        e.stopPropagation();
                                    }}
                                />
                            }
                            isOpen={isFilterOpen}
                            setIsOpen={setIsFilterOpen}
                            isAbsolutePosition={true}
                            chevronLocation="none"
                        >
                            <div className={styles.filterDropdown}>
                                {filterMenu}
                                <div style={{ marginTop: '0.75rem', display: 'flex', justifyContent: 'flex-end' }}>
                                    <IconButton
                                        iconName="check-lg"
                                        onClick={handleFilterApply}
                                    >
                                        Apply
                                    </IconButton>
                                </div>
                            </div>
                        </ExpandableContainer>
                    </div>
                )}
            </div>

            {/* Right section: Sort, View Toggle, Results per page, Count */}
            <div className={styles.toolbarRight}>
                {/* Sort Dropdown */}
                {sortOptions && sortOptions.length > 0 && setSortBy && (
                    <div
                        className={classNames(styles.sortContainer, styling.sortDropdown?.className)}
                        style={styling.sortDropdown?.style}
                    >
                        {sortLabel && <span className={styles.sortLabel}>{sortLabel}</span>}
                        <DropDownSmall
                            toggleBtn={
                                <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                                    {selectedSortOption?.displayComponent ?? 'Select...'}
                                </span>
                            }
                            showCaret={true}
                            contentPin="bottom-end"
                        >
                            {sortOptions.map((option) => (
                                <button
                                    key={option.value}
                                    onClick={() => handleSortChange(option.value)}
                                    style={{
                                        display: 'block',
                                        width: '100%',
                                        padding: '0.5rem 0.75rem',
                                        textAlign: 'left',
                                        background: sortBy === option.value ? 'var(--bg-secondary)' : 'transparent',
                                        border: 'none',
                                        cursor: 'pointer',
                                    }}
                                >
                                    {option.displayComponent}
                                </button>
                            ))}
                        </DropDownSmall>
                    </div>
                )}

                {/* View Mode Toggle */}
                {showViewToggle && setViewMode && (
                    <div
                        className={classNames(styles.viewToggle, styling.viewToggle?.className)}
                        style={styling.viewToggle?.style}
                        role="group"
                        aria-label="View mode"
                    >
                        <button
                            type="button"
                            className={classNames(
                                styles.viewButton,
                                viewMode === 'detailed' && styles.viewButtonActive,
                                styling.viewToggle?.buttonClassName,
                                viewMode === 'detailed' && styling.viewToggle?.activeButtonClassName
                            )}
                            onClick={() => handleViewModeChange('detailed')}
                            aria-pressed={viewMode === 'detailed'}
                            aria-label={detailedViewLabel}
                            title={detailedViewLabel}
                        >
                            <SvgIcon iconName="list" size="1.25rem" />
                        </button>
                        <button
                            type="button"
                            className={classNames(
                                styles.viewButton,
                                viewMode === 'compact' && styles.viewButtonActive,
                                styling.viewToggle?.buttonClassName,
                                viewMode === 'compact' && styling.viewToggle?.activeButtonClassName
                            )}
                            onClick={() => handleViewModeChange('compact')}
                            aria-pressed={viewMode === 'compact'}
                            aria-label={compactViewLabel}
                            title={compactViewLabel}
                        >
                            <SvgIcon iconName="grid-3x3-gap" size="1.25rem" />
                        </button>
                    </div>
                )}

                {/* Results per Page */}
                {showResultsPerPage && maxResultOptions.length > 0 && setMaxResultPerPage && (
                    <div
                        className={classNames(styles.resultsPerPage, styling.resultsPerPage?.className)}
                        style={styling.resultsPerPage?.style}
                    >
                        <span>Show:</span>
                        <DropDownSmall
                            toggleBtn={<span>{maxResultPerPage}</span>}
                            showCaret={true}
                            contentPin="bottom-end"
                        >
                            {maxResultOptions.map((option) => (
                                <button
                                    key={option}
                                    onClick={() => handleResultsPerPageChange(option)}
                                    style={{
                                        display: 'block',
                                        width: '100%',
                                        padding: '0.5rem 0.75rem',
                                        textAlign: 'left',
                                        background: maxResultPerPage === option ? 'var(--bg-secondary)' : 'transparent',
                                        border: 'none',
                                        cursor: 'pointer',
                                    }}
                                >
                                    {option}
                                </button>
                            ))}
                        </DropDownSmall>
                    </div>
                )}

                {/* Result Count */}
                {resultCountText && (
                    <span className={styles.resultCount}>
                        {resultCountText}
                    </span>
                )}

                {/* End slot: Custom content after all controls */}
                {toolbarEndSlot}
            </div>
        </div>
    );
}
