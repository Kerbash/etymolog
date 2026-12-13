'use client';

import React, {useCallback, useEffect, useMemo, useRef, useState} from "react";
import classNames from "classnames";

import styles from "./fancyTextCustomKeyboardInput.module.scss";
import floatingStyles from "./floatingKeyboard.module.scss";

import FancyTextInput from "../fancyTextInput/fancyTextInput";
import type {
    FancyTextInputProps,
    RenderInputProps,
} from "../fancyTextInput/fancyTextInput";

import CustomKeyboard from "@vendor/cyber-components/interactable/customKeyboard/customKeyboard";
import type {KeyboardCharacter} from "@vendor/cyber-components/interactable/customKeyboard/types";
import {IPA_CHARACTERS} from "@vendor/cyber-components/interactable/customKeyboard/ipaCharacters";
import IconButton from "@vendor/cyber-components/interactable/buttons/iconButton/iconButton";

import {
    deleteBackward,
    insertText,
    tieLastTwo,
    type TextState,
} from "@vendor/cyber-components/interactable/ipaPicker/textEdits";

import {
    autoUpdate,
    flip,
    FloatingPortal,
    offset,
    shift,
    size,
    useDismiss,
    useFloating,
    useInteractions,
} from "@floating-ui/react";

// ==================== PUBLIC TYPES ====================

/**
 * The imperative surface a {@link FancyTextCustomKeyboardInputProps.renderKeyboard}
 * callback drives. Every edit goes through the SAME native-value-setter +
 * bubbling `input`/`change` path the default keyboard uses, so SmartForm's
 * onChange chain (and an etymolog `<td onInput>` row-sync) see the edit.
 *
 * @remarks
 * `keepFocus: true` means the activation came FROM a focused keyboard key
 * (`event.detail === 0`); the field must NOT be refocused or arrow-key
 * navigation inside the rendered keyboard dies after the first insert. The edit
 * still lands correctly on the unfocused input via `selectionStart/End`.
 */
export interface CustomKeyboardRenderApi {
    /** Insert `text`, replacing any selection, at the input's caret. */
    insert(text: string, opts?: {keepFocus?: boolean}): void;
    /** Delete backward one code point (a stray combining mark comes off alone). */
    backspace(opts?: {keepFocus?: boolean}): void;
    /** Insert a single space. */
    space(opts?: {keepFocus?: boolean}): void;
    /** Tie the last two sounds before the caret (t ʃ → t͡ʃ); no-op if < 2 sounds. */
    tie(opts?: {keepFocus?: boolean}): void;
    /** The input's value up to the caret — for mark previews / tie pre-checks. */
    getTextBeforeCaret(): string;
    /** Close the keyboard (the rendered keyboard's own "Done"). */
    close(): void;
    /** The resolved placement of the panel the keyboard is rendered inside. */
    placement: 'popover' | 'sheet';
}

// ==================== PROPS INTERFACE ====================

/**
 * Props interface for FancyTextCustomKeyboardInput component
 *
 * @remarks
 * Extends FancyTextInputProps with keyboard-specific properties for custom
 * character input functionality. This base component combines FancyTextInput's
 * structure with BasicCustomKeyboardTextInput's keyboard functionality.
 */
export interface FancyTextCustomKeyboardInputProps extends FancyTextInputProps {
    /**
     * Keyboard characters to display.
     * @default IPA_CHARACTERS (full International Phonetic Alphabet)
     */
    characters?: KeyboardCharacter[];

    /**
     * Height of the keyboard panel.
     * @default "260px"
     */
    keyboardHeight?: string;

    /**
     * Custom renderer for character buttons.
     * If provided, overrides the default rendering (text/svg/image).
     */
    renderCharacter?: (character: KeyboardCharacter) => React.ReactNode;

    /**
     * Whether to show the Backspace key in the keyboard's bottom key row.
     *
     * ON by default: this input always renders with `inputMode="none"`, which
     * suppresses the OS keyboard on touch devices — so without this button a
     * phone or tablet user has NO way to delete what they typed. Pass `false`
     * only for a field whose characters are never deleted one at a time.
     * @default true
     */
    showBackspaceButton?: boolean;

    /**
     * Whether to show the space bar in the keyboard's bottom key row. Like
     * backspace, a touch user has no other way to type a space (the OS
     * keyboard is suppressed). Pass `false` for a field that never holds one.
     * @default true
     */
    showSpaceButton?: boolean;

