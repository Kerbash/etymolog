"use client";

import { createContext, useContext, useState, type ReactNode } from "react";

import styles from "./bannerStack.module.scss";

/**
 * @fileoverview BannerStack — the shared anchor + stacking host for the banner
 * family (`FloatingBanner`, `NotificationBanner`).
 *
 * # The problem it solves
 *
 * Each banner used to pin ITSELF to the viewport with `position: fixed; top: N;`
 * at top-centre. Two banners visible at once (two warnings, say) therefore landed on the same spot and overlapped into an
 * unreadable heap — the app's own comments claimed "the family stacks
 * predictably", but equal `top` + equal `z-index` is not a stack.
 *
 * # How it works
 *
 * `BannerStackProvider` mounts ONE fixed, top-centre, flex-column container and
 * exposes its DOM node through context. A descendant banner reads the node via
 * `useBannerStackNode()` and `createPortal`s its element into it, rendering
 * WITHOUT its own fixed positioning. The container is a flex column with a gap,
 * so concurrent banners flow one below the next in mount order. All of the
 * placement — position, top offset, centring, gap, z-index, mobile treatment —
 * lives in `bannerStack.module.scss`, so every banner shares it and none of
 * them set it themselves.
 *
 * # Backward compatible
 *
 * When no provider is mounted, `useBannerStackNode()` returns `null` and each
 * banner falls back to its own `.floating` self-positioning — so a banner used
 * standalone (or in an app that has not adopted the provider) still works
 * exactly as before.
 */

/**
 * Context carries the single stack container node, or `null` when no provider
 * is mounted (the standalone-fallback signal for banners).
 */
const BannerStackContext = createContext<HTMLElement | null>(null);

/**
 * Returns the shared stack container node to portal into, or `null` when there
 * is no `BannerStackProvider` above — in which case the banner should position
 * itself (its `.floating` fallback).
 */
export function useBannerStackNode(): HTMLElement | null {
    return useContext(BannerStackContext);
}

export interface BannerStackProviderProps {
    children: ReactNode;
    /**
     * Distance from the top of the viewport to the first banner, in px. Set this
     * to clear a fixed/relative app header. Default 16.
     */
    offsetTop?: number;
    /** Extra className merged onto the stack container. */
    className?: string;
}

/**
 * Mounts the one stack container and provides it to descendants. Place it high
 * enough in the tree to be an ancestor of every banner that should share the
 * stack (typically the app shell layout).
 */
export function BannerStackProvider({
    children,
    offsetTop = 16,
    className,
}: BannerStackProviderProps) {
    // Callback ref via state (not useRef): attaching the node must trigger a
    // re-render so descendants that read the context re-render and portal into
    // it. A plain ref would leave the context value stuck at the initial null.
    const [node, setNode] = useState<HTMLDivElement | null>(null);

    return (
        <BannerStackContext.Provider value={node}>
            {children}
            <div
                ref={setNode}
                className={className ? `${styles.stack} ${className}` : styles.stack}
                style={{ ["--banner-stack-top" as string]: `${offsetTop}px` }}
                data-testid="cyber-banner-stack"
            />
        </BannerStackContext.Provider>
    );
}

export default BannerStackProvider;
