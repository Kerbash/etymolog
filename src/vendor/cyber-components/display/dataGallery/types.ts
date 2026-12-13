import type { CSSProperties, ReactElement, ReactNode } from "react";

// ============================================================================
// Core Types
// ============================================================================

/**
 * Category group containing items of the same category
 */
export interface CategoryGroup<T> {
    /** The category name/key */
    category: string;
    /** Items belonging to this category */
    items: T[];
}

/**
 * Element types for interleaved rendering (headers + items)
 */
export type GalleryElement<T> =
    | { type: 'header'; category: string; items: T[]; isCollapsed: boolean }
    | { type: 'item'; item: T; index: number };

/**
 * View modes supported by the gallery
 */
export type GalleryViewMode = 'compact' | 'detailed';

/**
 * Sort option configuration
 * @template K - The type of sort value (typically string keys)
 */
export interface SortOption<K = string> {
    /** The value passed to setSortBy when selected */
    value: K;
    /** Display component shown in the dropdown */
    displayComponent: ReactNode;
}

/**
 * Ref interface for custom filter menu components
 * Filter menus must expose getValue() via useImperativeHandle
 */
export interface FilterMenuRef {
    /** Returns the current filter values to be passed to searchFn */
    getValue: () => unknown;
    /** Optional: Reset filter to default state */
    reset?: () => void;
}

/**
 * Search function signature
 * @param query - The text search query
 * @param filterValue - Optional filter values from filter menu (via getValue())
 */
export type SearchFunction = (query: string, filterValue?: unknown) => void;

// ============================================================================
// Styling Props - Consolidated for cleaner API
// ============================================================================

/**
 * Styling props for each sub-element of the gallery
 * All properties are optional - use only what you need
 */
export interface DataGalleryStylingProps {
    /** Root container */
    container?: {
        className?: string;
        style?: CSSProperties;
    };
    /** Toolbar section (search, filters, toggles) */
    toolbar?: {
        className?: string;
        style?: CSSProperties;
    };
    /** Search input wrapper */
    searchInput?: {
        className?: string;
        style?: CSSProperties;
        inputClassName?: string;
        inputStyle?: CSSProperties;
    };
    /** Filter button and dropdown */
    filterButton?: {
        className?: string;
        style?: CSSProperties;
    };
    /** Sort dropdown */
    sortDropdown?: {
        className?: string;
        style?: CSSProperties;
    };
    /** View mode toggle buttons */
    viewToggle?: {
        className?: string;
        style?: CSSProperties;
        buttonClassName?: string;
        activeButtonClassName?: string;
    };
    /** Results per page dropdown */
    resultsPerPage?: {
        className?: string;
        style?: CSSProperties;
    };
    /** Main content grid/list area */
    content?: {
        className?: string;
        style?: CSSProperties;
    };
    /** Individual card/item wrapper */
    card?: {
        className?: string;
        style?: CSSProperties;
    };
    /** Pagination section */
    pagination?: {
        className?: string;
        style?: CSSProperties;
    };
    /** Empty state slot */
    emptyState?: {
        className?: string;
        style?: CSSProperties;
    };
    /** Loading state slot */
    loadingState?: {
        className?: string;
        style?: CSSProperties;
    };
    /** Error state slot */
    errorState?: {
        className?: string;
        style?: CSSProperties;
    };
    /** Category header styling */
    categoryHeader?: {
        className?: string;
        style?: CSSProperties;
        titleClassName?: string;
        toggleClassName?: string;
    };
}

// ============================================================================
// Keyboard Navigation Options
// ============================================================================

/**
 * Keyboard navigation configuration
 */
