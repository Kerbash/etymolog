import styles from "./smartNotification.module.scss";
import {flex} from "@vendor/utils-styles";

import type {smartFormWarningType} from "../../../smartForm";
import SvgIcon from "@vendor/cyber-components/graphics/decor/svgIcon/svgIcon";
import classNames from "classnames";


interface props extends React.HTMLAttributes<HTMLDivElement> {
    warning: smartFormWarningType | null;
    isFormWarning?: boolean; // if its a form warning, show the icon on the right side as well and border
}

export default function SmartNotification({
                                              warning,
                                              className,
                                              isFormWarning = false,
                                              style,
                                              ...props
                                          }: props) {
    if (!warning?.message) return null;

    // Icon + colour follow the notification TYPE, not its mere presence — a
    // `success`/`info` notice (async availability checks, etc.) must not render
    // as the error triangle. `smartFormWarningType.type` is always set; the
    // final fallback keeps unknown/legacy values on the error treatment.
    const statusIcon =
        warning.type === "success" ? "check-lg"
            : warning.type === "info" ? "info-circle"
                : "exclamation-triangle";

    // For field-level warnings (single left icon) we want icon + text packed
    // at the start so short messages don't get shoved against the right edge
    // (which collides with neighbouring elements like the char counter).
    // Form-level warnings render icons on BOTH sides and rely on
    // space-between to pin them to the edges.
    return (
        <div
            role="alert"
            aria-live="polite"
            className={classNames(
                styles.warningP,
                warning.type === "success" && styles.success,
                warning.type === "info" && styles.info,
                {[styles.formWarning]: isFormWarning},
                flex.flexGapS,
                flex.flexRow,
                isFormWarning ? flex.justifyContentSpaceBetween : flex.justifyContentStart,
                className
            )}
            style={style}
            {...props}
        >
            <SvgIcon iconName={statusIcon}/>
            {warning.message}
            {isFormWarning && <SvgIcon iconName={statusIcon}/>}
        </div>
    );
}