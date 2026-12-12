/** The one untinted base. */
export const MONO_BASE = "mono"

export const BASE_FAMILIES = [
  "stone",
  "olive",
  "sage",
  "tide",
  "nord",
  "midnight",
  "dusk",
  "rosewood",
  "clay",
] as const

export const BASE_TINTS = ["mist", "haze", "deep"] as const

export type BaseFamilyId = (typeof BASE_FAMILIES)[number]
export type BaseTint = (typeof BASE_TINTS)[number]
export type BaseId = typeof MONO_BASE | `${BaseFamilyId}-${BaseTint}`

export const BASE_FAMILY_LABELS: Record<BaseFamilyId, string> = {
  stone: "Stone",
  olive: "Olive",
  sage: "Sage",
  tide: "Tide",
  nord: "Nord",
  midnight: "Midnight",
  dusk: "Dusk",
  rosewood: "Rosewood",
  clay: "Clay",
}

export const BASE_TINT_LABELS: Record<BaseTint, string> = {
  mist: "Mist",
  haze: "Haze",
  deep: "Deep",
}

export const BASE_IDS: readonly BaseId[] = [
  MONO_BASE,
  ...BASE_FAMILIES.flatMap((family) =>
    BASE_TINTS.map((tint) => `${family}-${tint}` as const)
  ),
]

export interface BaseMeta {
  readonly id: BaseId
  readonly label: string
  readonly family: BaseFamilyId | null
  readonly tint: BaseTint | null
  /** True surface OKLCH tokens for miniature theme previews (at standard contrast). */
  readonly swatch: {
    readonly backgroundLight: string
    readonly backgroundDark: string
    readonly cardLight: string
    readonly cardDark: string
  }
  /** Exaggerated OKLCH swatch color so each base/tint feels distinct in compact UI. */
  readonly preview: {
    readonly light: string
    readonly dark: string
  }
}

export const DEFAULT_BASE: BaseId = MONO_BASE
export const BASE_COOKIE = "ashy_base"
export const BASE_STORAGE_KEY = "ashy:base"

const FAMILY_SWATCH: Record<
  BaseFamilyId,
  {
    readonly hueLight: number
    readonly hueDark: number
    readonly weightLight: number
    readonly weightDark: number
    readonly previewWeightDark?: number
  }
> = {
  stone: { hueLight: 78, hueDark: 74, weightLight: 0.84, weightDark: 0.9 },
  olive: { hueLight: 126, hueDark: 126, weightLight: 0.92, weightDark: 0.95 },
  sage: { hueLight: 158, hueDark: 160, weightLight: 0.96, weightDark: 1.05 },
  tide: {
    hueLight: 205,
    hueDark: 205,
    weightLight: 0.94,
    weightDark: 0.92,
    previewWeightDark: 0.78,
  },
  nord: { hueLight: 246, hueDark: 249, weightLight: 0.88, weightDark: 0.94 },
  midnight: {
    hueLight: 282,
    hueDark: 280,
    weightLight: 0.92,
    weightDark: 1.28,
    previewWeightDark: 1.12,
  },
  dusk: { hueLight: 318, hueDark: 316, weightLight: 1, weightDark: 1.25 },
  rosewood: { hueLight: 8, hueDark: 8, weightLight: 0.84, weightDark: 1.08 },
  clay: { hueLight: 42, hueDark: 38, weightLight: 0.84, weightDark: 0.95 },
}

/** Dark cards sit this far above the canvas (app/themes.css `.dark` ladder). */
const DARK_CARD_STEP = 0.045

export const CONTRASTS = ["1", "2", "3", "4", "5", "6", "7"] as const
export type Contrast = (typeof CONTRASTS)[number]

/** How far the canvas sits from the cards (`data-contrast`), the same for every base; names for screen readers. */
export const CONTRAST_LABELS: Record<Contrast, string> = {
  "1": "Lowest",
  "2": "Very low",
  "3": "Low",
  "4": "Reduced",
  "5": "Standard",
  "6": "High",
  "7": "Highest",
}

