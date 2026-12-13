/**
 * Export/import coverage for the `glyph_pieces` table (schema v10, export v5):
 * a populated round-trip preserves saved pieces, and an OLDER export that lacks
 * the table still imports (treated as empty) — the backward-compat contract.
 */

import { describe, it, expect, beforeAll, beforeEach } from 'vitest';
import { initDatabase, clearDatabase, getDatabase } from '../../database';
import { exportAsJson } from '../exportService';
import { importFromJson } from '../importService';
import { collectExportData, parseAndValidateJson, importExportData } from '../jsonCodec';

describe('glyph_pieces export/import', () => {
    beforeAll(async () => {
        await initDatabase();
    });
    beforeEach(() => {
        clearDatabase();
    });

    it('round-trips saved pieces via the JSON services', async () => {
        const db = getDatabase();
        db.run("INSERT INTO glyph_pieces (name, svg_data) VALUES ('Hook', '<svg viewBox=\"0 0 300 300\"><path d=\"M10 10\"/></svg>')");
        db.run("INSERT INTO glyph_pieces (name, svg_data) VALUES ('Arc', '<svg viewBox=\"0 0 300 300\"><path d=\"M20 20\"/></svg>')");

        const before = collectExportData();
        expect(before.tables.glyph_pieces).toHaveLength(2);

        const json = exportAsJson();
        await importFromJson(json);
        const after = collectExportData();

        expect(after.tables.glyph_pieces).toEqual(before.tables.glyph_pieces);
        expect(after.tables.glyph_pieces.map((p) => p.name).sort()).toEqual(['Arc', 'Hook']);
    });

    it('self-identifies as export version 5', () => {
        const data = JSON.parse(exportAsJson());
        expect(data.version).toBe(5);
    });

    it('imports an older export that LACKS glyph_pieces, treating it as empty', async () => {
        const db = getDatabase();
        db.run("INSERT INTO glyphs (name, svg_data) VALUES ('g1', '<svg/>')");
        const data = collectExportData();

        // Simulate a pre-v5 export: drop the key entirely and lower the version.
        const legacy = JSON.stringify({
            ...data,
            version: 4,
            tables: { ...data.tables, glyph_pieces: undefined },
        });

        const parsed = parseAndValidateJson(legacy);
        expect(parsed.tables.glyph_pieces).toEqual([]); // back-filled, not thrown

        clearDatabase();
        await importExportData(parsed);
        // The rest of the data imported fine; pieces are simply empty.
        expect(collectExportData().tables.glyphs).toHaveLength(1);
        expect(collectExportData().tables.glyph_pieces).toHaveLength(0);
    });
});
