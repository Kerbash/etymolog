/**
 * Built-in palette library for the glyph editor (etymolog side; the editor
 * component itself is domain-free).
 *
 * Two families provide optional pre-made shapes for parts of words:
 *   - STROKES: primitive marks (lines, arcs incl. the "open semicircle",
 *     triangles, squares, forks, hats, crosses, chevrons, swirls, curls, drops,
 *     serifs) like a drawing tool's Strokes panel.
 *   - COMPONENTS: SIMPLIFIED, hand-authored stroke SKELETONS of common
 *     CJK-style radical parts in their usual positions (left / top / bottom /
 *     enclosure), each with a `defaultBox`. These are deliberately rough,
 *     recognisable skeletons — NOT calligraphic outlines and NOT traced from any
 *     font or KanjiVG data (licence) — the user refines them after inserting.
 *
 * Every piece is a 300-space `currentColor` SVG in the SAME wire format a glyph
 * uses (so inserting goes through the editor's own sanitizer). The glyph CELL is
 * ~75–225; strokes are drawn inside it. `builtins.test.ts` asserts each piece is
 * non-empty, inside 0–300, and has a unique id.
 */

import type { PaletteCategory, PalettePiece } from '@vendor/cyber-components/interactable/canvas/glyphEditor';

const SW = 12; // authored stroke width (insert overrides it with the current Width)

/** One or more stroked paths → inner SVG markup. */
function strokes(d: string | string[], width = SW): string {
    const list = Array.isArray(d) ? d : [d];
    return list
        .map(
            (dd) =>
                `<path d="${dd}" fill="none" stroke="currentColor" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`,
        )
        .join('');
}

/** A filled path → inner SVG markup (dots / drops). */
function fill(d: string): string {
    return `<path d="${d}" fill="currentColor"/>`;
}

function wrap(inner: string): string {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300" width="300" height="300">${inner}</svg>`;
}

type Box = { x: number; y: number; w: number; h: number };
function piece(id: string, name: string, inner: string, box?: Box): PalettePiece {
    return box ? { id, name, svg: wrap(inner), defaultBox: box } : { id, name, svg: wrap(inner) };
}

// Default placement boxes for positional radicals (within the ~75–225 cell).
const BOX_LEFT: Box = { x: 82, y: 85, w: 58, h: 130 };
const BOX_TOP: Box = { x: 85, y: 82, w: 130, h: 54 };
const BOX_BOTTOM: Box = { x: 85, y: 168, w: 130, h: 54 };
const BOX_ENCLOSE: Box = { x: 80, y: 80, w: 140, h: 140 };

// ── STROKES ────────────────────────────────────────────────────────────────
const LINES: PalettePiece[] = [
    piece('ln-h', 'Horizontal', strokes('M90 150 L210 150')),
    piece('ln-v', 'Vertical', strokes('M150 90 L150 210')),
    piece('ln-dd', 'Diagonal down', strokes('M100 100 L200 200')),
    piece('ln-du', 'Diagonal up', strokes('M100 200 L200 100')),
    piece('ln-sh', 'Short horizontal', strokes('M120 150 L180 150')),
    piece('ln-sv', 'Short vertical', strokes('M150 120 L150 180')),
    piece('ln-cv', 'Slight curve', strokes('M100 170 Q150 120 200 170')),
    piece('ln-cvv', 'Slight curve (v)', strokes('M130 100 Q180 150 130 200')),
];

const CIRCLES: PalettePiece[] = [
    piece('ci-full', 'Circle', strokes('M90 150 a60 60 0 1 0 120 0 a60 60 0 1 0 -120 0')),
    piece('ci-top', 'Half arc (top)', strokes('M90 150 A60 60 0 0 1 210 150')),
    piece('ci-bot', 'Half arc (bottom)', strokes('M90 150 A60 60 0 0 0 210 150')),
    piece('ci-left', 'Half arc (left)', strokes('M150 90 A60 60 0 0 0 150 210')),
    piece('ci-right', 'Half arc (right)', strokes('M150 90 A60 60 0 0 1 150 210')),
    piece('ci-qne', 'Quarter arc (NE)', strokes('M150 90 A60 60 0 0 1 210 150')),
    piece('ci-qse', 'Quarter arc (SE)', strokes('M210 150 A60 60 0 0 1 150 210')),
    piece('ci-qsw', 'Quarter arc (SW)', strokes('M150 210 A60 60 0 0 1 90 150')),
    piece('ci-qnw', 'Quarter arc (NW)', strokes('M90 150 A60 60 0 0 1 150 90')),
];

const TRIANGLES: PalettePiece[] = [
    piece('tr-up', 'Triangle up', strokes('M150 95 L205 205 L95 205 Z')),
    piece('tr-dn', 'Triangle down', strokes('M95 95 L205 95 L150 205 Z')),
    piece('tr-rt', 'Triangle right', strokes('M95 95 L205 150 L95 205 Z')),
    piece('tr-lf', 'Triangle left', strokes('M205 95 L95 150 L205 205 Z')),
];

