# ipaInput — the etymolog pronunciation field

The pronunciation text input used by every IPA-typing surface in etymolog (the
lexicon form's "Pronunciation" field and each row of the
`PronunciationTableInput`). It replaces the old 167-key `CustomKeyboard` with the
new [`IpaPicker`](../../../../vendor/cyber-components/interactable/ipaPicker)
(cyber-components) — "Mine" (the conlang's own sounds + custom charts) first,
search by lay spellings, a 2-D consonant/vowel chart, and a description strip.

## What's here

| File | Role |
|------|------|
| `IpaTextInput.tsx` | The field. A thin wrapper over smart-form's `LabelShiftTextCustomKeyboardInput` that sets `keyboardPlacement="auto"` (desktop popover / mobile sheet, smart-form decides) and `popoverMaxWidth={900}` (wide enough for the full 11-column consonant chart without sideways scrolling), and renders the `IpaPicker` through the `renderKeyboard` API with `storageKeyPrefix="etymolog:ipaPicker"`. Forwards **every** prop the call sites pass (the `registerField` spread, `displayName`, `className`, validation…); `characters` is intentionally omitted (the picker carries its own data). |
| `useIpaPickerData.ts` | Bridges the Etymolog store to the picker: the conlang `inventory`, the viewer's `charts`, and `onCreateChart` / `onChartChange` / `onManageCharts`. |
| `index.ts` | Barrel (`default` = `IpaTextInput`). |

## How the data is derived

- **Inventory** — the keys of `api.grapheme.getPhonemeMap()`, ordered by
  `IPA_SYMBOLS` chart order first (so it reads place × manner like the charts),
  then the rest by `localeCompare`. It recomputes when `data.graphemesComplete`
  changes (the store's grapheme change signal — no polling).
- **Charts** — `settings.customCharts` mapped to the picker's wire shape: a
  `basic` chart → `{ type:'basic', symbols }`, a `syllabary` chart →
  `{ type:'grid', rows: yAxis, columns: xAxis }` (cell = `rows[r] + columns[c]`).
- **Create / edit** — `onCreateChart` writes a new empty basic chart;
  `onChartChange` replaces a basic chart by id, preserving its id/name/createdAt
  and never touching a syllabary chart. Both read the **current** charts from
  `api.settings.get()` at call time (so two quick saves can't clobber each other)
  and, per the No-Silent-Failures dogma, reject with the server message on
  `success:false` (or a thrown update) so the picker shows it.
- **Manage charts** — `onManageCharts` navigates to
  `ROUTES.scriptMakerCustomCharts` with react-router's `useNavigate`. (Because of
  that hook, the field must mount inside a Router — relevant only in tests.)

## The edit path (why the row sound-hint still works)

The picker never touches the text field: it emits `IpaPickerCommand`s, which
`IpaTextInput` maps onto the `CustomKeyboardRenderApi` (`insert` / `backspace` /
`space` / `tie`). smart-form applies each edit with the native value setter and a
bubbling `input` + `change` event on the real field input — so SmartForm's
onChange chain **and** the `PronunciationTableInput`'s `<td onInput>` row-sync
(the "reads as two sounds" hint) both see it. `cmd.fromKeyboard` becomes
`keepFocus` so a key activated with Enter/Space does not steal focus back to the
field (roving-grid navigation would otherwise die after the first insert).

## Tests

`__tests__/useIpaPickerData.test.tsx` (inventory ordering + refresh, chart
mapping, create/edit success + failure contracts, navigation),
`__tests__/IpaTextInput.integration.test.tsx` (the picker opens from the field
with Mine first; inserting updates the field value and the row hint; a chart
create failure surfaces its message in the picker), and
`__tests__/IpaTextInput.props.test.tsx` (the field fixes `popoverMaxWidth={900}`
and `keyboardPlacement="auto"`, omits `characters`, and forwards the caller's
props). The `useEtymolog` mock is a stable hoisted object (a fresh one per call
has caused render loops in this repo).
