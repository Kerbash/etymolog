"use client";

import { useState, useMemo, useId, useCallback, useEffect, useRef } from "react";
import classNames from "classnames";
import { motion } from "motion/react";
import getThemeHelper from "@vendor/utils-func/graphic/theme/getThemeHelper";
import styles from "./dataGallery.module.scss";
import type { DataGalleryProps, GalleryViewMode } from "./types";
import {
    dataGalleryThemeLib,
    type DataGalleryAnimatedState,
} from "./theme";

// Sub-components
import GalleryToolbar from "./GalleryToolbar";
import GalleryContent from "./GalleryContent";
import GalleryPagination from "./GalleryPagination";
import { LoadingSlot, ErrorSlot, EmptySlot } from "./StateSlots";

/**
 * DataGallery Component
 *
 * A flexible, presentation-only gallery/grid display component for rendering
 * collections of data with support for:
 * - Search with custom filter menu
 * - Compact/detailed view toggle
 * - Sorting
 * - Pagination with editable page input for direct navigation
 * - Bounded grid layout via minItemWidth/maxItemWidth for uniform card sizing
 * - Keyboard navigation (roving tabindex or tab-only)
 * - Virtualization for large datasets
 * - Custom loading/error/empty state slots
 *
 * The component is fully controlled — all state management (pagination,
 * search, sorting, data fetching) is handled by the parent component.
 *
 * ---
 *
 * ## Table of Contents
 *
 * 1. Standard Usage Pattern
 * 2. Grid Layout
 * 3. Pagination
 *
 * ---
 *
 * ## 1. Standard Usage Pattern
 *
 * DataGallery is presentation-only. The parent component owns ALL state
 * and data fetching. Follow this pattern for consistent behavior:
 *
 * ### State Management
 *
 * | State             | Purpose                                   |
 * |-------------------|-------------------------------------------|
 * | `data`            | Already-paginated array of items           |
 * | `isLoading`       | True while fetching (initial or refetch)   |
 * | `error`           | Error object or null                       |
 * | `page`            | Current page number                        |
 * | `maxPage`         | Total pages from API                       |
 * | `sortBy`          | Current sort value                         |
 * | `inputQuery`      | Display value for search input             |
 * | `searchQuery`     | Actual value sent to API (set by searchFn) |
 *
 * ### Loading Behavior
 *
 * Use a single `isLoading` boolean for ALL loading states (initial load,
 * page change, sort change, search). When `isLoading` is true, DataGallery
 * replaces the content grid with the `loadingSlot` but **keeps the toolbar
 * visible** (search bar, sort, view toggle, filters). This lets users see
 * and modify their search query even while results are loading.
 *
 * **DO NOT** implement custom refetch overlays, dimming, or "keep old data
 * visible" patterns. The standard behavior is a full swap to the loading
 * state on every fetch — this is simple, predictable, and consistent.
 * The toolbar persistence is handled internally by DataGallery.
 *
 * The ONE supported exception is the `keepContentWhileRefetching` flag. The
 * loading swap changes the state-slot key, which unmounts and remounts every
 * row; a gallery whose rows own interactive state (an open actions menu, an
 * inline editor, uncommitted input) must not do that on a refetch. Setting the
 * flag keeps the existing rows mounted for the duration of the refetch — it is
 * a REMOUNT fix, not a dimming/overlay pattern, and it still leaves the
 * initial-load spinner and the error/empty slots alone.
 *
 * ### Fetch Pattern
 *
 * ```tsx
 * const fetchData = useCallback(async (fetchPage: number) => {
 *   abortControllerRef.current?.abort();
 *   const controller = new AbortController();
 *   abortControllerRef.current = controller;
 *
 *   setIsLoading(true);
 *   setError(null);
 *
 *   try {
 *     const response = await fetch(url, { signal: controller.signal });
 *     const data = await response.json();
 *     setItems(data.items);
 *     setMaxPage(data.pagination.totalPages);
 *   } catch (err) {
 *     if (err instanceof DOMException && err.name === 'AbortError') return;
 *     setError(err instanceof Error ? err : new Error('Unknown error'));
 *   } finally {
 *     if (!controller.signal.aborted) setIsLoading(false);
 *   }
 * }, [sortBy, searchQuery, resultsPerPage]);
 *
 * // Filter changes (sort, search, resultsPerPage) reset to page 1:
 * useEffect(() => { setPage(1); fetchData(1); }, [fetchData]);
 *
 * // Pagination is imperative (no effect):
 * const handleSetPage = (p: number) => { setPage(p); fetchData(p); };
 * ```
 *
 * ### Search: Separated Display vs API Values
 *
 * Use two values for search to keep the input responsive while debouncing
 * API calls:
 * - `inputQuery` — what the user sees (updates every keystroke via `onSearchQueryChange`)
 * - `searchQuery` — what triggers fetches (updated only by debounced `searchFn`)
 *
 * ### Custom State Slots
 *
 * Provide `loadingSlot`, `errorSlot`, and `emptySlot` as render functions
 * using `Spinner` from cyber-components and centered layout via utils-styles:
 *
 * ```tsx
 * const loadingSlot = useCallback(() => (
 *   <div className={classNames(flex.flexColumn, flex.flexCenter, flex.flexGapM)}>
 *     <Spinner size="2rem" />
 *     <span>Loading...</span>
 *   </div>
 * ), []);
 * ```
 *
 * ---
 *
 * ## 2. Grid Layout
 *
 * The grid uses CSS `repeat(auto-fill, minmax(min, max))` pattern:
 * - `minItemWidth`: Minimum width before wrapping to fewer columns (default: '160px')
 * - `maxItemWidth`: Maximum width items can grow to (default: '1fr' for infinite growth)
 *
 * Setting both creates bounded growth where cards have uniform size:
 * ```tsx
 * <DataGallery minItemWidth="160px" maxItemWidth="200px" ... />
 * ```
 *
 * ---
 *
 * ## 3. Pagination
 *
 * The pagination includes an editable input allowing users to type a page number
 * and press Enter (or blur) to navigate directly. Invalid values are clamped.
 *
 * ---
 *
 * @template T - The type of data items in the gallery
 *
 * @example
 * ```tsx
 * <DataGallery
 *   data={items}
 *   keyExtractor={(item) => item.id}
 *   renderDetailed={(item) => <DetailedCard item={item} />}
 *   renderCompact={(item) => <CompactCard item={item} />}
 *   minItemWidth="160px"
 *   maxItemWidth="200px"
 *   searchFn={(query) => setSearchQuery(query)}
 *   searchQuery={inputQuery}
 *   onSearchQueryChange={setInputQuery}
 *   searchDebounceMs={500}
 *   isLoading={isLoading}
 *   loadingSlot={loadingSlot}
 *   error={error}
 *   errorSlot={errorSlot}
 *   emptySlot={emptySlot}
 *   curPage={page}
 *   setCurPage={handleSetPage}
 *   maxPage={totalPages}
 *   viewMode={viewMode}
 *   setViewMode={setViewMode}
 * />
 * ```
 */
