import type {TargetAndTransition, Transition} from "motion/react";

/**
 * The four render-state branches DataGallery animates between. The string is
 * used as the `key` on the animated motion child so AnimatePresence can detect
 * state changes and run exit/enter transitions.
 */
export type DataGalleryAnimatedState = "loading" | "error" | "empty" | "content";

/**
 * Built-in theme keys. Consumers wanting a custom flavour can extend
 * `dataGalleryThemeLib` at module load (e.g. via `Object.assign`) and pass the
 * new key through the `themeType` prop.
 */
export type DataGalleryThemeType = "basic" | "nekotech" | "none";

interface DataGalleryThemeLibProps {
    state: DataGalleryAnimatedState;
}

interface MotionPropsBundle {
    initial?: TargetAndTransition | false;
    animate?: TargetAndTransition;
    exit?: TargetAndTransition;
    transition?: Transition;
}

interface DataGalleryTheme {
    stateSlot: {
        getAnimateProps: (props: DataGalleryThemeLibProps) => MotionPropsBundle;
    };
}

/**
 * Cyber-components canonical theme library for DataGallery's state-slot swap.
 *
 * - `basic`    — subtle fade + small y-shift, easeOut, ~220ms. Sensible default.
 * - `nekotech` — bouncier, scales in, signature `[0.68, -0.55, 0.265, 1.55]`
 *                cubic-bezier ease, ~420ms. Matches dropDownSmall/floatingBanner.
 * - `none`     — disables enter/exit animations entirely (instant swap).
 */
export const dataGalleryThemeLib: Record<DataGalleryThemeType, DataGalleryTheme> = {
    basic: {
        stateSlot: {
            getAnimateProps: () => ({
                initial: {opacity: 0, y: 6},
                animate: {opacity: 1, y: 0},
                exit: {opacity: 0, y: -6},
                transition: {duration: 0.22, ease: "easeOut"},
            }),
        },
    },
    nekotech: {
        stateSlot: {
            getAnimateProps: () => ({
                initial: {opacity: 0, y: 14, scale: 0.97},
                animate: {opacity: 1, y: 0, scale: 1},
                exit: {opacity: 0, y: -14, scale: 0.97},
                transition: {
                    duration: 0.42,
                    ease: [0.68, -0.55, 0.265, 1.55],
                },
            }),
        },
    },
    none: {
        stateSlot: {
            getAnimateProps: () => ({
                initial: false,
                animate: {opacity: 1},
                exit: {opacity: 1},
                transition: {duration: 0},
            }),
        },
    },
};
