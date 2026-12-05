export const THEME_IDS = [
  "neutral",
  "zinc",
  "slate",
  "stone",
  "taupe",
  "mist",
  "mauve",
  "olive",
  "amber",
  "orange",
  "rose",
  "violet",
  "indigo",
  "blue",
  "teal",
  "emerald",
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
    id: "zinc",
    label: "Zinc",
    description:
      "Cool-metallic zinc undertone with graphite primary and clean steel charts.",
    surface: "cool",
    swatch: {
      light: "oklch(0.235 0.012 285)",
      dark: "oklch(0.91 0.008 285)",
      surfaceLight: "oklch(0.994 0.002 285)",
      surfaceDark: "oklch(0.145 0.0025 285)",
    },
  },
  {
    id: "slate",
    label: "Slate",
    description:
      "Cool slate-blue undertone paired with crisp indigo and sky accents.",
    surface: "cool",
    swatch: {
      light: "oklch(0.475 0.215 264)",
      dark: "oklch(0.7 0.165 236)",
      surfaceLight: "oklch(0.994 0.002 254)",
      surfaceDark: "oklch(0.145 0.0035 260)",
    },
  },
  {
    id: "stone",
    label: "Stone",
    description:
      "Warm limestone undertone with terracotta primary and golden-yellow warnings.",
    surface: "warm",
    swatch: {
      light: "oklch(0.535 0.19 36)",
      dark: "oklch(0.715 0.182 46)",
      surfaceLight: "oklch(0.994 0.002 66)",
      surfaceDark: "oklch(0.145 0.0035 54)",
    },
  },
  {
    id: "taupe",
    label: "Taupe",
    description:
      "Warm earthy taupe undertone with espresso and bronze accents.",
    surface: "warm",
    swatch: {
      light: "oklch(0.34 0.045 48)",
      dark: "oklch(0.8 0.055 62)",
      surfaceLight: "oklch(0.994 0.002 50)",
      surfaceDark: "oklch(0.145 0.0035 46)",
    },
  },
  {
    id: "mist",
    label: "Mist",
    description:
      "Airy cool mist undertone paired with crisp cerulean and glacier charts.",
    surface: "cool",
    swatch: {
      light: "oklch(0.485 0.16 232)",
      dark: "oklch(0.735 0.145 224)",
      surfaceLight: "oklch(0.994 0.002 232)",
      surfaceDark: "oklch(0.145 0.0035 234)",
    },
  },
  {
    id: "mauve",
    label: "Mauve",
    description:
      "Soft plum-gray mauve undertone paired with muted orchid accents.",
    surface: "cool",
    swatch: {
      light: "oklch(0.475 0.155 316)",
      dark: "oklch(0.74 0.145 316)",
      surfaceLight: "oklch(0.994 0.002 314)",
      surfaceDark: "oklch(0.145 0.0035 312)",
    },
  },
  {
    id: "olive",
    label: "Olive",
    description:
      "Botanical olive undertone paired with moss-green accents and charts.",
    surface: "warm",
    swatch: {
      light: "oklch(0.47 0.132 128)",
      dark: "oklch(0.755 0.165 124)",
      surfaceLight: "oklch(0.994 0.002 120)",
      surfaceDark: "oklch(0.145 0.0035 124)",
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
    id: "indigo",
    label: "Indigo",
    description:
      "Cool iris undertone paired with deep indigo primary and periwinkle charts.",
    surface: "cool",
    swatch: {
      light: "oklch(0.485 0.23 274)",
      dark: "oklch(0.695 0.185 272)",
      surfaceLight: "oklch(0.994 0.002 274)",
      surfaceDark: "oklch(0.145 0.0035 276)",
    },
  },
  {
    id: "blue",
    label: "Blue",
    description:
      "Cool undertone paired with classic cobalt primary and azure chart scales.",
    surface: "cool",
    swatch: {
      light: "oklch(0.52 0.235 262)",
      dark: "oklch(0.705 0.17 254)",
      surfaceLight: "oklch(0.994 0.002 250)",
      surfaceDark: "oklch(0.145 0.0035 258)",
    },
  },
  {
    id: "teal",
    label: "Teal",
    description:
      "Cool aqua undertone paired with ocean-teal primary and lagoon charts.",
    surface: "cool",
    swatch: {
      light: "oklch(0.49 0.135 196)",
      dark: "oklch(0.72 0.142 194)",
      surfaceLight: "oklch(0.994 0.002 198)",
      surfaceDark: "oklch(0.145 0.0035 202)",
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
      dark: "oklch(0.705 0.168 162)",
      surfaceLight: "oklch(0.994 0.002 158)",
      surfaceDark: "oklch(0.145 0.0035 160)",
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
