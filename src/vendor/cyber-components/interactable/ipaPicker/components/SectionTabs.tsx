/**
 * A generic segmented tab control (`role="tablist"`) with automatic activation:
 * Left / Right / Home / End move focus AND select, matching the picker's
 * section tabs and the browse page's chart tabs. Keeps the active tab scrolled
 * into view on a one-line sideways scroller (a phone).
 *
 * It is generic so a browse consumer can drive it with its own `items` without a
 * second copy of the tab chrome; the picker builds `items` from
 * `IPA_PICKER_SECTIONS`.
 *
 * @module cyber-components/interactable/ipaPicker/components/SectionTabs
 */

import { useEffect, useRef } from 'react';
import classNames from 'classnames';

import styles from '../ipaPicker.module.scss';

export interface SectionTabItem {
    id: string;
    label: string;
}

export interface SectionTabsProps {
    items: readonly SectionTabItem[];
    active: string;
    onSelect: (id: string) => void;
    ariaLabel: string;
    className?: string;
}

export default function SectionTabs({ items, active, onSelect, ariaLabel, className }: SectionTabsProps) {
    const listRef = useRef<HTMLDivElement | null>(null);

    // On a phone the tab row is a sideways scroller; keep the active tab (e.g.
    // ABC, the last one, restored from the previous visit) in view. Scroll the
    // row itself — never `scrollIntoView`, which would also move the page.
    useEffect(() => {
        const list = listRef.current;
        const tab = list?.querySelector<HTMLElement>('[aria-selected="true"]');
        if (!list || !tab) return;
        const overflowLeft = tab.offsetLeft - list.offsetLeft - list.scrollLeft;
        const overflowRight = overflowLeft + tab.offsetWidth - list.clientWidth;
        if (overflowLeft < 0) list.scrollLeft += overflowLeft;
        else if (overflowRight > 0) list.scrollLeft += overflowRight;
    }, [active]);

    function focusTab(index: number) {
        const buttons = listRef.current?.querySelectorAll<HTMLElement>('[role="tab"]');
        buttons?.[index]?.focus?.();
    }

    function onKeyDown(e: React.KeyboardEvent) {
        const keys = ['ArrowRight', 'ArrowLeft', 'Home', 'End'];
        if (!keys.includes(e.key)) return;
        e.preventDefault();
        const current = items.findIndex((it) => it.id === active);
        const idx = current < 0 ? 0 : current;
        let next = idx;
        if (e.key === 'ArrowRight') next = (idx + 1) % items.length;
        else if (e.key === 'ArrowLeft') next = (idx - 1 + items.length) % items.length;
        else if (e.key === 'Home') next = 0;
        else if (e.key === 'End') next = items.length - 1;
        if (next === idx) return;
        onSelect(items[next].id);
        focusTab(next);
    }

    return (
        <div
            ref={listRef}
            className={classNames(styles.tabs, className)}
            role="tablist"
            aria-label={ariaLabel}
            onKeyDown={onKeyDown}
        >
            {items.map((item) => {
                const isActive = item.id === active;
                return (
                    <button
                        key={item.id}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        tabIndex={isActive ? 0 : -1}
                        className={classNames(styles.tab, isActive && styles.tabActive)}
                        onClick={() => onSelect(item.id)}
                    >
                        {item.label}
                    </button>
                );
            })}
        </div>
    );
}
