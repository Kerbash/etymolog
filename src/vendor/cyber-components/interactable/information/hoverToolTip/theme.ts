/**
 * Theme library for the HoverToolTip component
 */
import type {Variants, Transition} from 'motion/react';

export interface TooltipTheme {
    tooltip: Variants;
    transition: Transition;
}

export const tooltipThemeLib: Record<string, TooltipTheme> = {
    basic: {
        tooltip: {
            hidden: {
                opacity: 0,
                scale: 0.8,
            },
            visible: {
                opacity: 1,
                scale: 1,
            }
        },
        transition: {
            duration: 0.2,
            ease: "easeOut"
        }
    },
    nekotech: {
        tooltip: {
            hidden: {
                opacity: 0,
                scale: 0.3,
                rotate: -5,
            },
            visible: {
                opacity: 1,
                scale: 1,
                rotate: 0,
            }
        },
        transition: {
            duration: 0.2,
            ease: [0.68, -0.55, 0.265, 1.55] // Signature NekoTech curve
        }
    }
};