import type { TreeExplorerNode, TreeNodeId } from "./types";

/** A node in the built forest: the original datum plus its resolved children. */
export interface TreeForestNode<T extends TreeExplorerNode> {
    node: T;
    children: TreeForestNode<T>[];
}

/**
 * Build a forest from a FLAT node list, resiliently.
 *
 * Rules (mirroring etymolog's corrupt-import stance — render everything, never
 * loop):
 * - A node roots when its `parentId` is `null`/`undefined`, points at a missing
 *   node, or points at itself (a trivial self-cycle).
 * - Duplicate ids collapse to one node (the LAST occurrence wins in the id map;
 *   a visited-set guarantees each id is materialised exactly once).
 * - A node stuck in a pure cycle (A→B→A) is reachable from no real root; it is
 *   PROMOTED to a root so it still renders, and the visited-set stops the walk
 *   from looping.
 * - Siblings (roots and each node's children) are sorted by `compareNodes` when
 *   supplied; otherwise input order is preserved.
 *
 * Every input id appears exactly once in the output; the walk always terminates.
 */
export function buildForest<T extends TreeExplorerNode>(
    nodes: readonly T[],
    compareNodes?: (a: T, b: T) => number,
): TreeForestNode<T>[] {
    const byId = new Map<TreeNodeId, T>();
    for (const n of nodes) byId.set(n.id, n); // last-wins on duplicate ids

    const hasRealParent = (n: T): boolean =>
        n.parentId !== null &&
        n.parentId !== undefined &&
        n.parentId !== n.id &&
        byId.has(n.parentId);

    // parentId -> direct children (deduped by id via the byId map's canonical node)
    const childrenMap = new Map<TreeNodeId, T[]>();
    const rootNodes: T[] = [];

    for (const n of nodes) {
        const canonical = byId.get(n.id);
        if (canonical !== n) continue; // skip non-canonical duplicates
        if (hasRealParent(n)) {
            const arr = childrenMap.get(n.parentId as TreeNodeId);
            if (arr) arr.push(n);
            else childrenMap.set(n.parentId as TreeNodeId, [n]);
        } else {
            rootNodes.push(n);
        }
    }

    const visited = new Set<TreeNodeId>();

    const build = (n: T): TreeForestNode<T> | null => {
        if (visited.has(n.id)) return null; // dup-id or cycle re-entry guard
        visited.add(n.id);
        const kids = (childrenMap.get(n.id) ?? []).filter((c) => !visited.has(c.id));
        if (compareNodes) kids.sort(compareNodes);
        const children: TreeForestNode<T>[] = [];
        for (const kid of kids) {
            const built = build(kid);
            if (built) children.push(built);
        }
        return { node: n, children };
    };

    if (compareNodes) rootNodes.sort(compareNodes);

    const forest: TreeForestNode<T>[] = [];
    for (const root of rootNodes) {
        const built = build(root);
        if (built) forest.push(built);
    }

    // Promote any node not reachable from a real root (pure cycle members) so
    // nothing is dropped. Walk in canonical input order for determinism.
    for (const n of nodes) {
        if (byId.get(n.id) !== n) continue;
        if (!visited.has(n.id)) {
            const built = build(n);
            if (built) forest.push(built);
        }
    }

    return forest;
}
