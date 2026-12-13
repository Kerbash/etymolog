import {forwardRef, useImperativeHandle, useRef} from "react";
import type {ReactElement, ReactNode, Ref} from "react";
import type {registerFieldReturnType} from "../../../smartForm";

// (Keep your interface definitions the same)
export interface BasicTextInputRef {
}

export interface BasicTextProps extends registerFieldReturnType {
    children?: ReactNode;
}

// Add explicit types to the function's parameters and return value
const BasicTextInput = forwardRef<BasicTextInputRef, BasicTextProps>(
    ({
         registerSmartFieldProps,
         fieldState,
         children
     }: BasicTextProps, ref: Ref<BasicTextInputRef>): ReactElement | null => {
        const internalRef = useRef<HTMLInputElement>(null);

        // Add an empty dependency array to useImperativeHandle
        // This ensures the handle is created only once.
        useImperativeHandle(ref, (): BasicTextInputRef => ({
            ...(internalRef || {})
        }), []);

        return (
            <label>
                <input
                    type="text"
                    {...registerSmartFieldProps}
                />
                {children}
                <p>
                    {fieldState.display?.message}
                </p>
            </label>
        );
    }
);

BasicTextInput.displayName = "BasicTextInput";
export default BasicTextInput;