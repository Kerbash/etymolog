// tabContainer.tsx
import React, {useState, useEffect, useLayoutEffect, useRef, useCallback} from "react";
import styles from "./tabContainer.module.scss";
import classNames from "classnames";
import {flex} from "@vendor/utils-styles";
import {motion, AnimatePresence, useReducedMotion} from 'motion/react';
import getThemeHelper from "@vendor/utils-func/graphic/theme/getThemeHelper";
import {tabContainerThemeLib, type TabContainerThemeType} from "./theme";
import {mergeProps} from "@vendor/utils-func/graphic";
import {translationMapHelper} from "@vendor/utils-func/localization";
import SvgIcon from "../../graphics/decor/svgIcon/svgIcon";
import DropDownSmall from "../dropDownSmall/dropDownSmall";

export type section = {
    toggle: React.ReactNode;
    content: React.ReactNode;
    isVisible?: boolean;
    id: string;
};

type PartProps = Record<string, unknown>;

/**
 * UI strings for the responsive chrome (scroll arrows + dropdown trigger).
 * The tab labels themselves come from `section.toggle` — consumer-owned.
 */
export const defaultTranslationMap = {
    scrollTabsLeft: "Scroll tabs left",
    scrollTabsRight: "Scroll tabs right",
    tabDropdownLabel: "Select a tab",
} as const;
export type TabContainerTranslationMap = Partial<Record<keyof typeof defaultTranslationMap, string>>;

/**
 * Parts API for `TabContainer`. Each key maps to a visual sub-part and
 * the value is a dictionary of props (className, style, event handlers,
 * ARIA, data-* etc.) that the consumer wants merged onto that DOM node.
 *
 * | Part           | DOM target                                              | Per-instance? |
 * |----------------|---------------------------------------------------------|---------------|
 * | `root`         | Outer wrapper `<div>`                                   | No (one node) |
 * | `tablist`      | `<div role="tablist">` sliding row of toggle buttons    | No (one node) |
 * | `tab`          | Every tab button (`<div role="tab">`)                   | Yes (each)    |
 * | `activeTab`    | Only the currently-active tab button (merged AFTER `tab`); in dropdown mode merged onto the dropdown trigger | Yes (one) |
 * | `panel`        | Content area `<div role="tabpanel">`                    | No (one node) |
 * | `scrollButton` | Both overflow scroll-arrow `<button>`s (arrow mode)     | Yes (each)    |
 * | `dropdownToggle` | The single-tab dropdown trigger (dropdown mode; merged AFTER `activeTab`) | No (one node) |
 * | `dropdownItem` | Every entry `<button>` in the dropdown list             | Yes (each)    |
 *
 * Merge contract:
 *   defaults → spread caller props → consumer `parts.*` overrides last.
 * `mergeProps` concatenates `className`, shallow-merges `style`, and
 * chains `on*` event handlers so consumer handlers run alongside the
 * component's own behaviour (selection, keyboard nav, etc.).
 *
 * The legacy `contentContainerProps` prop is preserved as a backward-
 * compatible alias for `parts.panel` — when both are supplied, the
 * legacy props are merged FIRST and `parts.panel` overrides win.
 */
export interface TabContainerParts {
    /** Props applied to the outer wrapper `<div>`. */
    root?: PartProps;
    /** Props applied to the `<div role="tablist">` sliding row of toggles. */
    tablist?: PartProps;
    /** Props applied to every toggle button (`<div role="tab">`). */
    tab?: PartProps;
    /**
     * Props applied to the active tab button ONLY (after `tab`). Use this
     * to give the active tab a distinct surface treatment — e.g. a glass
     * background + backdrop-filter that ties the tab visually into the
     * content card below. In dropdown mode this is also merged onto the
     * trigger, so the "single tab" keeps the consumer's active styling.
     */
    activeTab?: PartProps;
    /** Props applied to the `<div role="tabpanel">` content wrapper. */
    panel?: PartProps;
    /** Props applied to both overflow scroll-arrow buttons (arrow mode). */
    scrollButton?: PartProps;
    /** Props applied to the dropdown trigger button (dropdown mode, after `activeTab`). */
    dropdownToggle?: PartProps;
    /** Props applied to every dropdown list entry (dropdown mode). */
    dropdownItem?: PartProps;
}

