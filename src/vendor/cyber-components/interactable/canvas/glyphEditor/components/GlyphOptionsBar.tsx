/**
 * The options bar, in two rows with a STABLE height so toggling the selection
 * never moves the canvas below it:
 *   - a primary row of tool options (width / fill / sides / brush / eraser mode)
 *     + the snap toggles — its contents depend only on the active TOOL, not on
 *     the selection, so its height is constant;
 *   - a contextual row (outline / save / booleans / transforms) that is ALWAYS
 *     rendered with a reserved min-height and only filled when something is
 *     selected.
 * `showWidth` is driven as `!showBrush` by the view (not by the selection), so
 * the width control doesn't appear/disappear on select and shift the primary row.
 */

import { useId, useState } from 'react';

import IconButton from '../../../buttons/iconButton/iconButton';
import ValidatedNumberInput from '../../../inputs/validatedNumberInput/validatedNumberInput';
import { parseNumberInput } from '../../../inputs/validatedNumberInput/parseNumberInput';
import {
    MIN_STROKE_WIDTH,
    MAX_STROKE_WIDTH,
    MIN_POLYGON_SIDES,
    MAX_POLYGON_SIDES,
    MIN_BRUSH_SIZE,
    MAX_BRUSH_SIZE,
} from '../core/constants';
import type { BooleanOp } from '../controller/useGlyphCommands';
import type { EraserMode } from '../tools/toolRegistry';
import styles from '../glyphEditor.module.scss';

/**
 * The polygon side count. The box holds what is TYPED (a half-typed "1" on the way
 * to "12" must not be rewritten), the editor only ever receives a valid count, and
 * the message floats under the box (a toolbar row must not change height).
 */
function SidesField({
    sides,
    disabled,
    onSides,
}: {
    sides: number;
    disabled: boolean;
    onSides: (sides: number) => void;
}) {
    const [text, setText] = useState(String(sides));
    const parsed = parseNumberInput(text, { min: MIN_POLYGON_SIDES, max: MAX_POLYGON_SIDES });
    if (parsed.ok && parsed.value !== sides) {
        // The editor's value changed from elsewhere (undo, a tool switch): follow it.
        setText(String(sides));
    }
    return (
        <ValidatedNumberInput
            min={MIN_POLYGON_SIDES}
            max={MAX_POLYGON_SIDES}
            value={text}
            disabled={disabled}
            reserveLine={false}
            className={styles.sidesInput}
            ariaLabel="Polygon sides"
            onChange={(next) => {
                setText(next);
                const res = parseNumberInput(next, { min: MIN_POLYGON_SIDES, max: MAX_POLYGON_SIDES });
                if (res.ok) onSides(res.value);
            }}
        />
    );
}

export interface GlyphOptionsBarProps {
    disabled: boolean;
    showWidth: boolean;
    showFill: boolean;
    showSides: boolean;
    showBrush: boolean;
    hasSelection: boolean;
    multiSelection: boolean;
    strokeWidth: number;
    fill: boolean;
    sides: number;
    brushSize: number;
    eraserMode: EraserMode;
    canSavePiece: boolean;
    snapGrid: boolean;
    snapGuides: boolean;
    snapPoints: boolean;
    onWidth: (w: number) => void;
    onFill: (v: boolean) => void;
    onSides: (n: number) => void;
    onBrush: (n: number) => void;
    onEraserMode: (mode: EraserMode) => void;
    onSaveAsPiece: () => void;
    onSnapGrid: (v: boolean) => void;
    onSnapGuides: (v: boolean) => void;
    onSnapPoints: (v: boolean) => void;
    onFlipH: () => void;
    onFlipV: () => void;
    onRotateCW: () => void;
    onRotateCCW: () => void;
    onBringForward: () => void;
    onSendBackward: () => void;
    onDuplicate: () => void;
    onOutline: () => void;
    onBoolean: (op: BooleanOp) => void;
}

