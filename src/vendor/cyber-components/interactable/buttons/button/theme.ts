/**
 * Theme library for the button
 */
// theme.ts
import type {TargetAndTransition, Transition} from "motion/react";

export interface buttonTheme {
    whileHover?: TargetAndTransition;
    whileTap?: TargetAndTransition;
    transition?: Transition;
}

export const buttonThemeLib: Record<string, buttonTheme> = {
    none: {},
    basic: {
        whileHover: {
            // Hover GROWTH, not absolute scale: the number that matters is the
            // delta from 1. This was 1.2 (+20%) on a 0.1s ease — a jump big
            // enough to read as the button lunging at the cursor, and big
            // enough to visibly reflow text inside dense rows. Cut by a
            // quarter to +15%. `basic` is the DEFAULT themeType, so this is
            // the hover every un-themed Button gets; keep the
            // brightness lift (a size change carries the affordance poorly on
            // its own) and keep `whileTap` BELOW 1 so press still reads as
            // press against the enlarged hover state.
            scale: 1.15,
            filter: "brightness(1.2)"
        },
        whileTap: {
            scale: 0.98
        },
        transition: {
            ease: "easeInOut",
            duration: 0.1
        }
    },
    bounce: {
        whileHover: {
            translateY: '-30%'
        },
        whileTap: {
            scale: 1.2,
            translateY: '-30%'
        },
        transition: {
            type: "tween",
            duration: 0.2,
            ease: "easeInOut"
        }
    },
    nekotech: {
        whileHover: {
            translateY: '-30%',
            scale: 1.05
        },
        whileTap: {
            translateY: '-30%',
            scale: 0.95,
        },
        transition: {
            type: "tween",
            duration: 0.2,
            ease: "easeInOut"
        }
    }
};