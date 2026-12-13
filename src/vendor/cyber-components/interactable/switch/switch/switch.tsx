/**
 * A customizable toggle switch component with support for custom colors and controlled/uncontrolled modes
 * @param {boolean} value - The current switch state (for controlled mode)
 * @param {function} onChange - Callback function called when switch state changes
 * @param {boolean} defaultValue - Initial value for uncontrolled mode (default: false)
 * @param {string} offColor - Background color when switch is off
 * @param {string} offKnobColor - Knob color when switch is off
 * @param {string} offBorderColor - Border color when switch is off
 * @param {string} onColor - Background color when switch is on
 * @param {string} onKnobColor - Knob color when switch is on
 * @param {string} onBorderColor - Border color when switch is on
 * @param {string} themeType - Theme type for animations
 * @returns {JSX.Element} A clickable switch with customizable colors and state management
 */
"use client"
import styles from "./switch.module.scss";

import {useState} from "react";
import classNames from "classnames";
import {motion} from "motion/react"

import {themeLib} from "./theme";
import getThemeHelper from "@vendor/utils-func/graphic/theme/getThemeHelper";

export type SwitchThemeType = 'nekotech' | 'basic';

interface SwitchProps {
    value?: boolean;
    onChange?: (value: boolean) => void;
    defaultValue?: boolean;
    offColor?: string;
    offKnobColor?: string;
    offBorderColor?: string;
    onColor?: string;
    onKnobColor?: string;
    onBorderColor?: string;
    themeType?: SwitchThemeType;
    /** Width of the switch (e.g., "4em", "60px", "3rem"). Defaults to "4em". The component scales proportionally. */
    width?: string;
    /** Accessible label for the switch (required for screen readers) */
    'aria-label'?: string;
    /** Whether the switch is disabled */
    disabled?: boolean;
}

export default function CyberSwitch({
                                   value,
                                   onChange,
                                   defaultValue = false,
                                   offColor = "var(--status-disabled-bg, lightgray)",
                                   offKnobColor = "var(--status-disabled, gray)",
                                   offBorderColor = "var(--status-disabled, gray)",
                                   onColor = "var(--status-good-bg, deepskyblue)",
                                   onKnobColor = "var(--status-good, dodgerblue)",
                                   onBorderColor = "var(--status-good, dodgerblue)",
                                   themeType = "nekotech",
                                   width = "4em",
                                   'aria-label': ariaLabel,
                                   disabled = false,
                               }: SwitchProps) {
    // Support both controlled and uncontrolled modes
    const [internalState, setInternalState] = useState<boolean>(defaultValue);
    const isControlled = value !== undefined;
    const currentState = isControlled ? value : internalState;

    // Calculate the knob translation based on width
    // The knob travels: width - knobSize - (2 * knobMargin) = width - 0.4*width - 2*0.05*width = 0.5*width
    // We use calc() to dynamically compute this
    const knobTranslation = `calc(${width} * 0.45)`;

    const theme = getThemeHelper(themeLib, themeType, {currentState, knobTranslation});


    const toggle = () => {
        if (disabled) return;
        const newState = !currentState;

        if (!isControlled) {
            setInternalState(newState);
        }

        onChange?.(newState);
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === ' ' || e.key === 'Enter') {
            e.preventDefault();
            toggle();
        }
    };

    // Dynamic styles based on current state
    const switchBackgroundStyle: React.CSSProperties & { '--switch-width'?: string } = {
        backgroundColor: currentState ? onColor : offColor,
        borderColor: currentState ? onBorderColor : offBorderColor,
        '--switch-width': width,
    };

    const switchKnobStyle = {
        backgroundColor: currentState ? onKnobColor : offKnobColor,
    };

    return (
        <div>
            <div
                role="switch"
                aria-checked={currentState}
                aria-label={ariaLabel}
                aria-disabled={disabled || undefined}
                tabIndex={disabled ? -1 : 0}
                className={classNames(styles.switchBackground, disabled && styles.disabled)}
                style={switchBackgroundStyle}
                onClick={toggle}
                onKeyDown={handleKeyDown}
            >
                <motion.div
                    className={classNames(styles.switchKnob)}
                    style={switchKnobStyle}
                    {...theme.switchKnob}
                />
            </div>
        </div>
    );
}