export default function DataGallery<T>({
    // Data
    data,
    keyExtractor,

    // Renderers
    renderDetailed,
    renderCompact,
    itemGrow = false,
    minItemWidth = '160px',
    maxItemWidth = '1fr',
    itemGap = '1rem',

    // Toolbar slots
    toolbarStartSlot,
    toolbarEndSlot,
    contentHeader,

    // Search
    searchFn,
    searchQuery,
    onSearchQueryChange,
    searchPlaceholder = "Search...",
    searchDebounceMs = 500,
    showSearchIcon = true,

    // Filter
    filterMenu,
    filterMenuRef,
    filterButtonLabel = "Filter options",

    // Sorting
    sortOptions,
    sortBy,
    setSortBy,
    sortLabel = "Sort by:",

    // View mode
    showDisplaySwitch = false,
    viewMode: controlledViewMode,
    setViewMode: controlledSetViewMode,
    defaultViewMode = 'detailed',
    detailedViewLabel = "List view",
    compactViewLabel = "Grid view",

    // Pagination
    curPage = 1,
    setCurPage,
    maxPage = 1,
    maxResultPerPage,
    setMaxResultPerPage,
    maxResultOptions,
    totalCount,
    totalCountIsLowerBound,
    showResultsPerPage,

    // State slots
    isLoading = false,
    loadingSlot,
    loadingProgress,
    keepContentWhileRefetching = false,
    error,
    errorSlot,
    onRetry,
    emptySlot,
    emptyMessage = "No items found",
    noResultsMessage,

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
    collapsibleCategories,
    defaultCollapsedCategories = [],
    collapsedCategories: controlledCollapsedCategories,
    onCategoryToggle,
    showCategoryCount = true,

    // Styling
    styling = {},

    // Theming — controls the loading↔error↔empty↔content swap animation.
    // `"basic"` keeps existing behaviour with a subtle fade; `"none"` opts out.
    themeType = "basic",

    // Accessibility
    ariaLabel,
    ariaLabelledBy,
    ariaDescribedBy,
}: DataGalleryProps<T>) {
    // Generate unique ID for accessibility
    const galleryId = useId();

    // Internal view mode state (for uncontrolled mode)
    const [internalViewMode, setInternalViewMode] = useState<GalleryViewMode>(defaultViewMode);

    // Determine controlled vs uncontrolled view mode
    const viewMode = controlledViewMode ?? internalViewMode;
    const setViewMode = controlledSetViewMode ?? setInternalViewMode;

    // Internal collapsed categories state (for uncontrolled mode)
    const [internalCollapsedCategories, setInternalCollapsedCategories] = useState<Set<string>>(
        () => new Set(defaultCollapsedCategories)
    );

    // Determine controlled vs uncontrolled collapsed state
    const collapsedCategories = controlledCollapsedCategories ?? internalCollapsedCategories;

    // Determine if categories should be collapsible (default: true when groupBy provided)
    const effectiveCollapsibleCategories = collapsibleCategories ?? !!groupBy;

    // Handle category toggle
    const handleCategoryToggle = useCallback((category: string, isCollapsed: boolean) => {
        // Update internal state if uncontrolled
        if (!controlledCollapsedCategories) {
            setInternalCollapsedCategories(prev => {
                const next = new Set(prev);
                if (isCollapsed) {
                    next.add(category);
                } else {
                    next.delete(category);
                }
                return next;
            });
        }
        // Call user callback
        onCategoryToggle?.(category, isCollapsed);
    }, [controlledCollapsedCategories, onCategoryToggle]);

    // Get the appropriate render function based on view mode
    const renderItem = useMemo(() => {
        if (viewMode === 'compact' && renderCompact) {
            return renderCompact;
        }
        return renderDetailed;
    }, [viewMode, renderCompact, renderDetailed]);

    // Determine if we should show results per page
    const shouldShowResultsPerPage = useMemo(() => {
        if (showResultsPerPage !== undefined) return showResultsPerPage;
        return !!maxResultOptions && maxResultOptions.length > 0 && !!setMaxResultPerPage;
    }, [showResultsPerPage, maxResultOptions, setMaxResultPerPage]);

    // Check if filters are active (for empty state messaging)
    const hasActiveFilters = useMemo(() => {
        if (!filterMenuRef?.current) return false;
        const filterValue = filterMenuRef.current.getValue?.();
        return filterValue !== undefined && filterValue !== null;
    }, [filterMenuRef]);

    // "Has the consumer ever finished a fetch?" latch.
    //
    // Without this latch, ANY consumer with a buggy fetch (the canonical
    // example: `finally { setIsLoading(false) }` without an abort guard)
    // can flash the empty state during a StrictMode double-mount or any
    // rapid re-fetch. The race: fetch A aborts → its finally still
    // flips isLoading=false → DataGallery sees `isLoading=false +
    // data.length===0` → renders the empty slot → fetch B starts and
    // sets isLoading=true → spinner. The flash is ~1 frame but enough
    // to be visible.
    //
    // The fix here is defensive at the DataGallery boundary: until we
    // have observed isLoading transition from true → false at least
    // once, treat an empty `data` array as "still loading" rather than
    // "truly empty". The initial-load spinner stays visible until the
    // consumer's first completed fetch lands data (or an explicit
    // false-with-no-data, which we accept as "I've fetched and there
    // really is nothing"). Subsequent fetches go through the regular
    // `isLoading` flag.
    //
    // This is a paranoid backstop, not a contract change — well-behaved
    // consumers still work the same way. It just means a sloppy
    // consumer can't punch through and show "no items found" before
    // its first fetch completes.
    //
    // IMPORTANT: this latch is React STATE, not a ref. A ref updated inside
    // an effect does not trigger a re-render, so when the very first fetch
    // resolves with an EMPTY data array the sequence was:
    //   render(isLoading=false, data=[]) -> effectiveIsLoading=true (ref
    //   still false) -> spinner -> effect flips ref true -> no re-render ->
    //   spinner stuck FOREVER.
    // Non-empty first results dodged it (data.length===0 was false), so the
    // bug only ever surfaced as an "infinite spinner on an empty collection"
    // (e.g. a collection with zero items). Using state means the latch
    // flip re-renders and the empty slot finally shows. The anti-flash guard
    // below is preserved: during the genuine initial load `isLoading` is true,
    // and an empty array is treated as "still loading" until this latch flips.
    const [hasFetchedOnce, setHasFetchedOnce] = useState(false);
    useEffect(() => {
        if (!isLoading && !hasFetchedOnce) {
            // Latches on first observed transition out of loading. One-way —
            // a subsequent isLoading=true means "refetching", not "initial
            // load", and the latch stays set.
            setHasFetchedOnce(true);
        }
    }, [isLoading, hasFetchedOnce]);
    // Treat the very first render (before any isLoading=false has been
    // observed) as still loading, unless the consumer explicitly says
    // we're not loading AND has shipped a non-empty data array (which
    // counts as evidence a fetch completed).
    const effectiveIsLoading = isLoading || (!hasFetchedOnce && data.length === 0 && !error);

    // `keepContentWhileRefetching` — hold the content slot across a REFETCH.
    //
    // The state-slot below is keyed on `state`, so every content→loading→content
    // round trip is a full UNMOUNT + remount of GalleryContent and every row
    // inside it, no matter how stable `keyExtractor` is. Rows that own
    // interactive state lose it, and rows that own PORTALLED state (an open
    // DropDownSmall panel lives in `document.body`) can strand it.
    //
    // Opted-in galleries keep the already-rendered content on screen for the
    // duration of the refetch. Deliberately narrow: it needs a completed first
    // fetch (`hasFetchedOnce`), actual content to keep (`data.length > 0`) and
    // no error, so the initial-load spinner and the error/empty slots behave
    // exactly as before. `aria-busy` below still reports the in-flight fetch
    // from `effectiveIsLoading`, not from `state`.
    const isRefetchOverContent =
        keepContentWhileRefetching && hasFetchedOnce && !error && data.length > 0;

    // Discriminator for the state-slot swap. AnimatePresence keys on this
    // string so each transition (loading→content, content→loading, etc.)
    // is detected as a child swap and runs the configured exit/enter motion.
    const state: DataGalleryAnimatedState = effectiveIsLoading && !isRefetchOverContent
        ? "loading"
        : error
            ? "error"
            : data.length === 0
                ? "empty"
                : "content";

    // Resolve the chosen motion theme. `getThemeHelper` calls every
    // `getAnimateProps` with the supplied params and returns a spread-ready
    // {initial, animate, exit, transition} bundle under `theme.stateSlot`.
    const theme = getThemeHelper(dataGalleryThemeLib, themeType, {state});

    // Skip the enter animation on the very first paint (so the initial spinner
    // doesn't pop in on page load), but animate every subsequent state swap.
    // Replaces the old `AnimatePresence initial={false}`.
    const hasRenderedRef = useRef(false);
    useEffect(() => {
        hasRenderedRef.current = true;
    }, []);

    // Layout pinning rules — preserved from the previous early-return shape:
    // - Toolbar stays out of AnimatePresence so it doesn't fade alongside
    //   the slot (and stays hidden during the error branch as before).
    // - Pagination only renders for the content state (hidden during refetch
    //   too — `effectiveIsLoading` already covers that).
    const showToolbar = state !== "error";
    const showPagination = state === "content" && !!setCurPage && maxPage > 1;
    const filteredCount = state === "content" ? data.length : 0;

    return (
        <div
            className={classNames(styles.container, styling.container?.className)}
            style={styling.container?.style}
            role="region"
            aria-label={ariaLabel || "Gallery"}
            aria-labelledby={ariaLabelledBy}
            aria-describedby={ariaDescribedBy}
            // Reports the FETCH, not the slot: with
            // `keepContentWhileRefetching` the content stays on screen during a
            // refetch, and assistive tech must still be told the region is busy.
            aria-busy={effectiveIsLoading ? "true" : undefined}
            id={state === "content" ? `gallery-${galleryId}` : undefined}
        >
            {showToolbar && (
                <GalleryToolbar
                    searchFn={searchFn}
                    searchQuery={searchQuery}
                    onSearchQueryChange={onSearchQueryChange}
                    searchPlaceholder={searchPlaceholder}
                    searchDebounceMs={searchDebounceMs}
                    showSearchIcon={showSearchIcon}
                    filterMenu={filterMenu}
                    filterMenuRef={filterMenuRef}
                    filterButtonLabel={filterButtonLabel}
                    sortOptions={sortOptions}
                    sortBy={sortBy}
                    setSortBy={setSortBy}
                    sortLabel={sortLabel}
                    showViewToggle={showDisplaySwitch}
                    viewMode={viewMode}
                    setViewMode={setViewMode}
                    detailedViewLabel={detailedViewLabel}
                    compactViewLabel={compactViewLabel}
                    showResultsPerPage={shouldShowResultsPerPage}
                    maxResultPerPage={maxResultPerPage}
                    setMaxResultPerPage={setMaxResultPerPage}
                    maxResultOptions={maxResultOptions}
                    totalCount={totalCount}
                    totalCountIsLowerBound={totalCountIsLowerBound}
                    filteredCount={filteredCount}
                    toolbarStartSlot={toolbarStartSlot}
                    toolbarEndSlot={toolbarEndSlot}
                    styling={styling}
                />
            )}

            {/*
             * State-slot swap (loading↔error↔empty↔content). A keyed `motion.div`
             * swaps SYNCHRONOUSLY on state change — React unmounts the old slot and
             * mounts the new one in the same commit, which then plays its enter
             * animation. We deliberately do NOT wrap this in `AnimatePresence`: an
             * exit animation keeps the old slot mounted until the exit completes,
             * which (a) adds a gap where neither slot is visible (the old
             * `mode="wait"` feel) and (b) is non-deterministic in environments that
             * never complete motion exits (happy-dom), where it left the
             * empty-state-latch slot unmounted. Enter-only keeps it snappy + testable.
             */}
                <motion.div
                    key={state}
                    className={styles.stateSlotWrapper}
                    initial={hasRenderedRef.current ? theme.stateSlot.initial : false}
                    animate={theme.stateSlot.animate}
                    transition={theme.stateSlot.transition}
                >
                    {state === "loading" && (
                        <LoadingSlot
                            loadingSlot={loadingSlot}
                            progress={loadingProgress}
                            styling={styling}
                        />
                    )}
                    {state === "error" && (
                        <ErrorSlot
                            error={error!}
                            errorSlot={errorSlot}
                            onRetry={onRetry}
                            styling={styling}
                        />
                    )}
                    {state === "empty" && (
                        <EmptySlot
                            emptySlot={emptySlot}
                            emptyMessage={emptyMessage}
                            noResultsMessage={noResultsMessage}
                            searchQuery={searchQuery}
                            hasActiveFilters={hasActiveFilters}
                            styling={styling}
                        />
                    )}
                    {state === "content" && (
                        <GalleryContent
                            data={data}
                            keyExtractor={keyExtractor}
                            renderItem={renderItem}
                            viewMode={viewMode}
                            itemGrow={itemGrow}
                            minItemWidth={minItemWidth}
                            maxItemWidth={maxItemWidth}
                            itemGap={itemGap}
                            keyboardNavigation={keyboardNavigation}
                            onItemFocus={onItemFocus}
                            onItemActivate={onItemActivate}
                            virtualization={virtualization}
                            groupBy={groupBy}
                            renderCategoryHeader={renderCategoryHeader}
                            categoryOrder={categoryOrder}
                            collapsibleCategories={effectiveCollapsibleCategories}
                            collapsedCategories={collapsedCategories}
                            onCategoryToggle={handleCategoryToggle}
                            showCategoryCount={showCategoryCount}
                            contentHeader={contentHeader}
                            styling={styling}
                        />
                    )}
                </motion.div>

            {showPagination && (
                <GalleryPagination
                    curPage={curPage}
                    setCurPage={setCurPage!}
                    maxPage={maxPage}
                    styling={styling}
                />
            )}
        </div>
    );
}
