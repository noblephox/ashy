export const THEME_IDS = [
  "neutral",
  "amber",
  "blue",
  "emerald",
  "violet",
  "rose",
  "slate",
  "stone",
] as const

export type ThemeId = (typeof THEME_IDS)[number]

export interface ThemeMeta {
  readonly id: ThemeId
  readonly label: string
  readonly description: string
  readonly surface: "neutral" | "cool" | "warm"
  /** OKLCH preview colors for swatches (never raw Tailwind classes). */
  readonly swatch: {
    readonly light: string
    readonly dark: string
    readonly surfaceLight: string
    readonly surfaceDark: string
  }
}

export const DEFAULT_THEME: ThemeId = "neutral"
export const THEME_COOKIE = "panel_theme"
export const THEME_STORAGE_KEY = "panel:theme"

export const THEMES: readonly ThemeMeta[] = [
  {
    id: "neutral",
    label: "Neutral",
    description: "Crisp monochrome surfaces with high-contrast charcoal primary.",
    surface: "neutral",
    swatch: {
      light: "oklch(0.205 0 0)",
      dark: "oklch(0.922 0 0)",
      surfaceLight: "oklch(1 0 0)",
      surfaceDark: "oklch(0.145 0 0)",
    },
  },
  {
    id: "amber",
    label: "Amber",
    description: "Neutral canvas paired with warm golden-amber primary accents.",
    surface: "neutral",
    swatch: {
      light: "oklch(0.769 0.188 70.08)",
      dark: "oklch(0.795 0.184 86.047)",
      surfaceLight: "oklch(1 0 0)",
      surfaceDark: "oklch(0.145 0 0)",
    },
  },
  {
    id: "blue",
    label: "Blue",
    description: "Classic cobalt-blue primary on clean neutral surfaces.",
    surface: "neutral",
    swatch: {
      light: "oklch(0.546 0.245 262.881)",
      dark: "oklch(0.7 0.17 254)",
      surfaceLight: "oklch(1 0 0)",
      surfaceDark: "oklch(0.145 0 0)",
    },
  },
  {
    id: "emerald",
    label: "Emerald",
    description: "Fresh emerald primary suited for operational and live dashboards.",
    surface: "neutral",
    swatch: {
      light: "oklch(0.527 0.154 150.069)",
      dark: "oklch(0.696 0.17 162.48)",
      surfaceLight: "oklch(1 0 0)",
      surfaceDark: "oklch(0.145 0 0)",
    },
  },
  {
    id: "violet",
    label: "Violet",
    description: "Deep indigo-violet primary with balanced plum chart scales.",
    surface: "neutral",
    swatch: {
      light: "oklch(0.541 0.245 293.009)",
      dark: "oklch(0.656 0.215 293.541)",
      surfaceLight: "oklch(1 0 0)",
      surfaceDark: "oklch(0.145 0 0)",
    },
  },
  {
    id: "rose",
    label: "Rose",
    description: "Expressive crimson-rose primary with warm coral chart tones.",
    surface: "neutral",
    swatch: {
      light: "oklch(0.556 0.228 16.439)",
      dark: "oklch(0.645 0.246 16.439)",
      surfaceLight: "oklch(1 0 0)",
      surfaceDark: "oklch(0.145 0 0)",
    },
  },
  {
    id: "slate",
    label: "Slate",
    description: "Cool blue-tinted slate surfaces paired with crisp indigo accents.",
    surface: "cool",
    swatch: {
      light: "oklch(0.488 0.217 264.376)",
      dark: "oklch(0.685 0.169 237.323)",
      surfaceLight: "oklch(0.992 0.003 247.858)",
      surfaceDark: "oklch(0.149 0.021 264.695)",
    },
  },
  {
    id: "stone",
    label: "Stone",
    description: "Warm paper-stone surfaces with terracotta primary accents.",
    surface: "warm",
    swatch: {
      light: "oklch(0.553 0.195 38.402)",
      dark: "oklch(0.705 0.185 47.604)",
      surfaceLight: "oklch(0.993 0.003 84.5)",
      surfaceDark: "oklch(0.155 0.007 56.259)",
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
