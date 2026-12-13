'use client';
import classNames from "classnames";
import React from "react";
import type {ReactNode} from "react";
import type {BasicTextProps} from "../../../basic/basicTextInput/basicTextInput";
import styles from "./fancyTextInput.module.scss";
import SvgIcon from "@vendor/cyber-components/graphics/decor/svgIcon/svgIcon";
import { Spinner } from "@vendor/cyber-components/graphics/loading/spinner/spinner/spinner";
import SmartNotification from "../../../../helper/components/smartNotification/smartNotification";
import CharCounter from "../../../../helper/components/charCounter/charCounter";
import {resolveMaxLength} from "../../../../helper/charLimit/charLimit";
import type {
    smartFormWarningType
} from "../../../../smartForm";

// ==================== RENDER PROP INTERFACES ====================

/**
 * Props for rendering the input element (input or textarea)
 *
 * @remarks
 * These props are passed to render functions to create the actual input element.
 * All necessary HTML attributes, refs, and event handlers are included.
 */
export interface RenderInputProps {
    /** Unique ID for the input element */
    id: string;
    /** CSS class names to apply */
    className: string;
    /** Ref to attach to the input element */
    ref: React.RefCallback<HTMLInputElement | HTMLTextAreaElement>;
    /** Field name for form submission */
    name?: string;
    /** Default value for uncontrolled inputs */
    defaultValue?: any;
    /** Whether the input is disabled */
    disabled?: boolean;
    /** Whether the input is required */
    required?: boolean;
    /** ARIA invalid state */
    'aria-invalid'?: boolean | "false" | "true" | "grammar" | "spelling";
    /** ARIA described-by for accessibility */
    'aria-describedby'?: string;

    /** Additional input-specific props */
    [key: string]: any;
}

/**
 * Props for rendering the label element
 *
 * @remarks
 * These props provide all necessary data to render an accessible label
 * with proper association to the input field.
 */
export interface RenderLabelProps {
    /** Unique ID of the associated input */
    htmlFor: string;
    /** Display text for the label */
    displayName: string;
    /** Field name as fallback */
    fieldName?: string;
    /** Whether the field is required */
    required?: boolean;
    /** CSS classes for styling */
    className: string;
    /** Current field state */
    fieldState: {
        isEmpty: boolean;
        warning: smartFormWarningType | null;
    };
}

/**
 * Props for rendering validation icons
 *
 * @remarks
 * These props contain all state needed to render appropriate status icons
 * (error, success, etc.) based on field validation state.
 */
export interface RenderIconProps {
    /** Current warning/error state */
    warning: smartFormWarningType | null;
    /** Whether the field is empty */
    isEmpty: boolean;
    /** CSS classes for styling */
    className: string;
    /** Custom icon shift position */
    iconShift: string;
    /** Whether icons should render at all (passed through from base) */
    hasIcon: boolean;
    /** Whether to show the success checkmark on valid non-empty values */
    showIconSuccess: boolean;
    /** True while a debounced async validator probe is in flight (show a spinner). */
    isValidating?: boolean;
}

/**
 * Props for rendering character counter
 *
 * @remarks
 * These props provide the data needed to render a character counter
 * with proper accessibility attributes.
 */
export interface RenderCharCounterProps {
    /** ID for ARIA association */
    id: string;
    /** Current character count */
    count: number;
    /** Maximum allowed characters (if any) */
    maxLength?: number;
    /** CSS classes for styling */
    className: string;
}

/**
 * Props for rendering validation warnings/errors
 *
 * @remarks
 * These props contain the warning state and accessibility attributes
 * for rendering error messages.
 */
export interface RenderWarningProps {
    /** ID for ARIA association */
    id: string;
    /** Current warning/error object */
    warning: smartFormWarningType | null;
    /** CSS classes for styling */
    className: string;
    /** Inline styles */
    style?: React.CSSProperties;
}

// ==================== COMPONENT PROPS ====================