    /**
     * Where the keyboard appears.
     *
     * - `'sheet'` (default) — today's behaviour exactly: a full-width portal
     *   pinned to the bottom of the viewport, with the page given bottom room so
     *   the field scrolls clear of it.
     * - `'auto'` — an anchored **popover** under/over the field when the viewport
     *   is `≥ 768px` wide AND the primary pointer is fine (desktop with a mouse);
     *   otherwise falls back to the bottom `'sheet'`. The media query is
     *   subscribed to, so the panel re-renders in the other mode if it changes
     *   while open. When `matchMedia` is unavailable the sheet is used.
     *
     * @default 'sheet'
     */
    keyboardPlacement?: 'sheet' | 'auto';

    /**
     * Widest the popover may grow, in px (it never exceeds the viewport minus
     * 16px). Only used in popover mode. A keyboard with a wide layout — e.g. a
     * full IPA consonant chart — passes a larger value so it fits unscrolled.
     * @default 680
     */
    popoverMaxWidth?: number;

    /**
     * Render a custom keyboard INSIDE the panel instead of the built-in
     * {@link CustomKeyboard}. Receives a {@link CustomKeyboardRenderApi} that
     * edits the field (insert / backspace / space / tie), reads the text before
     * the caret, exposes the resolved `placement`, and can `close()` the panel.
     *
     * @remarks
     * When this is given the built-in ✓ close bar is NOT rendered — the rendered
     * keyboard owns its own "Done" (call `api.close()`). When it is absent the
     * component behaves byte-for-byte as before.
     */
    renderKeyboard?: (api: CustomKeyboardRenderApi) => React.ReactNode;
}

// ==================== HELPER FUNCTIONS ====================

/**
 * Get the native value setter for an input/textarea element.
 * React overrides the value setter, so we need the native one to trigger change detection.
 */
const getNativeValueSetter = (element: HTMLInputElement | HTMLTextAreaElement) => {
    const prototype = element instanceof HTMLTextAreaElement
        ? window.HTMLTextAreaElement.prototype
        : window.HTMLInputElement.prototype;
    return Object.getOwnPropertyDescriptor(prototype, 'value')?.set;
};

/** Read the input's current value + selection as a {@link TextState}. */
function readTextState(input: HTMLInputElement | HTMLTextAreaElement): TextState {
    // selectionStart/End can be null for some input types → fall back to the end.
    const start = input.selectionStart ?? input.value.length;
    const end = input.selectionEnd ?? input.value.length;
    return {value: input.value, start, end};
}

/**
 * Commit a new {@link TextState} to the input using the native value setter (so
 * React detects the change), restore the returned selection, and dispatch the
 * bubbling `input` AND `change` events smart-form's onChange chain — and an
 * etymolog `<td onInput>` — depend on.
 */
function applyTextState(input: HTMLInputElement | HTMLTextAreaElement, next: TextState) {
    const nativeValueSetter = getNativeValueSetter(input);
    if (nativeValueSetter) {
        nativeValueSetter.call(input, next.value);
    } else {
        input.value = next.value;
    }

    input.setSelectionRange(next.start, next.end);

    input.dispatchEvent(new Event("input", {bubbles: true}));
    input.dispatchEvent(new Event("change", {bubbles: true}));
}

/**
 * Insert text at the current cursor position (replacing any selection), built on
 * the pure, code-point-safe {@link insertText} from the IPA picker core.
 */
function insertAtCursor(input: HTMLInputElement | HTMLTextAreaElement, text: string) {
    applyTextState(input, insertText(readTextState(input), text));
}

/**
 * Delete backward at the cursor: a selection is removed, otherwise the previous
 * code point (a combining mark comes off on its own). No-op at position 0.
 */
function deleteAtCursor(input: HTMLInputElement | HTMLTextAreaElement) {
    applyTextState(input, deleteBackward(readTextState(input)));
}

/**
 * Tie the last two sounds before the caret (t ʃ → t͡ʃ). When fewer than two
 * sounds precede the caret this is a no-op — the state is unchanged, so no
 * spurious value change reaches the field.
 */
function tieAtCursor(input: HTMLInputElement | HTMLTextAreaElement) {
    const result = tieLastTwo(readTextState(input));
    if (!result.ok) return; // need-two-sounds: leave the value untouched
    applyTextState(input, result.state);
}

// ==================== MAIN COMPONENT ====================

/** Room below the field the popover wants before it scrolls the page for more. */
const POPOVER_COMFORT_HEIGHT_PX = 460;

