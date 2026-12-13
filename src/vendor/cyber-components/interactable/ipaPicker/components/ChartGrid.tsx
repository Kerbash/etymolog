/**
 * A wrapping grid of IPA keys with roving-tabindex arrow navigation. The shared
 * building block for the Mine rows, search results, the compact consonant list,
 * the Marks groups and the More groups.
 *
 * @module cyber-components/interactable/ipaPicker/components/ChartGrid
 */

import classNames from 'classnames';

import styles from '../ipaPicker.module.scss';
import KeyButton from './KeyButton';
import { useRovingGrid } from '../hooks/useRovingGrid';
import type { KeyModel } from '../keyModel';
import type { PanelApi } from '../panelApi';

export interface ChartGridProps {
    models: KeyModel[];
    api: PanelApi;
    ariaLabel?: string;
    className?: string;
}

export default function ChartGrid({ models, api, ariaLabel, className }: ChartGridProps) {
    const roving = useRovingGrid();
    const isVisible = api.isVisible;
    const visible = isVisible ? models.filter((m) => isVisible(m)) : models;

    return (
        <div
            ref={roving.containerRef}
            role="group"
            aria-label={ariaLabel}
            className={classNames(styles.grid, className)}
            onKeyDown={roving.onKeyDown}
        >
            {visible.map((model, i) => (
                <KeyButton
                    key={`${model.ipa}-${i}`}
                    model={model}
                    t={api.t}
                    editing={api.editing}
                    pressed={api.editing ? api.isMember(model.ipa) : undefined}
                    tabIndex={roving.tabIndexFor(i)}
                    rovingItemProps={roving.itemProps}
                    onActivate={(fromKeyboard) => api.onActivateModel(model, fromKeyboard)}
                    onDescribe={() => api.onDescribeModel(model)}
                    decoration={api.decorateKey?.(model)}
                />
            ))}
        </div>
    );
}