export interface KeyboardNavigationOptions {
    /** Enable keyboard navigation (default: true) */
    enabled?: boolean;
    /**
     * Navigation mode:
     * - 'roving': Arrow keys move focus between items (recommended for grids)
     * - 'tab-only': Standard tab navigation only
     * Default: 'roving'
     */
    mode?: 'roving' | 'tab-only';
    /** Wrap around when reaching edges (default: true) */
    wrapAround?: boolean;
    /** Enable Home/End keys to jump to first/last item (default: true) */
    homeEndKeys?: boolean;
    /** Enable Page Up/Down for jumping multiple items (default: true) */
    pageUpDownKeys?: boolean;
    /** Number of items to skip with Page Up/Down (default: row size or 5) */
    pageJumpSize?: number;
    /** Callback when an item is activated via Enter/Space */
    onItemActivate?: (index: number) => void;
}

// ============================================================================
// Virtualization Options
// ============================================================================

/**
 * Virtualization configuration for large datasets
 */
export interface VirtualizationOptions {
    /** Enable virtualization (default: false, auto-enables for large datasets) */
    enabled?: boolean;
    /**
     * Threshold for auto-enabling virtualization
     * If data.length exceeds this and enabled is undefined, virtualization activates
     * Default: 100
     */
    autoEnableThreshold?: number;
    /** Estimated item height in pixels (for initial render, default: 200) */
    estimatedItemHeight?: number;
    /** Estimated item width in pixels (for grid layout, default: 200) */
    estimatedItemWidth?: number;
    /** Number of items to render beyond visible area (default: 3) */
    overscan?: number;
    /**
     * Scroll container ref - if not provided, uses internal container
     * Useful when gallery is inside a custom scroll container
     */
    scrollContainerRef?: React.RefObject<HTMLElement>;
}

// ============================================================================
// Slot Render Props - For custom state rendering
// ============================================================================

/**
 * Props passed to custom empty state renderer
 */
export interface EmptyStateRenderProps {
    /** Current search query (if any) */
    searchQuery?: string;
    /** Whether filters are active */
    hasActiveFilters?: boolean;
}

/**
 * Props passed to custom loading state renderer
 */
export interface LoadingStateRenderProps {
    /** Optional loading progress (0-1) */
    progress?: number;
}

/**
 * Props passed to custom error state renderer
 */
export interface ErrorStateRenderProps {
    /** The error that occurred */
    error: Error;
    /** Retry callback */
    onRetry?: () => void;
}

// ============================================================================
// Main Component Props
// ============================================================================

/**
 * Main DataGallery component props
 * @template T - The type of data items in the gallery
 */
export interface DataGalleryProps<T> {
    // ========== Data ==========
    /** Array of data items to display (already paginated by parent) */
    data: T[];
    /** Unique key extractor for each item */
    keyExtractor: (item: T, index: number) => string | number;

    // ========== Renderers ==========
    /**
     * Renderer for detailed view (required)
     * Receives item data and returns a React element
     */
    renderDetailed: (item: T, index: number) => ReactNode;
    /**
     * Renderer for compact view (optional)
     * If not provided, view toggle is hidden and only detailed view is available
     */
    renderCompact?: (item: T, index: number) => ReactNode;
    /**
     * Whether items should grow to fill available space
     * If false, items are evenly distributed with padding
     * Default: false
     */
    itemGrow?: boolean;
    /**
     * Minimum item width for grid layout (CSS value, default: '160px')
     *
     * Used in CSS: `repeat(auto-fill, minmax(minItemWidth, maxItemWidth))`
     * Items won't shrink below this width; instead, fewer columns are shown.
     */
    minItemWidth?: string;
    /**
     * Maximum item width for grid layout (CSS value, default: '1fr' for full growth)
     *
     * Controls how much items can grow within the grid:
     * - '1fr' (default): Items grow infinitely to fill available space
     * - Fixed value (e.g., '200px'): Items have bounded growth, creating uniform sizing
     *
     * Combined with minItemWidth, creates bounded card sizing:
     * ```tsx
     * // Cards will be between 160px and 200px wide
     * <DataGallery minItemWidth="160px" maxItemWidth="200px" />
     * ```
     */
    maxItemWidth?: string;
    /** Gap between items (CSS value, default: '1rem') */
    itemGap?: string;

