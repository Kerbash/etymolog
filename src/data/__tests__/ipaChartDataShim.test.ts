/**
 * The app's `src/data/ipaChartData` is now a re-export shim over the moved
 * package module `cyber-components/interactable/ipaPicker/data/ipaChart`
 * (Phase 1, IPA picker rebuild). This pins the shim to the package so the 13
 * existing app importers keep seeing the identical exports.
 */
import { describe, it, expect } from 'vitest';

import * as shim from '../ipaChartData';
import shimDefault from '../ipaChartData';
import * as pkg from '@vendor/cyber-components/interactable/ipaPicker/data/ipaChart';
import pkgDefault from '@vendor/cyber-components/interactable/ipaPicker/data/ipaChart';

describe('ipaChartData shim', () => {
    it('re-exports exactly the package module, member for member', () => {
        const shimKeys = Object.keys(shim).sort();
        const pkgKeys = Object.keys(pkg).sort();
        expect(shimKeys).toEqual(pkgKeys);
        for (const key of pkgKeys) {
            expect((shim as Record<string, unknown>)[key]).toBe(
                (pkg as Record<string, unknown>)[key],
            );
        }
    });

    it('re-exports the same default export', () => {
        expect(shimDefault).toBe(pkgDefault);
    });
});
