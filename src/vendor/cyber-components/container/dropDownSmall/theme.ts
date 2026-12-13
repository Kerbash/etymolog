interface dropDownThemeLibProps {
    isOpen: boolean;
    maxHeight: number;
}

interface DropDownTheme {
    content: {
        getAnimateProps: (props: dropDownThemeLibProps) => any;
    };
    caret: {
        getAnimateProps: (props: dropDownThemeLibProps) => any;
    };
}

export const dropDownThemeLib: Record<string, DropDownTheme> = {
    basic: {
        content: {
            getAnimateProps: ({isOpen: _isOpen, maxHeight}) => ({
                initial: {
                    maxHeight: 0,
                    opacity: 0
                },
                animate: {
                    maxHeight: maxHeight,
                    opacity: 1
                },
                exit: {
                    maxHeight: 0,
                    opacity: 0
                },
                transition: {
                    duration: 0.3,
                    ease: "easeInOut"
                }
            }),
        },
        caret: {
            getAnimateProps: ({isOpen}) => ({
                animate: {
                    rotate: isOpen ? 180 : 0,
                },
                transition: {
                    duration: 0.3,
                    ease: "easeInOut"
                },
            }),
        }
    },
    nekotech: {
        content: {
            getAnimateProps: ({isOpen: _isOpen, maxHeight}) => ({
                initial: {
                    maxHeight: 0,
                    opacity: 0,
                    scale: 0.95,
                    transformOrigin: "center center"
                },
                animate: {
                    maxHeight: maxHeight,
                    opacity: 1,
                    scale: 1,
                },
                exit: {
                    maxHeight: 0,
                    opacity: 0,
                    scale: 0.95
                },
                transition: {
                    duration: 0.5,
                    ease: [0.68, -0.55, 0.265, 1.55] // NekoTech signature bounce-back curve
                }
            }),
        },
        caret: {
            getAnimateProps: ({isOpen}) => ({
                animate: {
                    rotate: isOpen ? 180 : 0,
                    scale: isOpen ? 1.1 : 1, // Slight scale overshoot for emphasis
                },
                transition: {
                    duration: 0.5,
                    ease: [0.68, -0.55, 0.265, 1.55] // NekoTech signature bounce-back curve
                },
            }),
        }
    },
};