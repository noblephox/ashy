/**
 * The kit's speeds (ms) and its curve, for code that cannot read the custom
 * properties: timers that wait for an exit, charts, `element.animate`. The
 * same numbers as `--transition-duration-*` and `--ease-out` in app/kit.css
 * (tests/motion-tokens.test.ts).
 */
export const DURATION = {
  /** A popup, a tab's label, what leaves. */
  quick: 100,
  /** Hover, fields, dialogs, bars, a loading page. */
  base: 150,
  /** What folds, the sidebar, toasts, a page replacing its loading page. */
  fold: 200,
  /** Drawers and sheets, with their shade. */
  drawer: 250,
  /** A bar moving to a new value. */
  value: 300,
  /** A chart drawing itself. */
  chart: 400,
} as const

export const EASE_OUT = "cubic-bezier(0.22, 1, 0.36, 1)"
