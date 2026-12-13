import styles from "./header.module.scss";
import classNames from "classnames";
import {graphic} from "@vendor/utils-styles";

interface BasicHeaderProps extends React.HTMLAttributes<HTMLElement> {
    children?: React.ReactNode;
    className?: string;
    style?: React.CSSProperties;
}

export default function BasicHeader({
                                        children,
                                        className,
                                        style,
                                        ...props
                                    }: BasicHeaderProps) {
    return (
        <header className={classNames(styles.header, graphic.blurEffectBefore, className)} style={style} {...props}>
            {children}
        </header>
    )
}