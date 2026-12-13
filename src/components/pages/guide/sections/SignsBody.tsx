/**
 * Reference bodies for the "Designing signs" group: drawing glyphs, importing &
 * organizing them, building graphemes, pronunciation & auto-spelling, and
 * alternate forms / variant groups. One component, switching on the slug.
 */

import GuideFigure from '../GuideFigure';
import styles from '../GuidePage.module.scss';

import drawingCanvas from '../../../../assets/guide/ref-drawing-canvas.jpg';
import imageImport from '../../../../assets/guide/ref-image-import.jpg';
import folders from '../../../../assets/guide/ref-folders.jpg';
import graphemeForm from '../../../../assets/guide/alphabet-2-grapheme-form.jpg';

export default function SignsBody({ slug }: { slug: string }) {
    switch (slug) {
        case 'drawing-glyphs':
            return (
                <>
                    <p>
                        A <strong>glyph</strong> is one drawn mark — the smallest unit in Etymolog. It
                        has no sound on its own; you combine glyphs into graphemes (letters) later.
                        Draw them in <em>Script Maker → Glyphs → New glyph</em>.
                    </p>
                    {/* NOTE: ref-drawing-canvas.jpg still shows the old drawer;
                        re-shoot it for the new Paper.js editor (tool rail at the
                        left, zoom bar at the top). */}
                    <GuideFigure
                        src={drawingCanvas}
                        alt="The glyph drawing canvas with a select / pencil / line / shape tool rail, an options row, a zoom bar, guide bands and a guide square."
                        caption="The drawing canvas: the tool rail is on the left, options and zoom / undo / redo / clear along the top."
                    />
                    <p className={styles.pipeline}>
                        <strong>The tools</strong> are on the left. <em>Select</em> (<em>V</em>) picks
                        marks (drag a box to select several), then move, resize, rotate, nudge with the
                        arrow keys, or remove with <em>Delete</em>. <em>Edit nodes</em> (<em>A</em>)
                        tweaks a mark&apos;s points and curve handles — drag a point, drag a handle,
                        click the line to add a point, or double-click a point to switch it between a
                        sharp corner and a smooth curve. <em>Pencil</em> (<em>P</em>) draws freehand;
                        {' '}<em>Pen</em> (<em>B</em>) places points for precise curves (click for a
                        corner, drag for a curve, click the first point to close). <em>Line</em>{' '}
                        (<em>L</em>) draws straight lines; <em>Rectangle</em> (<em>R</em>),{' '}
                        <em>Ellipse</em> (<em>O</em>) and <em>Polygon</em> (<em>N</em>) drag out a shape.
                        {' '}<em>Eraser</em> (<em>E</em>) rubs out just the part you drag over, or whole
                        strokes at once.
                        The options row sets stroke <em>Width</em>, whether shapes are <em>filled</em>,
                        the polygon&apos;s side count, the eraser&apos;s <em>Brush</em> size, and — when
                        something is selected — <em>outline stroke</em>, the shape-combine buttons,
                        flip, rotate, order and duplicate. Along the top are <em>zoom</em> (also <em>Ctrl</em>
                        {' '}+ mouse wheel, a pinch, or <em>+ / −</em>), <em>Fit</em> (frames the whole
                        drawing; also <em>0</em>), a <em>Full screen</em> button (also <em>F</em>;{' '}
                        <em>Esc</em> leaves it) that gives you the whole window to draw in, and{' '}
                        <em>Undo</em> / <em>Redo</em> / <em>Clear</em>. <em>Pan</em> by dragging with the
                        middle mouse button, two fingers, or the space bar held down.
                    </p>
                    <ul className={styles.bullets}>
                        <li>
                            <strong>Straight lines made easy.</strong> Hold <em>Shift</em> while drawing a
                            line, a pen curve, or rotating to lock the angle to 15° steps; hold{' '}
                            <em>Shift</em> with the rectangle or ellipse for a perfect square or circle,
                            and <em>Alt</em> to draw them out from the centre.
                        </li>
                        <li>
                            <strong>Rub out just a piece, or whole strokes.</strong> In its{' '}
                            <em>Partial</em> mode the <em>Eraser</em> (<em>E</em>) removes only what you
                            drag the brush over — rub one side of a circle and you are left with an open
                            arc, not an empty canvas. Switch the <em>Mode</em> in the options row to{' '}
                            <em>Stroke</em> and every mark the brush touches disappears as you drag — the
                            quick way to clear whole lines (holding <em>Alt</em> does the same for one
                            stroke of the eraser). Set the <em>Brush</em> size in the same row; the dashed
                            ring shows how big it is.
                        </li>
                        <li>
                            <strong>Ready-made parts.</strong> The <em>Parts</em> palette below the canvas
                            has categories of pre-drawn pieces — lines, circles and arcs (including the
                            open semicircle), triangles, hooks, dots, serifs, and simplified{' '}
                            <em>components</em> (radical-like parts such as the left-hand 月). Click a tile
                            to drop the piece in, or drag it onto the canvas; it arrives selected so you
                            can move, resize or node-edit it. Build your own once and reuse it: select
                            some marks, press <em>Save as piece</em>, name it, and it joins{' '}
                            <em>My pieces</em> — available in every glyph (rename or delete it there).
                        </li>
                        <li>
                            <strong>Combine shapes.</strong> Select two or more marks and use{' '}
                            <em>Union</em>, <em>Subtract</em>, <em>Intersect</em> or <em>Exclude</em> to
                            fuse them into one filled shape. <em>Outline stroke</em> turns a drawn line
                            into a filled shape of the same thickness — useful when exporting to a font.
                        </li>
                        <li>
                            <strong>Copy parts between glyphs.</strong> Select a mark and <em>copy</em>
                            {' '}(<em>Ctrl+C</em>), then open another glyph and <em>paste</em>{' '}
                            (<em>Ctrl+V</em>) — handy for reusing a radical or an accent.{' '}
                            <em>Ctrl+D</em> duplicates in place.
                        </li>
                        <li>
                            <strong>Snapping</strong> pulls your points onto the grid, the guide lines and
                            the ends of marks you have already drawn, so pieces meet cleanly. Turn
                            {' '}<em>Grid</em>, <em>Guides</em> and <em>Points</em> on or off in the
                            options row; hold <em>Ctrl</em> to switch snapping off for one stroke.
                        </li>
                        <li>
                            <strong>The guide square</strong> is the box in the middle. It is the space
                            your glyph <em>reserves</em> in a word — draw the body of the sign inside
                            it. The margin around it (shaded) is shared space a tail or accent may reach
                            into; a neighbouring letter can overlap there.
                        </li>
                        <li>
                            <strong>Guide lines</strong> — the faint <em>Top</em>, <em>Middle</em> and
                            {' '}<em>Baseline</em> marks help you keep a set of glyphs the same height
                            and sitting on the same line.
                        </li>
                        <li>
                            <strong>Zoom in to work on detail.</strong> The canvas is large and you can
                            magnify it to place fine strokes precisely.
                        </li>
                        <li>
                            <strong>One colour only.</strong> Glyphs are drawn in a single ink that
                            follows the theme (so they stay visible in light and dark mode); there is
                            no colour picker by design.
                        </li>
                        <li>
                            <strong>Touch-friendly.</strong> The canvas works with a mouse, a finger or
                            a stylus.
                        </li>
                    </ul>
                </>
            );
        case 'importing-signs':
            return (
                <>
                    <p>
                        You don&apos;t have to draw everything by hand — you can bring a sign in from
                        an image, and keep a growing script tidy with folders.
                    </p>
                    <h3 className={styles.subhead}>Import from an image</h3>
                    <p>
                        On the glyph editor, use <em>Import image…</em> (or drop a file). PNG, JPEG,
                        WebP, GIF and SVG are accepted.
                    </p>
                    <GuideFigure
                        src={imageImport}
                        alt="The image import control: an Import image button, a drop zone, and a Keep original colors toggle."
                        caption="Import a sign from a picture. By default it becomes theme-following line art."
                    />
                    <ul className={styles.bullets}>
                        <li>
                            By default the image is traced into <strong>line art</strong> in the one
                            theme ink, so it adapts to light and dark mode like a drawn glyph.
                        </li>
                        <li>
                            Turn on <strong>Keep original colours</strong> to embed the picture as-is —
                            useful for a logo or emblem, but it will not adapt to dark mode.
                        </li>
                    </ul>
                    <h3 className={styles.subhead}>Folders</h3>
                    <p>
                        Glyphs, graphemes and lexicon words all share the same folder system. Use
                        {' '}<em>New folder</em>, drag items in, or <em>move to folder</em> from an
                        item&apos;s menu. Search looks across every folder.
                    </p>
                    <GuideFigure
                        src={folders}
                        alt="A gallery with an All folders bar, a New folder button, a search box and a grid of signs."
                        caption="Every gallery has folders, a breadcrumb and a search box. Search escapes folders and looks everywhere."
                    />
                </>
            );
        case 'graphemes':
            return (
                <>
                    <p>
                        A <strong>grapheme</strong> is a letter of your script: one or more glyphs,
                        plus the sound(s) it spells. This is the unit words are actually written with.
                        Create one in <em>Script Maker → Graphemes → New grapheme</em>.
                    </p>
                    <GuideFigure
                        src={graphemeForm}
                        alt="The grapheme form: Glyphs (default form), Other forms, Details (name, category, notes) and Pronunciation."
                        caption="The grapheme form. The default form is the glyph list; details name and categorize it; pronunciation gives it sound."
                    />
                    <ul className={styles.bullets}>
                        <li>
                            <strong>Glyphs (default form)</strong> — press <em>Add new glyph</em> to
                            draw one, or <em>Select existing glyph</em> to reuse one. Add several and
                            reorder them to build a letter out of parts (a base plus an accent, say);
                            they are drawn as a row.
                        </li>
                        <li>
                            <strong>Details</strong> — a <em>name</em> (required), an optional
                            {' '}<em>category</em> to group letters (Vowels, Consonants, Numbers…), and
                            free <em>notes</em>.
                        </li>
                        <li>
                            <strong>Pronunciation</strong> gives the letter its sound — covered on the
                            next page.
                        </li>
                    </ul>
                    <p>
                        Editing a grapheme later updates every word that uses it, everywhere it is
                        drawn.
                    </p>
                </>
            );
        case 'pronunciation':
            return (
                <>
                    <p>
                        A grapheme&apos;s <strong>Pronunciation</strong> rows are what let Etymolog
                        spell words for you. Each row is a sound this letter can write.
                    </p>
                    <p>
                        Tapping a pronunciation field opens the <strong>IPA picker</strong>, so you
                        pick sounds from a chart instead of typing symbols. It opens on
                        {' '}<em>Mine</em> first — your conlang&apos;s own sounds, the ones you used
                        recently, and any small charts you&apos;ve made (press <em>New chart</em>, then
                        tap sounds to add them). <em>Consonants</em> and <em>Vowels</em> are the full
                        charts; <em>ABC</em> has the plain alphabet, small letters and capitals, for
                        spellings; <em>Marks</em> holds diacritics, stress and tone (and
                        {' '}<em>Join last two</em> ties two sounds into one, like an affricate). The
                        search understands spellings like &quot;sh&quot; and X-SAMPA, and pressing
                        {' '}<em>Enter</em> inserts the top result.
                    </p>
                    <GuideFigure
                        src={graphemeForm}
                        alt="The grapheme form, highlighting the Pronunciation section with a row and a Use in auto-spelling toggle."
                        caption="Pronunciation rows sit at the bottom of the grapheme form."
                    />
                    <ul className={styles.bullets}>
                        <li>
                            <strong>Use in auto-spelling</strong> — leave this on for a normal letter.
                            When you type a word&apos;s pronunciation, Etymolog matches these sounds and
                            writes the letter automatically. Turn it off for a sound the letter
                            <em> can</em> represent but that you don&apos;t want auto-spelling to pick.
                        </li>
                        <li>
                            <strong>Add a row</strong> (the <em>+</em>) when one letter spells more than
                            one sound.
                        </li>
                        <li>
                            <strong>No sound / marks</strong> — tick <em>No sound</em> for a sign that
                            isn&apos;t pronounced, such as a diacritic or a block <em>mark</em>. Such a
                            sign never appears in auto-spelling; you place it deliberately.
                        </li>
                        <li>
                            <strong>Logogram</strong> is a category for a sign that stands for a whole
                            word rather than a sound — see the Logogram walk-through, or the Spelling
                            page under Words.
                        </li>
                    </ul>
                </>
            );
        case 'variant-forms':
            return (
                <>
                    <p>
                        One letter can have several shapes. The <strong>default form</strong> is the
                        glyph list at the top of the grapheme form; <strong>Other forms</strong> are
                        alternates — a narrow shape for the side of a block, an initial vs. final form,
                        a stylistic swash.
                    </p>
                    <GuideFigure
                        src={graphemeForm}
                        alt="The grapheme form showing the Other forms section with Add a form and Manage groups buttons."
                        caption="Other forms live just under the default form. Each alternate has a name and a variant group."
                    />
                    <ul className={styles.bullets}>
                        <li>
                            <strong>Add a form</strong> to draw an alternate shape for the same letter —
                            it keeps the same sound, so nothing about spelling changes.
                        </li>
                        <li>
                            <strong>Variant groups</strong> name the <em>kinds</em> of alternate (for
                            example &ldquo;Tall&rdquo; and &ldquo;Flat&rdquo;). Manage them with
                            {' '}<em>Manage groups…</em>, then tag each alternate form with a group.
                        </li>
                        <li>
                            <strong>How blocks use them:</strong> a block template slot can ask for a
                            particular group, and every letter drawn in that slot uses its form from
                            that group (or its default when it has none). That is how one block shape
                            can pull the &ldquo;Tall&rdquo; form of whatever consonant lands in it.
                        </li>
                        <li>
                            <strong>Make default</strong> swaps an alternate into the default slot if
                            you change your mind about the main shape.
                        </li>
                    </ul>
                </>
            );
        default:
            return null;
    }
}
