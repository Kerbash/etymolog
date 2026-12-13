import HorizontalDivider from "../../../graphics/decor/divider/horizontalDivider/horizontalDivider";
import React, { isValidElement } from "react";
import ItemErrorBoundary from "../../../display/itemErrorBoundary/itemErrorBoundary";

/**
 * A header cell descriptor — use instead of a bare node when the `<th>` itself
 * needs attributes (e.g. `aria-sort`, an `onClick`, `style`, `scope`). This is
 * how a sortable table attaches sort semantics to the real `<th>` rather
 * than to an inner element. Plain strings/nodes in `header` still work.
 */
export interface BasicTableHeaderCell {
    /** Rendered inside the `<th>`. */
    content: React.ReactNode;
    /**
     * Stable React key for this `<th>` — pass the COLUMN's identity (e.g. its
     * id) when the column set is dynamic (a column that appears/disappears with
     * permissions, a user-reorderable column list). Without it the `<th>` is
     * keyed by its position, so removing a column reconciles the old column's
     * subtree onto its neighbour and any state inside the header (a sort
     * button's focus, an open filter popover) rides across.
     */
    key?: React.Key;
    /** Spread onto the `<th>` (overrides the default `scope="col"`). */
    thProps?: React.ThHTMLAttributes<HTMLTableCellElement>;
}

/**
 * A body cell descriptor — use instead of a bare node when the `<td>` needs
 * attributes (alignment, width, colSpan, etc.). Plain strings/nodes in a row
 * still work.
 */
export interface BasicTableBodyCell {
    /** Rendered inside the `<td>`. */
    content: React.ReactNode;
    /**
     * Stable React key for this `<td>` — the COLUMN's identity, mirroring
     * {@link BasicTableHeaderCell.key}. Defaults to the cell's position in the
     * row, which is only correct while the column set is fixed.
     */
    key?: React.Key;
    /** Spread onto the `<td>`. */
    tdProps?: React.TdHTMLAttributes<HTMLTableCellElement>;
}

/** A header entry: a bare node, or the attribute-carrying descriptor. */
export type BasicTableHeader = string | React.ReactNode | BasicTableHeaderCell;
/** A body cell entry: a bare node, or the attribute-carrying descriptor. */
export type BasicTableCell = string | React.ReactNode | BasicTableBodyCell;

/**
 * A row descriptor — the way to give a row a STABLE IDENTITY.
 *
 * Without it a row is keyed by its index, so when the caller removes a row
 * (a filter change, a delete/lift action) React reuses the `<tr>` subtree at
 * that index for a *different* domain entity and reconciles the old row's tree
 * onto the new data. Anything holding state inside a cell — a tooltip's
 * open-state, a button's pressed/disabled state, focus, an uncontrolled input —
 * silently rides across to the neighbour that shifted up.
 *
 * The key travels WITH the cells (rather than in a parallel `rowKeys` array) so
 * it cannot drift out of alignment with the row it identifies.
 *
 * @example
 * <BasicTable rows={items.map((item) => ({ key: item.id, cells: [item.name, …] }))} />
 */
export interface BasicTableRow {
    /** Stable domain identity for this row (a DB id — never the array index). */
    key: React.Key;
    /** The row's cells, left-to-right. Same entries a bare row array takes. */
    cells: BasicTableCell[];
}

/** A row: the legacy bare cell array (index-keyed), or a keyed descriptor. */
export type BasicTableRowInput = BasicTableCell[] | BasicTableRow;

/**
 * Duck-type a cell descriptor: a plain object carrying `content` that is NOT a
 * React element (elements are objects too, but never expose `content` at the
 * top level) and NOT an array (fragment-style node lists).
 */
function isHeaderDescriptor(cell: BasicTableHeader): cell is BasicTableHeaderCell {
    return (
        typeof cell === "object" &&
        cell !== null &&
        !isValidElement(cell) &&
        !Array.isArray(cell) &&
        "content" in cell
    );
}

function isBodyDescriptor(cell: BasicTableCell): cell is BasicTableBodyCell {
    return (
        typeof cell === "object" &&
        cell !== null &&
        !isValidElement(cell) &&
        !Array.isArray(cell) &&
        "content" in cell
    );
}

/**
 * Duck-type a row descriptor. A legacy row is an ARRAY of cells; a descriptor
 * is a plain object carrying `cells`. The two shapes cannot be confused.
 */
