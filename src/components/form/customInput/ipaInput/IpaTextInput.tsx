'use client';

/**
 * `IpaTextInput` — the etymolog pronunciation field.
 *
 * A thin wrapper over smart-form's {@link LabelShiftTextCustomKeyboardInput}
 * that renders the new {@link IpaPicker} (cyber-components) in place of the old
 * 167-key `CustomKeyboard`. It forwards every prop the two call sites pass
 * today (the `registerField` spread, `displayName`, `className`, validation…)
 * and only adds the picker wiring:
 *
 *  - `keyboardPlacement="auto"` → an anchored popover on a wide viewport with a
 *    fine pointer, today's bottom sheet otherwise (smart-form decides). The
 *    popover may grow to `POPOVER_MAX_WIDTH` so the full 11-column consonant
 *    chart fits without sideways scrolling;
 *  - `renderKeyboard` → the `IpaPicker`, driven through the
 *    {@link CustomKeyboardRenderApi}. `cmd.fromKeyboard` becomes `keepFocus` so
 *    a key activated with Enter/Space does not steal focus back to the field
 *    (roving-grid navigation would die after the first insert).
 *
 * The picker's Mine data (inventory, charts, create / edit / manage callbacks)
 * comes from {@link useIpaPickerData}. The picker itself never touches the text
 * field — it emits commands and the render API applies them with the same
 * native-value-setter + bubbling `input`/`change` path the default keyboard
 * used, so SmartForm's onChange chain and the pronunciation table's
 * `<td onInput>` row-sync keep working.
 *
 * @module components/form/customInput/ipaInput/IpaTextInput
 */

import LabelShiftTextCustomKeyboardInput, {
    type LabelShiftTextCustomKeyboardInputProps,
} from '@vendor/smart-form/input/fancy/redditStyle/labelShiftTextCustomKeyboardInput';
import { IpaPicker } from '@vendor/cyber-components/interactable/ipaPicker';

import { useIpaPickerData } from './useIpaPickerData';

/** Wide enough for the full pulmonic consonant chart (11 places) unscrolled. */
const POPOVER_MAX_WIDTH = 900;

/**
 * Every prop {@link LabelShiftTextCustomKeyboardInput} takes EXCEPT the three
 * this component owns (`characters` is no longer needed — the picker carries its
 * own data; `keyboardPlacement` / `renderKeyboard` are set here).
 */
export type IpaTextInputProps = Omit<
    LabelShiftTextCustomKeyboardInputProps,
    'characters' | 'keyboardPlacement' | 'popoverMaxWidth' | 'renderKeyboard'
>;

export const IpaTextInput = (props: IpaTextInputProps): JSX.Element => {
    const { inventory, charts, onCreateChart, onChartChange, onManageCharts } = useIpaPickerData();

    return (
        <LabelShiftTextCustomKeyboardInput
            {...props}
            keyboardPlacement="auto"
            popoverMaxWidth={POPOVER_MAX_WIDTH}
            renderKeyboard={(api) => (
                <IpaPicker
                    storageKeyPrefix="etymolog:ipaPicker"
                    onDone={api.close}
                    getTextBeforeCaret={api.getTextBeforeCaret}
                    inventory={inventory}
                    charts={charts}
                    onCreateChart={onCreateChart}
                    onChartChange={onChartChange}
                    onManageCharts={onManageCharts}
                    onCommand={(cmd) => {
                        switch (cmd.type) {
                            case 'insert':
                                api.insert(cmd.text, { keepFocus: cmd.fromKeyboard });
                                break;
                            case 'backspace':
                                api.backspace({ keepFocus: cmd.fromKeyboard });
                                break;
                            case 'space':
                                api.space({ keepFocus: cmd.fromKeyboard });
                                break;
                            case 'tie':
                                api.tie({ keepFocus: cmd.fromKeyboard });
                                break;
                        }
                    }}
                />
            )}
        />
    );
};

IpaTextInput.displayName = 'IpaTextInput';
export default IpaTextInput;