    // ========== Toolbar Slots ==========
    /**
     * Custom content rendered at the start of the toolbar (before search)
     * Useful for adding custom controls like settings toggles
     */
    toolbarStartSlot?: ReactNode;
    /**
     * Custom content rendered at the end of the toolbar (after all controls)
     * Useful for adding custom controls like settings toggles
     */
    toolbarEndSlot?: ReactNode;
    /**
     * Rendered INSIDE the content container, above the items — and only in the
     * content state (never over a loading / error / empty slot). Use it for a
     * column-header row in a table-like detailed view; it shares the content
     * container's frame (`styling.content`), so header and rows read as one table.
     */
    contentHeader?: ReactNode;

    // ========== Search ==========
    /**
     * Search function called when search is triggered
     * If not provided, search input is hidden
     */
    searchFn?: SearchFunction;
    /** Controlled search query value */
    searchQuery?: string;
    /** Callback when search query changes (for controlled mode) */
    onSearchQueryChange?: (query: string) => void;
    /** Search input placeholder text */
    searchPlaceholder?: string;
    /** Debounce delay for search in ms (default: 500) */
    searchDebounceMs?: number;
    /** Show search icon (default: true) */
    showSearchIcon?: boolean;

    // ========== Filter Menu (Optional) ==========
    /**
     * Custom filter menu component
     * Must expose getValue() via useImperativeHandle
     * When provided, shows a funnel icon that opens the filter dropdown
     */
    filterMenu?: ReactElement;
    /** Ref to access filter menu's getValue() */
    filterMenuRef?: React.RefObject<FilterMenuRef>;
    /** Label for the filter button (for accessibility) */
    filterButtonLabel?: string;

    // ========== Sorting (Optional) ==========
    /**
     * Sort options map: value -> display component
     * If not provided, sort dropdown is hidden
     */
    sortOptions?: SortOption[];
    /** Current sort value (controlled) */
    sortBy?: string;
    /** Callback when sort changes */
    setSortBy?: (value: string) => void;
    /** Label shown before sort dropdown */
    sortLabel?: string;

    // ========== View Mode Toggle (Optional) ==========
    /**
     * Whether to show the compact/detailed view toggle button
     * Default: false
     */
    showDisplaySwitch?: boolean;
    /**
     * Current view mode (controlled)
     * Only relevant if showDisplaySwitch is true
     */
    viewMode?: GalleryViewMode;
    /** Callback when view mode changes */
    setViewMode?: (mode: GalleryViewMode) => void;
    /** Default view mode if uncontrolled (default: 'detailed') */
    defaultViewMode?: GalleryViewMode;
    /**
     * Accessible name of the detailed/list view toggle (default: "List view").
     * The toggles are icon-only, so this IS their name — `title` alone is a
     * tooltip, which screen readers are not required to announce and touch
     * users never see.
     */
    detailedViewLabel?: string;
    /** Accessible name of the compact/grid view toggle (default: "Grid view"). */
    compactViewLabel?: string;

    // ========== Pagination ==========
    /** Current page (1-indexed, controlled) */
    curPage?: number;
    /** Callback when page changes */
    setCurPage?: (page: number) => void;
    /** Total number of pages */
    maxPage?: number;
    /** Current results per page */
    maxResultPerPage?: number;
    /** Callback when results per page changes */
    setMaxResultPerPage?: (value: number) => void;
    /** Available options for results per page */
    maxResultOptions?: number[];
    /** Total count of all items (for display purposes) */
    totalCount?: number;
    /**
     * `totalCount` is a LOWER BOUND, not an exact figure (the server stopped
     * counting at a ceiling). The toolbar then prints "<totalCount>+" so a
     * capped count is never presented as the real total. Default false.
     */
    totalCountIsLowerBound?: boolean;
    /** Show results per page selector (default: true if maxResultOptions provided) */
    showResultsPerPage?: boolean;

