import type {
    BaseValidatorOptions,
    smartFormValidationSetting,
    smartFormValidationType,
    smartFormWarningType
} from "../../smartForm";


/**
 * Helper function to determine if a string value is considered empty
 * @internal
 */
function isTextEmpty(value: any): boolean {
    if (value === undefined || value === null) {
        return true;
    }
    if (typeof value === 'string') {
        return value.trim() === '';
    }
    return false;
}

/**
 * Validation options for text input fields.
 * Only includes rules relevant to string/text validation.
 *
 * @remarks
 * This interface defines a comprehensive set of validation rules that can be applied
 * to text input fields. Each rule is optional and can include a custom error message.
 *
 * @example
 * ```tsx
 * const validation: TextInputValidationOptions = {
 *   required: { value: true, message: "This field is required" },
 *   minLength: { value: 3, message: "Must be at least 3 characters" },
 *   pattern: { value: /^[a-zA-Z]+$/, message: "Only letters allowed" }
 * };
 * ```
 */
/**
 * Per-field custom validator declared inside `validate`. Returns:
 *  - `null` / falsy → no error
 *  - `string`       → error message for this field
 *
 * Async validators are tolerated at runtime (they are skipped with a
 * console warning per `TextInputValidator` body) but logged as a
 * dev-time mistake. Prefer synchronous validators.
 */
export interface TextCustomValidatorEntry {
    validator: (value: string) => string | null | Promise<string | null>;
}

/**
 * Validation options for text inputs.
 *
 * Uses type intersection (not `interface extends`) so the `validate` field —
 * whose `Record<string, TextCustomValidatorEntry>` shape doesn't match
 * `BaseValidatorOptions`' index signature — can sit alongside the primitive
 * rules.
 */
export type TextInputValidationOptions = BaseValidatorOptions & {
    /** Field must be filled out */
    required?: smartFormValidationSetting<boolean>;
    /** Minimum string length */
    minLength?: smartFormValidationSetting<number>;
    /** Maximum string length */
    maxLength?: smartFormValidationSetting<number>;
    /** Exact string length (sets both min and max) */
    length?: smartFormValidationSetting<number>;
    /** Regex pattern validation */
    pattern?: smartFormValidationSetting<RegExp>;
    /** Value must equal a specific constant */
    equals?: smartFormValidationSetting<any>;
    /** Value must be one of the provided options */
    oneOf?: smartFormValidationSetting<any[]>;
    /**
     * Map of named custom validators. Each entry's `validator` is called
     * with the field's current string value; the first one that returns
     * a non-null string stops validation and surfaces that message as an
     * `error`. Use for narrow business rules that don't map onto the
     * standard primitives above (e.g. "no smart quotes", "must contain
     * a digit", "domain not on the blocklist").
     */
    validate?: Record<string, TextCustomValidatorEntry>;
};

/**
 * Factory function that creates a text input validator.
 * Returns both a validator function and HTML attributes for native HTML5 validation.
 *
 * @param options - Validation rules for text input
 * @returns Object containing validator function and HTML attributes
 *
 * @remarks
 * This function creates a comprehensive validator that:
 * - Generates HTML5 validation attributes (required, minLength, maxLength, pattern)
 * - Provides a runtime validator function for custom validation logic
 * - Supports both synchronous and asynchronous custom validators
 * - Returns standardized error objects compatible with SmartForm
 *
 * @example
 * ```tsx
 * const validation = TextInputValidator({
 *   required: { value: true, message: "Username is required" },
 *   minLength: { value: 3, message: "Must be at least 3 characters" },
 *   pattern: {
 *     value: /^[a-zA-Z0-9]+$/,
 *     message: "Only alphanumeric characters allowed"
 *   },
 *   validate: {
 *     noSpaces: {
 *       validator: (value) => value.includes(' ') ? 'No spaces allowed' : null
 *     }
 *   }
 * });
 *
 * registerField("username", { validation });
 * ```
 */
export default function TextInputValidatorFactory(
    options: TextInputValidationOptions
): smartFormValidationType {
    // Build HTML attributes from validation options
    const htmlAttrs: React.InputHTMLAttributes<HTMLInputElement> = {};

    if (options.required) {
        htmlAttrs.required = options.required.value;
    }
    if (options.minLength) {
        htmlAttrs.minLength = options.minLength.value;
    }
    if (options.maxLength) {
        htmlAttrs.maxLength = options.maxLength.value;
    }
    if (options.length) {
        htmlAttrs.minLength = options.length.value;
        htmlAttrs.maxLength = options.length.value;
    }
    if (options.pattern) {
        htmlAttrs.pattern = options.pattern.value.source;
    }

    // Create the validator function
    const validator = (value: string, fieldName: string = 'Field'): smartFormWarningType | null => {
        // Required validation
        if (options.required?.value && isTextEmpty(value)) {
            return {
                message: options.required.message || `${fieldName} is required`,
                type: 'error',
            };
        }

        // Skip other validations if value is empty but not required
        if (isTextEmpty(value)) {
            return null;
        }

        // String length validations
        if (options.minLength && value.length < options.minLength.value) {
            return {
                message: options.minLength.message || `${fieldName} must be at least ${options.minLength.value} characters`,
                type: 'error',
            };
        }
        if (options.maxLength && value.length > options.maxLength.value) {
            return {
                message: options.maxLength.message || `${fieldName} must be no more than ${options.maxLength.value} characters`,
                type: 'error',
            };
        }
        if (options.length && value.length !== options.length.value) {
            return {
                message: options.length.message || `${fieldName} must be exactly ${options.length.value} characters`,
                type: 'error',
            };
        }

        // Pattern validation
        if (options.pattern && !options.pattern.value.test(value)) {
            return {
                message: options.pattern.message || `${fieldName} format is invalid`,
                type: 'error',
            };
        }

        // Equals validation
        if (options.equals && value !== options.equals.value) {
            return {
                message: options.equals.message || `${fieldName} must equal ${options.equals.value}`,
                type: 'error',
            };
        }

        // OneOf validation
        if (options.oneOf && !options.oneOf.value.includes(value)) {
            return {
                message: options.oneOf.message || `${fieldName} must be one of: ${options.oneOf.value.join(', ')}`,
                type: 'error',
            };
        }

        // Custom validators
        if (options.validate) {
            for (const [validatorName, config] of Object.entries(options.validate)) {
                try {
                    const validationResult = config.validator(value);

                    // Check if the validator returned a Promise (async validator)
                    if (validationResult instanceof Promise) {
                        console.warn(
                            `Skipping async validator '${validatorName}' for field '${fieldName}'. ` +
                            `Synchronous validation cannot handle async validators. ` +
                            `Please use a synchronous validator or handle async validation separately.`
                        );
                        continue;
                    }

                    // Handle synchronous result
                    if (validationResult) {
                        return {
                            message: validationResult || `${fieldName} failed custom validation: ${validatorName}`,
                            type: 'error',
                        };
                    }
                } catch (error) {
                    console.error("Error in custom validation:", validatorName, "for field:", fieldName, error);
                    return {
                        message: `${fieldName} failed custom validation: ${validatorName}`,
                        type: 'error',
                    };
                }
            }
        }

        return null;
    };

    return {validator, htmlAttrs, options};
}