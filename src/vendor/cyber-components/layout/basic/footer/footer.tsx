import styles from "./footer.module.scss";
import classNames from "classnames";

interface BasicFooterProps extends React.HTMLAttributes<HTMLElement> {
    children?: React.ReactNode;
    className?: string;
    style?: React.CSSProperties;
}

export default function BasicFooter({
                                        children,
                                        className,
                                        style,
                                        ...props
                                    }: BasicFooterProps) {
    return (
        <footer className={classNames(styles.footer, className)} style={style} {...props}>
            {children}
        </footer>
    )
}