    // ========== State Slots ==========
    /** Whether data is currently loading */
    isLoading?: boolean;
    /** Custom loading state renderer */
    loadingSlot?: ReactNode | ((props: LoadingStateRenderProps) => ReactNode);
    /** Loading progress (0-1) for loading slot */
    loadingProgress?: number;
    /**
     * Keep the CONTENT slot mounted while a refetch is in flight, instead of
     * swapping it out for `loadingSlot`.
     *
     * Default (`false`) is the historical behaviour documented on the component:
     * every fetch swaps the grid for the loading slot. That swap changes the
     * state-slot `key`, so React UNMOUNTS the whole item list and mounts a
     * brand-new one when the fetch lands — every row is a new React instance
     * with fresh state.
     *
     * That is fine for stateless cards and catastrophic for rows that own
     * interactive state. A members roster is the live case: a
     * row's "⋯" actions menu renders its panel through a FloatingPortal into
     * `document.body`; a post-action refetch remounted the row underneath the
     * OPEN menu, and the panel was left behind as dead DOM. Set this flag on any
     * gallery whose rows can hold open menus, popovers, inline editors or
     * uncommitted input.
     *
     * Only takes effect once a first fetch has completed AND there is content to
     * keep (`data.length > 0`, no `error`) — the initial-load spinner and the
     * error/empty slots are untouched. While the refetch runs the container
     * still reports `aria-busy="true"`, so assistive tech is not lied to.
     */
    keepContentWhileRefetching?: boolean;

    /** Error object if an error occurred */
    error?: Error | null;
    /** Custom error state renderer */
    errorSlot?: ReactNode | ((props: ErrorStateRenderProps) => ReactNode);
    /** Retry callback for error state */
    onRetry?: () => void;

    /** Custom empty state renderer */
    emptySlot?: ReactNode | ((props: EmptyStateRenderProps) => ReactNode);
    /** Message shown when no data and no search (default: 'No items found') */
    emptyMessage?: string;
    /** Message shown when search returns no results */
    noResultsMessage?: string;

    // ========== Keyboard Navigation ==========
    /** Keyboard navigation options */
    keyboardNavigation?: KeyboardNavigationOptions;
    /** Called when an item receives focus */
    onItemFocus?: (item: T, index: number) => void;
    /** Called when an item is activated (Enter/Space or click) */
    onItemActivate?: (item: T, index: number) => void;

    // ========== Virtualization ==========
    /** Virtualization options for large datasets */
    virtualization?: VirtualizationOptions;

    // ========== Category Grouping ==========
    /**
     * Extracts category from an item, enabling grouping when provided
     * Items with the same category value are grouped together
     */
    groupBy?: (item: T) => string;
    /**
     * Custom renderer for category headers
     * @param category - The category name
     * @param items - Items in this category
     * @param isCollapsed - Whether the category is collapsed
     */
    renderCategoryHeader?: (category: string, items: T[], isCollapsed: boolean) => ReactNode;
    /**
     * Category sort order
     * - 'natural': Order by first occurrence in data
     * - 'alphabetical': Alphabetical order
     * - string[]: Explicit order (categories not in array come last)
     * Default: 'natural'
     */
    categoryOrder?: 'natural' | 'alphabetical' | string[];
    /** Enable collapse/expand on category headers (default: true when groupBy provided) */
    collapsibleCategories?: boolean;
    /** Categories that should be collapsed initially */
    defaultCollapsedCategories?: string[];
    /** Controlled collapsed state */
    collapsedCategories?: Set<string>;
    /** Callback when a category is toggled */
    onCategoryToggle?: (category: string, isCollapsed: boolean) => void;
    /** Show item count in category headers (default: true) */
    showCategoryCount?: boolean;

    // ========== Styling ==========
    /** Consolidated styling props for all sub-elements */
    styling?: DataGalleryStylingProps;

