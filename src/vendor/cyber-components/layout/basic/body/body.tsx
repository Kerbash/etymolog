import styles from './body.module.scss';
import classNames from "classnames";
import {flex} from "@vendor/utils-styles";

/**
 * Enhanced BasicBody component with improved accessibility features
 *
 * @param children - React components to be rendered within the main content area
 * @param className - Optional additional CSS classes
 * @param skipLinkId - ID for skip navigation target (defaults to 'main-content')
 * @returns JSX element representing the main content area with proper semantic structure
 */
interface BasicBodyProps {
    children: React.ReactNode;
    className?: string;
    skipLinkId?: string;
}

export default function BasicBody({
    children,
    className,
    skipLinkId = 'main-content' 
}: BasicBodyProps) {
    return (
        <main
            id={skipLinkId}
            className={classNames(
                styles.body,
                flex.flexColumn,
                flex.alignItemsCenter,
                flex.flexGrow,
                className
            )}
            // Ensure keyboard accessibility for scrollable content
            tabIndex={-1}
            // Provide semantic information for screen readers
            role="main"
            aria-label="Main content area"
        >
            <div className={classNames(styles.content, flex.flexColumn, flex.flexGrow)}>
                {children}
            </div>
        </main>
    );
}