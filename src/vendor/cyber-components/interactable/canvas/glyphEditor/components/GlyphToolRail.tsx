/**
 * The vertical tool rail (select / node / pencil / pen / line / shapes).
 *
 * Every tool is an icon-only button, so each one carries a visible tooltip with
 * its name and how to use it: on mouse hover, on keyboard focus, and — since a
 * tablet has no hover — while a finger presses the button and briefly after the
 * tap. The tooltip is a sibling of the rail (positioned against the editor
 * body), not a child, because the rail scrolls in full screen and would clip it.
 */

import {
    useCallback,
    useEffect,
    useId,
    useRef,
    useState,
    type FocusEvent as ReactFocusEvent,
    type PointerEvent as ReactPointerEvent,
} from 'react';
import classNames from 'classnames';

import IconButton from '../../../buttons/iconButton/iconButton';
import { TOOLS } from '../tools';
import type { GlyphToolId } from '../types';
import styles from '../glyphEditor.module.scss';

/** How long the tooltip lingers after a finger lifts, in ms. */
export const TOUCH_TIP_LINGER_MS = 1500;

export interface GlyphToolRailProps {
    activeToolId: GlyphToolId;
    disabled: boolean;
    onPick: (id: GlyphToolId) => void;
}

interface TipState {
    id: GlyphToolId;
    top: number;
    left: number;
    /** The rail is a row (phone layout): the tip hangs below the button instead of beside it. */
    below: boolean;
}

/** Whether the rail is laid out as a row (the phone layout in the SCSS). */
function railIsRow(rail: Element | null): boolean {
    if (!rail || typeof getComputedStyle === 'undefined') return false;
    return getComputedStyle(rail).flexDirection === 'row';
}

/** "Select (V) — move, resize, rotate" → name "Select (V)", hint "move, resize, rotate". */
export function splitToolLabel(label: string): { name: string; hint: string | null } {
    const i = label.indexOf(' — ');
    return i < 0 ? { name: label, hint: null } : { name: label.slice(0, i), hint: label.slice(i + 3) };
}

export default function GlyphToolRail({ activeToolId, disabled, onPick }: GlyphToolRailProps) {
    const tipId = useId();
    const [tip, setTip] = useState<TipState | null>(null);
    const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const clearHideTimer = useCallback(() => {
        if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
        hideTimerRef.current = null;
    }, []);
    useEffect(() => clearHideTimer, [clearHideTimer]);

    const show = useCallback(
        (id: GlyphToolId, button: HTMLElement) => {
            clearHideTimer();
            // Anchor beside the button, relative to the rail's positioned parent.
            const rail = button.closest('[role="toolbar"]');
            const host = rail?.parentElement ?? button.parentElement;
            const b = button.getBoundingClientRect();
            const h = host?.getBoundingClientRect() ?? { top: 0, left: 0 };
            if (railIsRow(rail)) {
                setTip({ id, top: b.bottom - h.top + 6, left: Math.max(0, b.left - h.left), below: true });
            } else {
                setTip({ id, top: b.top - h.top + b.height / 2, left: b.right - h.left + 6, below: false });
            }
        },
        [clearHideTimer],
    );
    const hide = useCallback(() => {
        clearHideTimer();
        setTip(null);
    }, [clearHideTimer]);
    const hideLater = useCallback(() => {
        clearHideTimer();
        hideTimerRef.current = setTimeout(() => setTip(null), TOUCH_TIP_LINGER_MS);
    }, [clearHideTimer]);

    const tipTool = tip ? TOOLS.find((t) => t.id === tip.id) : undefined;
    const tipText = tipTool ? splitToolLabel(tipTool.label) : null;

    return (
        <>
            <div className={styles.rail} role="toolbar" aria-label="Tools" aria-orientation="vertical" onScroll={hide}>
                {TOOLS.map((tool) => (
                    <IconButton
                        key={tool.id}
                        iconName={tool.icon}
                        iconSize={18}
                        aria-label={tool.label}
                        aria-describedby={tip?.id === tool.id ? tipId : undefined}
                        aria-pressed={activeToolId === tool.id}
                        disabled={disabled}
                        onClick={() => onPick(tool.id)}
                        onPointerEnter={(e: ReactPointerEvent<HTMLElement>) => {
                            if (e.pointerType !== 'touch') show(tool.id, e.currentTarget);
                        }}
                        onPointerLeave={(e: ReactPointerEvent<HTMLElement>) => {
                            if (e.pointerType !== 'touch') hide();
                        }}
                        onPointerDown={(e: ReactPointerEvent<HTMLElement>) => {
                            if (e.pointerType === 'touch') show(tool.id, e.currentTarget);
                        }}
                        onPointerUp={(e: ReactPointerEvent<HTMLElement>) => {
                            if (e.pointerType === 'touch') hideLater();
                        }}
                        onPointerCancel={(e: ReactPointerEvent<HTMLElement>) => {
                            if (e.pointerType === 'touch') hideLater();
                        }}
                        onFocus={(e: ReactFocusEvent<HTMLElement>) => {
                            if (e.currentTarget.matches?.(':focus-visible')) show(tool.id, e.currentTarget);
                        }}
                        onBlur={hide}
                        className={classNames(styles.toolBtn, activeToolId === tool.id && styles.toolBtnActive)}
                    />
                ))}
            </div>
            {tip && tipText && (
                <div
                    id={tipId}
                    role="tooltip"
                    className={styles.toolTip}
                    style={{ top: tip.top, left: tip.left, transform: tip.below ? 'none' : undefined }}
                >
                    <strong>{tipText.name}</strong>
                    {tipText.hint && <span className={styles.toolTipHint}>{tipText.hint}</span>}
                </div>
            )}
        </>
    );
}
