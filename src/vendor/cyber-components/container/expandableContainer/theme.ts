/**
 * Theme for ExpandableContainer component
 */
// theme.ts
import type {TargetAndTransition, Transition} from "motion/react";

export interface expandableContainerTheme {
    initial?: TargetAndTransition;
    animate?: TargetAndTransition;
    exit?: TargetAndTransition;
    transition?: Transition;
}

export const expandableContainerThemeLib: Record<string, expandableContainerTheme> = {
    basic: {
        initial: {
            maxHeight: 0,
            opacity: 0,
            overflow: "hidden" as const,
        },
        animate: {
            maxHeight: "1000px",
            opacity: 1,
            overflow: "hidden" as const,
            transitionEnd: {
                overflow: "visible" as const,
            },
        },
        exit: {
            maxHeight: 0,
            opacity: 0,
            overflow: "hidden" as const,
        },
        transition: {
            ease: "easeInOut",
            duration: 0.2,
        },
    }
}