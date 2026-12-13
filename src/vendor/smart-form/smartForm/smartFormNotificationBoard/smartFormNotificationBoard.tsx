/**
 * SmartFormNotificationBoard component with inline SVG icons
 * Displays notification messages with appropriate icons based on the mode
 */
import styles from "./smartFormNotificationBoard.module.scss";
import type { warningMode } from "../useSmartFormType";
import classNames from "classnames";
import React from "react";
import { parseSimpleHTML } from "@vendor/utils-func/graphic";
import SmartNotification from "../../helper/components/smartNotification/smartNotification";

interface SmartFormNotificationBoardProps {
    /** Content to display in the notification */
    children: React.ReactNode | string | React.ReactNode[];
    /** Additional CSS class names */
    className?: string;
    /** Display mode that determines icon and styling */
    mode?: warningMode;
}

export default function SmartFormNotificationBoard({
                                                       children,
                                                       mode = "warning",
                                                       className = "",
                                                       ...props
                                                   }: SmartFormNotificationBoardProps) {

    // Process children to handle string content with HTML
    const processedChildren = React.useMemo(() => {
        if (typeof children === "string") {
            // Parse the string - if it has no HTML, it returns the same string
            const parsedContent = parseSimpleHTML(children);

            // If parsing changed the content, it had HTML - render with dangerouslySetInnerHTML
            // If it's the same, render as plain text
            if (parsedContent !== children) {
                return (
                    <p dangerouslySetInnerHTML={{ __html: parsedContent }} />
                );
            } else {
                return <p>{children}</p>;
            }
        } else if (Array.isArray(children) && children.length > 1) {
            // if there are multiple children, wrap them in a div
            return <div>{children}</div>;
        } else {
            // Return children as-is for other cases
            return children;
        }
    }, [children]);

    return (
        <div className={classNames(styles.smartFormNotificationBoard, styles[mode], className)}
             {...props}>
            <SmartNotification isFormWarning={true}
                warning={{
                    type: mode,
                    message: processedChildren
                }}
            />
        </div>
    );
}