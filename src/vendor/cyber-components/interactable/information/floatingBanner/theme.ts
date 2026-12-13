/**
 * Theme library for the FloatingBanner component.
 *
 * Each theme defines the motion variants (hidden / visible) used by the banner's
 * enter/exit animation and a matching transition config.
 */
import type { Variants, Transition } from "motion/react";

export interface BannerTheme {
    banner: Variants;
    transition: Transition;
}

export const bannerThemeLib: Record<string, BannerTheme> = {
    basic: {
        banner: {
            hidden: {
                opacity: 0,
                y: -12,
            },
            visible: {
                opacity: 1,
                y: 0,
            },
        },
        transition: {
            duration: 0.2,
            ease: "easeOut",
        },
    },
    nekotech: {
        banner: {
            hidden: {
                opacity: 0,
                y: -16,
                scale: 0.95,
            },
            visible: {
                opacity: 1,
                y: 0,
                scale: 1,
            },
        },
        transition: {
            duration: 0.28,
            ease: [0.68, -0.55, 0.265, 1.55], // Signature NekoTech curve
        },
    },
};
