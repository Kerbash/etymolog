"use client";

import React, {
    forwardRef,
    useCallback,
    useImperativeHandle,
    useRef,
    useState,
} from "react";
import type { ReactNode } from "react";
import classNames from "classnames";
import GlyphEditor, {
    type GlyphEditorRef,
} from "@vendor/cyber-components/interactable/canvas/glyphEditor/glyphEditor";
import styles from "./glyphEditorInput.module.scss";
import type {
    GlyphEditorInputRef,
    GlyphEditorInputProps,
    RenderWarningProps,
} from "./types";

// Re-export types for convenience
export type {
    GlyphEditorInputRef,
    GlyphEditorInputProps,
    RenderWarningProps,
} from "./types";

/** Whether a glyph SVG value is empty (no painted children). */
function isSvgEmpty(svg: string | null | undefined): boolean {
    if (!svg) return true;
    const contentMatch = svg.match(/<svg[^>]*>([\s\S]*?)<\/svg>/);
    if (!contentMatch) return true;
    return contentMatch[1].trim() === "";
}

/**
 * GlyphEditorInput — a SmartForm-integrated glyph drawing component.
 *
 * The hidden-input bridge, validation, field state, imperative ref and
 * reset-to-initial wrap the Paper.js {@link GlyphEditor} and forward its guide /
 * grid / palette props. The stored value is a 300-space `currentColor` SVG
 * string. (It is the sole glyph input — it replaced the retired `svgDrawerInput`.)
 *
 * @example
 * ```tsx
 * const svgField = registerField('glyphSvg', { defaultValue: null });
 * return <GlyphEditorInput {...svgField} displayName="Glyph drawing" guideInset={0.25} />;
 * ```
 */
