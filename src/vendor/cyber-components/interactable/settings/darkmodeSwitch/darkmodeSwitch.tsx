"use client"
import {useEffect, useState} from "react";
import DropDownSmall, {type dropDownSmallProps} from "../../../container/dropDownSmall/dropDownSmall";
import SvgIcon from "../../../graphics/decor/svgIcon/svgIcon";
import {flex, sizing} from "@vendor/utils-styles";
import classNames from "classnames";
import Switch, {type SwitchThemeType} from "../../switch/switch/switch";
import {
    clearLegacyThemeSession,
    clearThemeCookie,
    resolveStoredTheme,
    writeThemeCookie,
} from "./themeInit";

interface DarkmodeSwitchProps extends dropDownSmallProps {
    themeType?: SwitchThemeType;
}

// Get browser's preferred color scheme
function getBrowserPreference(): boolean {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

// Get initial theme: persisted override (cookie, legacy sessionStorage
// migrated on read) > browser preference > light mode (false).
// MUST mirror `themeInitSource`'s inline bootstrap, which has already applied
// the same resolution pre-paint — disagreeing here would flip the theme after
// hydration, which is the flash the bootstrap exists to prevent.
function getInitialTheme(): boolean {
    if (typeof window === 'undefined') return false;

    const stored = resolveStoredTheme();
    if (stored !== null) {
        return stored === 'dark';
    }

    // Check browser preference
    return getBrowserPreference();
}

export default function DarkmodeSwitch({
    themeType = 'nekotech',
    ...props
                                       }: DarkmodeSwitchProps) {
    const [isDarkMode, setIsDarkMode] = useState<boolean>(false);
    const [isInitialized, setIsInitialized] = useState<boolean>(false);

    // Initialize theme on mount
    useEffect(() => {
        const initialTheme = getInitialTheme();
        setIsDarkMode(initialTheme);

        // Apply theme to document using data-theme attribute
        document.documentElement.setAttribute('data-theme', initialTheme ? 'dark' : 'light');

        setIsInitialized(true);
    }, []);

    // Handle theme change
    const handleThemeChange = (newIsDarkMode: boolean) => {
        setIsDarkMode(newIsDarkMode);

        // Apply theme to document using data-theme attribute
        document.documentElement.setAttribute('data-theme', newIsDarkMode ? 'dark' : 'light');

        // Persist in a COOKIE, not sessionStorage: sessionStorage is per-window,
        // so popups and new windows started with a blank store and fell back to
        // the OS scheme (white popup on a dark app). The cookie is per-origin,
        // so every window — popups included — reads the same preference.
        //
        // Only store if different from browser preference; otherwise DROP the
        // override so the window keeps tracking the OS. The legacy per-window
        // key is cleared on BOTH branches: leaving a stale sessionStorage value
        // behind would let the migration path in `resolveStoredTheme` resurrect
        // it the moment the cookie is cleared.
        const browserPreference = getBrowserPreference();
        if (newIsDarkMode !== browserPreference) {
            writeThemeCookie(newIsDarkMode ? 'dark' : 'light');
        } else {
            clearThemeCookie();
        }
        clearLegacyThemeSession();
    };

    // Don't render until initialized to prevent hydration mismatch
    if (!isInitialized) {
        return null;
    }

    return (
        <DropDownSmall
            toggleBtn={
                <>
                    <SvgIcon
                        iconName={(
                            isDarkMode ? "moon-fill" : "sun-fill"
                        )}
                        color={(
                            isDarkMode ?
                                 "var(--blue, lightgray)":"var(--yellow, amber)"
                        )}
                    />
                    {/* data-toggle-label: hook for hosts to hide the wording at
                        narrow widths (icon stays). Unstyled by default. */}
                    <span data-toggle-label="">
                    Mode
                </span>
                </>
            }
            {...props}
        >
            <div className={classNames(flex.flexColumn, sizing.paddingM)}
                 style={{width:"100px"}}
            >
                <h3>
                    Dark mode
                </h3>
                <Switch
                    themeType={themeType}
                    value={isDarkMode}
                    onChange={handleThemeChange}
                    // The adjacent heading is not programmatically associated,
                    // so without this the control announces as a bare "switch".
                    aria-label="Dark mode"
                />
            </div>
        </DropDownSmall>
    );
}