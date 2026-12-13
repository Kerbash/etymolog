'use client';
import classNames from "classnames";
import styles from "./labelShiftTextInput.module.scss";
import FancyTextInput, {
    type FancyTextInputProps,
} from "../../base/fancyTextInput/fancyTextInput";

/**
 * Props interface for LabelShiftTextInput component.
 *
 * @remarks
 * Extends FancyTextInputProps with all the same properties. This interface
 * is kept as a named alias for backwards compatibility and to make variant
 * identity explicit at call-sites.
 */
export interface LabelShiftTextInputProps extends FancyTextInputProps {
    /**
     * Keep the label floated even while the field is empty and unfocused, so a
     * native `placeholder` (passed via `inputProps`) is readable at rest.
     *
     * By default the resting label covers the placeholder's box and the
     * placeholder only appears on focus — right for a ghost suggestion, wrong
     * when the placeholder is information the user should see up front (e.g.
     * the value the field gets if left blank).
     *
     * @default false
     */
    alwaysFloatLabel?: boolean;
}

/**
 * LabelShiftTextInput — Reddit/Material-style floating-label input.
 *
 * @remarks
 * The label shifts up and shrinks when the field is focused or filled.
 * Validation icon + warning rendering is handled by the FancyTextInput
 * base using its shared defaults; this variant only contributes styling.
 */
const LabelShiftTextInput = ({ alwaysFloatLabel = false, ...props }: LabelShiftTextInputProps): JSX.Element => (
    <FancyTextInput
        {...props}
        styleModule={styles}
        wrapperClassName={classNames(styles.labelShiftTextInput, { [styles.floatLabel]: alwaysFloatLabel })}
    />
);

LabelShiftTextInput.displayName = "LabelShiftTextInput";
export default LabelShiftTextInput;
