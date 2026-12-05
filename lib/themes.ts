export const THEME_IDS = [
  // 8 shadcn Base Color themes (subtle neutral/tinted foundations)
  "neutral",
  "zinc",
  "slate",
  "stone",
  "taupe",
  "mist",
  "mauve",
  "olive",
  // 8 Color Accent themes (vibrant primaries + harmonized subtle base undertone)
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
export type ThemeGroup = "base" | "color"

export interface ThemeMeta {
  readonly id: ThemeId
  readonly label: string
  readonly group: ThemeGroup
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
  // ── Base themes ──────────────────────────────────────────────────────────
  {
    id: "neutral",
    label: "Neutral",
    group: "base",
    description:
      "Pure zero-chroma monochrome surfaces with crisp charcoal primary and multi-hue charts.",
    surface: "neutral",
    palette: { base: "Neutral", accent: "Monochrome", charts: "Spectrum" },
    swatch: {
      light: "oklch(0.205 0 0)",
      dark: "oklch(0.922 0 0)",
      surfaceLight: "oklch(0.985 0 0)",
      surfaceDark: "oklch(0.145 0 0)",
    },
  },
  {
    id: "zinc",
    label: "Zinc",
    group: "base",
    description:
      "Crisp cool-metallic zinc foundation with graphite primary and clean steel charts.",
    surface: "cool",
    palette: { base: "Zinc", accent: "Graphite", charts: "Steel" },
    swatch: {
      light: "oklch(0.235 0.012 285)",
      dark: "oklch(0.91 0.008 285)",
      surfaceLight: "oklch(0.98 0.004 285)",
      surfaceDark: "oklch(0.145 0.005 285)",
    },
  },
  {
    id: "slate",
    label: "Slate",
    group: "base",
    description:
      "Cool architectural slate-blue undertone paired with crisp indigo and sky accents.",
    surface: "cool",
    palette: { base: "Slate", accent: "Indigo / Sky", charts: "Steel Blue" },
    swatch: {
      light: "oklch(0.475 0.215 264)",
      dark: "oklch(0.7 0.165 236)",
      surfaceLight: "oklch(0.978 0.006 254)",
      surfaceDark: "oklch(0.145 0.008 260)",
    },
  },
  {
    id: "stone",
    label: "Stone",
    group: "base",
    description:
      "Warm limestone undertone with terracotta primary and golden-yellow warning harmonization.",
    surface: "warm",
    palette: { base: "Stone", accent: "Terracotta", charts: "Clay" },
    swatch: {
      light: "oklch(0.535 0.19 36)",
      dark: "oklch(0.715 0.182 46)",
      surfaceLight: "oklch(0.98 0.006 66)",
      surfaceDark: "oklch(0.148 0.006 54)",
    },
  },
  {
    id: "taupe",
    label: "Taupe",
    group: "base",
    description:
      "Cozy warm taupe undertone inspired by shadcn Taupe with deep espresso and bronze tones.",
    surface: "warm",
    palette: { base: "Taupe", accent: "Espresso / Bronze", charts: "Umber" },
    swatch: {
      light: "oklch(0.34 0.045 48)",
      dark: "oklch(0.8 0.055 62)",
      surfaceLight: "oklch(0.978 0.006 52)",
      surfaceDark: "oklch(0.148 0.007 46)",
    },
  },
  {
    id: "mist",
    label: "Mist",
    group: "base",
    description:
      "Airy cool Mist undertone inspired by shadcn Mist with crisp glacier-blue accents.",
    surface: "cool",
    palette: { base: "Mist", accent: "Cerulean", charts: "Glacier" },
    swatch: {
      light: "oklch(0.485 0.16 232)",
      dark: "oklch(0.735 0.145 224)",
      surfaceLight: "oklch(0.978 0.007 232)",
      surfaceDark: "oklch(0.144 0.009 234)",
    },
  },
  {
    id: "mauve",
    label: "Mauve",
    group: "base",
    description:
      "Refined soft-plum Mauve undertone inspired by shadcn Mauve with muted orchid accents.",
    surface: "cool",
    palette: { base: "Mauve", accent: "Plum / Orchid", charts: "Iris" },
    swatch: {
      light: "oklch(0.475 0.155 316)",
      dark: "oklch(0.74 0.145 316)",
      surfaceLight: "oklch(0.978 0.007 314)",
      surfaceDark: "oklch(0.146 0.009 312)",
    },
  },
  {
    id: "olive",
    label: "Olive",
    group: "base",
    description:
      "Earthy botanical Olive undertone inspired by shadcn Olive with moss-green accents.",
    surface: "warm",
    palette: { base: "Olive", accent: "Moss", charts: "Botanical" },
    swatch: {
      light: "oklch(0.47 0.132 128)",
      dark: "oklch(0.755 0.165 124)",
      surfaceLight: "oklch(0.978 0.007 120)",
      surfaceDark: "oklch(0.146 0.008 124)",
    },
  },

  // ── Color themes ─────────────────────────────────────────────────────────
  {
    id: "amber",
    label: "Amber",
    group: "color",
    description:
      "Warm sand undertone paired with golden-amber primary and honey-to-ochre chart ramp.",
    surface: "warm",
    palette: { base: "Sand", accent: "Amber", charts: "Honey" },
    swatch: {
      light: "oklch(0.815 0.182 82)",
      dark: "oklch(0.8 0.182 84)",
      surfaceLight: "oklch(0.98 0.007 84)",
      surfaceDark: "oklch(0.146 0.008 62)",
    },
  },
  {
    id: "orange",
    label: "Orange",
    group: "color",
    description:
      "Warm apricot undertone paired with crisp burnt-orange primary and golden warning tones.",
    surface: "warm",
    palette: { base: "Warm Apricot", accent: "Orange", charts: "Tangerine" },
    swatch: {
      light: "oklch(0.515 0.205 38)",
      dark: "oklch(0.72 0.195 48)",
      surfaceLight: "oklch(0.98 0.007 52)",
      surfaceDark: "oklch(0.146 0.008 44)",
    },
  },
  {
    id: "rose",
    label: "Rose",
    group: "color",
    description:
      "Soft blush undertone paired with expressive crimson-rose primary and coral charts.",
    surface: "warm",
    palette: { base: "Blush", accent: "Crimson Rose", charts: "Coral" },
    swatch: {
      light: "oklch(0.54 0.222 16)",
      dark: "oklch(0.68 0.21 16)",
      surfaceLight: "oklch(0.98 0.006 14)",
      surfaceDark: "oklch(0.146 0.008 12)",
    },
  },
  {
    id: "violet",
    label: "Violet",
    group: "color",
    description:
      "Soft lavender undertone paired with electric violet primary and orchid chart scales.",
    surface: "cool",
    palette: { base: "Lavender", accent: "Violet", charts: "Orchid" },
    swatch: {
      light: "oklch(0.525 0.24 293)",
      dark: "oklch(0.695 0.195 294)",
      surfaceLight: "oklch(0.979 0.007 296)",
      surfaceDark: "oklch(0.146 0.009 296)",
    },
  },
  {
    id: "indigo",
    label: "Indigo",
    group: "color",
    description:
      "Cool iris undertone paired with deep indigo primary and balanced periwinkle charts.",
    surface: "cool",
    palette: { base: "Iris", accent: "Indigo", charts: "Periwinkle" },
    swatch: {
      light: "oklch(0.485 0.23 274)",
      dark: "oklch(0.695 0.185 272)",
      surfaceLight: "oklch(0.979 0.007 274)",
      surfaceDark: "oklch(0.145 0.009 276)",
    },
  },
  {
    id: "blue",
    label: "Blue",
    group: "color",
    description:
      "Crisp cool-blue undertone paired with classic cobalt primary and azure chart scales.",
    surface: "cool",
    palette: { base: "Cool Blue", accent: "Cobalt", charts: "Azure" },
    swatch: {
      light: "oklch(0.52 0.235 262)",
      dark: "oklch(0.705 0.17 254)",
      surfaceLight: "oklch(0.979 0.007 250)",
      surfaceDark: "oklch(0.144 0.009 258)",
    },
  },
  {
    id: "teal",
    label: "Teal",
    group: "color",
    description:
      "Cool aqua undertone paired with ocean-teal primary and lagoon-to-cyan chart scales.",
    surface: "cool",
    palette: { base: "Aqua", accent: "Teal", charts: "Lagoon" },
    swatch: {
      light: "oklch(0.49 0.135 196)",
      dark: "oklch(0.72 0.142 194)",
      surfaceLight: "oklch(0.978 0.007 198)",
      surfaceDark: "oklch(0.144 0.008 202)",
    },
  },
  {
    id: "emerald",
    label: "Emerald",
    group: "color",
    description:
      "Soft mint undertone paired with fresh emerald primary for live operational dashboards.",
    surface: "cool",
    palette: { base: "Mint", accent: "Emerald", charts: "Jade" },
    swatch: {
      light: "oklch(0.495 0.15 154)",
      dark: "oklch(0.705 0.168 162)",
      surfaceLight: "oklch(0.978 0.007 158)",
      surfaceDark: "oklch(0.144 0.008 160)",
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
