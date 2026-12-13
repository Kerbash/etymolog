import styles from "./spinner.module.scss";
import classNames from "classnames";

/**
 * Spinning circle loader component
 * Uses theme colors from globals.css
 * @param size - Size of the spinner (default: 2rem)
 */
export function Spinner({ size = '2rem' } = {}) {
    return (
        <div className={classNames(styles.spinner)} style={{ width: size, height: size }} />
    );
}

export default Spinner;