interface TabContainerProps {
    id: string;
    sections?: section[];
    themeType?: TabContainerThemeType;
    borderColor?: string;
    className?: string;
    style?: React.CSSProperties;
    /**
     * When true, all tab content stays rendered in the DOM but hidden with display:none.
     * This preserves form values and component state when switching tabs.
     * When false (default), only the active tab is rendered.
     */
    maintainRender?: boolean;
    /**
     * Viewport width (px) at or below which the tab strip collapses into a
     * single active-tab trigger + DropDownSmall list of all sections
     * (dropdown mode). Pass `false` to disable dropdown mode entirely.
     * Defaults to 480 — arrow mode already handles the mid range, so the
     * dropdown only needs to engage on true phone widths.
     */
    dropdownBelowWidth?: number | false;
    /** Overrides for the responsive-chrome strings (arrow/dropdown a11y labels). */
    translationMap?: TabContainerTranslationMap;
    /**
     * Additional props for the content container div.
     *
     * @deprecated Prefer `parts.panel` going forward. This prop is kept
     * for backward compatibility with existing callers — when both are
     * supplied, `contentContainerProps` is merged first and `parts.panel`
     * overrides win.
     */
    contentContainerProps?: React.HTMLAttributes<HTMLDivElement>;
    /**
     * Parts API for sub-element customisation (className, style, event
     * handlers, ARIA). See {@link TabContainerParts}.
     */
    parts?: TabContainerParts;
    /**
     * Controlled active section. When provided, external code can
     * programmatically switch tabs (e.g. auto-switch on mode change).
     * The component still allows user clicks to change tabs normally.
     */
    controlledActiveSection?: string;
    /**
     * Fired when the USER selects a section — tab click, keyboard
     * (Arrow/Enter/Space) and dropdown-entry click.
     *
     * Supplying this TOGETHER WITH `controlledActiveSection` makes the
     * container FULLY controlled: a user selection then only REPORTS intent,
     * and the active section changes when — and only when — the prop does. A
     * consumer that refuses the change (an unsaved-changes prompt answered
     * "stay", a permission check) gets a complete no-op, instead of a strip and
     * a panel that disagree plus a panel remount that discarded its state.
     *
     * Deliberately NOT fired from the `controlledActiveSection` sync effect
     * nor from the initial-section resolution: a router-driven consumer
     * (`controlledActiveSection={activeId} onSectionChange={navigate}`) would
     * otherwise navigate in response to its own navigation, i.e. an infinite
     * loop. The callback means "the user asked for this", never "the active
     * section is now this".
     */
    onSectionChange?: (sectionId: string) => void;
    /**
     * Whether the active section is mirrored into the `?<id>=<sectionId>`
     * query parameter. Default `true` (historical behaviour: the param is
     * read once on mount and written with `history.replaceState` on every
     * selection).
     *
     * Pass `false` when something else owns the URL — the canonical case is
     * a react-router app that drives the tabs from the pathname, where the
     * `replaceState` write fights the router and the mount-time read would
     * resurrect a stale param. With `urlSync={false}` the initial section is
     * `controlledActiveSection` → first `isVisible` section → first section.
     */
    urlSync?: boolean;
    /**
     * SSR opt-in. When `true`, the active section is
     * resolved AT RENDER TIME via a lazy `useState` initializer — so the
     * server HTML (and the client's first, hydrating render) already contains
     * the resolved section's content, instead of an empty panel until a
     * post-mount effect resolves it. This is what lets a `curl` of a tabbed
     * page see its default tab's content (e.g. server-seeded content).
     *
     * The render-time resolution uses ONLY server-safe inputs, in this order:
     * `controlledActiveSection` -> first `isVisible` section -> first section.
     * It NEVER reads `window` / `URLSearchParams` — the existing mount effect
     * still owns that, and still refines a `?<id>=` deep link AFTER hydration.
     *
     * ABSENT / `false` ⇒ behaviour is byte-identical to before this prop
     * existed: `activeSection` starts `null` and the mount effect resolves it,
     * so no existing caller (or any other app) is affected. Opt in only where
     * the server-rendered first tab must be crawlable.
     */
    serverRenderActive?: boolean;
}

