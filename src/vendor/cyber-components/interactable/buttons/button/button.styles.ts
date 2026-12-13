import styles from "./button.module.scss";
import variants from "./button.variants.module.scss";

/**
 * Every class the two button SCSS modules actually define.
 *
 * WHY THIS UNION EXISTS — the failure it prevents:
 *
 * `global.d.ts` types `*.module.scss` as `{ readonly [key: string]: string }`,
 * so ANY property access type-checks. `buttonStyles.outline` compiled and
 * shipped while evaluating to `undefined`; `classNames` silently dropped it
 * and every call site rendered with no padding, no radius and no border —
 * with local `border-color` overrides painting a border that did not exist.
 * The same rot produced references to classes that never existed
 * (`buttonStyles.inverse`, `buttonStyles.primaryBtn`).
 *
 * Annotating the export with a closed key set turns every one of those into a
 * compile error at the call site instead of an invisible styling loss. It is
 * the narrow, zero-tooling version of typed SCSS-module codegen: it covers
 * only this module, but this module is the most-referenced style object in
 * the codebase.
 *
 * KEEP IN SYNC: adding a class to either SCSS file means adding it here, or
 * consumers cannot reference it. That coupling is the point — a variant that
 * exists in CSS but not in this union is unreachable, and a name in this
 * union with no CSS behind it is a lie the compiler would then help spread.
 * Keep the two sets matching exactly.
 */
export type ButtonStyleKey =
    // button.module.scss
    | 'button'
    | 'disabled'
    // button.variants.module.scss
    | 'primary'
    | 'secondary'
    | 'custom'
    | 'outline'
    | 'danger';

/**
 * Class-name lookup for the Button family.
 *
 * Canonical usage is `className={buttonStyles.primary}` — the `buttonType`
 * prop was removed deliberately (see `button.tsx`) so variants stay explicit
 * and decoupled from component props. NOTE that `IconButton` has no
 * `buttonStyles` PROP; `<IconButton buttonStyles={...}>` sends it nowhere.
 *
 * The `Record` annotation is what closes the key set. The assertion is
 * required because the CSS-module imports carry an index signature, so
 * TypeScript cannot prove the concrete keys are present — the companion test
 * proves it against the real SCSS instead.
 */
export const buttonStyles = { ...styles, ...variants } as Readonly<
    Record<ButtonStyleKey, string>
>;