/** The field is never scrolled closer than this to the viewport top (sticky headers). */
const POPOVER_MIN_FIELD_TOP_PX = 96;

/**
 * The element that scrolls `node` vertically: the nearest ancestor with
 * overflow-y auto/scroll and content taller than itself, else the window.
 */
function scrollParentOf(node: HTMLElement): {scrollBy: (opts: ScrollToOptions) => void} {
    for (let el = node.parentElement; el && el !== document.body; el = el.parentElement) {
        const {overflowY} = getComputedStyle(el);
        if ((overflowY === "auto" || overflowY === "scroll") && el.scrollHeight > el.clientHeight) {
            return el;
        }
    }
    return window;
}

/** Gap kept between the input's bottom edge and the keyboard's top edge. */
const KEYBOARD_CLEARANCE_PX = 16;

/** The popover media query: a wide viewport AND a fine (mouse) pointer. */
const POPOVER_MEDIA_QUERY = '(min-width: 768px) and (pointer: fine)';

/**
 * FancyTextCustomKeyboardInput - Base component combining FancyTextInput with custom keyboard
 *
 * @remarks
 * This component provides a FancyTextInput that opens a custom keyboard for
 * character input (e.g., IPA symbols). It handles:
 *
 * - Pointer events for tap vs selection (iOS-like behavior)
 * - Keeping the REAL input visible above the keyboard (sheet mode): while the
 *   keyboard is open the page gets bottom room as tall as the keyboard and the
 *   input is scrolled into view above it.
 * - Two placements via {@link FancyTextCustomKeyboardInputProps.keyboardPlacement}:
 *   the default bottom `'sheet'`, or an anchored `'auto'` popover on desktop.
 * - An optional {@link FancyTextCustomKeyboardInputProps.renderKeyboard} hook to
 *   render a custom keyboard (e.g. the IPA picker) in place of the built-in one;
 *   it is driven through a {@link CustomKeyboardRenderApi}.
 *
 * There is deliberately no duplicate "floating" copy of the input. One used to
 * appear above the keyboard whenever the keyboard covered the field, focused
 * from an effect, outside the user's tap. iPadOS starts no editing session for
 * a focus it did not see the user make, so the copy showed no caret and
 * ignored taps (seen with Apple Pencil). The field the user tapped now stays
 * the focused one, so its caret and tap-to-place behave natively.
 *
 * @example
 * ```tsx
 * <FancyTextCustomKeyboardInput
 *   displayName="Pronunciation"
 *   characters={IPA_CHARACTERS}
 *   {...registerField("pronunciation", {})}
 * />
 * ```
 *
 * @example
 * ```tsx
 * // Desktop popover + a custom keyboard (the IPA picker)
 * <FancyTextCustomKeyboardInput
 *   displayName="Pronunciation"
 *   keyboardPlacement="auto"
 *   renderKeyboard={(api) => (
 *     <IpaPicker
 *       onCommand={(cmd) => { if (cmd.type === 'insert') api.insert(cmd.text, {keepFocus: cmd.fromKeyboard}); }}
 *       getTextBeforeCaret={api.getTextBeforeCaret}
 *       onDone={api.close}
 *     />
 *   )}
 *   {...registerField("pronunciation", {})}
 * />
 * ```
 */