/**
 * Server-safe resolution of the initial active section for
 * `serverRenderActive`. Uses ONLY inputs available during SSR — NEVER
 * `window` / `URLSearchParams` (those stay in the mount effect, which refines
 * a `?<id>=` deep link after hydration). Mirrors the effect's non-URL
 * fallback chain exactly: `controlledActiveSection` (when it names a real
 * section) -> first `isVisible` section -> first section -> `null` (no
 * sections). Exported for the regression suite that pins this order.
 */
export function resolveInitialActiveSection(
    sections: section[],
    controlledActiveSection?: string,
): string | null {
    if (controlledActiveSection && sections.some(s => s.id === controlledActiveSection)) {
        return controlledActiveSection;
    }
    const firstVisible = sections.find(s => s.isVisible);
    if (firstVisible) return firstVisible.id;
    return sections.length > 0 ? sections[0].id : null;
}

// export the .scss style for external use (template container with border)
export const tabContainerBorderStyle = styles.tabContainerBorder;

/**
 * A tabbed container component that displays content in switchable sections.
 * Supports URL synchronization and optional state preservation across tab switches.
 *
 * The tab strip has THREE responsive modes:
 *  1. FULL — every toggle in a row (the classic look). Default whenever they fit.
 *  2. ARROWS — engaged automatically when the toggles overflow the available
 *     width: chevron buttons appear on both sides and step the strip by ONE
 *     tab per click WITHOUT changing the selection (peek, then select).
 *     Implementation note: the strip slides via `transform: translateX` inside
 *     a clipping viewport instead of native scrolling, because the active
 *     tab's full-width baseline is drawn by ±100vw pseudo-elements — native
 *     scroll geometry would inflate the scrollable width by two viewports.
 *  3. DROPDOWN — at or below `dropdownBelowWidth` (viewport px, default 480,
 *     `false` disables) the strip is replaced by ONE active-styled tab that
 *     opens a `DropDownSmall` listing every section.
 *
 * Selection behaviour, `?<id>=<sectionId>` URL sync, `maintainRender` and the
 * panel animations are identical across all three modes.
 */
