"use client";

import type { GalleryPaginationProps } from "./types";
import Pagination from "../../interactable/navigation/pagination/pagination";

/**
 * GalleryPagination
 *
 * Thin DataGallery-flavored adapter over the shared {@link Pagination}
 * primitive (`cyber-components/interactable/navigation/pagination`). It keeps
 * DataGallery's controlled `curPage` / `setCurPage` / `maxPage` contract and its
 * editable page-input look, while the actual control logic now lives in one
 * reusable place. Prefer importing `Pagination` directly in new code.
 *
 * @example
 * ```tsx
 * <GalleryPagination curPage={5} setCurPage={setPage} maxPage={20} />
 * ```
 */
export default function GalleryPagination({
    curPage,
    setCurPage,
    maxPage,
    styling = {},
    disabled = false,
}: GalleryPaginationProps) {
    const paginationStyle = styling.pagination?.style;

    return (
        <Pagination
            currentPage={curPage}
            totalPages={maxPage}
            onPageChange={setCurPage}
            disabled={disabled}
            editablePage
            className={styling.pagination?.className}
            parts={paginationStyle ? { root: { style: paginationStyle } } : undefined}
        />
    );
}
