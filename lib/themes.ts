export const THEME_IDS = [
  "ash",
  "gold",
  "blue",
  "teal",
  "violet",
  "rose",
] as const

export type ThemeId = (typeof THEME_IDS)[number]

export interface ThemeMeta {
  readonly id: ThemeId
  readonly label: string
  readonly description: string
  /** OKLCH preview colors for swatches (never raw Tailwind classes). */
  readonly swatch: {
    readonly light: string
    readonly dark: string
    readonly inkLight: string
    readonly inkDark: string
  }
}

export const DEFAULT_THEME: ThemeId = "ash"
export const THEME_COOKIE = "ashy_theme"
export const THEME_STORAGE_KEY = "ashy:theme"

export const THEMES: readonly ThemeMeta[] = [
  {
    id: "ash",
    label: "Ash",
    description: "The neutral itself: its darkest step on Light, lightest on Dark.",
    swatch: {
      light: "oklch(0.244 0 0)",
      dark: "oklch(0.949 0 0)",
      inkLight: "oklch(0.991 0 0)",
      inkDark: "oklch(0.178 0 0)",
    },
  },
  {
    id: "gold",
    label: "Gold",
    description: "Radix amber: warm honey with dark ink.",
    swatch: {
      light: "oklch(0.854 0.1572 84.1)",
      dark: "oklch(0.854 0.1572 84.1)",
      inkLight: "oklch(0.352 0.0486 54.2)",
      inkDark: "oklch(0.185 0.0134 77.8)",
    },
  },
  {
    id: "blue",
    label: "Blue",
    description: "Radix blue: clear azure.",
    swatch: {
      light: "oklch(0.556 0.1622 252.2)",
      dark: "oklch(0.649 0.1930 251.8)",
      inkLight: "oklch(1 0 0)",
      inkDark: "oklch(0.194 0.0255 256.5)",
    },
  },
  {
    id: "teal",
    label: "Teal",
    description: "Radix teal, distinct from ok status green.",
    swatch: {
      light: "oklch(0.552 0.1010 178.8)",
      dark: "oklch(0.649 0.1136 182.0)",
      inkLight: "oklch(1 0 0)",
      inkDark: "oklch(0.187 0.0122 186.7)",
    },
  },
  {
    id: "violet",
    label: "Violet",
    description: "Radix violet with white ink.",
    swatch: {
      light: "oklch(0.542 0.1790 288.0)",
      dark: "oklch(0.542 0.1790 288.0)",
      inkLight: "oklch(1 0 0)",
      inkDark: "oklch(1 0 0)",
    },
  },
  {
    id: "rose",
    label: "Rose",
    description: "Radix crimson, distinct from danger red.",
    swatch: {
      light: "oklch(0.552 0.2073 4.5)",
      dark: "oklch(0.634 0.2130 1.3)",
      inkLight: "oklch(1 0 0)",
      inkDark: "oklch(0.189 0.0145 354.2)",
    },
  },
] as const

const THEME_SET = new Set<string>(THEME_IDS)

export function isThemeId(value: string | null | undefined): value is ThemeId {
  return typeof value === "string" && THEME_SET.has(value)
}

export function getThemeMeta(id: ThemeId): ThemeMeta {
  return THEMES.find((theme) => theme.id === id) ?? THEMES[0]
}

export function resolveDefaultTheme(meta: { defaultTheme?: string }): ThemeId {
  return isThemeId(meta.defaultTheme) ? meta.defaultTheme : DEFAULT_THEME
}

/*
 * Neutral scales (`data-gray` on <html>): the 12-step grey every surface,
 * border and text colour is drawn from (app/themes.css). Independent of the
 * accent; Radix's advice is plain gray for a neutral look, or the tint nearest
 * the accent's hue for a more unified one.
 */
export const GRAY_IDS = [
  "gray",
  "slate",
  "mauve",
  "sage",
  "olive",
  "sand",
] as const

export type GrayId = (typeof GRAY_IDS)[number]

export interface GrayMeta {
  readonly id: GrayId
  readonly label: string
  readonly description: string
  /** Step 9 of the scale (its solid tone, where the tint shows), per mode. */
  readonly swatch: { readonly light: string; readonly dark: string }
}

export const DEFAULT_GRAY: GrayId = "gray"
export const GRAY_COOKIE = "ashy_gray"
export const GRAY_STORAGE_KEY = "ashy:gray"

export const GRAYS: readonly GrayMeta[] = [
  {
    id: "gray",
    label: "Gray",
    description: "Pure grey, no tint.",
    swatch: { light: "oklch(0.643 0 0)", dark: "oklch(0.538 0 0)" },
  },
  {
    id: "slate",
    label: "Slate",
    description: "Cool, a faint blue.",
    swatch: {
      light: "oklch(0.645 0.0165 277.7)",
      dark: "oklch(0.537 0.0153 262.3)",
    },
  },
  {
    id: "mauve",
    label: "Mauve",
    description: "A faint purple.",
    swatch: {
      light: "oklch(0.646 0.0193 292.9)",
      dark: "oklch(0.540 0.0171 294.2)",
    },
  },
  {
    id: "sage",
    label: "Sage",
    description: "A faint green.",
    swatch: {
      light: "oklch(0.639 0.0103 171.6)",
      dark: "oklch(0.533 0.0175 170.5)",
    },
  },
  {
    id: "olive",
    label: "Olive",
    description: "A faint lime.",
    swatch: {
      light: "oklch(0.640 0.0118 136.6)",
      dark: "oklch(0.535 0.0181 139.4)",
    },
  },
  {
    id: "sand",
    label: "Sand",
    description: "Warm, a faint yellow.",
    swatch: {
      light: "oklch(0.641 0.0102 106.7)",
      dark: "oklch(0.534 0.0110 93.7)",
    },
  },
] as const

const GRAY_SET = new Set<string>(GRAY_IDS)

export function isGrayId(value: string | null | undefined): value is GrayId {
  return typeof value === "string" && GRAY_SET.has(value)
}

export function getGrayMeta(id: GrayId): GrayMeta {
  return GRAYS.find((gray) => gray.id === id) ?? GRAYS[0]
}

export function resolveDefaultGray(meta: { defaultGray?: string }): GrayId {
  return isGrayId(meta.defaultGray) ? meta.defaultGray : DEFAULT_GRAY
}