export default function TabContainer({
                                         sections = [],
                                         id,
                                         themeType = 'basic',
                                         borderColor = "var(--border-primary)",
                                         className,
                                         style,
                                         maintainRender = false,
                                         dropdownBelowWidth = 480,
                                         translationMap = {},
                                         contentContainerProps,
                                         parts,
                                         controlledActiveSection,
                                         onSectionChange,
                                         urlSync = true,
                                         serverRenderActive = false
                                     }: TabContainerProps) {
    // Lazy init: when `serverRenderActive`, the active
    // section is resolved DURING RENDER — so it is set on the server pass and
    // on the client's first (hydrating) render identically, putting the active
    // panel's content in the SSR HTML with no hydration divergence. The
    // resolver is server-safe (no `window`); the mount effect below still
    // refines a `?<id>=` deep link after hydration. Absent ⇒ `null`, i.e. the
    // exact prior behaviour (`useState(() => null)` === `useState(null)`).
    const [activeSection, setActiveSection] = useState<string | null>(
        () => serverRenderActive ? resolveInitialActiveSection(sections, controlledActiveSection) : null,
    );
    const [initialLoadComplete, setInitialLoadComplete] = useState(false);

    // --- responsive strip state -------------------------------------------
    const [isOverflowing, setIsOverflowing] = useState(false);
    const [offsetIndex, setOffsetIndex] = useState(0);
    const [maxOffsetIndex, setMaxOffsetIndex] = useState(0);
    const [translatePx, setTranslatePx] = useState(0);
    const [isDropdownMode, setIsDropdownMode] = useState(false);
    const [dropdownOpen, setDropdownOpen] = useState(false);

    const stripRef = useRef<HTMLDivElement>(null);
    const clipRef = useRef<HTMLDivElement>(null);
    const trackRef = useRef<HTMLDivElement>(null);
    const offsetIndexRef = useRef(0);
    offsetIndexRef.current = offsetIndex;

    const t = translationMapHelper(translationMap, defaultTranslationMap);

    // Resolve the animation theme using the helper utility
    const theme = getThemeHelper(tabContainerThemeLib, themeType, {});

    /**
     * The panel crossfade runs through motion/react — inline styles updated per
     * frame — so the app-level `@media (prefers-reduced-motion: reduce)` block
     * that zeroes CSS `transition-duration` (and the one on `.tabTrack` below)
     * cannot reach it. Under the preference the panels swap instantly instead.
     */
    const prefersReducedMotion = useReducedMotion();
    const contentTransition = prefersReducedMotion
        ? {duration: 0}
        : theme.content.transition;

    // Latest-value ref for the user-selection callback: `selectSection` is
    // recreated every render, but the ref keeps the contract explicit — the
    // callback that runs is always the one from the current render.
    const onSectionChangeRef = useRef(onSectionChange);
    onSectionChangeRef.current = onSectionChange;

    /**
     * Activates a specific tab section and (when `urlSync`) mirrors it into
     * the URL parameter. This is the STATE path — it never notifies the
     * consumer, so controlled sync and initial resolution can use it freely.
     */
    const showSection = (sectionId: string) => {
        setActiveSection(sectionId);
        if (!urlSync) return;
        const url = new URL(window.location.href);
        url.searchParams.set(id, sectionId);
        window.history.replaceState({}, "", url.toString());
    };

    /**
     * FULLY controlled = the consumer supplied BOTH `controlledActiveSection`
     * and `onSectionChange`, i.e. it has taken ownership of the selection and
     * promised to report the new value back through the prop.
     *
     * `controlledActiveSection` alone is the older, weaker contract — "let me
     * switch tabs programmatically, but clicks still work on their own".
     * Those consumers keep the optimistic local update.
     */
    const fullyControlled = controlledActiveSection !== undefined && onSectionChange !== undefined;

    /**
     * The USER-INTENT path: the `onSectionChange` notification, plus (unless
     * fully controlled) the local state update. Used by tab clicks, keyboard
     * selection and dropdown entries only — see the prop docs for why the
     * controlled sync effect must not go through here.
     *
     * A fully controlled container does NOT move itself. The reason is not
     * purity: the panel's content is keyed by the active section, so an
     * optimistic switch REMOUNTS the panel — and a consumer that then refuses
     * the change (an unsaved-changes prompt answered "stay", a permission
     * check, a failed guard) is left with a strip pointing at one section, a
     * panel showing another, and whatever state the remount destroyed. Waiting
     * for the prop costs a render and makes a refused selection a complete
     * no-op.
     */
    const selectSection = (sectionId: string) => {
        if (!fullyControlled) showSection(sectionId);
        onSectionChangeRef.current?.(sectionId);
    };

    // Sync controlled active section from parent
    useEffect(() => {
        if (!controlledActiveSection) return;
        if (controlledActiveSection !== activeSection && sections.some(s => s.id === controlledActiveSection)) {
            showSection(controlledActiveSection);
        }
    }, [controlledActiveSection]);

    useEffect(() => {
        if (initialLoadComplete) return;

        const sectionIdFromUrl = urlSync
            ? new URLSearchParams(window.location.search).get(id)
            : null;

        if (sectionIdFromUrl && sections.some(s => s.id === sectionIdFromUrl)) {
            showSection(sectionIdFromUrl);
        } else if (controlledActiveSection && sections.some(s => s.id === controlledActiveSection)) {
            showSection(controlledActiveSection);
        } else {
            const initialVisibleSection = sections.find((s) => s.isVisible);
            if (initialVisibleSection) {
                showSection(initialVisibleSection.id);
            } else if (sections.length > 0) {
                showSection(sections[0].id);
            }
        }
        setInitialLoadComplete(true);
    }, [id, sections, initialLoadComplete]);

    // --- dropdown mode: viewport media query ------------------------------
    useEffect(() => {
        if (dropdownBelowWidth === false || typeof window === "undefined" || !window.matchMedia) {
            setIsDropdownMode(false);
            return;
        }
        const mq = window.matchMedia(`(max-width: ${dropdownBelowWidth}px)`);
        const apply = () => setIsDropdownMode(mq.matches);
        apply();
        mq.addEventListener("change", apply);
        return () => mq.removeEventListener("change", apply);
    }, [dropdownBelowWidth]);

    // --- overflow measurement + one-tab stepping --------------------------
    // The overflow DECISION compares the toggles' natural width against the
    // width the clip would have with NO arrows rendered (the whole strip),
    // so the answer can't oscillate when the arrows appear and shrink the
    // clip. The stepping MATH then uses the actual clip width.
    const measure = useCallback(() => {
        const strip = stripRef.current;
        const clip = clipRef.current;
        const track = trackRef.current;
        if (!strip || !clip || !track) return;

        const clipStyles = window.getComputedStyle(clip);
        const padL = parseFloat(clipStyles.paddingLeft) || 0;
        const padR = parseFloat(clipStyles.paddingRight) || 0;

        // NOT track.scrollWidth: the active tab's ±100vw baseline pseudo-
        // elements are positioned descendants of the (position: relative)
        // track, so scrollWidth reports ~natural+100vw and would fake a
        // permanent overflow. The tabs' layout boxes ignore pseudo-elements.
        const children = Array.from(track.children) as HTMLElement[];
        const last = children[children.length - 1];
        const natural = last ? last.offsetLeft + last.offsetWidth : 0;

        const widthWithoutArrows = strip.clientWidth - padL - padR;
        const overflowing = natural > widthWithoutArrows + 1;
        setIsOverflowing(overflowing);

        if (!overflowing) {
            setOffsetIndex(prev => (prev === 0 ? prev : 0));
            setMaxOffsetIndex(0);
            setTranslatePx(prev => (prev === 0 ? prev : 0));
            return;
        }

        const available = clip.clientWidth - padL - padR;
        const maxTranslate = Math.max(0, natural - available);

        let mI = children.findIndex(c => c.offsetLeft >= maxTranslate);
        if (mI === -1) mI = Math.max(0, children.length - 1);
        setMaxOffsetIndex(mI);

        const clamped = Math.min(offsetIndexRef.current, mI);
        if (clamped !== offsetIndexRef.current) setOffsetIndex(clamped);

        const target = Math.min(children[clamped]?.offsetLeft ?? 0, maxTranslate);
        setTranslatePx(prev => (prev === target ? prev : target));
    }, []);

    // Re-measure on layout-affecting changes (sections identity changes on
    // every parent render — the reads are cheap and the sets are guarded).
    useLayoutEffect(() => {
        if (isDropdownMode) return;
        measure();
    }, [measure, sections, offsetIndex, isDropdownMode]);

    // Watch the strip and the track (container resizes + label changes).
    useEffect(() => {
        if (isDropdownMode || typeof ResizeObserver === "undefined") return;
        const strip = stripRef.current;
        const track = trackRef.current;
        if (!strip || !track) return;
        const ro = new ResizeObserver(() => measure());
        ro.observe(strip);
        ro.observe(track);
        return () => ro.disconnect();
    }, [measure, isDropdownMode]);

    // Keep the active tab in view when the selection changes (click on a
    // partially visible tab, keyboard nav, URL init).
    useEffect(() => {
        if (isDropdownMode || !isOverflowing || !activeSection) return;
        const clip = clipRef.current;
        const track = trackRef.current;
        if (!clip || !track) return;

        const idx = sections.findIndex(s => s.id === activeSection);
        const child = (track.children[idx] as HTMLElement) || null;
        if (idx === -1 || !child) return;

        const clipStyles = window.getComputedStyle(clip);
        const padL = parseFloat(clipStyles.paddingLeft) || 0;
        const padR = parseFloat(clipStyles.paddingRight) || 0;
        const available = clip.clientWidth - padL - padR;

        const children = Array.from(track.children) as HTMLElement[];
        const current = children[Math.min(offsetIndexRef.current, children.length - 1)]?.offsetLeft ?? 0;

        if (child.offsetLeft < current) {
            // Active is left of the viewport — make it the first visible tab.
            setOffsetIndex(idx);
        } else if (child.offsetLeft + child.offsetWidth > current + available) {
            // Active is (partially) right of the viewport — step until it fits.
            let j = offsetIndexRef.current;
            while (j < children.length - 1 &&
                   child.offsetLeft + child.offsetWidth > children[j].offsetLeft + available) {
                j++;
            }
            setOffsetIndex(j);
        }
    }, [activeSection, isOverflowing, isDropdownMode, sections]);

    const stepBy = (delta: number) => {
        setOffsetIndex(prev => Math.max(0, Math.min(prev + delta, maxOffsetIndex)));
    };

    // Per-tab prop builder. Defaults → consumer `parts.tab` → (if active)
    // consumer `parts.activeTab`. `mergeProps` chains `on*` handlers so
    // consumer click/keyboard analytics fire alongside the component's
    // own selection logic; className concatenation means the consumer's
    // classes layer ON TOP of `styles.toggleButton` / `styles.active`
    // rather than replacing them.
    const toggleButtons = sections.map(s => {
        const isActiveTab = s.id === activeSection;
        const tabBase = {
            key: s.id,
            role: 'tab' as const,
            tabIndex: isActiveTab ? 0 : -1,
            'aria-selected': isActiveTab,
            'aria-controls': `${id}-panel-${s.id}`,
            id: `${id}-tab-${s.id}`,
            onClick: () => selectSection(s.id),
            onKeyDown: (e: React.KeyboardEvent<HTMLDivElement>) => {
                const currentIdx = sections.findIndex(sec => sec.id === s.id);
                if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                    e.preventDefault();
                    const delta = e.key === 'ArrowRight' ? 1 : -1;
                    const nextIdx = (currentIdx + delta + sections.length) % sections.length;
                    selectSection(sections[nextIdx].id);
                    const nextTab = (e.currentTarget.parentElement?.children[nextIdx] as HTMLElement);
                    nextTab?.focus();
                } else if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    selectSection(s.id);
                }
            },
            className: classNames(styles.toggleButton, {[styles.active]: isActiveTab}),
        };

        let tabProps: Record<string, unknown> = parts?.tab ? mergeProps(tabBase, parts.tab) : tabBase;
        if (isActiveTab && parts?.activeTab) {
            tabProps = mergeProps(tabProps, parts.activeTab);
        }

        // `key` must stay on the JSX call site for React's reconciler — peel
        // it out of the merged prop bag so we don't get a "key prop spread"
        // warning. The rest of the merged dict is spread normally.
        const { key, ...rest } = tabProps as { key: React.Key } & Record<string, unknown>;
        return (
            <div key={key} {...rest}>
                {s.toggle}
            </div>
        );
    });

    const activeContent = sections.find(s => s.id === activeSection)?.content;
    const activeToggle = sections.find(s => s.id === activeSection)?.toggle;

    // Root: defaults → consumer className/style → `parts.root`. The CSS
    // variable for the active-tab border colour is baked into `style`
    // BEFORE the merge so consumer `parts.root.style` overrides win on
    // conflict (shallow-merge semantics).
    const rootProps = mergeProps(
        {
            className: classNames(flex.flexColumn, className),
            style: { "--tab-border-color": borderColor, ...style } as React.CSSProperties,
        },
        parts?.root,
    );

    // Tablist: defaults → `parts.tablist`. The role is fixed (a11y
    // contract); consumers add classes/data-attrs/handlers via parts.
    // The slide transform is force-applied AFTER the merge — it is the
    // component's own scroll state, not a stylable default.
    const tablistProps = mergeProps(
        {
            role: 'tablist' as const,
            className: classNames(styles.tabTrack, flex.flexRow),
        },
        parts?.tablist,
    ) as Record<string, unknown> & { style?: React.CSSProperties };

    const scrollButton = (dir: 'left' | 'right') => {
        const disabled = dir === 'left' ? offsetIndex <= 0 : offsetIndex >= maxOffsetIndex;
        const base = {
            type: 'button' as const,
            className: styles.scrollButton,
            'aria-label': dir === 'left' ? t('scrollTabsLeft') : t('scrollTabsRight'),
            onClick: () => stepBy(dir === 'left' ? -1 : 1),
            disabled,
        };
        const props = parts?.scrollButton ? mergeProps(base, parts.scrollButton) : base;
        return (
            <button {...(props as React.ButtonHTMLAttributes<HTMLButtonElement>)}>
                <SvgIcon iconName={dir === 'left' ? 'chevron-left' : 'chevron-right'} aria-hidden="true"/>
            </button>
        );
    };

    // --- dropdown mode strip ----------------------------------------------
    // ONE tab styled as active (it inherits the consumer's `parts.activeTab`
    // treatment) triggering a DropDownSmall that lists every section.
    // Wrapped in the same clipping element so the active tab's ±100vw
    // baseline pseudo-elements terminate at the card edges.
    const dropdownStrip = () => {
        let triggerParts: PartProps = {
            className: classNames(styles.toggleButton, styles.active, styles.dropdownToggle),
        };
        if (parts?.activeTab) triggerParts = mergeProps(triggerParts, parts.activeTab);
        if (parts?.dropdownToggle) triggerParts = mergeProps(triggerParts, parts.dropdownToggle);

        return (
            <div className={styles.tabStrip}>
                <div className={styles.tabClip}>
                    <DropDownSmall
                        toggleBtn={<span className={styles.dropdownToggleLabel}>{activeToggle}</span>}
                        contentPin="bottom-start"
                        toggleWidth
                        ariaLabel={t('tabDropdownLabel')}
                        isOpen={dropdownOpen}
                        onOpenChange={setDropdownOpen}
                        parts={{toggleBtn: triggerParts}}
                    >
                        {sections.map(s => {
                            const isActiveTab = s.id === activeSection;
                            const itemBase = {
                                key: s.id,
                                type: 'button' as const,
                                role: 'menuitemradio' as const,
                                'aria-checked': isActiveTab,
                                className: classNames(styles.dropdownItem, {[styles.dropdownItemActive]: isActiveTab}),
                                onClick: () => {
                                    selectSection(s.id);
                                    setDropdownOpen(false);
                                },
                            };
                            const itemProps: Record<string, unknown> = parts?.dropdownItem
                                ? mergeProps(itemBase, parts.dropdownItem)
                                : itemBase;
                            const { key, ...rest } = itemProps as { key: React.Key } & Record<string, unknown>;
                            return (
                                <button key={key} {...(rest as React.ButtonHTMLAttributes<HTMLButtonElement>)}>
                                    {s.toggle}
                                </button>
                            );
                        })}
                    </DropDownSmall>
                </div>
            </div>
        );
    };

    // --- full / arrow mode strip ------------------------------------------
    const tabStrip = () => (
        <div ref={stripRef} className={styles.tabStrip}>
            {isOverflowing && scrollButton('left')}
            <div ref={clipRef} className={styles.tabClip}>
                <div
                    ref={trackRef}
                    {...tablistProps}
                    style={{
                        ...tablistProps.style,
                        transform: `translateX(-${translatePx}px)`,
                    }}
                >
                    {toggleButtons}
                </div>
            </div>
            {isOverflowing && scrollButton('right')}
        </div>
    );

    // Panel: defaults → legacy `contentContainerProps` (backward compat)
    // → `parts.panel`. The merge chain means a consumer can migrate
    // incrementally — keep `contentContainerProps` as-is and overlay any
    // new tweaks via `parts.panel` without removing the legacy prop.
    const panelBase = mergeProps(
        { className: flex.flexGrow },
        contentContainerProps,
    );
    const panelProps = parts?.panel ? mergeProps(panelBase, parts.panel) : panelBase;

    // In dropdown mode the per-tab elements (and their ids) don't exist, so
    // the panel must not point aria-labelledby at a missing node.
    const panelLabelledBy = (sectionId: string) =>
        isDropdownMode ? undefined : `${id}-tab-${sectionId}`;

    return (
        <div {...rootProps}>
            {isDropdownMode ? dropdownStrip() : tabStrip()}

            {maintainRender ? (
                // maintainRender mode: All tabs stay in DOM, use display:none to hide
                <div {...panelProps}>
                    {sections.map(section => (
                        <div
                            key={section.id}
                            role="tabpanel"
                            id={`${id}-panel-${section.id}`}
                            aria-labelledby={panelLabelledBy(section.id)}
                            style={{
                                display: section.id === activeSection ? 'block' : 'none'
                            }}
                        >
                            {section.content}
                        </div>
                    ))}
                </div>
            ) : (
                // Default mode: Only active tab is rendered with animations.
                // `style.display: grid` is force-applied AFTER the panel
                // props merge so consumer `parts.panel.style` can still
                // override other style keys but the layout contract that
                // AnimatePresence depends on (overlapping grid cells) stays
                // intact. A consumer that explicitly sets `display` in
                // their style wins — same shallow-merge semantics as the
                // root.
                //
                // `gridTemplateColumns: minmax(0, 1fr)` is the OTHER half of
                // that contract. A grid item's automatic minimum size is its
                // MIN-CONTENT width, so a single `1fr` (or implicit) track
                // refuses to go narrower than the widest thing in the panel:
                // a wide table inside an `overflow-x: auto` wrapper never gets
                // to scroll, and the whole panel — and every ancestor — is
                // pushed past the viewport instead. Etymolog's punctuation
                // chart measured 675px inside a 360px window for exactly this
                // reason. `minmax(0, …)` restores "may shrink below content".
                <div
                    role="tabpanel"
                    id={activeSection ? `${id}-panel-${activeSection}` : undefined}
                    aria-labelledby={activeSection ? panelLabelledBy(activeSection) : undefined}
                    {...panelProps}
                    style={{
                        display: 'grid',
                        gridTemplateColumns: 'minmax(0, 1fr)',
                        ...(panelProps as { style?: React.CSSProperties }).style,
                    }}
                >
                    <AnimatePresence>
                        {activeContent && (
                            <motion.div
                                // `minWidth: 0` for the same reason as the
                                // track above: the ITEM also defaults to a
                                // min-content automatic minimum.
                                style={{gridArea: '1 / 1', minWidth: 0}}
                                key={activeSection}
                                initial={theme.content.initial}
                                animate={theme.content.animate}
                                exit={theme.content.exit}
                                transition={contentTransition}
                            >
                                {activeContent}
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>
            )}
        </div>
    );
}
