/**
 * history — an undo/redo stack of committed ink snapshots.
 *
 * A snapshot is the exported glyph SVG string (the ink layer, serialized). The
 * stack is deliberately string-based rather than Paper-object based: strings
 * are cheap to compare (so a no-op commit is dropped), trivially capped, and
 * re-importable, which keeps the history module pure and headlessly testable
 * while the component owns the Paper round-trip.
 *
 * `present` is always the live drawing. `undo`/`redo` move the cursor; a fresh
 * `commit` after an undo discards the redo branch, as every editor does.
 */

import { HISTORY_LIMIT } from './constants';

export interface HistoryState {
    past: string[];
    present: string;
    future: string[];
}

export function createHistory(initial: string, limit = HISTORY_LIMIT): History {
    return new History(initial, limit);
}

export class History {
    private past: string[] = [];
    private present: string;
    private future: string[] = [];
    private readonly limit: number;

    constructor(initial: string, limit = HISTORY_LIMIT) {
        this.present = initial;
        this.limit = Math.max(1, limit);
    }

    get current(): string {
        return this.present;
    }

    get canUndo(): boolean {
        return this.past.length > 0;
    }

    get canRedo(): boolean {
        return this.future.length > 0;
    }

    /**
     * Record a new committed state. A commit identical to the present is
     * ignored (returns false) so a move that ended where it started, or a
     * re-export that changed nothing, does not create a dead undo step.
     */
    commit(next: string): boolean {
        if (next === this.present) return false;
        this.past.push(this.present);
        // Cap by dropping the OLDEST entries; the cursor stays at the newest.
        if (this.past.length > this.limit) {
            this.past.splice(0, this.past.length - this.limit);
        }
        this.present = next;
        this.future = [];
        return true;
    }

    /**
     * Replace the present WITHOUT recording history — used when an external
     * `value` establishes a new baseline. Clears both branches.
     */
    reset(next: string): void {
        this.past = [];
        this.present = next;
        this.future = [];
    }

    undo(): string | null {
        if (this.past.length === 0) return null;
        this.future.unshift(this.present);
        this.present = this.past.pop()!;
        return this.present;
    }

    redo(): string | null {
        if (this.future.length === 0) return null;
        this.past.push(this.present);
        this.present = this.future.shift()!;
        return this.present;
    }

    /** Current depth of the undo stack (for tests / debugging). */
    get depth(): number {
        return this.past.length;
    }
}
