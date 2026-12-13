/**
 * useGlyphKeyboard — the editor's keyboard layer. Only acts while the editor has
 * focus (the handlers are bound to the root) and never hijacks typing in form
 * inputs. Tool-specific keys (Enter / Backspace / Escape / arrows mid-gesture)
 * are offered to the active tool first. Extracted from the component unchanged.
 */

import { useCallback, type MutableRefObject } from 'react';

import type { ToolContext } from '../tools/toolRegistry';
import { TOOL_BY_ID, TOOL_SHORTCUTS } from '../tools';
import { NUDGE_SMALL, NUDGE_LARGE, ZOOM_STEP } from '../core/constants';
import type { GlyphToolId } from '../types';

export interface KeyboardCommands {
    doUndo: () => void;
    doRedo: () => void;
    selectAll: () => void;
    duplicate: () => void;
    copy: () => void | Promise<void>;
    cut: () => void | Promise<void>;
    paste: () => void | Promise<void>;
    changeTool: (id: GlyphToolId) => void;
    deleteSelection: () => void;
    clearSelection: () => void;
    zoomBy: (factor: number) => void;
    fitView: () => void;
    nudge: (dx: number, dy: number) => void;
    bringForward: () => void;
    sendBackward: () => void;
}

export interface KeyboardDeps {
    ctxRef: MutableRefObject<ToolContext | null>;
    activeToolRef: MutableRefObject<GlyphToolId>;
    spaceHeldRef: MutableRefObject<boolean>;
    setToolBusy: (b: boolean) => void;
    commands: KeyboardCommands;
}

export function useGlyphKeyboard({ ctxRef, activeToolRef, spaceHeldRef, setToolBusy, commands }: KeyboardDeps) {
    const c = commands;
    const onKeyDown = useCallback(
        (e: React.KeyboardEvent) => {
            const target = e.target as HTMLElement;
            const typing =
                target instanceof HTMLInputElement ||
                target instanceof HTMLTextAreaElement ||
                target instanceof HTMLSelectElement;
            const mod = e.ctrlKey || e.metaKey;
            const ctx = ctxRef.current;

            if (mod && (e.key === 'z' || e.key === 'Z')) {
                e.preventDefault();
                if (e.shiftKey) c.doRedo();
                else c.doUndo();
                return;
            }
            if (mod && (e.key === 'y' || e.key === 'Y')) {
                e.preventDefault();
                c.doRedo();
                return;
            }
            if (mod && (e.key === 'a' || e.key === 'A')) {
                e.preventDefault();
                c.selectAll();
                return;
            }
            if (mod && (e.key === 'd' || e.key === 'D')) {
                e.preventDefault();
                c.duplicate();
                return;
            }
            if (mod && (e.key === 'c' || e.key === 'C')) {
                e.preventDefault();
                void c.copy();
                return;
            }
            if (mod && (e.key === 'x' || e.key === 'X')) {
                e.preventDefault();
                void c.cut();
                return;
            }
            if (mod && (e.key === 'v' || e.key === 'V')) {
                e.preventDefault();
                void c.paste();
                return;
            }
            if (mod) return;

            if (!typing && ctx && TOOL_BY_ID[activeToolRef.current].onKeyDown?.(ctx, { key: e.key, shiftKey: e.shiftKey })) {
                e.preventDefault();
                setToolBusy(!!TOOL_BY_ID[activeToolRef.current].isBusy?.(ctx));
                return;
            }

            if (!typing && e.key.length === 1) {
                const toolId = TOOL_SHORTCUTS[e.key.toLowerCase()];
                if (toolId) {
                    e.preventDefault();
                    c.changeTool(toolId);
                    return;
                }
            }

            switch (e.key) {
                case 'Delete':
                case 'Backspace':
                    if (typing) return;
                    e.preventDefault();
                    c.deleteSelection();
                    break;
                case 'Escape':
                    c.clearSelection();
                    break;
                case '+':
                case '=':
                    e.preventDefault();
                    c.zoomBy(ZOOM_STEP);
                    break;
                case '-':
                case '_':
                    e.preventDefault();
                    c.zoomBy(1 / ZOOM_STEP);
                    break;
                case '0':
                    e.preventDefault();
                    c.fitView();
                    break;
                case ']':
                    if (typing) return;
                    e.preventDefault();
                    c.bringForward();
                    break;
                case '[':
                    if (typing) return;
                    e.preventDefault();
                    c.sendBackward();
                    break;
                case 'ArrowUp':
                    if (typing) return;
                    e.preventDefault();
                    c.nudge(0, e.shiftKey ? -NUDGE_LARGE : -NUDGE_SMALL);
                    break;
                case 'ArrowDown':
                    if (typing) return;
                    e.preventDefault();
                    c.nudge(0, e.shiftKey ? NUDGE_LARGE : NUDGE_SMALL);
                    break;
                case 'ArrowLeft':
                    if (typing) return;
                    e.preventDefault();
                    c.nudge(e.shiftKey ? -NUDGE_LARGE : -NUDGE_SMALL, 0);
                    break;
                case 'ArrowRight':
                    if (typing) return;
                    e.preventDefault();
                    c.nudge(e.shiftKey ? NUDGE_LARGE : NUDGE_SMALL, 0);
                    break;
                case ' ':
                    if (typing) return;
                    e.preventDefault();
                    spaceHeldRef.current = true;
                    break;
                default:
                    break;
            }
        },
        [ctxRef, activeToolRef, spaceHeldRef, setToolBusy, c],
    );

    const onKeyUp = useCallback(
        (e: React.KeyboardEvent) => {
            if (e.key === ' ') spaceHeldRef.current = false;
        },
        [spaceHeldRef],
    );

    return { onKeyDown, onKeyUp };
}
