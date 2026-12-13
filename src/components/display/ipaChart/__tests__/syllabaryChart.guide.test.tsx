// @vitest-environment happy-dom
/**
 * The syllabary chart against a guide map.
 *
 * One rule, asserted from both sides: the symbols IN the map are painted with
 * their tier, and NOTHING else on the chart is painted. An overlay that lights
 * one extra cell is worse than no overlay — it is advice that is quietly wrong,
 * and there is no way for the reader to tell.
 *
 * The syllabary is special: it paints its ROW and COLUMN headers rather than
 * its ~2 000 syllable cells. Both halves of that are pinned (the headers ARE
 * painted, the cells are NOT), because "paint the headers" is a decision a
 * future edit could reverse without any test noticing.
 *
 * (The combined / consonant / vowel browse charts that this suite also used to
 * cover were removed in the IPA chart rebuild — their replacement, the picker
 * chart parts, is exercised in `cyber-components`'s own `browseParts` suite and
 * on the page in `audit-phase4`.)
 */

import { describe, it, expect, afterEach } from 'vitest';

import IPASyllabaryChart from '../IPASyllabaryChart';
import type { GuideMap } from '../../../../generator';
import type { GraphemeComplete } from '../../../../db/types';
import syllabaryStyles from '../IPASyllabaryChart.module.scss';
import { mount, type Mounted } from './harness';

let view: Mounted | null = null;

afterEach(() => {
    view?.unmount();
    view = null;
});

const EMPTY = new Map<string, GraphemeComplete>();

describe('IPASyllabaryChart — guide overlay', () => {
    const guide: GuideMap = new Map([
        ['k', 'core'],
        ['a', 'core'],
        ['q', 'avoid'],
    ]);

    const headers = (scope: ParentNode, className: string) =>
        Array.from(scope.querySelectorAll(`th.${className}`)).map((th) => th.textContent);

    it('paints the consonant row header and the vowel column header', () => {
        view = mount(
            <IPASyllabaryChart phonemeMap={EMPTY} guide={guide} guideLabel="Japanese-like" />,
        );

        expect(headers(view.container, syllabaryStyles.guideCore).sort()).toEqual(['a', 'k']);
        expect(headers(view.container, syllabaryStyles.guideAvoid)).toEqual(['q']);
    });

    it('paints no syllable cells', () => {
        view = mount(<IPASyllabaryChart phonemeMap={EMPTY} guide={guide} />);

        const paintedCells = view.container.querySelectorAll(
            `td.${syllabaryStyles.guideCore}, td.${syllabaryStyles.guideAvoid}, td.${syllabaryStyles.guideFlavour}`,
        );
        expect(paintedCells).toHaveLength(0);
    });

    it('names the tier in the header title', () => {
        view = mount(
            <IPASyllabaryChart phonemeMap={EMPTY} guide={guide} guideLabel="Japanese-like" />,
        );

        const header = view.container.querySelector(`th.${syllabaryStyles.guideCore}`);
        expect(header?.getAttribute('title')).toContain('Japanese-like: core sound');
    });

    it('leaves the plain title on an unpainted header', () => {
        view = mount(<IPASyllabaryChart phonemeMap={EMPTY} guide={guide} />);

        const headersWithoutGuide = Array.from(view.container.querySelectorAll('th')).filter(
            (th) => th.textContent === 'm',
        );
        expect(headersWithoutGuide[0]?.getAttribute('title')).toBe('m');
    });

    it('paints nothing without a guide', () => {
        view = mount(<IPASyllabaryChart phonemeMap={EMPTY} />);

        expect(view.container.innerHTML).not.toContain(syllabaryStyles.guideCore);
    });

    it('repaints when the guide changes', () => {
        view = mount(<IPASyllabaryChart phonemeMap={EMPTY} guide={guide} />);
        view.rerender(<IPASyllabaryChart phonemeMap={EMPTY} guide={new Map([['n', 'core']])} />);

        expect(headers(view.container, syllabaryStyles.guideCore)).toEqual(['n']);
    });
});