const SQUARES: PalettePiece[] = [
    piece('sq-sq', 'Square', strokes('M100 100 L200 100 L200 200 L100 200 Z')),
    piece('sq-di', 'Diamond', strokes('M150 90 L210 150 L150 210 L90 150 Z')),
    piece('sq-tall', 'Tall rect', strokes('M115 90 L185 90 L185 210 L115 210 Z')),
    piece('sq-wide', 'Wide rect', strokes('M90 115 L210 115 L210 185 L90 185 Z')),
];

const FORKS: PalettePiece[] = [
    piece('fk-up', 'Fork up (Y)', strokes(['M150 150 L150 210', 'M150 150 L110 100', 'M150 150 L190 100'])),
    piece('fk-dn', 'Fork down', strokes(['M150 90 L150 150', 'M150 150 L110 200', 'M150 150 L190 200'])),
    piece('fk-tri', 'Trident', strokes(['M110 100 L110 200', 'M150 100 L150 200', 'M190 100 L190 200', 'M110 150 L190 150'])),
];

const HATS: PalettePiece[] = [
    piece('ht-caret', 'Caret', strokes('M100 190 L150 110 L200 190')),
    piece('ht-arch', 'Arch', strokes('M100 200 L100 140 Q150 90 200 140 L200 200')),
    piece('ht-vee', 'Vee', strokes('M100 110 L150 190 L200 110')),
];

const CROSSES: PalettePiece[] = [
    piece('cr-plus', 'Plus', strokes(['M150 95 L150 205', 'M95 150 L205 150'])),
    piece('cr-x', 'X cross', strokes(['M105 105 L195 195', 'M195 105 L105 195'])),
    piece('cr-ast', 'Asterisk', strokes(['M150 95 L150 205', 'M105 120 L195 180', 'M195 120 L105 180'])),
];

const CHEVRONS: PalettePiece[] = [
    piece('ch-rt', 'Chevron right', strokes('M120 100 L180 150 L120 200')),
    piece('ch-lf', 'Chevron left', strokes('M180 100 L120 150 L180 200')),
    piece('ch-dbl', 'Double chevron', strokes(['M110 100 L160 150 L110 200', 'M160 100 L210 150 L160 200'])),
    piece('ch-up', 'Chevron up', strokes('M100 180 L150 120 L200 180')),
];

const SWIRLS: PalettePiece[] = [
    piece('sw-s', 'S-curve', strokes('M110 110 Q170 130 150 160 Q130 190 190 200')),
    piece('sw-spiral', 'Spiral', strokes('M150 150 Q150 110 185 120 Q215 135 195 175 Q170 215 120 190 Q80 165 105 120')),
];

const CURLS: PalettePiece[] = [
    piece('cu-j', 'J-hook', strokes('M160 95 L160 185 Q160 210 125 200')),
    piece('cu-rev', 'Reverse hook', strokes('M140 95 L140 185 Q140 210 175 200')),
    piece('cu-tail', 'Tail', strokes('M110 110 Q200 110 190 200')),
];

const DROPS: PalettePiece[] = [
    piece('dr-dot', 'Dot', fill('M150 150 m-18 0 a18 18 0 1 0 36 0 a18 18 0 1 0 -36 0')),
    piece('dr-small', 'Small dot', fill('M150 150 m-10 0 a10 10 0 1 0 20 0 a10 10 0 1 0 -20 0')),
    piece('dr-drop', 'Drop', fill('M150 100 Q178 160 150 190 Q122 160 150 100 Z')),
];

const SERIFS: PalettePiece[] = [
    piece('se-slab', 'Slab serif', strokes(['M150 100 L150 200', 'M125 100 L175 100', 'M125 200 L175 200'])),
    piece('se-wedge', 'Wedge', strokes('M120 110 L150 100 L180 110')),
    piece('se-ball', 'Ball terminal', strokes('M150 100 L150 190') + fill('M150 200 m-12 0 a12 12 0 1 0 24 0 a12 12 0 1 0 -24 0')),
];