/**
 * Base props interface for all FancyTextInput variants
 *
 * @remarks
 * This interface extends BasicTextProps and adds all common props needed
 * for fancy input components. It's designed to be extended by specific
 * implementations (like LabelShift, Rounded, etc.).
 *
 * The interface provides:
 * - Form integration props (from BasicTextProps)
 * - Display customization (displayName, description)
 * - Behavior flags (hasIcon, showCharCounter, etc.)
 * - Styling options (className, style, CSS custom properties)
 * - Render customization (asInput, inputProps)
 * - Extensibility through render props
 *
 * @example
 * ```tsx
 * interface MyInputProps extends FancyTextInputProps {
 *   // Add component-specific props here
 *   myCustomProp?: string;
 * }
 * ```
 */
export interface FancyTextInputProps extends BasicTextProps {
    /** Optional description text displayed above the input field */
    descriptionDisplay?: string | null | undefined;

    /**
     * Display name for the label. Falls back to field name if not provided
     *
     * @example
     * ```tsx
     * <FancyTextInput displayName="Email Address" {...field} />
     * // Label shows: "Email Address" instead of field name
     * ```
     */
    displayName?: string | null;

    /**
     * Additional props to pass to the underlying input or textarea element
     *
     * @remarks
     * Use this to pass standard HTML attributes like placeholder, autoComplete, etc.
     *
     * `aria-describedby` is the ONE key treated specially: it is MERGED with the
     * ids this component wires up itself (description, error, character counter)
     * rather than replacing them, so a caller can point the field at its own
     * hint text without unhooking the validation wiring.
     *
     * @example
     * ```tsx
     * <FancyTextInput
     *   inputProps={{
     *     placeholder: "Enter text...",
     *     autoComplete: "off",
     *     maxLength: 100
     *   }}
     * />
     * ```
     */
    inputProps?: React.InputHTMLAttributes<HTMLInputElement> | React.TextareaHTMLAttributes<HTMLTextAreaElement>;

    /**
     * Whether to show validation/status icons. Default: true
     *
     * @defaultValue true
     */
    hasIcon?: boolean;

    /**
     * Whether to show success checkmark icon when valid. Default: true
     *
     * @defaultValue true
     */
    showIconSuccess?: boolean;

    /**
     * Whether to display character counter. Default: false
     *
     * @remarks
     * When enabled, shows "current / max" character count below the input.
     * Requires maxLength validation to be set for best results.
     *
     * @defaultValue false
     *
     * @example
     * ```tsx
     * <FancyTextInput
     *   showCharCounter={true}
     *   validationOptions={TextInputValidator({
     *     maxLength: { value: 100, message: "Too long" }
     *   })}
     * />
     * ```
     */
    showCharCounter?: boolean;

    /**
     * Whether to reserve space for warning message margin even when no warning is present.
     * Default: true
     *
     * @remarks
     * When true, prevents layout shift when error messages appear/disappear.
     * Set to false for tighter layouts where layout shift is acceptable.
     *
     * @defaultValue true
     */
    showWarningMargin?: boolean;

    /**
     * CSS custom property value for icon positioning from right edge. Default: '0.5em'
     *
     * @defaultValue '0.5em'
     *
     * @example
     * ```tsx
     * <FancyTextInput iconShift="1em" /> // More spacing from right edge
     * ```
     */
    iconShift?: string;

    /**
     * Additional CSS classes to apply to the component
     *
     * @remarks
     * Use this to apply your own style module classes to customize appearance.
     * Classes are merged with base classes using classnames.
     */
    className?: string;

    /**
     * Inline styles to apply to the component
     *
     * @remarks
     * Supports CSS custom properties for theming. The component exposes
     * several CSS variables that can be customized:
     *
     * @example
     * ```tsx
     * <FancyTextInput
     *   style={{
     *     '--input-border': '#3b82f6',
     *     '--input-background': '#f9fafb',
     *     '--input-text': '#1f2937',
     *     '--input-label': '#6b7280',
     *     '--input-success': '#10b981',
     *     '--input-warning': '#ef4444'
     *   } as React.CSSProperties}
     * />
     * ```
     */
    style?: React.CSSProperties & {
        '--input-border'?: string;
        '--input-background'?: string;
        '--input-text'?: string;
        '--input-label'?: string;
        '--input-success'?: string;
        '--input-warning'?: string;
    };