export default function GlyphOptionsBar(props: GlyphOptionsBarProps) {
    const { disabled, showWidth, showFill, showSides, showBrush, hasSelection, multiSelection, canSavePiece } = props;
    // Radio groups are keyed by `name`; two mounted editors must not share one.
    const eraserModeName = useId();
    return (
        <div className={styles.optionsBar}>
          <div className={styles.optionsPrimary}>
            {showWidth && (
                <label className={styles.optLabel} title="Stroke width">
                    <span className={styles.optName}>Width</span>
                    <input
                        type="range"
                        min={MIN_STROKE_WIDTH}
                        max={MAX_STROKE_WIDTH}
                        value={props.strokeWidth}
                        disabled={disabled}
                        onChange={(e) => props.onWidth(Number(e.target.value))}
                        className={styles.slider}
                        aria-label="Stroke width"
                    />
                    <span className={styles.optValue}>{props.strokeWidth}</span>
                </label>
            )}
            {showFill && (
                <label className={styles.optLabel} title="Fill shapes">
                    <input type="checkbox" checked={props.fill} disabled={disabled} onChange={(e) => props.onFill(e.target.checked)} />
                    <span className={styles.optName}>Fill</span>
                </label>
            )}
            {showSides && (
                <label className={styles.optLabel} title="Polygon sides">
                    <span className={styles.optName}>Sides</span>
                    <SidesField sides={props.sides} disabled={disabled} onSides={props.onSides} />
                </label>
            )}
            {showBrush && (
                <>
                    <label className={styles.optLabel} title="Eraser brush size">
                        <span className={styles.optName}>Brush</span>
                        <input
                            type="range"
                            min={MIN_BRUSH_SIZE}
                            max={MAX_BRUSH_SIZE}
                            value={props.brushSize}
                            disabled={disabled}
                            onChange={(e) => props.onBrush(Number(e.target.value))}
                            className={styles.slider}
                            aria-label="Eraser brush size"
                        />
                        <span className={styles.optValue}>{props.brushSize}</span>
                    </label>
                    <div className={styles.snapControls} role="radiogroup" aria-label="Eraser mode">
                        <span className={styles.optName}>Mode</span>
                        <label className={styles.snapToggle} title="Rub out only the part of a mark the brush passes over (applied when you release)">
                            <input
                                type="radio"
                                name={eraserModeName}
                                value="partial"
                                checked={props.eraserMode === 'partial'}
                                disabled={disabled}
                                onChange={() => props.onEraserMode('partial')}
                            />
                            <span>Partial</span>
                        </label>
                        <label className={styles.snapToggle} title="Remove every mark the brush touches, as you drag — the quick whole-stroke eraser (hold Alt for one gesture)">
                            <input
                                type="radio"
                                name={eraserModeName}
                                value="stroke"
                                checked={props.eraserMode === 'stroke'}
                                disabled={disabled}
                                onChange={() => props.onEraserMode('stroke')}
                            />
                            <span>Stroke</span>
                        </label>
                    </div>
                </>
            )}

            <div className={styles.spacer} />
            <div className={styles.snapControls} role="group" aria-label="Snapping">
                <span className={styles.optName}>Snap</span>
                <label className={styles.snapToggle} title="Snap to grid">
                    <input type="checkbox" checked={props.snapGrid} onChange={(e) => props.onSnapGrid(e.target.checked)} />
                    <span>Grid</span>
                </label>
                <label className={styles.snapToggle} title="Snap to guides">
                    <input type="checkbox" checked={props.snapGuides} onChange={(e) => props.onSnapGuides(e.target.checked)} />
                    <span>Guides</span>
                </label>
                <label className={styles.snapToggle} title="Snap to points">
                    <input type="checkbox" checked={props.snapPoints} onChange={(e) => props.onSnapPoints(e.target.checked)} />
                    <span>Points</span>
                </label>
            </div>
          </div>

          {/* Contextual actions. ALWAYS rendered (reserved min-height) so the
              canvas below does not jump when the selection changes. */}
          <div className={styles.optionsContextual}>
            {hasSelection && (
                <div className={styles.transformGroupBar} role="group" aria-label="Shape operations">
                    <IconButton iconName="bounding-box" iconSize={15} title="Outline stroke (convert to filled outline)" aria-label="Outline stroke" disabled={disabled} onClick={props.onOutline} className={styles.ctrl} />
                    {canSavePiece && (
                        <IconButton iconName="bookmark-plus" iconSize={15} title="Save selection as a reusable piece" aria-label="Save as piece" disabled={disabled} onClick={props.onSaveAsPiece} className={styles.ctrl} />
                    )}
                    {multiSelection && (
                        <>
                            <IconButton iconName="union" iconSize={15} title="Unite" aria-label="Unite" disabled={disabled} onClick={() => props.onBoolean('unite')} className={styles.ctrl} />
                            <IconButton iconName="subtract" iconSize={15} title="Subtract (front from bottom)" aria-label="Subtract" disabled={disabled} onClick={() => props.onBoolean('subtract')} className={styles.ctrl} />
                            <IconButton iconName="intersect" iconSize={15} title="Intersect" aria-label="Intersect" disabled={disabled} onClick={() => props.onBoolean('intersect')} className={styles.ctrl} />
                            <IconButton iconName="exclude" iconSize={15} title="Exclude (XOR)" aria-label="Exclude" disabled={disabled} onClick={() => props.onBoolean('exclude')} className={styles.ctrl} />
                        </>
                    )}
                </div>
            )}

            {hasSelection && (
                <div className={styles.transformGroupBar} role="group" aria-label="Transform">
                    <IconButton iconName="symmetry-vertical" iconSize={15} title="Flip horizontal" aria-label="Flip horizontal" disabled={disabled} onClick={props.onFlipH} className={styles.ctrl} />
                    <IconButton iconName="symmetry-horizontal" iconSize={15} title="Flip vertical" aria-label="Flip vertical" disabled={disabled} onClick={props.onFlipV} className={styles.ctrl} />
                    <IconButton iconName="arrow-clockwise" iconSize={15} title="Rotate 90° clockwise" aria-label="Rotate 90 degrees clockwise" disabled={disabled} onClick={props.onRotateCW} className={styles.ctrl} />
                    <IconButton iconName="arrow-counterclockwise" iconSize={15} title="Rotate 90° counter-clockwise" aria-label="Rotate 90 degrees counter-clockwise" disabled={disabled} onClick={props.onRotateCCW} className={styles.ctrl} />
                    <IconButton iconName="front" iconSize={15} title="Bring forward (])" aria-label="Bring forward" disabled={disabled} onClick={props.onBringForward} className={styles.ctrl} />
                    <IconButton iconName="back" iconSize={15} title="Send backward ([)" aria-label="Send backward" disabled={disabled} onClick={props.onSendBackward} className={styles.ctrl} />
                    <IconButton iconName="copy" iconSize={15} title="Duplicate (Ctrl+D)" aria-label="Duplicate" disabled={disabled} onClick={props.onDuplicate} className={styles.ctrl} />
                </div>
            )}
          </div>
        </div>
    );
}