// ── COMPONENTS (simplified radical skeletons) ────────────────────────────────
const LEFT: PalettePiece[] = [
    piece('cp-yue', '月 (moon)', strokes(['M120 95 L120 205', 'M120 95 L180 100 L180 205 L120 205', 'M126 135 L178 138', 'M126 170 L178 172']), BOX_LEFT),
    piece('cp-ren', '亻 (person)', strokes(['M155 92 L122 142', 'M150 128 L150 206']), BOX_LEFT),
    piece('cp-shui', '氵 (water)', strokes(['M135 108 L122 126', 'M132 150 L118 168', 'M120 188 L140 202']), BOX_LEFT),
    piece('cp-shou', '扌 (hand)', strokes(['M150 92 L150 206', 'M120 130 L182 127', 'M150 206 Q150 206 130 194']), BOX_LEFT),
    piece('cp-mu', '木 (tree)', strokes(['M150 92 L150 206', 'M112 135 L188 135', 'M150 135 L114 200', 'M150 135 L186 200']), BOX_LEFT),
    piece('cp-kou', '口 (mouth)', strokes('M118 112 L182 112 L182 188 L118 188 Z'), BOX_LEFT),
    piece('cp-nu', '女 (woman)', strokes(['M122 108 L178 176', 'M182 108 L120 182', 'M108 168 L192 168']), BOX_LEFT),
    piece('cp-ri', '日 (sun)', strokes(['M122 100 L178 100 L178 200 L122 200 Z', 'M122 150 L178 150']), BOX_LEFT),
    piece('cp-si', '纟 (silk)', strokes(['M135 105 Q112 122 135 138', 'M135 142 Q112 159 135 175', 'M112 198 L170 198']), BOX_LEFT),
    piece('cp-yan', '讠 (speech)', strokes(['M138 98 L140 108', 'M122 128 L152 142 L120 164']), BOX_LEFT),
    piece('cp-xin', '忄 (heart)', strokes(['M150 98 L150 206', 'M124 120 L128 140', 'M176 120 L172 140']), BOX_LEFT),
    piece('cp-jin', '钅 (metal)', strokes(['M150 95 L120 132', 'M150 95 L180 132', 'M124 150 L176 150', 'M150 150 L150 206', 'M128 180 L172 180']), BOX_LEFT),
    piece('cp-huo', '火 (fire)', strokes(['M150 108 L150 192', 'M120 140 L142 118', 'M180 140 L158 118', 'M126 184 L108 206', 'M174 184 L192 206']), BOX_LEFT),
];

const TOP: PalettePiece[] = [
    piece('cp-cao', '艹 (grass)', strokes(['M108 120 L192 120', 'M134 100 L134 150', 'M166 100 L166 150']), BOX_TOP),
    piece('cp-mian', '宀 (roof)', strokes(['M150 92 L150 104', 'M104 142 Q150 104 196 142']), BOX_TOP),
    piece('cp-zhu', '⺮ (bamboo)', strokes(['M112 108 L112 150', 'M100 116 L124 116', 'M160 108 L160 150', 'M148 116 L172 116']), BOX_TOP),
];

const BOTTOM: PalettePiece[] = [
    piece('cp-huo4', '灬 (fire dots)', strokes(['M110 178 L104 202', 'M140 178 L137 202', 'M166 178 L169 202', 'M196 178 L202 202']), BOX_BOTTOM),
    piece('cp-xin-b', '心 (heart)', strokes(['M108 168 Q150 222 192 168', 'M124 148 L128 166', 'M150 142 L150 160', 'M178 148 L174 166']), BOX_BOTTOM),
];

const ENCLOSE: PalettePiece[] = [
    piece('cp-chuo', '辶 (walk)', strokes(['M108 116 L124 128', 'M106 148 Q120 176 106 196 L200 202']), BOX_ENCLOSE),
    piece('cp-wei', '囗 (enclosure)', strokes('M100 100 L200 100 L200 200 L100 200 Z'), BOX_ENCLOSE),
    piece('cp-jiong', '冂 (down box)', strokes(['M108 108 L108 202', 'M108 108 L192 108', 'M192 108 L192 202']), BOX_ENCLOSE),
    piece('cp-guang', '广 (cliff)', strokes(['M118 98 L118 106', 'M106 122 L194 122', 'M106 122 L106 206']), BOX_ENCLOSE),
];

/** The built-in categories (not editable; the user's own lane is added separately). */
export const BUILTIN_PALETTE: PaletteCategory[] = [
    { id: 'lines', label: 'Lines', pieces: LINES },
    { id: 'circles', label: 'Circles', pieces: CIRCLES },
    { id: 'triangles', label: 'Triangles', pieces: TRIANGLES },
    { id: 'squares', label: 'Squares', pieces: SQUARES },
    { id: 'forks', label: 'Forks', pieces: FORKS },
    { id: 'hats', label: 'Hats', pieces: HATS },
    { id: 'crosses', label: 'Crosses', pieces: CROSSES },
    { id: 'chevrons', label: 'Chevrons', pieces: CHEVRONS },
    { id: 'swirls', label: 'Swirls', pieces: SWIRLS },
    { id: 'curls', label: 'Curls', pieces: CURLS },
    { id: 'drops', label: 'Drops', pieces: DROPS },
    { id: 'serifs', label: 'Serifs', pieces: SERIFS },
    { id: 'components', label: 'Components', pieces: [...LEFT, ...TOP, ...BOTTOM, ...ENCLOSE] },
];