/** Canvas lightness per contrast (app/themes.css `--contrast-light` / `--contrast-dark`): even steps. */
export const CONTRAST_CANVAS: Record<
  Contrast,
  { readonly light: number; readonly dark: number }
> = {
  "1": { light: 0.915, dark: 0.24 },
  "2": { light: 0.924, dark: 0.225 },
  "3": { light: 0.933, dark: 0.21 },
  "4": { light: 0.941, dark: 0.195 },
  "5": { light: 0.95, dark: 0.18 },
  "6": { light: 0.958, dark: 0.165 },
  "7": { light: 0.966, dark: 0.15 },
}

/** Light card ("paper") lightness at the standard contrast (app/themes.css `--card-light`). */
const LIGHT_CARD = 0.975

export const DEFAULT_CONTRAST: Contrast = "5"
export const CONTRAST_COOKIE = "ashy_contrast"
export const CONTRAST_STORAGE_KEY = "ashy:contrast"

const CONTRAST_SET = new Set<string>(CONTRASTS)

export function isContrast(
  value: string | null | undefined
): value is Contrast {
  return typeof value === "string" && CONTRAST_SET.has(value)
}

/** The three-level names contrast had before it got seven steps (same canvases as 3, 5, 7). */
const LEGACY_CONTRASTS: Record<string, Contrast> = {
  low: "3",
  standard: "5",
  high: "7",
}

/** A stored contrast value, current (`1`..`7`) or legacy (`low`, `standard`, `high`). */
export function readContrast(
  value: string | null | undefined
): Contrast | null {
  if (isContrast(value)) return value
  if (typeof value === "string" && value in LEGACY_CONTRASTS)
    return LEGACY_CONTRASTS[value]
  return null
}

/**
 * Base ids from before contrast was its own control: the three neutrals were
 * Monochrome at a contrast (steps 3, 5 and 7: the same canvases as before). Read cookies, storage and `ashyMeta.defaultBase`
 * through `readBase` so saved choices keep working.
 */
const LEGACY_BASES: Record<string, Contrast> = {
  smoke: "3",
  flint: "5",
  carbon: "7",
}

/** A stored base value, current or legacy: the base and, for a legacy neutral, its contrast. */
export function readBase(
  value: string | null | undefined
): { base: BaseId; contrast?: Contrast } | null {
  if (isBaseId(value)) return { base: value }
  if (typeof value === "string" && value in LEGACY_BASES)
    return { base: MONO_BASE, contrast: LEGACY_BASES[value] }
  return null
}

const TINT_STRENGTH: Record<BaseTint, number> = {
  mist: 0.4,
  haze: 0.7,
  deep: 1,
}

const TINT_PREVIEW_LIGHT: Record<
  BaseTint,
  { readonly l: number; readonly c: number }
> = {
  mist: { l: 0.9, c: 0.036 },
  haze: { l: 0.81, c: 0.068 },
  deep: { l: 0.7, c: 0.098 },
}

const TINT_PREVIEW_DARK: Record<
  BaseTint,
  { readonly l: number; readonly c: number }
> = {
  mist: { l: 0.32, c: 0.034 },
  haze: { l: 0.38, c: 0.068 },
  deep: { l: 0.45, c: 0.102 },
}

const BASE_FAMILY_PREVIEW_MONO = {
  light: "oklch(0.62 0 0)",
  dark: "oklch(0.56 0 0)",
} as const

/** Exaggerated representative color dot for each Base family pill (Monochrome + 9 families). */
export const BASE_FAMILY_PREVIEW: Record<
  "monochrome" | BaseFamilyId,
  { readonly light: string; readonly dark: string }
> = {
  monochrome: BASE_FAMILY_PREVIEW_MONO,
  ...(Object.fromEntries(
    BASE_FAMILIES.map((family) => {
      const f = FAMILY_SWATCH[family]
      const wD = f.previewWeightDark ?? f.weightDark
      return [
        family,
        {
          light: `oklch(0.730 ${(0.088 * f.weightLight).toFixed(4)} ${f.hueLight})`,
          dark: `oklch(0.550 ${(0.095 * wD).toFixed(4)} ${f.hueDark})`,
        },
      ]
    })
  ) as Record<BaseFamilyId, { readonly light: string; readonly dark: string }>),
}

