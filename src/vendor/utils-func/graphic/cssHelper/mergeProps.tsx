/**
 * Merges multiple props objects together with smart handling for special attributes.
 *
 * Special handling:
 * - className: Combines class names from all objects (removes duplicates)
 * - style: Merges style objects (later props override earlier ones)
 * - event handlers (onClick, onChange, etc.): Calls all handlers in sequence
 * - other props: Later values override earlier values
 *
 * @param props - Variable number of props objects to merge (later objects take precedence)
 * @returns A new merged props object
 *
 * @example
 * const merged = mergeProps(
 *   { className: 'flex center', onClick: () => console.log('first') },
 *   { className: 'bold', onClick: () => console.log('second') },
 *   { className: 'text-lg' }
 * );
 * // Result: { className: 'flex center bold text-lg', onClick: [both functions called] }
 */
export function mergeProps<T extends Record<string, any> = Record<string, any>>(
    ...props: Array<Record<string, any> | undefined>
): T {
    const merged = {} as Record<string, any>;

    // Process each props object in order
    for (const currentProps of props) {
        if (!currentProps) continue;

        // Loop through each property in currentProps
        for (const key in currentProps) {
            const existingValue = merged[key];
            const newValue = currentProps[key];

            // Skip if the new value is undefined
            if (newValue === undefined) continue;

            // Special handling for className
            if (key === 'className') {
                // Combine class names and remove duplicates
                const combined = [existingValue, newValue]
                    .filter(Boolean) // Remove null/undefined values
                    .join(' ')
                    .split(' ')
                    .filter((cls: string, idx: number, arr: string[]) =>
                        cls && arr.indexOf(cls) === idx
                    ) // Remove empty strings and duplicates
                    .join(' ');

                merged[key] = combined as T[Extract<keyof T, string>];
            }
            // Special handling for style objects
            else if (
                key === 'style' &&
                typeof newValue === 'object' &&
                newValue !== null
            ) {
                // Merge style objects (newValue properties override existing)
                if (
                    typeof existingValue === 'object' &&
                    existingValue !== null
                ) {
                    merged[key] = { ...existingValue, ...newValue } as T[Extract<keyof T, string>];
                } else {
                    merged[key] = { ...newValue } as T[Extract<keyof T, string>];
                }
            }
            // Special handling for event handlers (functions that start with 'on')
            else if (
                key.startsWith('on') &&
                typeof newValue === 'function' &&
                typeof existingValue === 'function'
            ) {
                // Create a new function that calls both handlers in order
                const existingFn = existingValue as (...args: any[]) => any;
                const newFn = newValue as (...args: any[]) => any;

                merged[key] = ((...args: any[]) => {
                    existingFn(...args);
                    newFn(...args);
                }) as T[Extract<keyof T, string>];
            }
            // For everything else, the new value simply overrides
            else {
                merged[key] = newValue as T[Extract<keyof T, string>];
            }
        }
    }

    return merged as T;
}
