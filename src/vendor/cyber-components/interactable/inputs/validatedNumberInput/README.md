# validatedNumberInput

`ValidatedNumberInput` + the pure `parseNumberInput` (todo 2743). A text field in number clothing: no spinner, no wheel
changes, no "e". The caller keeps the value as a STRING and commits with `parseNumberInput(value, { min, max, integer })`,
the same check the inline message uses. The message line is permanent by default (no layout shift); `reserveLine={false}`
floats it under the input. Wording via `translationMap` (`empty`, `range`, `notANumber`).

etymolog carries a copy under `apps/etymolog/src/vendor/cyber-components/interactable/inputs/validatedNumberInput`
(standalone app, cannot import the monorepo): change both together.