const STANDARD = CONTRAST_CANVAS[DEFAULT_CONTRAST]

export const BASES: readonly BaseMeta[] = [
  {
    id: MONO_BASE,
    label: "Monochrome",
    family: null,
    tint: null,
    swatch: {
      backgroundLight: `oklch(${STANDARD.light.toFixed(3)} 0 0)`,
      backgroundDark: `oklch(${STANDARD.dark.toFixed(3)} 0 0)`,
      cardLight: `oklch(${LIGHT_CARD.toFixed(3)} 0 0)`,
      cardDark: `oklch(${(STANDARD.dark + DARK_CARD_STEP).toFixed(3)} 0 0)`,
    },
    preview: BASE_FAMILY_PREVIEW_MONO,
  },
  ...BASE_FAMILIES.flatMap((family) => {
    const f = FAMILY_SWATCH[family]
    const wD = f.previewWeightDark ?? f.weightDark
    return BASE_TINTS.map((tint): BaseMeta => {
      const s = TINT_STRENGTH[tint]
      const cBgL = (0.012 * s * f.weightLight).toFixed(4)
      const cCardL = (0.0042 * s * f.weightLight).toFixed(4)
      const cBgD = (0.0112 * s * f.weightDark).toFixed(4)
      const cCardD = (0.012 * s * f.weightDark).toFixed(4)
      const pL = TINT_PREVIEW_LIGHT[tint]
      const pD = TINT_PREVIEW_DARK[tint]
      return {
        id: `${family}-${tint}`,
        label: `${BASE_FAMILY_LABELS[family]} ${BASE_TINT_LABELS[tint]}`,
        family,
        tint,
        swatch: {
          backgroundLight: `oklch(${STANDARD.light.toFixed(3)} ${cBgL} ${f.hueLight})`,
          backgroundDark: `oklch(${STANDARD.dark.toFixed(3)} ${cBgD} ${f.hueDark})`,
          cardLight: `oklch(${LIGHT_CARD.toFixed(3)} ${cCardL} ${f.hueLight})`,
          cardDark: `oklch(${(STANDARD.dark + DARK_CARD_STEP).toFixed(3)} ${cCardD} ${f.hueDark})`,
        },
        preview: {
          light: `oklch(${pL.l.toFixed(3)} ${(pL.c * f.weightLight).toFixed(4)} ${f.hueLight})`,
          dark: `oklch(${pD.l.toFixed(3)} ${(pD.c * wD).toFixed(4)} ${f.hueDark})`,
        },
      }
    })
  }),
]

const BASE_SET = new Set<string>(BASE_IDS)

export function isBaseId(value: string | null | undefined): value is BaseId {
  return typeof value === "string" && BASE_SET.has(value)
}

export function getBaseMeta(id: BaseId): BaseMeta {
  return BASES.find((base) => base.id === id) ?? BASES[0]
}

export const INTENSITIES = ["soft", "medium", "vivid"] as const
export type Intensity = (typeof INTENSITIES)[number]

/** How strongly the accent and chart colours are drawn (`data-intensity`). */
export const INTENSITY_LABELS: Record<Intensity, string> = {
  soft: "Soft",
  medium: "Medium",
  vivid: "Vivid",
}

/** Chroma scale applied to --primary/--ring (and charts) in app/themes.css. */
export const INTENSITY_SCALE: Record<
  Intensity,
  { accent: number; chart: number }
> = {
  soft: { accent: 0.65, chart: 0.78 },
  medium: { accent: 0.82, chart: 0.9 },
  vivid: { accent: 1, chart: 1 },
}

export const DEFAULT_INTENSITY: Intensity = "medium"
export const INTENSITY_COOKIE = "ashy_intensity"
export const INTENSITY_STORAGE_KEY = "ashy:intensity"

const INTENSITY_SET = new Set<string>(INTENSITIES)

export function isIntensity(
  value: string | null | undefined
): value is Intensity {
  return typeof value === "string" && INTENSITY_SET.has(value)
}