const GlyphEditorInput = forwardRef<GlyphEditorInputRef, GlyphEditorInputProps>(
    (props, ref) => {
        const {
            registerSmartFieldProps,
            fieldState,
            utils,
            displayName,
            disabled,
            readOnly,
            className,
            style,
            renderWarning,
            onSvgChange,
            guideInset,
            gridSize,
            guideLines,
            guideOverlay,
            defaultStrokeWidth,
            palette,
            onSavePiece,
            onRenamePiece,
            onDeletePiece,
            paletteDefaultCollapsed,
            headerSlot,
        } = props;

        // ==================== STATE ====================
        const [currentSvg, setCurrentSvg] = useState<string | null>(
            registerSmartFieldProps.defaultValue || null
        );

        // ==================== REFS ====================
        const hiddenInputRef = useRef<HTMLInputElement>(null);
        const editorRef = useRef<GlyphEditorRef>(null);
        const initialSvgRef = useRef<string | null>(
            registerSmartFieldProps.defaultValue || null
        );

        // ==================== COMPUTED VALUES ====================
        const isDisabled = !!(disabled || registerSmartFieldProps.disabled);
        const isReadOnly = !!(readOnly || registerSmartFieldProps.readOnly);

        // ==================== HANDLERS ====================

        /** Dispatch a synthetic change event for SmartForm integration. */
        const dispatchChangeEvent = useCallback(
            (svg: string | null) => {
                if (hiddenInputRef.current) {
                    hiddenInputRef.current.value = svg || "";
                    const syntheticEvent = {
                        target: hiddenInputRef.current,
                        currentTarget: hiddenInputRef.current,
                        type: "change",
                        preventDefault: () => {},
                        stopPropagation: () => {},
                        nativeEvent: new Event("change"),
                    } as React.ChangeEvent<HTMLInputElement>;
                    registerSmartFieldProps.onChange?.(syntheticEvent);
                }
            },
            [registerSmartFieldProps]
        );

        /** Handle SVG changes from the editor. */
        const handleSvgChange = useCallback(
            (newSvg: string) => {
                setCurrentSvg(newSvg);
                const isEmpty = isSvgEmpty(newSvg);

                if (utils?.validatorFunction) {
                    const warning = utils.validatorFunction(isEmpty ? null : newSvg);
                    fieldState._setValidation(warning);
                }

                fieldState.isEmpty.setIsEmpty(isEmpty);
                fieldState.isTouched.setIsTouched(true);
                fieldState.isChanged.setIsChanged(newSvg !== initialSvgRef.current);

                dispatchChangeEvent(isEmpty ? null : newSvg);
                onSvgChange?.(isEmpty ? null : newSvg);
            },
            [utils, fieldState, dispatchChangeEvent, onSvgChange]
        );

        /** Programmatically set SVG value. */
        const setSvg = useCallback(
            (svg: string) => {
                if (editorRef.current) editorRef.current.setSvg(svg);
                setCurrentSvg(svg);
                const isEmpty = isSvgEmpty(svg);

                if (utils?.validatorFunction) {
                    const warning = utils.validatorFunction(isEmpty ? null : svg);
                    fieldState._setValidation(warning);
                }

                fieldState.isEmpty.setIsEmpty(isEmpty);
                fieldState.isTouched.setIsTouched(true);
                fieldState.isChanged.setIsChanged(svg !== initialSvgRef.current);

                dispatchChangeEvent(isEmpty ? null : svg);
                onSvgChange?.(isEmpty ? null : svg);
            },
            [utils, fieldState, dispatchChangeEvent, onSvgChange]
        );

        /** Clear the SVG. */
        const clear = useCallback(() => {
            if (editorRef.current) editorRef.current.clear();
            setCurrentSvg(null);

            if (utils?.validatorFunction) {
                const warning = utils.validatorFunction(null);
                fieldState._setValidation(warning);
            }

            fieldState.isEmpty.setIsEmpty(true);
            fieldState.isTouched.setIsTouched(true);
            fieldState.isChanged.setIsChanged(null !== initialSvgRef.current);

            dispatchChangeEvent(null);
            onSvgChange?.(null);
        }, [utils, fieldState, dispatchChangeEvent, onSvgChange]);

        /** Reset to initial value. */
        const reset = useCallback(() => {
            const initialValue = initialSvgRef.current;
            if (editorRef.current) editorRef.current.setSvg(initialValue);
            setCurrentSvg(initialValue);

            if (utils?.validatorFunction) {
                const warning = utils.validatorFunction(initialValue);
                fieldState._setValidation(warning);
            }

            fieldState.isEmpty.setIsEmpty(isSvgEmpty(initialValue));
            fieldState.isTouched.setIsTouched(false);
            fieldState.isChanged.setIsChanged(false);

            dispatchChangeEvent(initialValue);
            onSvgChange?.(initialValue);
        }, [utils, fieldState, dispatchChangeEvent, onSvgChange]);

        // ==================== IMPERATIVE HANDLE ====================
        // value getter reads directly from the editor (synchronous source of truth).
        const handle = useCallback(
            () => ({
                get value() {
                    if (editorRef.current) {
                        const svg = editorRef.current.getSvg();
                        return isSvgEmpty(svg) ? null : svg;
                    }
                    return currentSvg;
                },
                reset,
                setSvg,
                clear,
            }),
            [currentSvg, reset, setSvg, clear]
        );

        useImperativeHandle(registerSmartFieldProps.ref, handle, [handle]);
        useImperativeHandle(ref, handle, [handle]);

        // ==================== RENDER FUNCTIONS ====================
        const renderDefaultWarning = useCallback(
            (warningProps: RenderWarningProps): ReactNode => {
                if (!warningProps.warning) return null;
                return <p className={warningProps.className}>{warningProps.warning.message}</p>;
            },
            []
        );

        const warningProps: RenderWarningProps = {
            warning: fieldState.display,
            className: styles.warning,
        };

        // ==================== MAIN JSX ====================
        return (
            <div className={classNames(className, styles.container)} style={style}>
                {displayName && (
                    <label className={styles.label}>
                        {displayName}
                        {registerSmartFieldProps.required && (
                            <span className={styles.requiredAsterisk}>*</span>
                        )}
                    </label>
                )}

                {/* Hidden input for form submission */}
                <input
                    type="hidden"
                    ref={hiddenInputRef}
                    name={registerSmartFieldProps.name}
                    value={currentSvg || ""}
                    disabled={registerSmartFieldProps.disabled}
                />

                <GlyphEditor
                    ref={editorRef}
                    value={currentSvg}
                    onChange={handleSvgChange}
                    disabled={isDisabled}
                    readOnly={isReadOnly}
                    guideInset={guideInset}
                    gridSize={gridSize}
                    guideLines={guideLines}
                    guideOverlay={guideOverlay}
                    defaultStrokeWidth={defaultStrokeWidth}
                    palette={palette}
                    onSavePiece={onSavePiece}
                    onRenamePiece={onRenamePiece}
                    onDeletePiece={onDeletePiece}
                    paletteDefaultCollapsed={paletteDefaultCollapsed}
                    headerSlot={headerSlot}
                />

                {renderWarning
                    ? renderWarning(warningProps)
                    : renderDefaultWarning(warningProps)}
            </div>
        );
    }
);

GlyphEditorInput.displayName = "GlyphEditorInput";

export default GlyphEditorInput;
