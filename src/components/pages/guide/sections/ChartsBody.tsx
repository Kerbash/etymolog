/**
 * Reference bodies for the "Charts & keyboard" group: the IPA & syllabary
 * charts, and custom charts + punctuation.
 */

import GuideFigure from '../GuideFigure';
import styles from '../GuidePage.module.scss';

import ipaChart from '../../../../assets/guide/ref-ipa-chart.jpg';
import punctuation from '../../../../assets/guide/ref-punctuation.jpg';

export default function ChartsBody({ slug }: { slug: string }) {
    switch (slug) {
        case 'charts':
            return (
                <>
                    <p>
                        The charts lay your letters out on a grid of sounds so you can see what your
                        script covers and fill the gaps. Find them under <em>Script Maker → View
                        chart</em>.
                    </p>
                    <h3 className={styles.subhead}>Sounds &amp; letters</h3>
                    <p>
                        The <em>Sounds &amp; letters</em> page lays the sounds out so you can see what
                        each one is and give it a letter. It opens on three tabs:
                    </p>
                    <ul className={styles.bullets}>
                        <li>
                            <strong>Your letters</strong> — the sounds you have already drawn a letter
                            for. When you have none yet, it shows the <strong>ten common starter
                            sounds</strong> (p t k m n s l a i u) to begin with, and ticks each one off
                            as you give it a letter.
                        </li>
                        <li>
                            <strong>English sounds</strong> — the sounds an English speaker already
                            knows, each with an everyday example word under it.
                        </li>
                        <li>
                            <strong>Everything</strong> — the full consonant and vowel chart, plus the
                            rarer sounds, with plain-word labels first and the technical terms small.
                        </li>
                    </ul>
                    <p>
                        <strong>Tap a sound</strong> to see what it is — a plain title like
                        <em> &ldquo;sh&rdquo; as in ship</em>, a short explanation, and the letter you
                        have for it (if any). Nothing navigates away until you press
                        <strong> Draw a letter for this sound</strong> (for a sound with no letter yet)
                        or <strong> Edit letter</strong> (for one you have already drawn).
                    </p>
                    <p>
                        Pick a <strong>flavour</strong> from the header to shade the chart to a chosen
                        style of language (shared with the word generator). A key appears above the
                        chart: <strong>★ Core</strong> (the sounds it is built from),
                        <strong> ◇ Extra</strong> (optional colour) and <strong>✕ Avoid</strong>
                        (sounds that break the illusion — nothing stops you). Turn on
                        <strong> Only this flavour&apos;s sounds</strong> to hide everything the flavour
                        does not mention.
                    </p>
                    <GuideFigure
                        src={ipaChart}
                        alt="A grid of IPA consonants, with some cells tinted."
                        caption="Screenshot shows the previous IPA chart layout, pending a re-shoot of the new Sounds & letters page."
                    />
                    <h3 className={styles.subhead}>Syllabary chart</h3>
                    <p>
                        The <em>Syllabary chart</em> is the same idea for a CV syllabary: a grid of
                        consonant rows by vowel columns, one cell per syllable. Click a cell to create
                        or edit the sign for that syllable. It pans and zooms, since a full syllabary
                        grid is large.
                    </p>
                </>
            );
        case 'custom-charts':
            return (
                <>
                    <h3 className={styles.subhead}>Custom charts</h3>
                    <p>
                        Not every script fits the IPA or CV grid. <em>Custom charts</em> (Script Maker →
                        View chart → Custom charts) let you define your own chart layout — your own
                        rows and columns — and assign graphemes to its cells, so you can lay a script
                        out however it makes sense to you. Create a chart, name its axes, and fill the
                        cells the same click-to-edit way as the built-in charts.
                    </p>
                    <p>
                        Basic custom charts — a simple list of sounds, with no axes — also show up in
                        the <strong>IPA picker</strong>&apos;s <em>Mine</em> tab when you type a
                        pronunciation, and you can edit which sounds they hold right there (press
                        {' '}<em>Edit</em> on the chart, then tap sounds to add or remove them). It is
                        the quickest way to keep a handful of sounds you reach for often.
                    </p>
                    <h3 className={styles.subhead}>Punctuation</h3>
                    <p>
                        The <em>Punctuation</em> page decides how the in-between bits of writing are
                        drawn: sentence marks and the separators between words and lines.
                    </p>
                    <GuideFigure
                        src={punctuation}
                        alt="The punctuation page listing marks and word/sentence separators, each set to a grapheme, a virtual glyph, or nothing."
                        caption="For each mark or separator, choose its own sign, a placeholder, or nothing at all."
                    />
                    <ul className={styles.bullets}>
                        <li>
                            <strong>Its own grapheme</strong> — draw or pick a sign for that mark (a
                            full stop, a word divider).
                        </li>
                        <li>
                            <strong>A virtual glyph</strong> — a dashed placeholder box, so you can see
                            where the mark goes before you design it.
                        </li>
                        <li>
                            <strong>Nothing</strong> — the mark leaves no sign (for example a script
                            that runs words together with no space).
                        </li>
                    </ul>
                    <p>
                        Changes here save immediately, and the word-separator choice ties into how
                        blocks split words (see the Blocks pages).
                    </p>
                </>
            );
        default:
            return null;
    }
}