function isRowDescriptor(row: BasicTableRowInput): row is BasicTableRow {
    return (
        typeof row === "object" &&
        row !== null &&
        !Array.isArray(row) &&
        !isValidElement(row) &&
        "cells" in row
    );
}

/** The cells of a row, whichever shape it arrived in. */
function rowCells(row: BasicTableRowInput): BasicTableCell[] {
    return isRowDescriptor(row) ? row.cells : (row as BasicTableCell[]);
}

/**
 * Dedup guard for the duplicate-key warning, so a table that re-renders on
 * every keystroke logs once rather than once per frame. Module scope (not a
 * ref) keeps BasicTable hook-free — it can render inside React Server
 * Components, where hooks are illegal.
 */
const warnedDuplicateRowKeys = new Set<string>();

/**
 * Duplicate row keys silently defeat the whole point of passing them (React
 * keeps the first match and reconciles the rest unpredictably), and mixing
 * keyed rows with bare ones can collide a descriptor key with an index
 * fallback. React's own duplicate-key warning doesn't name the table, so this
 * one does. Keys are compared as STRINGS because that is how React compares
 * them — `2` and `"2"` are the same key.
 *
 * Warn-once and unconditional, matching the library's other misuse
 * warnings — this package carries no `process`/NODE_ENV types to gate on, and
 * the scan short-circuits for every caller that passes no keys at all.
 */
function warnOnDuplicateRowKeys(rows: BasicTableRowInput[]): void {
    // Nothing to check while every row falls back to its (necessarily unique)
    // index — keeps the scan off the path of every legacy caller.
    if (!rows.some(isRowDescriptor)) return;

    const seen = new Set<string>();
    const duplicates = new Set<string>();
    rows.forEach((row, index) => {
        const key = String(isRowDescriptor(row) ? row.key : index);
        if (seen.has(key)) duplicates.add(key);
        else seen.add(key);
    });
    if (duplicates.size === 0) return;

    const signature = [...duplicates].sort().join("|");
    if (warnedDuplicateRowKeys.has(signature)) return;
    warnedDuplicateRowKeys.add(signature);
    console.warn(
        `[BasicTable] Duplicate row key(s): ${signature}. Row keys must be unique ` +
            `within the table — duplicates make React reuse the wrong row's subtree, ` +
            `which is the exact bug \`key\` exists to prevent. (Rows without a key ` +
            `fall back to their index, so a descriptor key like "1" can collide with ` +
            `an unkeyed row at index 1 — key every row or none.)`,
    );
}

/**
 * A simple, reusable table component that renders headers and rows dynamically.
 *
 * Cells are normally bare strings or React nodes. When a `<th>`/`<td>` needs
 * its own attributes (alignment, width, `aria-sort`, click handlers), pass a
 * {@link BasicTableHeaderCell} / {@link BasicTableBodyCell} descriptor in place
 * of the node — this is fully backward compatible (bare nodes keep working).
 * Every `<th>` gets `scope="col"` for accessibility unless overridden.
 *
 * ## Row identity
 *
 * A row may be a bare cell array (keyed by its index) or a
 * {@link BasicTableRow} descriptor carrying a stable `key`. **Pass a key
 * whenever rows can be removed, reordered, or filtered and a cell holds state**
 * — otherwise React reconciles the departing row's subtree onto whichever row
 * shifted into its index, carrying that state onto the wrong entity. Static
 * server-rendered tables can keep the index fallback.
 *
 * @param header - Optional array of header cells. Each cell can be a string,
 *                 a React element, or a `{ content, key?, thProps }` descriptor.
 *                 If empty or not provided, the table header will not be rendered.
 * @param rows - Array of rows. Each row is either an array of cells or a
 *               `{ key, cells }` descriptor. Each cell can be a string, a React
 *               element, or a `{ content, key?, tdProps }` descriptor.
 *               Defaults to an empty array.
 * @param caption - Optional `<caption>` rendered as the table's accessible name.
 * @param className - Optional CSS class name(s) to apply to the table element.
 * @param style - Optional inline styles to apply to the table element.
 * @param showDividers - If true, shows horizontal dividers between rows. Defaults to true.
 * @param props - Additional HTML table attributes that will be spread onto the table element.
 *
 * @returns A table element with dynamically rendered headers and rows.
 *
 * @example
 * // Basic usage with strings
 * <BasicTable
 *   header={["Name", "Age", "City"]}
 *   rows={[
 *     ["Alice", "25", "New York"],
 *     ["Bob", "30", "Los Angeles"]
 *   ]}
 * />
 *
 * @example
 * // With React elements
 * <BasicTable
 *   header={["Name", <strong>Age</strong>, "City"]}
 *   rows={[
 *     ["Alice", <span style={{color: 'red'}}>25</span>, "New York"]
 *   ]}
 * />
 *
 * @example
 * // Stable row identity — required for any list that can lose a row
 * <BasicTable
 *   header={["Name", "Note", ""]}
 *   rows={items.map((item) => ({
 *     key: item.id,
 *     cells: [item.name, item.note, <RemoveButton id={item.id} />],
 *   }))}
 * />
 *
 * @example
 * // Header / cells with attributes (e.g. a sortable, right-aligned column)
 * <BasicTable
 *   header={[{ content: "Name", thProps: { "aria-sort": "ascending", onClick } }, "Age"]}
 *   rows={[["Alice", { content: "25", tdProps: { style: { textAlign: "right" } } }]]}
 * />
 */