const FancyTextCustomKeyboardInput = ({
    characters = IPA_CHARACTERS,
    keyboardHeight = "260px",
    renderCharacter,
    showBackspaceButton = true,
    showSpaceButton = true,
    keyboardPlacement = "sheet",
    popoverMaxWidth = 680,
    renderKeyboard,
    asInput = true,
    inputProps = {},
    styleModule: propsStyleModule,
    wrapperClassName: propsWrapperClassName,
    ...props
}: FancyTextCustomKeyboardInputProps): JSX.Element => {
    // ==================== REFS AND STATE ====================

    const localInputRef = useRef<HTMLInputElement | HTMLTextAreaElement>(null);
    const pointerStartRef = useRef<{ x: number; y: number } | null>(null);
    // Store FancyTextInput's ref callback to call it from our merged ref
    const fancyTextInputRefCallback = useRef<React.RefCallback<HTMLInputElement | HTMLTextAreaElement> | null>(null);

    const [isOpen, setIsOpen] = useState(false);

    const safeCharacters = useMemo(() => characters ?? [], [characters]);

    const isDisabled = props.registerSmartFieldProps.disabled || props.registerSmartFieldProps.readOnly;
    const popover = isOpen && !isDisabled;

    // ==================== PLACEMENT RESOLUTION ====================

    /**
     * Whether the `'auto'` placement currently resolves to a popover. Tracks the
     * media query live so flipping it (resize / plugging in a mouse) re-renders
     * the panel in the other mode while it is open — without a conditional hook.
     */
    const [prefersPopover, setPrefersPopover] = useState(false);

    useEffect(() => {
        if (keyboardPlacement !== 'auto') {
            setPrefersPopover(false);
            return;
        }
        if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
            setPrefersPopover(false); // no matchMedia → sheet
            return;
        }
        const mql = window.matchMedia(POPOVER_MEDIA_QUERY);
        setPrefersPopover(mql.matches);
        const onChange = (e: MediaQueryListEvent) => setPrefersPopover(e.matches);
        // addEventListener is the modern API; addListener is the legacy fallback.
        if (typeof mql.addEventListener === 'function') {
            mql.addEventListener('change', onChange);
            return () => mql.removeEventListener('change', onChange);
        }
        mql.addListener(onChange);
        return () => mql.removeListener(onChange);
    }, [keyboardPlacement]);

    const mode: 'popover' | 'sheet' =
        keyboardPlacement === 'auto' && prefersPopover ? 'popover' : 'sheet';
    const isPopoverMode = mode === 'popover';

    // Inline sizing produced by floating-ui's `size` middleware (popover only).
    const [popoverSize, setPopoverSize] = useState<{maxHeight?: number; width?: number}>({});

    // ==================== FLOATING UI SETUP ====================

    /**
     * Floating UI. In sheet mode positioning is CSS-fixed (we ignore the
     * computed coordinates); in popover mode we anchor under the field with the
     * standard offset/flip/shift/size middleware and `autoUpdate`.
     */
    const popoverMiddleware = useMemo(
        () =>
            isPopoverMode
                ? [
                      offset(6),
                      flip({padding: 8}),
                      shift({padding: 8}),
                      size({
                          padding: 8,
                          apply({availableHeight}: {availableHeight: number}) {
                              const viewportWidth =
                                  typeof window !== 'undefined' ? window.innerWidth : popoverMaxWidth;
                              setPopoverSize({
                                  maxHeight: Math.max(0, availableHeight - 8),
                                  width: Math.min(popoverMaxWidth, viewportWidth - 16),
                              });
                          },
                      }),
                  ]
                : undefined,
        [isPopoverMode, popoverMaxWidth],
    );

    const {refs, context, elements, floatingStyles: floatingPositionStyles} = useFloating({
        open: popover,
        onOpenChange: setIsOpen,
        placement: 'bottom-start',
        middleware: popoverMiddleware,
        whileElementsMounted: isPopoverMode ? autoUpdate : undefined,
    });

    const dismiss = useDismiss(context, {
        outsidePress: true,
        escapeKey: true,
    });

    const {getReferenceProps, getFloatingProps} = useInteractions([dismiss]);

    // ==================== POINTER EVENT HANDLERS ====================

    /**
     * Track pointer start position for tap vs selection detection
     */
    const handlePointerDown = (e: React.PointerEvent) => {
        pointerStartRef.current = { x: e.clientX, y: e.clientY };
    };

    /**
     * Determine if pointer movement was a tap (open keyboard) or selection (don't open)
     */
    const handlePointerUp = (e: React.PointerEvent) => {
        const start = pointerStartRef.current;
        if (!start) return;

        const distance = Math.sqrt(
            Math.pow(e.clientX - start.x, 2) +
            Math.pow(e.clientY - start.y, 2)
        );

        // If movement < 5px, it's a tap - open keyboard
        // If movement >= 5px, it's a selection - don't open keyboard
        if (distance < 5) {
            setIsOpen(true);
        }

        pointerStartRef.current = null;
    };

    // ==================== KEEP THE INPUT ABOVE THE KEYBOARD (SHEET ONLY) ====================

    /**
     * While the SHEET keyboard is open, give the page bottom room as tall as the
     * keyboard (so even the last field on the page can scroll clear of it) and
     * scroll the input into view above it. `scroll-padding-bottom` makes
     * `scrollIntoView` treat the keyboard's area as off-limits. Both inline
     * styles are restored exactly on close.
     *
     * Popover mode skips this entirely (the panel is anchored to the field, not
     * pinned to the viewport). Because `mode` is a dependency, flipping from
     * sheet → popover while open cleans the padding up, and popover → sheet
     * re-applies it.
     */
    const keyboardElement = elements.floating;
    useEffect(() => {
        // The portal mounts the keyboard after this component commits, so the
        // effect keys on floating-ui's live element, not on the ref.
        if (!popover || !keyboardElement || isPopoverMode) return;

        const html = document.documentElement;
        const body = document.body;
        const previousPadding = body.style.paddingBottom;
        const previousScrollPadding = html.style.scrollPaddingBottom;

        const makeRoom = () => {
            const input = localInputRef.current;
            if (!input) return;

            const keyboardRect = keyboardElement.getBoundingClientRect();
            body.style.paddingBottom = `${keyboardRect.height}px`;
            html.style.scrollPaddingBottom = `${keyboardRect.height + KEYBOARD_CLEARANCE_PX}px`;

            if (input.getBoundingClientRect().bottom > keyboardRect.top - KEYBOARD_CLEARANCE_PX) {
                input.scrollIntoView({block: "nearest"});
            }
        };

        makeRoom();
        // The key grid can change height (search, category tabs, rotation).
        const observer = new ResizeObserver(makeRoom);
        observer.observe(keyboardElement);
        window.addEventListener("resize", makeRoom);

        return () => {
            observer.disconnect();
            window.removeEventListener("resize", makeRoom);
            body.style.paddingBottom = previousPadding;
            html.style.scrollPaddingBottom = previousScrollPadding;
        };
    }, [popover, keyboardElement, isPopoverMode]);

    /**
     * POPOVER mode: when the popover opens with little room below the field
     * (a field low on a laptop-height screen), scroll the page once so the
     * field moves up and the panel gets usable height. The field itself never
     * goes above {@link POPOVER_MIN_FIELD_TOP_PX}, so it stays visible under any
     * sticky app header. Runs once per opening — never fights the user's own
     * scrolling afterwards.
     */
    useEffect(() => {
        if (!popover || !keyboardElement || !isPopoverMode) return;
        const input = localInputRef.current;
        if (!input) return;

        const rect = input.getBoundingClientRect();
        const spaceBelow = window.innerHeight - rect.bottom;
        const shortfall = POPOVER_COMFORT_HEIGHT_PX - spaceBelow;
        const headroom = rect.top - POPOVER_MIN_FIELD_TOP_PX;
        if (shortfall <= 0 || headroom <= 0) return;

        scrollParentOf(input).scrollBy({top: Math.min(shortfall, headroom)});
    }, [popover, keyboardElement, isPopoverMode]);

    // ==================== KEY HANDLING ====================

    /**
     * Apply a keyboard edit to the input at its caret.
     *
     * `keepFocus` (set for a key activated FROM the keyboard, `detail === 0`)
     * skips the refocus so arrow-key navigation inside a rendered keyboard
     * survives the first insert; the edit still lands via `selectionStart/End`.
     */
    const editTarget = (
        edit: (input: HTMLInputElement | HTMLTextAreaElement) => void,
        keepFocus = false,
    ) => {
        const targetInput = localInputRef.current;
        if (!targetInput) return;

        if (!keepFocus) targetInput.focus();
        edit(targetInput);
    };

    /**
     * Tapping a key must not take focus away from the input, which would hide
     * its caret between taps. Cancelling `mousedown` keeps focus where it is;
     * any input/textarea inside the panel (the keyboard's own search / name
     * fields) is left alone so it can still be typed in.
     */
    const keepInputFocus = (e: React.MouseEvent) => {
        if ((e.target as HTMLElement).closest("input, textarea")) return;
        e.preventDefault();
    };

    // ==================== RENDER-KEYBOARD API ====================

    /**
     * The imperative surface handed to `renderKeyboard`. Recreated each render so
     * `placement` always reflects the current mode; every method is a thin
     * wrapper over `editTarget` (which reads refs / stable setters), so there is
     * no stale-closure hazard.
     */
    const renderApi: CustomKeyboardRenderApi = {
        insert: (text, opts) => editTarget((input) => insertAtCursor(input, text), opts?.keepFocus),
        backspace: (opts) => editTarget(deleteAtCursor, opts?.keepFocus),
        space: (opts) => editTarget((input) => insertAtCursor(input, " "), opts?.keepFocus),
        tie: (opts) => editTarget(tieAtCursor, opts?.keepFocus),
        getTextBeforeCaret: () => {
            const input = localInputRef.current;
            if (!input) return "";
            return input.value.slice(0, input.selectionStart ?? input.value.length);
        },
        close: () => setIsOpen(false),
        placement: mode,
    };

    // ==================== MERGED REF CALLBACK ====================

    /**
     * Merged ref callback that combines FancyTextInput's ref, our local ref, and floating-ui ref.
     * This is defined at the component level to avoid hook-in-render issues.
     */
    const mergedInputRef = useCallback((node: HTMLInputElement | HTMLTextAreaElement | null) => {
        // Call FancyTextInput's ref callback
        if (fancyTextInputRefCallback.current) {
            fancyTextInputRefCallback.current(node);
        }

        // Set our local ref
        (localInputRef as React.MutableRefObject<HTMLInputElement | HTMLTextAreaElement | null>).current = node;

        // Set floating-ui reference
        refs.setReference(node);
    }, [refs]);

    // ==================== CUSTOM RENDER INPUT ====================

    /**
     * Custom renderInput that FancyTextInput will use
     * Adds keyboard-specific behavior to the input element
     */
    const customRenderInput = (baseProps: RenderInputProps) => {
        // Store FancyTextInput's ref callback so our mergedInputRef can use it
        fancyTextInputRefCallback.current = baseProps.ref;

        // Get reference props from floating-ui
        const referenceProps = getReferenceProps({
            onPointerDown: handlePointerDown,
            onPointerUp: handlePointerUp,
        });

        // Common props for both input and textarea
        const commonProps = {
            ...baseProps,
            ...inputProps,
            ...referenceProps,
            ref: mergedInputRef,
            className: baseProps.className,
            // Hint to avoid the OS keyboard on mobile
            inputMode: "none" as const,
            autoComplete: "off",
            spellCheck: false,
        };

        if (asInput) {
            return (
                <input
                    {...(commonProps as React.InputHTMLAttributes<HTMLInputElement>)}
                />
            );
        } else {
            return (
                <textarea
                    {...(commonProps as React.TextareaHTMLAttributes<HTMLTextAreaElement>)}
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

    // ==================== PANEL BODY ====================

    const panelBody = renderKeyboard ? (
        <div
            className={classNames(
                floatingStyles.renderKeyboardPanel,
                !isPopoverMode && floatingStyles.renderKeyboardPanelSheet,
            )}
        >
            {renderKeyboard(renderApi)}
        </div>
    ) : (
        <>
            <div className={floatingStyles.keyboardBar}>
                <IconButton
                    iconName="check-lg"
                    iconColor="var(--status-success)"
                    onClick={() => setIsOpen(false)}
                    aria-label="Close keyboard"
                    className={floatingStyles.closeButton}
                />
            </div>

            <CustomKeyboard
                characters={safeCharacters}
                height={keyboardHeight}
                renderCharacter={renderCharacter}
                onSelect={(c) => editTarget((input) => insertAtCursor(input, c.value ?? c.label))}
                onSpace={showSpaceButton
                    ? () => editTarget((input) => insertAtCursor(input, " "))
                    : undefined}
                onBackspace={showBackspaceButton
                    ? () => editTarget(deleteAtCursor)
                    : undefined}
            />
        </>
    );

    // ==================== MAIN RENDER ====================

    return (
        <>
            <FancyTextInput
                {...props}
                asInput={asInput}
                inputProps={inputProps}
                renderInput={customRenderInput}
                styleModule={propsStyleModule}
                wrapperClassName={classNames(styles.fancyTextCustomKeyboardInput, propsWrapperClassName)}
            />

            {/* Keyboard Portal */}
            {popover && (
                <FloatingPortal>
                    <div
                        ref={refs.setFloating}
                        {...getFloatingProps()}
                        className={isPopoverMode ? floatingStyles.popover : floatingStyles.floating}
                        style={isPopoverMode ? {
                            ...floatingPositionStyles,
                            maxHeight: popoverSize.maxHeight != null ? `${popoverSize.maxHeight}px` : undefined,
                            width: popoverSize.width != null ? `${popoverSize.width}px` : undefined,
                        } : undefined}
                        onMouseDown={keepInputFocus}
                    >
                        {panelBody}
                    </div>
                </FloatingPortal>
            )}
        </>
    );
};

FancyTextCustomKeyboardInput.displayName = "FancyTextCustomKeyboardInput";
export default FancyTextCustomKeyboardInput;
