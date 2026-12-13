/**
 * Keys whose populated result is SPREAD into the parent object instead of
 * kept under their own key — must mirror the FUNCTION_TO_PROPS_MAPPING
 * entries below whose value is the special string 'spread'.
 */
type SpreadFnKey = 'getAnimateProps';

/**
 * The spread contribution of a theme level: when the level declares a
 * SpreadFnKey function, its RETURN TYPE is merged into that level's
 * populated shape (matching populateTheme's `Object.assign(result, …)`).
 */
type SpreadResult<T> = SpreadFnKey extends keyof T
    ? T[SpreadFnKey & keyof T] extends (...args: any[]) => infer R
        ? R
        : {}
    : {};

/**
 * Type helper to transform theme functions into their return types.
 * Mirrors populateTheme's runtime exactly: an ordinary function key keeps
 * its key typed as the function's return; a SpreadFnKey's return is spread
 * into the level itself — so `{stateSlot: {getAnimateProps: () => Bundle}}`
 * populates as `{stateSlot: Bundle}`, and `theme.stateSlot.animate` is
 * legal, not just runtime-true.
 */
type PopulatedTheme<T> = {
    [K in Exclude<keyof T, SpreadFnKey>]: T[K] extends (...args: any[]) => infer R
        ? R
        : T[K] extends Record<string, any>
        ? PopulatedTheme<T[K]>
        : T[K];
} & SpreadResult<T>;

/**
 * Central mapping for function name to property name conversion
 * Add your function-to-props mappings here
 */
const FUNCTION_TO_PROPS_MAPPING: Record<string, string> = {
    // Motion/Animation related functions
    'getAnimateProps': 'spread', // Special value 'spread' to spread the object into parent
};

/**
 * Enhanced theme helper that automatically populates all theme functions
 * and converts function names to proper prop names
 *
 * @param theme - Object containing all available themes
 * @param themeType - The name of the theme to select
 * @param params - Parameters object to populate theme functions with
 * @param functionMapping - Optional override for function name mappings
 *
 * @example
 * ```typescript
 * // Instead of this:
 * const theme = getThemeHelper(themeLib, 'nekotech', {});
 * const animateProps = theme.switchKnob.getAnimateProps(currentState);
 *
 * // You can now do this:
 * const theme = getThemeHelper(themeLib, 'nekotech', { currentState: true });
 * const { animate, whileTap, transition } = theme.switchKnob.motionProps;
 * // or spread it: <motion.div {...theme.switchKnob.motionProps} />
 * ```
 */
export default function getThemeHelper<
    T extends Record<string, any>,
    P extends Record<string, any>
>(
    theme: Record<string, T>,
    themeType: string,
    params: P,
    functionMapping: Record<string, string> = FUNCTION_TO_PROPS_MAPPING
): PopulatedTheme<T> {
    // Get the theme with error handling
    let selectedTheme: T;
    if (theme[themeType]) {
        selectedTheme = theme[themeType];
    } else {
        const availableThemes = Object.keys(theme);
        console.warn(
            `Theme "${themeType}" not found. Available themes: ${availableThemes.join(', ')}. ` +
            `Using default theme "${availableThemes[0]}".`
        );
        selectedTheme = theme[availableThemes[0]];
    }

    /**
     * Recursively processes the theme object, automatically calling functions with params
     */
    const populateTheme = (obj: any, path: string = ''): any => {
        // If it's a function, call it with the params
        if (typeof obj === 'function') {
            try {
                // For functions that expect specific parameters, we can either:
                // 1. Pass the entire params object (recommended for flexibility)
                // 2. Try to infer parameters from function signature (more complex)

                // Method 1: Pass entire params object - most flexible
                return obj(params);

                // Alternative Method 2: If you want to pass individual parameters
                // You could inspect the function signature, but it's complex and not always reliable
                // const funcStr = obj.toString();
                // const paramNames = extractParameterNames(funcStr);
                // const orderedParams = paramNames.map(name => params[name]);
                // return obj(...orderedParams);

            } catch (error) {
                const functionName = path.split('.').pop() || 'unknown';

                // Better params description
                let paramsDescription: string;
                if (!params) {
                    paramsDescription = 'No parameters provided (params is null/undefined)';
                } else if (typeof params !== 'object') {
                    paramsDescription = `Invalid params type: ${typeof params} (expected object)`;
                } else {
                    const paramKeys = Object.keys(params);
                    if (paramKeys.length === 0) {
                        paramsDescription = 'Empty parameters object {}';
                    } else {
                        paramsDescription = `Available params: [${paramKeys.join(', ')}]`;
                    }
                }

                console.error(
                    `Failed to execute theme function "${functionName}" at path "${path}". ` +
                    `Function expects ${obj.length} parameters. ` +
                    `${paramsDescription}. ` +
                    `Error: ${error instanceof Error ? error.message : String(error)}`
                );
                throw new Error(`Theme function execution failed at ${path}: ${error}`);
            }
        }

        // Handle arrays
        if (Array.isArray(obj)) {
            return obj.map((item, index) => populateTheme(item, `${path}[${index}]`));
        }

        // Handle objects recursively
        if (obj && typeof obj === 'object') {
            const result: any = {};
            for (const [key, value] of Object.entries(obj)) {
                const newPath = path ? `${path}.${key}` : key;
                const processedValue = populateTheme(value, newPath);

                // Check if this key should be renamed based on function mapping
                if (typeof value === 'function' && functionMapping[key]) {
                    const newKey = functionMapping[key];

                    if (typeof newKey === 'string') {
                        if (newKey === 'spread') {
                            // Special case: spread the returned object into the parent
                            Object.assign(result, processedValue);
                        } else {
                            // Rename the key
                            result[newKey] = processedValue;
                        }
                    } else {
                        // Keep original key if mapping is complex
                        result[key] = processedValue;
                    }
                } else {
                    // Keep original key
                    result[key] = processedValue;
                }
            }
            return result;
        }

        // Return primitive values as-is
        return obj;
    };
    return populateTheme(selectedTheme) as PopulatedTheme<T>;
}

// Example usage with your current theme structure:
/*
const theme = getThemeHelper(themeLib, 'nekotech', { currentState: true });
// theme.switchKnob.getAnimateProps is now the populated result, not a function

// Or for more complex cases:
const dropdownTheme = getThemeHelper(dropDownThemeLib, 'basic', {
    isOpen: true,
    maxHeight: '200px'
});
// All functions in the theme are now populated with the provided params
*/