    // ========== Theming ==========
    /**
     * Motion theme used for the loading ↔ error ↔ empty ↔ content state-slot
     * swap. Defaults to `"basic"` (subtle fade, no overshoot). Use `"nekotech"`
     * for the bouncy cyber-style, or `"none"` to disable the animation entirely.
     *
     * Theme entries are sourced from `dataGalleryThemeLib` (see `./theme.ts`).
     * Consumers can extend that lib at module load to register additional keys.
     */
    themeType?: import("./theme").DataGalleryThemeType;

    // ========== Accessibility ==========
    /** Accessible label for the gallery region */
    ariaLabel?: string;
    /** ID of element that labels the gallery */
    ariaLabelledBy?: string;
    /** ID of element that describes the gallery */
    ariaDescribedBy?: string;
}

// ============================================================================
// Sub-component Props
// ============================================================================

export interface GalleryToolbarProps {
    // Search
    searchFn?: SearchFunction;
    searchQuery?: string;
    onSearchQueryChange?: (query: string) => void;
    searchPlaceholder?: string;
    searchDebounceMs?: number;
    showSearchIcon?: boolean;

    // Filter
    filterMenu?: ReactElement;
    filterMenuRef?: React.RefObject<FilterMenuRef>;
    filterButtonLabel?: string;

    // Sort
    sortOptions?: SortOption[];
    sortBy?: string;
    setSortBy?: (value: string) => void;
    sortLabel?: string;

    // View toggle
    showViewToggle?: boolean;
    viewMode?: GalleryViewMode;
    setViewMode?: (mode: GalleryViewMode) => void;
    detailedViewLabel?: string;
    compactViewLabel?: string;

    // Results per page
    showResultsPerPage?: boolean;
    maxResultPerPage?: number;
    setMaxResultPerPage?: (value: number) => void;
    maxResultOptions?: number[];

    // Result count
    totalCount?: number;
    /** `totalCount` is a lower bound — print it as "<totalCount>+". */
    totalCountIsLowerBound?: boolean;
    filteredCount?: number;

    // Toolbar slots
    /** Custom content rendered at the start of the toolbar */
    toolbarStartSlot?: ReactNode;
    /** Custom content rendered at the end of the toolbar */
    toolbarEndSlot?: ReactNode;

    // Styling
    styling?: Pick<DataGalleryStylingProps,
        'toolbar' | 'searchInput' | 'filterButton' | 'sortDropdown' | 'viewToggle' | 'resultsPerPage'
    >;
}

export interface GalleryPaginationProps {
    curPage: number;
    setCurPage: (page: number) => void;
    maxPage: number;
    styling?: Pick<DataGalleryStylingProps, 'pagination'>;
    disabled?: boolean;
}

export interface GalleryContentProps<T> {
    data: T[];
    keyExtractor: (item: T, index: number) => string | number;
    renderItem: (item: T, index: number) => ReactNode;
    viewMode: GalleryViewMode;
    itemGrow?: boolean;
    minItemWidth?: string;
    maxItemWidth?: string;
    itemGap?: string;

    // Keyboard navigation
    keyboardNavigation?: KeyboardNavigationOptions;
    focusedIndex?: number;
    setFocusedIndex?: (index: number) => void;
    onItemFocus?: (item: T, index: number) => void;
    onItemActivate?: (item: T, index: number) => void;

    // Virtualization
    virtualization?: VirtualizationOptions;

    // Category grouping
    groupBy?: (item: T) => string;
    renderCategoryHeader?: (category: string, items: T[], isCollapsed: boolean) => ReactNode;
    categoryOrder?: 'natural' | 'alphabetical' | string[];
    collapsibleCategories?: boolean;
    collapsedCategories?: Set<string>;
    onCategoryToggle?: (category: string, isCollapsed: boolean) => void;
    showCategoryCount?: boolean;

    /** See `DataGalleryProps.contentHeader`. */
    contentHeader?: ReactNode;

    // Styling
    styling?: Pick<DataGalleryStylingProps, 'content' | 'card' | 'categoryHeader'>;
}
