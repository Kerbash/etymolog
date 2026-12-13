"use client";

import React, {useMemo, useState} from "react";
import classNames from "classnames";

import {translationMapHelper} from "@vendor/utils-func/localization";

import styles from "./customKeyboard.module.scss";
import sanitizeSvg from "../../utils/sanitizeSvg";
import SvgIcon from "../../graphics/decor/svgIcon/svgIcon";

import type {CustomKeyboardProps, KeyboardCharacter} from "./types";

export const defaultTranslationMap = {
    searchPlaceholder: "Search",
    searchAriaLabel: "Search characters",
    categoriesAriaLabel: "Character categories",
    characterListAriaLabel: "Character list",
    insertAriaLabel: "Insert %{label}",
    space: "Space",
    spaceAriaLabel: "Space - insert a space",
    backspace: "Backspace",
    backspaceAriaLabel: "Backspace - delete the previous character",
};

export const translationMapKeys = Object.keys(defaultTranslationMap);

function defaultFilter(character: KeyboardCharacter, query: string) {
    const q = query.trim().toLowerCase();

    if (!q) return true;

    if (character.label.toLowerCase().includes(q)) return true;

    if (character.tags?.some(t => t.toLowerCase().includes(q))) return true;

    if (character.metadata?.description?.toLowerCase().includes(q)) return true;

    return character.displayData?.toLowerCase().includes(q) ?? false;
}

/**
 * Default renderer for character content.
 * Handles text, SVG, and image display types.
 */
function defaultRenderCharacter(character: KeyboardCharacter): React.ReactNode {
    const displayType = character.displayType ?? "text";

    switch (displayType) {
        case "svg":
            // Render SVG from displayData string
            if (character.displayData) {
                return (
                    <span
                        className={styles.svgContent}
                        dangerouslySetInnerHTML={{__html: sanitizeSvg(character.displayData)}}
                    />
                );
            }
            // Fallback to label if no displayData
            return character.label;

        case "image":
            // Render image from displayData URL
            if (character.displayData) {
                return (
                    <img
                        src={character.displayData}
                        alt={character.ariaLabel ?? character.label}
                        className={styles.imageContent}
                    />
                );
            }
            // Fallback to label if no displayData
            return character.label;

        case "text":
        default:
            return character.label;
    }
}

export default function CustomKeyboard({
                                          characters,
                                          onSelect,
                                          searchable = true,
                                          groupBy = "category",
                                          filterFunction,
                                          className,
                                          style,
                                          height,
                                          emptyStateText = "No results",
                                          emptyState,
                                          renderCharacter,
                                          onSpace,
                                          onBackspace,
                                          fill = false,
                                          translationMap = {},
                                      }: CustomKeyboardProps) {
    const t = translationMapHelper(translationMap, defaultTranslationMap);
    const [query, setQuery] = useState("");
    const [activeCategory, setActiveCategory] = useState<string>("All");

    const categories = useMemo(() => {
        if (groupBy !== "category") return ["All"];
        const set = new Set<string>();
        for (const c of characters) {
            if (c.category && c.category.trim()) set.add(c.category);
        }
        return ["All", ...Array.from(set).sort((a, b) => a.localeCompare(b))];
    }, [characters, groupBy]);

    const filteredCharacters = useMemo(() => {
        const filter = filterFunction ?? defaultFilter;

        let res = characters;

        if (groupBy === "category" && activeCategory !== "All") {
            res = res.filter(c => (c.category ?? "") === activeCategory);
        }

        if (searchable && query.trim()) {
            res = res.filter(c => filter(c, query));
        }

        return res;
    }, [characters, filterFunction, groupBy, activeCategory, searchable, query]);

    // If categories change and current activeCategory disappears, reset to All
    React.useEffect(() => {
        if (groupBy !== "category") return;
        if (!categories.includes(activeCategory)) setActiveCategory("All");
    }, [categories, activeCategory, groupBy]);

    // Fixed mode: `height` IS the grid height. Fill mode: the keyboard takes
    // its parent's height and `height` only caps the grid, so a tall viewport
    // does not get a giant panel. Either way the grid is the ONE scroller.
    const scrollStyle: React.CSSProperties | undefined = height
        ? (fill ? {maxHeight: height} : {height})
        : undefined;
    const gridScrolls = fill || !!height;
    const hasKeyRow = !!(onSpace || onBackspace);

    return (
        <div className={classNames(styles.root, fill && styles.rootFill, className)} style={style}>
            <div className={styles.header}>
                {searchable && (
                    <div className={styles.searchRow}>
                        <input
                            className={styles.searchInput}
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder={t("searchPlaceholder")}
                            aria-label={t("searchAriaLabel")}
                        />
                    </div>
                )}

                {groupBy === "category" && categories.length > 1 && (
                    <div className={styles.tabs} role="tablist" aria-label={t("categoriesAriaLabel")}>
                        {categories.map((cat) => {
                            const isActive = cat === activeCategory;
                            return (
                                <button
                                    key={cat}
                                    type="button"
                                    role="tab"
                                    aria-selected={isActive}
                                    className={classNames(styles.tab, isActive && styles.tabActive)}
                                    onClick={() => setActiveCategory(cat)}
                                >
                                    {cat}
                                </button>
                            );
                        })}
                    </div>
                )}
            </div>

            <div className={styles.gridWrapper}>
                {filteredCharacters.length === 0 ? (
                    <div className={styles.emptyState}>{emptyState ?? emptyStateText}</div>
                ) : (
                    <div
                        className={classNames(styles.grid, gridScrolls && styles.gridScrollable)}
                        style={scrollStyle}
                        role="list"
                        aria-label={t("characterListAriaLabel")}
                    >
                        {filteredCharacters.map((c) => {
                            const render = renderCharacter ?? defaultRenderCharacter;
                            return (
                                <button
                                    key={c.id}
                                    type="button"
                                    className={styles.keyButton}
                                    aria-label={c.ariaLabel ?? t("insertAriaLabel", {label: c.label})}
                                    onClick={() => onSelect(c)}
                                    onKeyDown={(e) => {
                                        if (e.key === "Enter" || e.key === " ") {
                                            e.preventDefault();
                                            onSelect(c);
                                        }
                                    }}
                                >
                                    {render(c)}
                                </button>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* Bottom key row, like on a physical keyboard: a wide space bar
                and a backspace key. Rendered below the grid (outside its
                scroller) so it never scrolls away. */}
            {hasKeyRow && (
                <div className={styles.keyRow}>
                    {onSpace && (
                        <button
                            type="button"
                            className={classNames(styles.actionKey, styles.spaceKey)}
                            aria-label={t("spaceAriaLabel")}
                            onClick={onSpace}
                        >
                            {t("space")}
                        </button>
                    )}
                    {onBackspace && (
                        <button
                            type="button"
                            className={classNames(styles.actionKey, styles.backspaceKey)}
                            aria-label={t("backspaceAriaLabel")}
                            onClick={onBackspace}
                        >
                            <SvgIcon iconName="backspace" size="1.25em" aria-hidden="true"/>
                            <span className={styles.actionKeyLabel}>{t("backspace")}</span>
                        </button>
                    )}
                </div>
            )}
        </div>
    );
}
