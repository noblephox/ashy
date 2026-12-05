export const THEME_IDS = [
  "neutral",
  "taupe",
  "amber",
  "orange",
  "rose",
  "pink",
  "violet",
  "blue",
  "sky",
  "teal",
  "emerald",
  "olive",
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
    description:
      "Pure zero-chroma monochrome surfaces with crisp charcoal primary and multi-hue charts.",
    surface: "neutral",
    swatch: {
      light: "oklch(0.205 0 0)",
      dark: "oklch(0.922 0 0)",
      surfaceLight: "oklch(0.994 0 0)",
      surfaceDark: "oklch(0.145 0 0)",
    },
  },
  {
    id: "taupe",
    label: "Taupe",
    description:
      "Warm earthy taupe undertone with espresso and sand-bronze accents.",
    surface: "warm",
    swatch: {
      light: "oklch(0.34 0.045 48)",
      dark: "oklch(0.8 0.058 62)",
      surfaceLight: "oklch(0.994 0.002 50)",
      surfaceDark: "oklch(0.145 0.0035 46)",
    },
  },
  {
    id: "amber",
    label: "Amber",
    description:
      "Warm sand undertone paired with golden-amber primary and honey charts.",
    surface: "warm",
    swatch: {
      light: "oklch(0.815 0.182 82)",
      dark: "oklch(0.8 0.182 84)",
      surfaceLight: "oklch(0.994 0.002 84)",
      surfaceDark: "oklch(0.145 0.0035 62)",
    },
  },
  {
    id: "orange",
    label: "Orange",
    description:
      "Warm undertone paired with burnt-orange primary and golden warning tones.",
    surface: "warm",
    swatch: {
      light: "oklch(0.515 0.205 38)",
      dark: "oklch(0.72 0.195 48)",
      surfaceLight: "oklch(0.994 0.002 52)",
      surfaceDark: "oklch(0.145 0.0035 44)",
    },
  },
  {
    id: "rose",
    label: "Rose",
    description:
      "Soft blush undertone paired with expressive crimson-rose primary and coral charts.",
    surface: "warm",
    swatch: {
      light: "oklch(0.54 0.222 16)",
      dark: "oklch(0.68 0.21 16)",
      surfaceLight: "oklch(0.994 0.002 14)",
      surfaceDark: "oklch(0.145 0.0035 12)",
    },
  },
  {
    id: "pink",
    label: "Pink",
    description:
      "Subtle rose-petal undertone paired with vivid magenta-pink primary and berry charts.",
    surface: "warm",
    swatch: {
      light: "oklch(0.52 0.225 338)",
      dark: "oklch(0.725 0.195 338)",
      surfaceLight: "oklch(0.994 0.002 336)",
      surfaceDark: "oklch(0.145 0.0035 336)",
    },
  },
  {
    id: "violet",
    label: "Violet",
    description:
      "Soft lavender undertone paired with electric violet primary and orchid charts.",
    surface: "cool",
    swatch: {
      light: "oklch(0.525 0.24 293)",
      dark: "oklch(0.695 0.195 294)",
      surfaceLight: "oklch(0.994 0.002 296)",
      surfaceDark: "oklch(0.145 0.0035 296)",
    },
  },
  {
    id: "blue",
    label: "Blue",
    description:
      "Cool undertone paired with classic cobalt primary and azure chart scales.",
    surface: "cool",
    swatch: {
      light: "oklch(0.51 0.238 263)",
      dark: "oklch(0.695 0.18 258)",
      surfaceLight: "oklch(0.994 0.002 254)",
      surfaceDark: "oklch(0.145 0.0035 258)",
    },
  },
  {
    id: "sky",
    label: "Sky",
    description:
      "Airy cool undertone paired with crisp glacier-sky primary and cerulean charts.",
    surface: "cool",
    swatch: {
      light: "oklch(0.49 0.165 228)",
      dark: "oklch(0.755 0.145 222)",
      surfaceLight: "oklch(0.994 0.002 226)",
      surfaceDark: "oklch(0.145 0.0035 228)",
    },
  },
  {
    id: "teal",
    label: "Teal",
    description:
      "Cool aqua undertone paired with ocean-teal primary and lagoon charts.",
    surface: "cool",
    swatch: {
      light: "oklch(0.49 0.135 192)",
      dark: "oklch(0.725 0.142 190)",
      surfaceLight: "oklch(0.994 0.002 194)",
      surfaceDark: "oklch(0.145 0.0035 196)",
    },
  },
  {
    id: "emerald",
    label: "Emerald",
    description:
      "Soft mint undertone paired with fresh emerald primary for live dashboards.",
    surface: "cool",
    swatch: {
      light: "oklch(0.495 0.15 154)",
      dark: "oklch(0.705 0.168 158)",
      surfaceLight: "oklch(0.994 0.002 158)",
      surfaceDark: "oklch(0.145 0.0035 160)",
    },
  },
  {
    id: "olive",
    label: "Olive",
    description:
      "Botanical olive undertone paired with moss-green accents and charts.",
    surface: "warm",
    swatch: {
      light: "oklch(0.47 0.132 126)",
      dark: "oklch(0.755 0.165 124)",
      surfaceLight: "oklch(0.994 0.002 120)",
      surfaceDark: "oklch(0.145 0.0035 124)",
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
