// DataGallery - A flexible, presentation-only gallery/grid display component
//
// Features:
// - Search with custom filter menu (via useImperativeHandle)
// - Compact/detailed view toggle
// - Sorting with custom display components
// - Pagination (controlled)
// - Keyboard navigation (roving tabindex)
// - Virtualization for large datasets
// - Custom loading/error/empty state slots
// - Category grouping with collapsible headers
// - Fully customizable styling via StylingProps

// Main component
export { default as DataGallery } from "./dataGallery";
export { default } from "./dataGallery";

// Sub-components (for advanced customization)
export { default as GalleryToolbar } from "./GalleryToolbar";
export { default as GalleryContent } from "./GalleryContent";
export { default as GalleryPagination } from "./GalleryPagination";
export { default as CategoryHeader } from "./CategoryHeader";
export { LoadingSlot, ErrorSlot, EmptySlot } from "./StateSlots";

// Hooks (for custom implementations)
export {
    useKeyboardNavigation,
    useVirtualization,
    useDebounce,
    useGridColumns,
    useGroupedData
} from "./hooks";

// Theme (motion variants for the loading↔error↔empty↔content state swap)
export { dataGalleryThemeLib } from "./theme";
export type { DataGalleryThemeType, DataGalleryAnimatedState } from "./theme";

// Types
export type {
    // Core types
    GalleryViewMode,
    SortOption,
    FilterMenuRef,
    SearchFunction,
    CategoryGroup,
    GalleryElement,

    // Props types
    DataGalleryProps,
    DataGalleryStylingProps,
    GalleryToolbarProps,
    GalleryPaginationProps,
    GalleryContentProps,

    // Options types
    KeyboardNavigationOptions,
    VirtualizationOptions,

    // Render props types
    EmptyStateRenderProps,
    LoadingStateRenderProps,
    ErrorStateRenderProps,
} from "./types";
