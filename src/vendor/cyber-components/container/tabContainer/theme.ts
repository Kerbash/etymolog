// tabContainer/theme.ts
import type { MotionProps } from 'motion/react';

/**
 * Type definition for TabContainer themes.
 * Describes the animation properties for the content wrapper.
 */
export interface TabContainerTheme {
    content: {
        initial: MotionProps['initial'];
        animate: MotionProps['animate'];
        exit: MotionProps['exit'];
        transition?: MotionProps['transition'];
    };
}

/**
 * Defines the keys for the available themes.
 */
export type TabContainerThemeType = 'basic' | 'slide' | 'nekotech';

/**
 * Library of predefined animation themes for the TabContainer content.
 */
export const tabContainerThemeLib: Record<TabContainerThemeType, TabContainerTheme> = {
    basic: {
        content: {
            initial: { opacity: 0 },
            animate: { opacity: 1 },
            exit: { opacity: 0 },
            transition: { duration: 0.3, ease: 'easeInOut' }
        }
    },
    slide: {
        content: {
            initial: { opacity: 0, x: 20 },
            animate: { opacity: 1, x: 0 },
            exit: { opacity: 0, x: -20 },
            transition: { duration: 0.3, ease: 'easeInOut' }
        }
    },
    nekotech: {
        content: {
            // Expands from the center
            initial: { opacity: 0, scale: 0.8 },
            animate: { opacity: 1, scale: 1 },
            // Shrinks into the center
            exit: { opacity: 0, scale: 0.8 },
            transition: {
                duration: 0.4,
                // The signature NekoTech curve for a bouncy feel
                ease: [0.68, -0.55, 0.265, 1.55]
            }
        }
    }
};