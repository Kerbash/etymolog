"use client";

import styles from "./expandableContainer.module.scss";
import {flex} from "@vendor/utils-styles";

import {motion} from "motion/react";
import {useMemo, useState} from "react";
import getThemeHelper from "@vendor/utils-func/graphic/theme/getThemeHelper";
import {mergeProps} from "@vendor/utils-func/graphic";
import {expandableContainerThemeLib} from "./theme";
import SvgIcon from "../../graphics/decor/svgIcon/svgIcon";
import classNames from "classnames";

/**
 * Parts API — allows consumers to override props on visual sub-elements.
 *
 * Available keys:
 * - `toggle`  — the clickable header row (`div[role="button"]`)
 * - `chevron` — the expand/collapse chevron icon (`SvgIcon`)
 * - `content` — the animated content wrapper (`motion.div`)
 */
export interface ExpandableContainerParts {
    toggle?: Record<string, any>;
    chevron?: Record<string, any>;
    content?: Record<string, any>;
}

interface ExpandableContainerProps {
    main: React.ReactNode;
    children: React.ReactNode;
    chevronLocation?: "right" | "left" | "none";
    darkenBackground?: boolean;
    brightenSelected?: boolean;
    isOpen?: boolean;
    setIsOpen?: (isOpen: boolean) => void;
    defaultIsOpen?: boolean;
    isAbsolutePosition?: boolean;
    themeType?: "basic"; // Future themes can be added here
    showTree?: boolean; // Future feature to show a tree structure
    /** Parts API — override className/style/handlers on visual sub-elements. */
    parts?: ExpandableContainerParts;
}

/**
 * An expandable container component that shows/hides content with animation.
 *
 * Can be used as either a controlled or uncontrolled component:
 * - **Uncontrolled**: Manages its own open/closed state internally
 * - **Controlled**: Uses external state via `isOpen` and `setIsOpen` props
 *
 * @param main - The always-visible content (typically a header or trigger element)
 * @param children - The content that expands/collapses
 *
 * @param chevronLocation
 * @param darkenBackground
 * @param brightenSelected
 * @param controlledIsOpen
 * @param controlledSetIsOpen
 * @param isAbsolutePosition
 * @param defaultIsOpen
 * @param themeType
 * @example
 * // Uncontrolled usage (manages its own state)
 * <ExpandableContainer main={<span>Click me</span>}>
 *   <p>Hidden content</p>
 * </ExpandableContainer>
 *
 * @example
 * // Controlled usage (external state management)
 * const [isOpen, setIsOpen] = useState(false);
 * <ExpandableContainer
 *   main={<span>Click me</span>}
 *   isOpen={isOpen}
 *   setIsOpen={setIsOpen}
 * >
 *   <p>Hidden content</p>
 * </ExpandableContainer>
 */
export default function ExpandableContainer({
                                                main,
                                                children,
                                                chevronLocation = "right",
                                                darkenBackground = true,
                                                brightenSelected = true,
                                                isOpen: controlledIsOpen,
                                                setIsOpen: controlledSetIsOpen,
                                                isAbsolutePosition = true,
                                                defaultIsOpen = false,
                                                themeType = "basic",
                                                parts,
                                            }: ExpandableContainerProps) {
    // grab the theme
    const theme = useMemo(() =>
        getThemeHelper(expandableContainerThemeLib, themeType, {}), [themeType]);

    const [internalIsOpen, setInternalIsOpen] = useState(defaultIsOpen);

    // Use controlled state if provided, otherwise use internal state
    const isOpen = controlledIsOpen ?? internalIsOpen;
    const setIsOpen = controlledSetIsOpen ?? setInternalIsOpen;

    // ── Merge: defaults → theme → parts ─────────────────────
    const toggleProps = mergeProps(
        {
            role: "button",
            tabIndex: 0,
            "aria-expanded": isOpen,
            onClick: () => setIsOpen(!isOpen),
            onKeyDown: (e: React.KeyboardEvent) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setIsOpen(!isOpen);
                }
            },
            className: classNames(
                flex.flexRow,
                flex.alignItemsCenter,
                styles.toggleBtn,
                (brightenSelected && isOpen) && styles.brightenBackground
            ),
        },
        parts?.toggle ?? {},
    );

    const chevronProps = mergeProps(
        {
            iconName: "chevron-down",
            color: "var(--interactive-base, white)",
            className: classNames(
                styles.chevron,
                isOpen && styles.chevronOpen,
                chevronLocation === "left" ? styles.isLeft : styles.isRight,
                isAbsolutePosition ? styles.isAbsolutePosition : styles.blockPosition,
            ),
        },
        parts?.chevron ?? {},
    );

    const contentProps = mergeProps(
        {
            className: classNames(darkenBackground && styles.darkenBackground),
        },
        parts?.content ?? {},
    );

    return (
        <>
            <div {...toggleProps}>
                {main}
                {(chevronLocation !== "none") && (
                    // iconName passed explicitly so TS sees the required prop satisfied;
                    // the spread comes after, so a part-supplied iconName still wins.
                    <SvgIcon iconName="chevron-down" {...chevronProps} />
                )}
            </div>
            <motion.div
                initial={defaultIsOpen ? false : theme.initial}
                animate={isOpen ? theme.animate : theme.exit}
                transition={theme.transition}
                {...contentProps}
            >
                {children}
            </motion.div>
        </>
    );
}