    /**
     * Whether to render as input (true) or textarea (false). Default: true
     *
     * @remarks
     * When false, renders as an auto-resizing textarea.
     * Textarea automatically grows with content and supports multiline input.
     *
     * @defaultValue true
     *
     * @example
     * ```tsx
     * // Render as textarea
     * <FancyTextInput asInput={false} displayName="Description" />
     * ```
     */
    asInput?: boolean;

    // ==================== RENDER PROP CUSTOMIZATION ====================

    /**
     * Custom renderer for the input element
     *
     * @remarks
     * Allows complete customization of the input/textarea element.
     * Useful for adding custom input types or behaviors.
     *
     * @example
     * ```tsx
     * <FancyTextInput
     *   renderInput={(props) => (
     *     <input {...props} type="email" autoComplete="email" />
     *   )}
     * />
     * ```
     */
    renderInput?: (props: RenderInputProps) => ReactNode;

    /**
     * Custom renderer for the label element
     *
     * @remarks
     * Allows customization of label appearance and behavior.
     * This is where variant-specific label animations are implemented.
     *
     * @example
     * ```tsx
     * <FancyTextInput
     *   renderLabel={(props) => (
     *     <span className={props.className}>
     *       {props.displayName}
     *       {props.required && ' *'}
     *     </span>
     *   )}
     * />
     * ```
     */
    renderLabel?: (props: RenderLabelProps) => ReactNode;

    /**
     * Custom renderer for validation icons
     *
     * @remarks
     * Allows customization of status indicator icons.
     * Useful for using different icon libraries or custom SVGs.
     *
     * @example
     * ```tsx
     * <FancyTextInput
     *   renderIcon={(props) => (
     *     props.warning ? <ErrorIcon /> : <CheckIcon />
     *   )}
     * />
     * ```
     */
    renderIcon?: (props: RenderIconProps) => ReactNode;

    /**
     * Custom renderer for character counter
     *
     * @remarks
     * Allows customization of character counter display.
     *
     * @example
     * ```tsx
     * <FancyTextInput
     *   renderCharCounter={(props) => (
     *     <span id={props.id}>
     *       {props.count}/{props.maxLength}
     *     </span>
     *   )}
     * />
     * ```
     */
    renderCharCounter?: (props: RenderCharCounterProps) => ReactNode;

    /**
     * Custom renderer for warning/error messages
     *
     * @remarks
     * Allows customization of error message display.
     *
     * @example
     * ```tsx
     * <FancyTextInput
     *   renderWarning={(props) => (
     *     <div id={props.id} className={props.className}>
     *       {props.warning?.message}
     *     </div>
     *   )}
     * />
     * ```
     */
    renderWarning?: (props: RenderWarningProps) => ReactNode;

    /**
     * Style module object for scoped styling
     *
     * @remarks
     * Pass your component's CSS module object to apply scoped styles.
     * The base component will use classes from this object.
     *
     * @example
     * ```tsx
     * import styles from './myInput.module.scss';
     *
     * <FancyTextInput styleModule={styles} />
     * ```
     */
    styleModule?: { [key: string]: string };

    /**
     * Additional wrapper className for the label container
     *
     * @remarks
     * Applied to the <label> element that wraps the input.
     * Use for layout and positioning customization.
     */
    wrapperClassName?: string;
}

// ==================== MAIN COMPONENT ====================

