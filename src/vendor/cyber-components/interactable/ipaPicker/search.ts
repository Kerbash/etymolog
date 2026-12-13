/**
 * Search over the IPA symbol index.
 *
 * Tiered, stable ranking (within a tier, index order is preserved):
 *   1. exact `ipa`                               (type the symbol itself)
 *   2. exact X-SAMPA, CASE-SENSITIVE             (`S`→ʃ, `s`→s)
 *   3. exact alias, case-insensitive             ("sh", "schwa", "rolled r")
 *   4. name word-prefix (every query word prefixes some name word)
 *   5. example word exact/prefix                 ("ship" → ʃ)
 *   6. substring of name or sound-alike hint
 *
 * The query is trimmed and NFC-normalised. An empty query returns `[]`.
 * A query that is itself an IPA string not in the index still surfaces via the
 * substring tier.
 *
 * @module cyber-components/interactable/ipaPicker/search
 */

import { IPA_SYMBOLS, type IpaSymbol } from './data/ipaSymbols';

function words(s: string): string[] {
    return s.toLowerCase().split(/[\s()'"‘’“”,/.]+/u).filter(Boolean);
}

export function searchIpa(
    query: string,
    symbols: readonly IpaSymbol[] = IPA_SYMBOLS,
    limit = 40,
): IpaSymbol[] {
    const raw = query.normalize('NFC').trim();
    if (!raw) return [];
    const lower = raw.toLowerCase();
    const queryWords = lower.split(/\s+/u).filter(Boolean);

    const out: IpaSymbol[] = [];
    const seen = new Set<IpaSymbol>();

    const collect = (pred: (s: IpaSymbol) => boolean): void => {
        for (const s of symbols) {
            if (out.length >= limit) return;
            if (seen.has(s)) continue;
            if (pred(s)) {
                seen.add(s);
                out.push(s);
            }
        }
    };

    // Tier 1 — exact IPA.
    collect((s) => s.ipa === raw);
    // Tier 2 — exact X-SAMPA (case-sensitive).
    collect((s) => !!s.xsampa?.some((code) => code === raw));
    // Tier 3 — exact alias (case-insensitive).
    collect((s) => !!s.aliases?.some((a) => a.toLowerCase() === lower));
    // Tier 4 — name word-prefix: every query word prefixes some name word.
    collect((s) => {
        const nameWords = words(s.name);
        return queryWords.every((qw) => nameWords.some((nw) => nw.startsWith(qw)));
    });
    // Tier 5 — example word exact/prefix.
    collect((s) => {
        if (!s.examples) return false;
        for (const ex of s.examples) {
            for (const w of words(ex)) {
                if (w === lower || w.startsWith(lower)) return true;
            }
        }
        return false;
    });
    // Tier 6 — a sound-alike word starting with the query ("sh" → "sh in
    // ship", not every hint that merely contains "Spanish"), or — for a query
    // of 3+ letters — a substring of the name ("flex" → retroflex).
    collect(
        (s) =>
            (!!s.soundsLike && words(s.soundsLike).some((w) => w.startsWith(lower))) ||
            (lower.length >= 3 && s.name.toLowerCase().includes(lower)),
    );

    return out.slice(0, limit);
}
