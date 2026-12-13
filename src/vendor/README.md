# `src/vendor` — the libraries Etymolog builds on

Etymolog is built on a UI kit, a form engine and a few helper modules that were
written as shared libraries. They are **copied into this repository**, so the
project builds on its own with nothing but a normal `npm install` /
`pnpm install`: nothing is fetched from a private registry and nothing is
linked from outside the repo.

Only the modules the app actually runs were copied. Anything the app never
imports, directly or through a re-export it uses, is not here.

Import them with the `@vendor` alias (set in `vite.config.ts`, `vitest.config.ts`
and `tsconfig.app.json`):

```ts
import Button from '@vendor/cyber-components/interactable/buttons/button';
import { SmartForm, useSmartForm } from '@vendor/smart-form/smartForm';
import { flex, sizing } from '@vendor/utils-styles';
```

## What is here

| Directory | What it is | Files |
|---|---|---|
| `cyber-components/` | React UI components and their SCSS modules: `Button`, `Modal`, `ConfirmationOverlay`, `NotificationBanner`, `DataGallery`, `TreeExplorer`, `DropDownSmall`, `TabContainer`, the IPA picker, the Paper.js glyph editor, the DAG flow chart, the custom keyboard, … | 188 |
| `smart-form/` | The form engine behind every form in the app (`SmartForm` / `useSmartForm`: registration, validation, submit pipeline, navigation, plugins) plus the three text/glyph inputs the app uses | 58 |
| `utils-func/` | Small helpers: SVG/PNG export, localisation helpers, `fetchWithDeadline`, build-stamp formatting, theme and CSS helpers | 13 |
| `utils-styles/` | SCSS utility classes (`flex`, `sizing`, `display`, `graphic`) exposed as CSS modules | 5 |
| `style-switcher/` | A tiny context that hands a style preset to a subtree; used by `smart-form` | 3 |

The directory layout inside each folder is unchanged from where the code came
from, so the relative imports between files still work.

## What was changed

- **No file-upload / hosted-storage code.** The form engine's upload pipeline
  was removed rather than copied; Etymolog stores everything locally in SQLite
  (sql.js). The lock modal that appears while a form submits now shows two
  steps ("Verifying", "Submitting form") instead of a five-step upload
  sequence.
- **Unused modules were removed.** Optional features the app never runs (guided
  form-completion UI, form sections, draft persistence, example plugins, the
  tree-shaped flow chart, unused utility and style modules) are not included.
- **Import specifiers** use `@vendor/<library>/…` instead of package names.
- **Comments** were rewritten to be self-contained; references to documents and
  tests that are not in this repository were removed. Behaviour is unchanged
  apart from the lock-modal steps above.

## Working in this directory

- **It is not linted.** `eslint.config.js` ignores `src/vendor`; the code was
  written against different lint rules than the app's.
- **The token ratchet does not scan it.** `src/styles/__tests__/tokens.test.ts`
  keeps the *app* free of colour literals and `var()` fallbacks. The libraries
  deliberately expose optional tuning properties with fallbacks
  (`var(--gallery-gap, 1rem)`), so they are exempt.
- **It is type-checked and exercised by the app's tests** like any other source.
- **Nothing in here may import from the app** (`@src/…`). The dependency arrow
  points one way: app → vendor.
- **Fix bugs here, directly.** This is the project's own copy; there is no
  upstream to sync with.
- **Theme tokens.** The components paint with the semantic CSS variables defined
  in `src/index.css` (`--bg-primary`, `--surface-base`, `--status-*`,
  `--radius-*`, `--shadow-*`, …). A new component added here should use those
  rather than literal colours.

## Third-party dependencies

Everything the vendored code needs from npm is declared in the root
`package.json`: `@dnd-kit/*`, `@floating-ui/react`, `@headlessui/react`, `motion`,
`paper`, `react-zoom-pan-pinch`, `bootstrap-icons` and `classnames`. SCSS is
compiled by `sass`.

## License

The repository's license (see `LICENSE` at the repository root) applies to
everything in this directory.
