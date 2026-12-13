/**
 * Theme library with proper typing for Framer Motion props
 */
import type { TargetAndTransition, Transition } from "motion/react";

// Define the parameters that your theme functions will receive
export type SwitchThemeParams = {
    currentState: boolean;
    knobTranslation: string;
};

// Update the theme config to use the params object
export type SwitchThemeConfig = {
    switchKnob: {
        getAnimateProps: (params: SwitchThemeParams) => {
            animate: TargetAndTransition;
            whileTap?: TargetAndTransition;
            transition: Transition;
        };
    };
};

export const themeLib: Record<string, SwitchThemeConfig> = {
    nekotech: {
        switchKnob: {
            getAnimateProps: ({currentState, knobTranslation}) => ({
                animate: {
                    x: currentState ? knobTranslation : "0em",
                },
                whileTap: { scale: 0.7 },
                transition: {
                    x: {
                        type: "spring",
                        damping: 8,
                        stiffness: 300,
                        mass: 0.5
                    },
                    scale: {
                        duration: 0.08,
                        ease: "easeOut"
                    }
                }
            })
        }
    },
    basic: {
        switchKnob: {
            getAnimateProps: ({currentState, knobTranslation}) => ({
                animate: {
                    x: currentState ? knobTranslation : "0em",
                },
                whileTap: { scale: 0.9 },
                transition: {
                    x: {
                        duration: 0.3,
                        ease: "easeInOut"
                    },
                    scale: {
                        duration: 0.15,
                        ease: "easeOut"
                    }
                }
            })
        }
    },
};