/**
 * FancyTextInput - Base component for fancy text input variants
 *
 * @remarks
 * This is a base component that provides all the common functionality needed
 * for creating fancy text input components with features like:
 *
 * - **Auto-resizing textarea**: Automatically grows with content
 * - **Character counter**: Shows current/max character count
 * - **Validation integration**: Built-in support for field validation
 * - **Accessibility**: Full ARIA attributes and screen reader support
 * - **Icon indicators**: Success/error state visualization
 * - **Flexible styling**: CSS custom properties for easy theming
 * - **Render props**: Extensive customization through render functions
 * - **TypeScript**: Full type safety and IntelliSense support
 *
 * ## Architecture
 *
 * The component is designed with composition and extensibility in mind:
 *
 * 1. **Base Functionality**: Handles state, refs, event handlers, ARIA attributes
 * 2. **Render Props**: Each visual element can be customized via render functions
 * 3. **Style Modules**: Supports CSS modules for scoped styling
 * 4. **CSS Custom Properties**: Easy theming without CSS module changes
 *
 * ## Creating Variants
 *
 * To create a new input variant (like LabelShift, Rounded, etc.):
 *
 * 1. Create a new component that uses FancyTextInput
 * 2. Pass your CSS module via `styleModule` prop
 * 3. Optionally override render functions for custom behavior
 * 4. Add variant-specific props if needed
 *
 * @example
 * ```tsx
 * // Creating a new variant
 * import FancyTextInput from '../fancyTextInput';
 * import styles from './myVariant.module.scss';
 *
 * const MyVariantInput = (props) => (
 *   <FancyTextInput
 *     {...props}
 *     styleModule={styles}
 *     renderLabel={(labelProps) => (
 *       // Custom label rendering
 *       <span className={labelProps.className}>
 *         {labelProps.displayName}
 *       </span>
 *     )}
 *   />
 * );
 * ```
 *
 * ## Usage Examples
 *
 * ### Basic Usage
 * ```tsx
 * const { registerSmartFieldProps, fieldState, validationOptions } = registerField("username", {
 *   validation: TextInputValidator({
 *     required: { value: true, message: "Username is required" },
 *     minLength: { value: 3, message: "At least 3 characters" }
 *   })
 * });
 *
 * <FancyTextInput
 *   displayName="Username"
 *   registerSmartFieldProps={registerSmartFieldProps}
 *   fieldState={fieldState}
 *   validationOptions={validationOptions}
 * />
 * ```
 *
 * ### As Textarea with Character Counter
 * ```tsx
 * <FancyTextInput
 *   displayName="Bio"
 *   asInput={false}
 *   showCharCounter={true}
 *   {...registerField("bio", {
 *     validation: TextInputValidator({
 *       maxLength: { value: 500, message: "Max 500 characters" }
 *     })
 *   })}
 * />
 * ```
 *
 * ### Custom Styling
 * ```tsx
 * <FancyTextInput
 *   displayName="Email"
 *   {...registerField("email")}
 *   style={{
 *     '--input-border': '#3b82f6',
 *     '--input-warning': '#ef4444',
 *     '--input-success': '#10b981'
 *   } as React.CSSProperties}
 * />
 * ```
 *
 * ### With Custom Render Functions
 * ```tsx
 * <FancyTextInput
 *   displayName="Password"
 *   {...registerField("password")}
 *   renderIcon={(props) => (
 *     <CustomIcon warning={props.warning} isEmpty={props.isEmpty} />
 *   )}
 *   renderWarning={(props) => (
 *     <CustomErrorMessage warning={props.warning} />
 *   )}
 * />
 * ```
 *
 * ## Accessibility
 *
 * The component implements comprehensive accessibility features:
 *
 * - Proper label association via `htmlFor` and `id`
 * - ARIA attributes for validation states (`aria-invalid`, `aria-describedby`)
 * - Screen reader announcements via `role="alert"` and `aria-live`
 * - Required field indicators with `aria-label`
 * - Keyboard navigation support
 * - High contrast support for validation states
 *
 * ## CSS Custom Properties
 *
 * The following CSS variables can be customized:
 *
 * - `--input-border`: Border and outline color (default: gray)
 * - `--input-background`: Background color (default: darkgray)
 * - `--input-text`: Text color (default: inherit)
 * - `--input-label`: Label and counter color (default: grey)
 * - `--input-success`: Success state color (default: green)
 * - `--input-warning`: Error state color (default: red)
 *
 * @param props - Component props
 * @returns Rendered input component
 */
