/**
 * "Guide: [CV › C box ▾]" above the glyph canvas — picks which template box
 * (`blockGuide.ts`) the canvas outlines. Renders nothing when the script has
 * no templates.
 */

import { useId } from 'react';
import { Link } from 'react-router-dom';

import { describeBoxSize, type BlockGuideOption } from './blockGuide';

import styles from './glyphFormFields.module.scss';

export interface BlockGuidePickerProps {
    options: BlockGuideOption[];
    /** The chosen option, or `null` for no guide. */
    chosen: BlockGuideOption | null;
    onChange: (key: string | null) => void;
    /** Whether the script uses blocks — gates the "set up templates" hint. */
    blocksEnabled?: boolean;
    /** Resolved link to Writing System → Blocks (built via `url_mapping`). */
    blocksHref?: string;
}

const NONE = '';

export default function BlockGuidePicker({ options, chosen, onChange, blocksEnabled, blocksHref }: BlockGuidePickerProps) {
    const hintId = useId();
    if (options.length === 0) {
        // Blocks are on for this script but no template exists yet: point the way
        // instead of silently showing nothing. For scripts that don't use blocks,
        // stay quiet (render nothing).
        if (blocksEnabled) {
            return (
                <p className={styles.guideHint} data-block-guide-empty="">
                    Block guide: no block templates yet —{' '}
                    {blocksHref ? (
                        <Link to={blocksHref}>set them up in Writing System → Blocks</Link>
                    ) : (
                        'set them up in Writing System → Blocks'
                    )}
                    .
                </p>
            );
        }
        return null;
    }

    const templates: { id: string; name: string; boxes: BlockGuideOption[] }[] = [];
    for (const option of options) {
        const group = templates.find((t) => t.id === option.template.id);
        if (group) group.boxes.push(option);
        else templates.push({ id: option.template.id, name: option.template.name, boxes: [option] });
    }

    return (
        <div className={styles.guidePicker} data-block-guide-picker="">
            <label>
                Block guide
                <select
                    value={chosen?.key ?? NONE}
                    onChange={(event) => onChange(event.target.value === NONE ? null : event.target.value)}
                    aria-describedby={chosen ? hintId : undefined}
                >
                    <option value={NONE}>None</option>
                    {templates.map((template) => (
                        <optgroup key={template.id} label={template.name}>
                            {template.boxes.map((box) => (
                                <option key={box.key} value={box.key}>
                                    {`${template.name} › ${box.roleLabel} box`}
                                </option>
                            ))}
                        </optgroup>
                    ))}
                </select>
            </label>
            {chosen && (
                <p id={hintId} className={styles.guideHint} data-block-guide-hint="">
                    {`Draw the sign to fill the highlighted box — the ${chosen.roleLabel} box of ${chosen.template.name}, ${describeBoxSize(chosen.slot)} of the block. Only the shape counts: the sign is cropped to its ink and fitted into the box.`}
                    {chosen.slot.fill === 'fill' && ' This box is set to Fill, so the sign grows to cover it and spills past its edges.'}
                    {chosen.slot.fill === 'stretch' && ' This box is set to Stretch, so the sign is stretched to cover it exactly.'}
                </p>
            )}
        </div>
    );
}