interface Props {
    /** Array of header cells (strings, React elements, or descriptors). */
    header?: BasicTableHeader[];

    /**
     * Array of rows. A row is either a bare array of cells (keyed by index) or
     * a `{ key, cells }` descriptor carrying a stable identity.
     */
    rows?: BasicTableRowInput[];

    /** Optional `<caption>` content (accessible table name). */
    caption?: React.ReactNode;

    /** Optional CSS class name(s) for the table */
    className?: string;

    /** Optional inline styles for the table */
    style?: React.CSSProperties;

    /** If true, shows horizontal dividers between rows */
    showDividers?: boolean;
}

export default function BasicTable({
                                       header = [],
                                       rows = [],
                                       caption,
                                       className,
                                       style,
                                       showDividers = true,
                                       ...props
                                   }: Props) {
    const columnCount = header.length || (rows.length > 0 ? rowCells(rows[0]).length : 0);

    warnOnDuplicateRowKeys(rows);

    return (
        <table className={className} style={style} {...props}>
            {caption != null && <caption>{caption}</caption>}
            {header.length > 0 && (
                <thead>
                <tr>
                    {header.map((cell, index) =>
                        isHeaderDescriptor(cell) ? (
                            <th key={cell.key ?? index} scope="col" {...cell.thProps}>
                                {cell.content}
                            </th>
                        ) : (
                            <th key={index} scope="col">{cell}</th>
                        ),
                    )}
                </tr>
                </thead>
            )}
            <tbody>
            {rows.map((row, rowIndex) => (
                // Keyed by the caller's domain identity when supplied; the index
                // fallback preserves the legacy behaviour for static tables.
                <React.Fragment key={isRowDescriptor(row) ? row.key : rowIndex}>
                    {/*
                     * One per-row error boundary: a cell that throws while
                     * rendering becomes a single full-width placeholder <tr>
                     * instead of taking the whole page to the route boundary.
                     *
                     * The boundary WRAPS the <tr> (so its fallback is a sibling
                     * <tr>, valid under <tbody>) and uses the SERIALIZABLE
                     * `fallbackTag="tr"` rather than a `wrapFallback` function —
                     * BasicTable is hook-free precisely because it can render inside
                     * React Server Components, and a
                     * function prop cannot cross the server→client boundary. When
                     * healthy it adds no DOM: the <tr>, its key, classes and the
                     * divider row are untouched. `resetKey` is the row's stable
                     * identity (the row object is rebuilt every render, so keying
                     * on it would re-catch and re-report on every re-render).
                     */}
                    <ItemErrorBoundary
                        resetKey={isRowDescriptor(row) ? row.key : rowIndex}
                        label="table"
                        fallbackTag="tr"
                        colSpan={columnCount || 1}
                    >
                        <tr>
                            {rowCells(row).map((cell, cellIndex) =>
                                isBodyDescriptor(cell) ? (
                                    <td key={cell.key ?? cellIndex} {...cell.tdProps}>
                                        {cell.content}
                                    </td>
                                ) : (
                                    <td key={cellIndex}>{cell}</td>
                                ),
                            )}
                        </tr>
                    </ItemErrorBoundary>
                    {showDividers && rowIndex < rows.length - 1 && (
                        <tr aria-hidden="true">
                            <td colSpan={columnCount} style={{padding: 0, border: 'none'}}>
                                <HorizontalDivider/>
                            </td>
                        </tr>
                    )}
                </React.Fragment>
            ))}
            </tbody>
        </table>
    );
}
