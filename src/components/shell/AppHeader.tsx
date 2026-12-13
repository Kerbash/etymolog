import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import classNames from 'classnames';
import { flex } from '@vendor/utils-styles';

import BasicHeader from '@vendor/cyber-components/layout/basic/header/header';
import IconButton from '@vendor/cyber-components/interactable/buttons/iconButton/iconButton';
import HoverToolTip from '@vendor/cyber-components/interactable/information/hoverToolTip/hoverToolTip';
import DarkmodeSwitch from '@vendor/cyber-components/interactable/settings/darkmodeSwitch';

import { useEtymolog } from '../../db';
import { useConfirm, useNotify } from '../shared';
import { ExportButton, ImportButton } from '../exportImport/ExportImportButtons';
import ConlangNameModal from '../pages/new-conlang/ConlangNameModal';
import { useUnsavedChanges } from './unsavedChanges';
import { ROUTES } from '../../url_mapping';
import styles from './AppHeader.module.scss';

/** How long the guide tooltip stays open on its own after the app starts. */
export const GUIDE_HINT_MS = 10_000;

/** Set once the start-up hint has been shown; reset only by a page reload. */
let guideHintShown = false;

/** Test-only: forget that the hint was shown, as a page reload would. */
export function resetGuideHintForTests(): void {
    guideHintShown = false;
}

/**
 * AppHeader — the app's one `<header>` landmark and the home of every action
 * that operates on the CONLANG rather than on a page: rename, export, import,
 * theme, and "start over".
 *
 * It replaces a hand-rolled `<div>` row that had no landmark, no accessible
 * names on its icon buttons, and no theme control at all (the `[data-theme]`
 * block existed in `index.css` with nothing able to set it).
 *
 * The conlang name is the document's ONLY `<h1>`; every page title below is an
 * `<h2>` (see `PageHeader.as`). That is the outline a screen-reader user
 * navigates by: "Kavi" → "Lexicon" → the page's own sections.
 */
export default function AppHeader() {
    const { api, settings } = useEtymolog();
    const navigate = useNavigate();
    const location = useLocation();
    const confirm = useConfirm();
    const notify = useNotify();
    const { confirmDiscard } = useUnsavedChanges();
    const [isRenameOpen, setIsRenameOpen] = useState(false);

    // The guide tooltip shows itself once per page load and hides after
    // GUIDE_HINT_MS. Once, because /guide lives OUTSIDE the shell: coming back
    // from it remounts this header, and the hint must not pop up every time.
    const [guideTipOpen, setGuideTipOpen] = useState(() => !guideHintShown);
    useEffect(() => {
        guideHintShown = true;
        const timer = window.setTimeout(() => setGuideTipOpen(false), GUIDE_HINT_MS);
        return () => window.clearTimeout(timer);
    }, []);

    const handleRename = (name: string) => {
        api.settings.update({ conlangName: name });
    };

    // Renaming re-renders every page that shows the conlang name, and the modal
    // takes focus off whatever is being edited — so it asks first, through the
    // same registry the tab strip uses.
    const openRename = async () => {
        if (!(await confirmDiscard())) return;
        setIsRenameOpen(true);
    };

    // The single most destructive action in the app. It used to be a hand-rolled
    // modal whose "Delete and Start New" button was `buttonStyles.primary` — the
    // SAME visual weight as every Save button in the app. It is a danger-toned
    // confirmation now, and it names the conlang it is about to erase.
    const handleWipe = async () => {
        // Ask about unsaved edits BEFORE the wipe question: once the database is
        // reset there is nothing left to save, so a guard afterwards would be a
        // prompt about data that no longer exists.
        if (!(await confirmDiscard())) return;

        const confirmed = await confirm({
            title: `Delete "${settings.conlangName}" and start a new conlang?`,
            message:
                `This permanently deletes every glyph, grapheme, lexicon entry and setting ` +
                `for "${settings.conlangName}". It cannot be undone — export first if you ` +
                `want a copy.`,
            confirmLabel: 'Delete and start new',
            tone: 'danger',
        });
        if (!confirmed) return;

        const reset = api.database.reset();
        if (!reset.success) {
            notify.error(reset.error?.message ?? 'The conlang could not be deleted.');
            return;
        }
        api.settings.reset();
        navigate(ROUTES.new);
    };

    return (
        <BasicHeader className={styles.header}>
            <div className={styles.inner}>
                <div className={classNames(styles.titleGroup, flex.flexRow, flex.alignItemsCenter, flex.flexGapS)}>
                    <h1 className={styles.title}>{settings.conlangName}</h1>
                    <IconButton
                        iconName="pencil"
                        iconSize="0.8em"
                        aria-label="Rename conlang"
                        title="Rename conlang"
                        onClick={() => void openRename()}
                    />
                </div>

                <div className={classNames(styles.actions, flex.flexRow, flex.alignItemsCenter, flex.flexGapS)}>
                    {/* Open on its own when the app starts so a new user can see
                        where the guide lives, then it goes back to being a normal
                        hover tooltip after GUIDE_HINT_MS. */}
                    <HoverToolTip
                        content={
                            <span>
                                <strong>Guide</strong> — how to build an alphabet, abugida or logogram
                            </span>
                        }
                        isOpen={guideTipOpen}
                        onOpenChange={setGuideTipOpen}
                    >
                        <IconButton
                            iconName="book"
                            aria-label="Open the guide"
                            onClick={() => {
                                setGuideTipOpen(false);
                                navigate(ROUTES.guide, { state: { from: `${location.pathname}${location.search}` } });
                            }}
                        />
                    </HoverToolTip>
                    <ExportButton />
                    <ImportButton />
                    <IconButton
                        iconName="plus-circle"
                        onClick={() => void handleWipe()}
                        aria-label="Delete this conlang and start a new one"
                        title="New conlang"
                        className={styles.newConlang}
                    >
                        <span className={styles.newConlangLabel}>New conlang</span>
                    </IconButton>
                    {/* `contentPin="bottom-end"` keeps the panel inside the
                        viewport: the switch is the last control on the right, so
                        the default alignment would open it off-screen. The
                        wording next to the icon is hidden under 480px through
                        the component's documented `[data-toggle-label]` hook. */}
                    <DarkmodeSwitch
                        themeType="basic"
                        contentPin="bottom-end"
                        className={styles.darkmode}
                        ariaLabel="Theme"
                    />
                </div>
            </div>

            <ConlangNameModal
                isOpen={isRenameOpen}
                setIsOpen={setIsRenameOpen}
                initialName={settings.conlangName}
                onSubmit={handleRename}
            />
        </BasicHeader>
    );
}
