/** Top bar: zoom controls on the left, undo / redo / clear on the right. */

import classNames from 'classnames';

import IconButton from '../../../buttons/iconButton/iconButton';
import styles from '../glyphEditor.module.scss';

export interface GlyphTopBarProps {
    zoomPct: number;
    canUndo: boolean;
    canRedo: boolean;
    disabled: boolean;
    fullscreen: boolean;
    onZoomOut: () => void;
    onZoomIn: () => void;
    onFit: () => void;
    onToggleFullscreen: () => void;
    onUndo: () => void;
    onRedo: () => void;
    onClear: () => void;
}

export default function GlyphTopBar({
    zoomPct,
    canUndo,
    canRedo,
    disabled,
    fullscreen,
    onZoomOut,
    onZoomIn,
    onFit,
    onToggleFullscreen,
    onUndo,
    onRedo,
    onClear,
}: GlyphTopBarProps) {
    return (
        <div className={styles.topBar}>
            <div className={styles.group}>
                <IconButton iconName="dash-lg" iconSize={16} title="Zoom out (−)" aria-label="Zoom out" onClick={onZoomOut} className={styles.ctrl} />
                <span className={styles.zoomValue} aria-live="off">
                    {zoomPct}%
                </span>
                <IconButton iconName="plus-lg" iconSize={16} title="Zoom in (+)" aria-label="Zoom in" onClick={onZoomIn} className={styles.ctrl} />
                <IconButton iconName="arrows-angle-contract" iconSize={15} title="Fit the drawing to the view (0)" aria-label="Fit to view" onClick={onFit} className={classNames(styles.ctrl, styles.ctrlLabelled)}>
                    <span className={styles.ctrlLabel}>Fit</span>
                </IconButton>
                <IconButton
                    iconName={fullscreen ? 'fullscreen-exit' : 'fullscreen'}
                    iconSize={16}
                    title={fullscreen ? 'Exit full screen (Esc)' : 'Full screen (F)'}
                    aria-label={fullscreen ? 'Exit full screen' : 'Full screen'}
                    aria-pressed={fullscreen}
                    onClick={onToggleFullscreen}
                    className={styles.ctrl}
                />
            </div>

            <div className={styles.spacer} />

            <div className={styles.group}>
                <IconButton iconName="arrow-counterclockwise" iconSize={16} title="Undo (Ctrl+Z)" aria-label="Undo" disabled={disabled || !canUndo} onClick={onUndo} className={styles.ctrl} />
                <IconButton iconName="arrow-clockwise" iconSize={16} title="Redo (Ctrl+Shift+Z)" aria-label="Redo" disabled={disabled || !canRedo} onClick={onRedo} className={styles.ctrl} />
                <IconButton iconName="trash" iconSize={16} title="Clear" aria-label="Clear drawing" disabled={disabled} onClick={onClear} className={classNames(styles.ctrl, styles.ctrlDanger)} />
            </div>
        </div>
    );
}
