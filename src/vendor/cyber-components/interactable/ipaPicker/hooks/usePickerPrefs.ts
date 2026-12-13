/**
 * Per-viewer preferences for the IPA picker, persisted to localStorage.
 *
 * Every read and write is wrapped in try/catch and falls back to a default, so
 * private mode, a disabled store, a throwing accessor or a test environment can
 * never crash the picker (a broken convenience store simply
 * degrades to in-memory state). Only per-viewer conveniences live here: recent
 * symbols, the label mode, the tie-bar preference and the last open section.
 *
 * @module cyber-components/interactable/ipaPicker/hooks/usePickerPrefs
 */

import { useCallback, useMemo, useState } from 'react';

import type { IpaPickerLabelMode, IpaPickerSectionId } from '../types';
import { IPA_PICKER_SECTIONS } from '../types';

const MAX_RECENT = 16;

function safeGet(key: string): string | null {
    try {
        if (typeof localStorage === 'undefined') return null;
        return localStorage.getItem(key);
    } catch {
        return null;
    }
}

function safeSet(key: string, value: string): void {
    try {
        if (typeof localStorage === 'undefined') return;
        localStorage.setItem(key, value);
    } catch {
        /* ignore — a per-viewer convenience is never worth a crash */
    }
}

export interface PickerPrefs {
    recent: string[];
    pushRecent: (text: string) => void;
    labelMode: IpaPickerLabelMode;
    setLabelMode: (mode: IpaPickerLabelMode) => void;
    tie: boolean;
    setTie: (tie: boolean) => void;
    section: IpaPickerSectionId;
    setSection: (section: IpaPickerSectionId) => void;
}

export function usePickerPrefs(storageKeyPrefix: string): PickerPrefs {
    const keys = useMemo(
        () => ({
            recent: `${storageKeyPrefix}:recent`,
            labels: `${storageKeyPrefix}:labels`,
            tie: `${storageKeyPrefix}:tie`,
            section: `${storageKeyPrefix}:section`,
        }),
        [storageKeyPrefix],
    );

    const [recent, setRecent] = useState<string[]>(() => {
        const raw = safeGet(keys.recent);
        if (!raw) return [];
        try {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) return parsed.filter((x): x is string => typeof x === 'string');
        } catch {
            /* fall through */
        }
        return [];
    });

    const [labelMode, setLabelModeState] = useState<IpaPickerLabelMode>(() =>
        safeGet(keys.labels) === 'expert' ? 'expert' : 'friendly',
    );

    const [tie, setTieState] = useState<boolean>(() => safeGet(keys.tie) !== '0');

    const [section, setSectionState] = useState<IpaPickerSectionId>(() => {
        const stored = safeGet(keys.section) as IpaPickerSectionId | null;
        return stored && IPA_PICKER_SECTIONS.includes(stored) ? stored : 'mine';
    });

    const pushRecent = useCallback(
        (text: string) => {
            if (!text) return;
            setRecent((prev) => {
                const next = [text, ...prev.filter((x) => x !== text)].slice(0, MAX_RECENT);
                safeSet(keys.recent, JSON.stringify(next));
                return next;
            });
        },
        [keys.recent],
    );

    const setLabelMode = useCallback(
        (mode: IpaPickerLabelMode) => {
            setLabelModeState(mode);
            safeSet(keys.labels, mode);
        },
        [keys.labels],
    );

    const setTie = useCallback(
        (next: boolean) => {
            setTieState(next);
            safeSet(keys.tie, next ? '1' : '0');
        },
        [keys.tie],
    );

    const setSection = useCallback(
        (next: IpaPickerSectionId) => {
            setSectionState(next);
            safeSet(keys.section, next);
        },
        [keys.section],
    );

    return { recent, pushRecent, labelMode, setLabelMode, tie, setTie, section, setSection };
}
