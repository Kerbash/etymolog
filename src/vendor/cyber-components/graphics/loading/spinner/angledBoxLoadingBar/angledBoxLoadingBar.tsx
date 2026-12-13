"use client";

import styles from "./angledBoxLoadingBar.module.scss";

import {useEffect, useState} from "react";

import classNames from "classnames";

export function SequentialSegmentLoader({barAmount = 10, interval=100}) {
    const [currentBar, setCurrentBar] = useState(0);

    useEffect(() => {
        const timerInterval = setInterval(() => {
            setCurrentBar((prev) => (prev + 1) % barAmount);
        }, interval); // Change the interval as needed

        return () => clearInterval(timerInterval);
    }, [barAmount]);

    return (
        <AngledBoxLoadingBar currentBar={currentBar} barAmount={barAmount} />
    );
}

export default function AngledBoxLoadingBar({currentBar = 0, barAmount = 12, lightUpPast = false}) {
    return (
        <div className={classNames(styles.container)}>
            {Array.from({ length: barAmount }).map((_, index) => {
                // Determine if this box should be active based on the lighting mode
                const isActive = lightUpPast
                    ? index <= currentBar  // Light up current and all previous boxes
                    : index === currentBar; // Light up only the current box

                return (
                    <div
                        key={index}
                        className={classNames(styles.box, { [styles.active]: isActive })}
                    />
                );
            })}
        </div>
    );
}