const FancyTextInput = ({
                            registerSmartFieldProps,
                            fieldState,
                            utils,
                            children,
                            className,
                            wrapperClassName,
                            style,
                            descriptionDisplay,
                            displayName,
                            hasIcon = true,
                            showIconSuccess = true,
                            showCharCounter = false,
                            showWarningMargin = true,
                            iconShift = '0.5em',
                            inputProps = {},
                            asInput = true,
                            renderInput,
                            renderLabel,
                            renderIcon,
                            renderCharCounter,
                            renderWarning,
                            styleModule = {},
                        }: FancyTextInputProps): JSX.Element => {
    // ==================== STATE AND REFS ====================
    const {
        isEmpty: {value: isEmpty},
        display: warning,
        isValidating,
    } = fieldState;

    const [wordCount, setWordCount] = React.useState(0);
    const textareaRef = React.useRef<HTMLTextAreaElement>(null);

    // ==================== ID GENERATION ====================

    // Generate unique IDs for accessibility
    const fieldId = React.useMemo(() =>
            `fancy-input-${registerSmartFieldProps.name || Math.random().toString(36).substr(2, 9)}`,
        [registerSmartFieldProps.name]
    );
    const descriptionId = React.useMemo(() => `${fieldId}-description`, [fieldId]);
    const errorId = React.useMemo(() => `${fieldId}-error`, [fieldId]);
    const counterText = React.useMemo(() => `${fieldId}-counter`, [fieldId]);

    // ==================== AUTO-RESIZE LOGIC ====================

    /**
     * Auto-resize function for textarea mode
     * Adjusts textarea height to fit content without scrollbars
     */
    const autoResize = React.useCallback(() => {
        if (textareaRef.current && !asInput) {
            textareaRef.current.style.height = 'auto';
            textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
        }
    }, [asInput]);

    // ==================== EFFECTS ====================

    /**
     * Effect: Handle input events for character counting and auto-resizing
     *
     * Sets up event listeners on the input element to:
     * 1. Update character count when enabled
     * 2. Auto-resize textarea when content changes
     * 3. Initialize values on mount
     */
    React.useEffect(() => {
        const inputRef = registerSmartFieldProps?.ref;
        const inputElement = inputRef?.current;
        if (!inputElement) return;

        const handleInput = () => {
            // Update character count if enabled
            if (showCharCounter) {
                setWordCount(inputElement.value.length);
            }
            // Auto-resize if it's a textarea
            if (!asInput) {
                autoResize();
            }
        };

        inputElement.addEventListener('input', handleInput);

        // Set initial value and resize
        if (inputElement.value) {
            if (showCharCounter) {
                setWordCount(inputElement.value.length);
            }
            if (!asInput) {
                setTimeout(autoResize, 0); // Delay to ensure DOM is ready
            }
        }

        return () => {
            inputElement.removeEventListener('input', handleInput);
        };
    }, [registerSmartFieldProps?.ref, showCharCounter, asInput, autoResize]);

    // ==================== REF MERGING ====================

    /**
     * Merged ref callback for textarea auto-resize
     * Combines the registerSmartFieldProps ref with our internal textarea ref
     */
    const mergedRef = React.useCallback((node: HTMLTextAreaElement | HTMLInputElement | null) => {
        if (registerSmartFieldProps?.ref) {
            (registerSmartFieldProps.ref as React.MutableRefObject<any>).current = node;
        }
        if (!asInput && node) {
            (textareaRef as React.MutableRefObject<HTMLTextAreaElement | null>).current = node as HTMLTextAreaElement;
            // Initial resize
            setTimeout(() => autoResize(), 0);
        }
    }, [registerSmartFieldProps?.ref, asInput, autoResize]);

    // ==================== ARIA ATTRIBUTES ====================

    /**
     * A CONSUMER-SUPPLIED `aria-describedby`, pulled OUT of `inputProps`.
     *
     * A caller that renders its own explanatory text beside the field (a hint
     * paragraph above the textarea, say) has an id this component cannot know
     * about, and `inputProps` is the only door it has. But `inputProps` is
     * spread LAST onto the element, so passing it there used to REPLACE the
     * wiring built below — silently unhooking the field from its own error
     * message and character counter, which is the opposite of what a caller
     * adding a description is trying to do. Splitting it off here lets the two
     * MERGE, and keeps `inputProps` from carrying the key at all.
     */
    const {
        'aria-describedby': externalDescribedBy,
        ...inputPropsWithoutDescribedBy
    } = inputProps as Record<string, any>;

    /**
     * Build ARIA described-by attribute
     * Links the input to its description, error, and counter for screen readers
     * — plus any ids the consumer supplied (see `externalDescribedBy`).
     *
     * ORDER IS READING ORDER: the descriptive text first (this component's own
     * `descriptionDisplay`, then the caller's), then the error, then the
     * counter — which is the order they appear on screen.
     */
    const ariaDescribedBy = React.useMemo(() => {
        const describedByIds = [];
        if (descriptionDisplay) describedByIds.push(descriptionId);
        if (externalDescribedBy) describedByIds.push(externalDescribedBy);
        if (warning?.message) describedByIds.push(errorId);
        if (showCharCounter) describedByIds.push(counterText);
        return describedByIds.length > 0 ? describedByIds.join(' ') : undefined;
    }, [
        descriptionDisplay,
        externalDescribedBy,
        warning?.message,
        showCharCounter,
        descriptionId,
        errorId,
        counterText,
    ]);

    // ==================== INPUT ELEMENT PROPS ====================

    /**
     * Base props shared by both input and textarea
     */
    const baseProps: RenderInputProps = {
        id: fieldId,
        className: classNames(styles.input, styleModule.input),
        ref: mergedRef,
        name: registerSmartFieldProps.name,
        defaultValue: registerSmartFieldProps.defaultValue,
        disabled: registerSmartFieldProps.disabled || registerSmartFieldProps.readOnly,
        required: registerSmartFieldProps.required,
        'aria-invalid': !!warning,
        'aria-describedby': ariaDescribedBy,
    };

    // Destructure ref from registerSmartFieldProps to avoid overriding mergedRef
    const {ref: _unusedRef, ...registerPropsWithoutRef} = registerSmartFieldProps;

    // ==================== RENDER FUNCTIONS ====================

    /**
     * Render the input or textarea element
     */
    const renderInputElement = () => {
        if (renderInput) {
            return renderInput({...baseProps, ...registerPropsWithoutRef, ...inputPropsWithoutDescribedBy});
        }

        if (asInput) {
            return (
                <input
                    {...registerPropsWithoutRef}
                    {...baseProps}
                    {...(inputPropsWithoutDescribedBy as React.InputHTMLAttributes<HTMLInputElement>)}
                />
            );
        } else {
            return (
                <textarea
                    {...(registerPropsWithoutRef as any)}
                    {...baseProps}
                    {...(inputPropsWithoutDescribedBy as React.TextareaHTMLAttributes<HTMLTextAreaElement>)}
                    rows={1}
                    style={{
                        resize: 'none',
                        overflow: 'hidden',
                        ...((inputProps as React.TextareaHTMLAttributes<HTMLTextAreaElement>)?.style || {})
                    }}
                />
            );
        }
    };

    /**
     * Render the label element
     */
    const renderLabelElement = () => {
        const labelProps: RenderLabelProps = {
            htmlFor: fieldId,
            displayName: displayName || registerSmartFieldProps.name || '',
            fieldName: registerSmartFieldProps.name,
            required: registerSmartFieldProps.required,
            className: classNames(styles.label, styleModule.label),
            fieldState: {
                isEmpty,
                warning,
            },
        };

        if (renderLabel) {
            return renderLabel(labelProps);
        }

        return (
            <span className={labelProps.className}>
                {labelProps.displayName}
                {registerSmartFieldProps?.required && (
                    <span
                        className={classNames(styles.requiredAstrisk, styleModule.requiredAstrisk)}
                        aria-label="required"
                    >
                        *
                    </span>
                )}
            </span>
        );
    };

    /**
     * Render the icon element
     *
     * Default behaviour: shows `exclamation-triangle` on warning, `check-lg`
     * when the field is valid-and-non-empty (if `showIconSuccess`). Variants
     * can still pass `renderIcon` to override.
     */
    const renderIconElement = () => {
        const iconProps: RenderIconProps = {
            warning,
            isEmpty,
            className: classNames(styles.icon, styleModule.icon),
            iconShift,
            hasIcon,
            showIconSuccess,
            isValidating,
        };

        if (renderIcon) return renderIcon(iconProps);

        // While a debounced async validator probe is in flight, the status slot
        // shows a spinner — it supersedes the success check and any stale
        // warning so the user sees "checking…", not a premature ✓/✗.
        if (isValidating && hasIcon) {
            return (
                <span
                    className={iconProps.className}
                    style={{ "--icon-shift": iconShift } as React.CSSProperties}
                    role="status"
                    aria-label="Checking availability"
                >
                    <Spinner size="1.2em" />
                </span>
            );
        }

        if (!hasIcon && !warning) return null;

        // Pick the status icon by notification TYPE, not mere presence. A
        // `success`/`info` field notification (e.g. an async "code available"
        // or "checking…" probe result set via setFieldNotification) carries a
        // real `type` on `fieldState.display`; the old `warning ? triangle :
        // check` branch rendered every positive/neutral status as the error
        // triangle.
        const warningType = iconProps.warning?.type;
        let iconName: string;
        if (iconProps.warning) {
            iconName =
                warningType === "success" ? "check-lg"
                    : warningType === "info" ? "info-circle"
                        : "exclamation-triangle";
        } else {
            iconName = (!iconProps.isEmpty && iconProps.showIconSuccess) ? "check-lg" : "";
        }
        if (!iconName) return null;

        const ariaLabel =
            !iconProps.warning || warningType === "success"
                ? "Valid input indicator"
                : warningType === "info"
                    ? "Information indicator"
                    : "Error indicator";

        return (
            <SvgIcon
                iconName={iconName}
                className={iconProps.className}
                style={{ "--icon-shift": iconProps.iconShift } as React.CSSProperties}
                size={'1.5em'}
                aria-hidden="true"
                role="img"
                aria-label={ariaLabel}
            />
        );
    };

    /**
     * Render the character counter element
     */
    const renderCharCounterElement = () => {
        if (!showCharCounter) return null;

        const maxLength = resolveMaxLength(undefined, utils);
        const counterProps: RenderCharCounterProps = {
            id: counterText,
            count: wordCount,
            maxLength,
            className: classNames(styles.wordCounter, styleModule.wordCounter),
        };

        if (renderCharCounter) {
            return renderCharCounter(counterProps);
        }

        // Shared readout (count / max + a11y) — see `helper/charCounter`.
        return (
            <CharCounter
                id={counterProps.id}
                count={counterProps.count}
                maxLength={counterProps.maxLength}
                className={counterProps.className}
            />
        );
    };

    /**
     * Render the warning/error element
     *
     * Default behaviour: delegates to `SmartNotification`, which renders
     * null when there is no warning and handles ARIA live-region wiring
     * consistently across the codebase. Variants can still override.
     */
    const renderWarningElement = () => {
        const warningProps: RenderWarningProps = {
            id: errorId,
            warning,
            className: classNames(styles.warning, styleModule.warning)
        };

        if (renderWarning) return renderWarning(warningProps);

        return (
            <SmartNotification
                id={warningProps.id}
                className={warningProps.className}
                style={warningProps.style}
                role="alert"
                aria-live="polite"
                aria-atomic="true"
                warning={warningProps.warning || null}
            />
        );
    };

    // ==================== MAIN RENDER ====================
    return (
        <>
            {descriptionDisplay && (
                <p
                    id={descriptionId}
                    className={classNames(styles.description, styleModule.description)}
                >
                    {descriptionDisplay}
                </p>
            )}
            <label
                htmlFor={fieldId}
                className={classNames(
                    styles.fancyTextInput,
                    styleModule.fancyTextInput,
                    showWarningMargin && classNames(styles.showWarningMargin, styleModule.showWarningMargin),
                    !isEmpty && classNames(styles.notEmpty, styleModule.notEmpty),
                    warning?.type === "success" && classNames(styles.success, styleModule.success),
                    warning?.type === "info" && classNames(styles.info, styleModule.info),
                    warning && warning.type !== "success" && warning.type !== "info" &&
                        classNames(styles.error, styleModule.error),
                    registerSmartFieldProps.disabled && classNames(styles.disabled, styleModule.disabled),
                    registerSmartFieldProps.readOnly && classNames(styles.readOnly, styleModule.readOnly),
                    wrapperClassName,
                    className
                )}
                style={style}
            >
                {renderInputElement()}
                {renderIconElement()}
                {renderLabelElement()}
                {renderCharCounterElement()}
                {renderWarningElement()}
                {children}
            </label>
        </>
    );
};

FancyTextInput.displayName = "FancyTextInput";
export default FancyTextInput;
