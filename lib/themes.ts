export const THEME_IDS = [
  "neutral",
  "amber",
  "blue",
  "emerald",
  "violet",
  "rose",
  "slate",
  "stone",
  "olive",
  "teal",
] as const

export type ThemeId = (typeof THEME_IDS)[number]

export interface ThemeMeta {
  readonly id: ThemeId
  readonly label: string
  readonly description: string
  readonly surface: "neutral" | "cool" | "warm"
  /** Short shadcn-style pairing labels shown in theme docs & tooltips. */
  readonly palette: {
    readonly base: string
    readonly accent: string
    readonly charts: string
  }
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
      "Pure monochrome surfaces with crisp charcoal primary and multi-hue charts.",
    surface: "neutral",
    palette: { base: "Neutral", accent: "Monochrome", charts: "Spectrum" },
    swatch: {
      light: "oklch(0.205 0 0)",
      dark: "oklch(0.922 0 0)",
      surfaceLight: "oklch(0.978 0 0)",
      surfaceDark: "oklch(0.145 0 0)",
    },
  },
  {
    id: "amber",
    label: "Amber",
    description:
      "Warm sand-parchment canvas and deep espresso dark surfaces with golden amber.",
    surface: "warm",
    palette: { base: "Sand / Espresso", accent: "Amber", charts: "Honey" },
    swatch: {
      light: "oklch(0.815 0.182 82)",
      dark: "oklch(0.8 0.182 84)",
      surfaceLight: "oklch(0.958 0.02 85)",
      surfaceDark: "oklch(0.145 0.02 58)",
    },
  },
  {
    id: "blue",
    label: "Blue",
    description:
      "Cool Mist canvas and midnight-navy dark surfaces paired with cobalt primary.",
    surface: "cool",
    palette: { base: "Mist / Navy", accent: "Cobalt", charts: "Azure" },
    swatch: {
      light: "oklch(0.52 0.235 262)",
      dark: "oklch(0.705 0.17 254)",
      surfaceLight: "oklch(0.956 0.019 250)",
      surfaceDark: "oklch(0.142 0.032 258)",
    },
  },
  {
    id: "emerald",
    label: "Emerald",
    description:
      "Mint-tinted paper and deep pine dark surfaces for live operational dashboards.",
    surface: "cool",
    palette: { base: "Mint / Pine", accent: "Emerald", charts: "Jade" },
    swatch: {
      light: "oklch(0.495 0.15 154)",
      dark: "oklch(0.705 0.168 162)",
      surfaceLight: "oklch(0.956 0.019 158)",
      surfaceDark: "oklch(0.142 0.026 160)",
    },
  },
  {
    id: "violet",
    label: "Violet",
    description:
      "Mauve-tinted canvas and aubergine twilight dark mode with electric violet.",
    surface: "cool",
    palette: { base: "Mauve / Plum", accent: "Violet", charts: "Orchid" },
    swatch: {
      light: "oklch(0.525 0.24 293)",
      dark: "oklch(0.695 0.195 294)",
      surfaceLight: "oklch(0.956 0.021 298)",
      surfaceDark: "oklch(0.145 0.032 296)",
    },
  },
  {
    id: "rose",
    label: "Rose",
    description:
      "Soft blush linen and velvet burgundy-charcoal dark surfaces with crimson rose.",
    surface: "warm",
    palette: { base: "Blush / Velvet", accent: "Crimson", charts: "Coral" },
    swatch: {
      light: "oklch(0.54 0.222 16)",
      dark: "oklch(0.68 0.21 16)",
      surfaceLight: "oklch(0.958 0.02 14)",
      surfaceDark: "oklch(0.145 0.026 12)",
    },
  },
  {
    id: "slate",
    label: "Slate",
    description:
      "Architectural steel-blue slate surfaces with crisp indigo and sky accents.",
    surface: "cool",
    palette: { base: "Slate", accent: "Indigo / Sky", charts: "Steel" },
    swatch: {
      light: "oklch(0.475 0.215 264)",
      dark: "oklch(0.7 0.165 236)",
      surfaceLight: "oklch(0.954 0.016 252)",
      surfaceDark: "oklch(0.148 0.026 262)",
    },
  },
  {
    id: "stone",
    label: "Stone",
    description:
      "Warm Taupe/Stone limestone surfaces with terracotta accent and golden warnings.",
    surface: "warm",
    palette: { base: "Taupe / Umber", accent: "Terracotta", charts: "Clay" },
    swatch: {
      light: "oklch(0.535 0.19 36)",
      dark: "oklch(0.715 0.182 46)",
      surfaceLight: "oklch(0.954 0.016 70)",
      surfaceDark: "oklch(0.15 0.016 54)",
    },
  },
  {
    id: "olive",
    label: "Olive",
    description:
      "Botanical Olive sage-linen canvas and dark moss surfaces with forest-olive accent.",
    surface: "warm",
    palette: { base: "Olive / Moss", accent: "Moss", charts: "Botanical" },
    swatch: {
      light: "oklch(0.47 0.132 128)",
      dark: "oklch(0.755 0.165 124)",
      surfaceLight: "oklch(0.955 0.021 118)",
      surfaceDark: "oklch(0.146 0.024 124)",
    },
  },
  {
    id: "teal",
    label: "Teal",
    description:
      "Cool aqua-mist canvas and abyssal ocean-teal dark surfaces with lagoon charts.",
    surface: "cool",
    palette: { base: "Lagoon / Abyss", accent: "Teal", charts: "Cyan" },
    swatch: {
      light: "oklch(0.49 0.135 196)",
      dark: "oklch(0.72 0.142 194)",
      surfaceLight: "oklch(0.955 0.02 198)",
      surfaceDark: "oklch(0.142 0.028 204)",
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
