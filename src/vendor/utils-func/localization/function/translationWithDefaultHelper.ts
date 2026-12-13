/**
 * Creates a translation function with fallback support and variable interpolation.
 *
 * This higher-order function returns a translator function that looks up translation keys
 * in a primary dictionary first, then falls back to a default dictionary, and finally
 * returns the original key if no translation is found. It also supports variable interpolation
 * using the %{variableName} syntax.
 *
 * @param translationDict - The primary dictionary for translations (e.g., user's locale)
 * @param defaultDict - The fallback dictionary for translations (e.g., English as default)
 * @returns A translator function that takes a key and optional variables for interpolation
 *
 * @example
 * ```typescript
 * const primaryDict = {
 *   hello: "Hola",
 *   goodbye: "Adiós",
 *   welcome: "Bienvenido, %{name}!"
 * };
 * const fallbackDict = {
 *   hello: "Hello",
 *   goodbye: "Goodbye",
 *   welcome: "Welcome, %{name}!",
 *   greeting: "Hi %{name}, you have %{count} messages"
 * };
 *
 * const translator = translationMapHelper(primaryDict, fallbackDict);
 *
 * translator("hello");    // "Hola" (from primary)
 * translator("welcome", { name: "Juan" });  // "Bienvenido, Juan!" (from primary with interpolation)
 * translator("greeting", { name: "Alice", count: 5 });  // "Hi Alice, you have 5 messages" (from fallback)
 * translator("greeting", { name: "Bob" });  // "Hi Bob, you have  messages" (missing variable becomes empty)
 * translator("unknown");  // "unknown" (original key)
 * ```
 *
 * @example
 * ```typescript
 * // Real-world usage with i18n and error messages
 * const t = translationMapHelper(
 *   spanishTranslations,
 *   englishTranslations
 * );
 *
 * const errorMessage = t("errors.tooManyFiles", { maxFiles: 10 });
 * // "Demasiados archivos. El máximo es 10." or "Too many files. Maximum is 10."
 * ```
 */
export default function translationMapHelper(
    translationDict: Record<string, string> = {},
    defaultDict: Record<string, string> = {}
) {
    return (value: string, variables: Record<string, any> = {}) => {
        // Get the translation from primary dict, fallback dict, or original key
        const translation = translationDict[value || ''] || defaultDict[value || ''] || value || '';

        // If no variables provided, return translation as-is
        if (!variables || Object.keys(variables).length === 0) {
            return translation;
        }

        // Replace all %{key} patterns with corresponding values from variables object
        return translation.replace(/%\{([^}]+)\}/g, (_, key) => {
            const replacement = variables[key];
            // Convert to string if exists, otherwise return empty string
            return replacement !== undefined && replacement !== null ? String(replacement) : '';
        });
    };
}