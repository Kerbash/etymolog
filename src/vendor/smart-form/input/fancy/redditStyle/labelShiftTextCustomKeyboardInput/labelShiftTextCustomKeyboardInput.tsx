'use client';
import styles from "./labelShiftTextCustomKeyboardInput.module.scss";

import classNames from "classnames";
import React from "react";
import SvgIcon from "@vendor/cyber-components/graphics/decor/svgIcon/svgIcon";
import SmartNotification from "../../../../helper/components/smartNotification/smartNotification";
import FancyTextCustomKeyboardInput, {
    type FancyTextCustomKeyboardInputProps,
} from "../../base/fancyTextCustomKeyboardInput/fancyTextCustomKeyboardInput";
import type {
    RenderIconProps,
    RenderWarningProps,
} from "../../base/fancyTextInput/fancyTextInput";

/**
 * Props interface for LabelShiftTextCustomKeyboardInput component
 *
 * @remarks
 * Extends FancyTextCustomKeyboardInputProps with all the same properties.
 * This interface is maintained for backwards compatibility and clarity.
 */
export interface LabelShiftTextCustomKeyboardInputProps extends FancyTextCustomKeyboardInputProps {
    // All props are inherited from FancyTextCustomKeyboardInputProps
    // This interface is here for backwards compatibility
}

/**
 * LabelShiftTextCustomKeyboardInput - A Reddit-style floating label input with custom keyboard
 *
 * This component combines the LabelShift visual style with the custom keyboard functionality.
 * It provides a modern input field with a floating label animation and a custom keyboard
 * for entering special characters (e.g., IPA symbols).
 *
 * Key Features:
 * - Floating label animation that moves when field is active/filled
 * - Custom keyboard support for special character input
 * - Pointer event handling for tap vs selection detection
 * - Floating input when keyboard covers original input
 * - Built-in validation state display with icons
 * - Full accessibility compliance with ARIA attributes
 *
 * @example
 * // Basic usage with IPA keyboard
 * <LabelShiftTextCustomKeyboardInput
 *   displayName="Pronunciation"
 *   characters={IPA_CHARACTERS}
 *   {...registerField("pronunciation", {})}
 * />
 *
 * @example
 * // With custom keyboard height
 * <LabelShiftTextCustomKeyboardInput
 *   displayName="Phonetic"
 *   characters={IPA_COMMON}
 *   keyboardHeight="300px"
 *   {...registerField("phonetic", {})}
 * />
 *
 * @param {LabelShiftTextCustomKeyboardInputProps} props - Component props
 * @returns {JSX.Element} Rendered input component
 */
const LabelShiftTextCustomKeyboardInput = ({
    hasIcon = true,
    showIconSuccess = true,
    ...props
}: LabelShiftTextCustomKeyboardInputProps): JSX.Element => {
    const {
        isEmpty: { value: _isEmpty },
        display: warning,
    } = props.fieldState;

    /**
     * Custom icon renderer for label shift variant
     * Uses SvgIcon component with appropriate icons for validation states
     */
    const renderIcon = (iconProps: RenderIconProps) => {
        if (!hasIcon && !warning) return null;

        return (
            <SvgIcon
                iconName={
                    iconProps.warning ? "exclamation-triangle" :
                    (!iconProps.isEmpty && showIconSuccess) ? "check-lg" : ""
                }
                className={iconProps.className}
                style={{
                    "--icon-shift": iconProps.iconShift
                } as React.CSSProperties}
                size={'1.5em'}
                aria-hidden="true"
                role="img"
                aria-label={
                    iconProps.warning ? "Error indicator" :
                    (!iconProps.isEmpty && showIconSuccess) ? "Valid input indicator" : ""
                }
            />
        );
    };

    /**
     * Custom warning renderer for label shift variant
     * Uses SmartNotification component for consistent error display
     */
    const renderWarning = (warningProps: RenderWarningProps) => {
        return (
            <SmartNotification
                className={warningProps.className}
                style={warningProps.style}
                role="alert"
                aria-live="polite"
                aria-atomic="true"
                id={warningProps.id}
                warning={warningProps.warning || null}
            />
        );
    };

    return (
        <FancyTextCustomKeyboardInput
            {...props}
            hasIcon={hasIcon}
            showIconSuccess={showIconSuccess}
            styleModule={styles}
            wrapperClassName={classNames(styles.labelShiftTextCustomKeyboardInput)}
            renderIcon={renderIcon}
            renderWarning={renderWarning}
        />
    );
};

LabelShiftTextCustomKeyboardInput.displayName = "LabelShiftTextCustomKeyboardInput";
export default LabelShiftTextCustomKeyboardInput;
