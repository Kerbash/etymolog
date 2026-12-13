// TreeExplorer — a generic, framework-agnostic collapsible directory tree.
//
// - Consumes a FLAT `nodes` list; builds the forest internally with visited-set
//   cycle guards (orphan/cyclic nodes render at root, never dropped/looped).
// - Disclosure a11y (NOT role="tree"): nested <ul role="list"> + <button>
//   headers with aria-expanded/aria-controls; normal tab flow; ArrowLeft/Right
//   as progressive enhancement. Expanded content can embed arbitrary grids.
// - Framework-agnostic: no next / react-router-dom / app imports. Links and
//   actions arrive via render props.

// Main component
export { default as TreeExplorer } from "./TreeExplorer";
export { default } from "./TreeExplorer";

// Headless expansion-state hook
export { useTreeState } from "./useTreeState";
export type { UseTreeStateOptions, TreeState } from "./useTreeState";

// Forest builder (exported for consumers/tests that want the pure transform)
export { buildForest } from "./buildForest";
export type { TreeForestNode } from "./buildForest";

// Types
export type {
    TreeNodeId,
    TreeExplorerNode,
    TreeNodeContext,
    TreeNodeLabel,
    TreeExplorerStylingProps,
    TreeExplorerProps,
} from "./types";