/** A swatch colour drawn at the page's current intensity (inline style; follows `--intensity`). */
export function atIntensity(colour: string): string {
  return `oklch(from ${colour} l calc(c * var(--intensity, 1)) h)`
}

export const THEME_IDS = [
  "ash",
  "frost",
  "lagoon",
  "spearmint",
  "moss",
  "marigold",
  "saffron",
  "copper",
  "coral",
  "garnet",
  "peony",
  "ultraviolet",
] as const

export type ThemeId = (typeof THEME_IDS)[number]

export interface ThemeMeta {
  readonly id: ThemeId
  readonly label: string
  readonly description: string
  readonly surface: "neutral" | "cool" | "warm"
  /** The three tinted base families suggested for this accent, best first (listed first in the switcher; every family is offered). */
  readonly families: readonly [BaseFamilyId, BaseFamilyId, BaseFamilyId]
  /** OKLCH preview colors for swatches (never raw Tailwind classes). */
  readonly swatch: {
    readonly light: string
    readonly dark: string
    readonly surfaceLight: string
    readonly surfaceDark: string
  }
}

export const DEFAULT_THEME: ThemeId = "ash"
export const THEME_COOKIE = "ashy_theme"
export const THEME_STORAGE_KEY = "ashy:theme"

export const THEMES: readonly ThemeMeta[] = [
  {
    id: "ash",
    label: "Ash",
    description:
      "Pure ink primary — stark charcoal in Light, crisp alabaster in Dark.",
    surface: "neutral",
    families: ["nord", "stone", "dusk"],
    swatch: {
      light: "oklch(0.290 0 0)",
      dark: "oklch(0.930 0 0)",
      surfaceLight: "oklch(0.950 0 0)",
      surfaceDark: "oklch(0.180 0 0)",
    },
  },
  {
    id: "frost",
    label: "Frost",
    description: "Icy steel blue: calm, and at home on Nord.",
    surface: "cool",
    families: ["nord", "stone", "sage"],
    swatch: {
      light: "oklch(0.550 0.115 234)",
      dark: "oklch(0.770 0.105 240)",
      surfaceLight: "oklch(0.950 0.0095 246)",
      surfaceDark: "oklch(0.180 0.0065 249)",
    },
  },
  {
    id: "lagoon",
    label: "Lagoon",
    description:
      "Electric coastal Lagoon teal-cyan — crisp dark ink in both Light & Dark.",
    surface: "cool",
    families: ["tide", "midnight", "clay"],
    swatch: {
      light: "oklch(0.645 0.105 212)",
      dark: "oklch(0.780 0.128 205)",
      surfaceLight: "oklch(0.950 0.0095 205)",
      surfaceDark: "oklch(0.180 0.0065 205)",
    },
  },
  {
    id: "spearmint",
    label: "Spearmint",
    description:
      "Crisp seafoam-mint green — stays distinct from healthy status green in both modes.",
    surface: "cool",
    families: ["sage", "midnight", "stone"],
    swatch: {
      light: "oklch(0.648 0.118 176)",
      dark: "oklch(0.805 0.130 178)",
      surfaceLight: "oklch(0.950 0.0095 156)",
      surfaceDark: "oklch(0.180 0.0065 160)",
    },
  },
  {
    id: "moss",
    label: "Moss",
    description:
      "Clean leaf green; near the Normal green, so not for status-heavy panels.",
    surface: "warm",
    families: ["olive", "tide", "clay"],
    swatch: {
      light: "oklch(0.540 0.148 132)",
      dark: "oklch(0.800 0.170 126)",
      surfaceLight: "oklch(0.950 0.0095 116)",
      surfaceDark: "oklch(0.180 0.0065 112)",
    },
  },
  {
    id: "marigold",
    label: "Marigold",
    description:
      "Rich golden yellow: sunny and saturated, dark ink in both modes.",
    surface: "warm",
    families: ["midnight", "olive", "rosewood"],
    swatch: {
      light: "oklch(0.845 0.155 90)",
      dark: "oklch(0.865 0.152 92)",
      surfaceLight: "oklch(0.950 0.0077 282)",
      surfaceDark: "oklch(0.180 0.0106 280)",
    },
  },
  {
    id: "saffron",
    label: "Saffron",
    description: "Warm honey-amber Saffron — iconic on Nord, cozy on Stone.",
    surface: "warm",
    families: ["nord", "stone", "rosewood"],
    swatch: {
      light: "oklch(0.800 0.164 76)",
      dark: "oklch(0.805 0.155 74)",
      surfaceLight: "oklch(0.950 0.0095 246)",
      surfaceDark: "oklch(0.180 0.0065 249)",
    },
  },
  {
    id: "copper",
    label: "Copper",
    description:
      "Burnished bronze-copper; sits between Warning and Critical, so not for status-heavy panels.",
    surface: "warm",
    families: ["stone", "tide", "rosewood"],
    swatch: {
      light: "oklch(0.560 0.145 40)",
      dark: "oklch(0.665 0.152 42)",
      surfaceLight: "oklch(0.950 0.0090 72)",
      surfaceDark: "oklch(0.180 0.0059 68)",
    },
  },
  {
    id: "coral",
    label: "Coral",
    description:
      "Sunset pink-orange; near Critical red, so not for status-heavy panels.",
    surface: "warm",
    families: ["rosewood", "midnight", "stone"],
    swatch: {
      light: "oklch(0.695 0.165 20)",
      dark: "oklch(0.780 0.125 22)",
      surfaceLight: "oklch(0.950 0.0084 8)",
      surfaceDark: "oklch(0.180 0.0062 8)",
    },
  },
  {
    id: "garnet",
    label: "Garnet",
    description:
      "Deep wine in Light, ruby in Dark; near Critical red, so not for status-heavy panels.",
    surface: "warm",
    families: ["clay", "dusk", "nord"],
    swatch: {
      light: "oklch(0.480 0.185 8)",
      dark: "oklch(0.625 0.185 2)",
      surfaceLight: "oklch(0.950 0.0071 42)",
      surfaceDark: "oklch(0.180 0.0079 38)",
    },
  },
  {
    id: "peony",
    label: "Peony",
    description: "Clean modern rose-pink — crisp, never neon.",
    surface: "warm",
    families: ["dusk", "rosewood", "nord"],
    swatch: {
      light: "oklch(0.565 0.190 355)",
      dark: "oklch(0.735 0.162 352)",
      surfaceLight: "oklch(0.950 0.0084 318)",
      surfaceDark: "oklch(0.180 0.0104 316)",
    },
  },
  {
    id: "ultraviolet",
    label: "Ultraviolet",
    description:
      "High-voltage studio Ultraviolet with crisp dark ink in Dark mode.",
    surface: "cool",
    families: ["midnight", "tide", "rosewood"],
    swatch: {
      light: "oklch(0.555 0.195 295)",
      dark: "oklch(0.700 0.176 295)",
      surfaceLight: "oklch(0.950 0.0077 282)",
      surfaceDark: "oklch(0.180 0.0106 280)",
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

/** Every base family, the accent's suggested three first (best first), then the rest in catalogue order. */
export function familiesForTheme(id: ThemeId): BaseFamilyId[] {
  const suggested = getThemeMeta(id).families
  return [
    ...suggested,
    ...BASE_FAMILIES.filter((family) => !suggested.includes(family)),
  ]
}

/**
 * The bases offered for an accent: all 28 (Monochrome, then every family x 3
 * tints, suggested families first). Every pairing passes the contrast checks
 * in tests/theme-colours.test.ts at every intensity.
 */
export function basesForTheme(id: ThemeId): BaseId[] {
  return [
    MONO_BASE,
    ...familiesForTheme(id).flatMap((family) =>
      BASE_TINTS.map((tint) => `${family}-${tint}` as const)
    ),
  ]
}

/**
 * Keeps the current base when the next accent offers it; otherwise preserves
 * its tint strength on the next accent's lead family (or falls back to default).
 */
export function resolveBaseForTheme(
  nextTheme: ThemeId,
  currentBase: BaseId
): BaseId {
  if (basesForTheme(nextTheme).includes(currentBase)) return currentBase
  const current = getBaseMeta(currentBase)
  if (current.tint) {
    const leadFamily = getThemeMeta(nextTheme).families[0]
    return `${leadFamily}-${current.tint}`
  }
  return DEFAULT_BASE
}

/** Text that may read differently in Light and Dark ("Paper" / "Graphite"). */
export type ModeText =
  string | { readonly light: string; readonly dark: string }

export function modeText(text: ModeText, dark: boolean): string {
  return typeof text === "string" ? text : dark ? text.dark : text.light
}

/**
 * A named look: one eye-tested combination of the four colour axes, shown
 * first in the top-bar switcher (Customize opens the axes themselves). Every
 * look works in both modes; its name and line may differ per mode.
 */
export interface LookMeta {
  readonly id: string
  readonly label: ModeText
  readonly description: ModeText
  readonly theme: ThemeId
  readonly intensity: Intensity
  readonly base: BaseId
  readonly contrast: Contrast
}

/**
 * The looks the switcher offers, default first: the first look must equal the
 * defaults (DEFAULT_THEME, DEFAULT_INTENSITY, DEFAULT_BASE, DEFAULT_CONTRAST and
 * `ashyMeta.default*`; tests/themes.test.tsx checks it). A downstream project
 * changes its looks here. Keep accents that read as status colours (copper,
 * moss, coral, garnet; saffron and marigold sit near Warning) out of looks.
 */
export const LOOKS: readonly LookMeta[] = [
  {
    id: "graphite",
    label: { light: "Paper", dark: "Graphite" },
    description: "Neutral greys, the default",
    theme: DEFAULT_THEME,
    intensity: DEFAULT_INTENSITY,
    base: DEFAULT_BASE,
    contrast: DEFAULT_CONTRAST,
  },
  {
    id: "night",
    label: { light: "Linen", dark: "Night" },
    description: { light: "Warm, dimmer page", dark: "Warm, lower contrast" },
    theme: "ash",
    intensity: "medium",
    base: "stone-mist",
    contrast: "2",
  },
  {
    id: "slate",
    label: "Slate",
    description: "Cool blue-grey, steel-blue accent",
    theme: "frost",
    intensity: "medium",
    base: "nord-haze",
    contrast: "5",
  },
  {
    id: "high-contrast",
    label: "High contrast",
    description: {
      light: "Brightest page, darkest ink",
      dark: "Darkest page, brightest ink",
    },
    theme: "ash",
    intensity: "medium",
    base: "mono",
    contrast: "7",
  },
]

export type LookAxes = Pick<
  LookMeta,
  "theme" | "intensity" | "base" | "contrast"
>

/** The look these axes make, or null ("Custom"). */
export function findLook(axes: LookAxes): LookMeta | null {
  return (
    LOOKS.find(
      (look) =>
        look.theme === axes.theme &&
        look.intensity === axes.intensity &&
        look.base === axes.base &&
        look.contrast === axes.contrast
    ) ?? null
  )
}

/**
 * The shell's starting axes: `ashyMeta.default*` where valid, else the DEFAULT_*
 * constants (legacy base and contrast names read as in `readBase` / `readContrast`).
 * app/layout.tsx stamps these when there is no cookie; LOOKS[0] must equal them.
 */
export function resolveDefaults(meta: {
  defaultTheme?: string
  defaultBase?: string
  defaultContrast?: string
  defaultIntensity?: string
}): LookAxes {
  const theme = isThemeId(meta.defaultTheme) ? meta.defaultTheme : DEFAULT_THEME
  const stored = readBase(meta.defaultBase) ?? { base: DEFAULT_BASE }
  return {
    theme,
    base: resolveBaseForTheme(theme, stored.base),
    contrast:
      stored.contrast ?? readContrast(meta.defaultContrast) ?? DEFAULT_CONTRAST,
    intensity: isIntensity(meta.defaultIntensity)
      ? meta.defaultIntensity
      : DEFAULT_INTENSITY,
  }
}
