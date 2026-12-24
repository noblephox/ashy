import "server-only"

import { readFile } from "node:fs/promises"
import path from "node:path"

import { DEFAULT_THEME, type ThemeId } from "@/lib/themes"

export type Token = {
  name: string
  /** Card-surface resolved display value (default Graphite · Balanced · Ash). */
  light: string
  dark: string
  /** Page-surface resolved display value (for page & sidebar tokens). */
  pageLight: string
  pageDark: string
  /** Popover-surface resolved display value (for overlay-band, etc.). */
  popoverLight: string
  popoverDark: string
  /** Sidebar-surface resolved display value (Light night sidebar / Dark sidebar). */
  sidebarLight: string
  sidebarDark: string
  /** Tooltip-surface resolved display value (for tooltip-fg, tooltip-edge). */
  tooltipLight: string
  tooltipDark: string
}

type Rgba = [number, number, number, number]

const clamp01 = (v: number) => Math.max(0, Math.min(1, v))

function srgbChannel(linear: number): number {
  const c = clamp01(linear)
  return c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055
}

function linearChannel(srgb: number): number {
  const c = clamp01(srgb)
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}

function oklabToSrgb(L: number, a: number, b: number, alpha = 1): Rgba {
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b
  const s_ = L - 0.0894841775 * a - 1.291485548 * b
  const l = l_ * l_ * l_
  const m = m_ * m_ * m_
  const s = s_ * s_ * s_
  const r = +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s
  const g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s
  const bl = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s
  return [srgbChannel(r), srgbChannel(g), srgbChannel(bl), clamp01(alpha)]
}

function srgbToOklab([r, g, b]: Rgba): [number, number, number] {
  const lr = linearChannel(r)
  const lg = linearChannel(g)
  const lb = linearChannel(b)
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb)
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb)
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}

function toHex([r, g, b]: Rgba): string {
  const byte = (v: number) =>
    Math.round(clamp01(v) * 255)
      .toString(16)
      .padStart(2, "0")
  return `#${byte(r)}${byte(g)}${byte(b)}`
}

function compositeOver(fg: Rgba, bg: Rgba): Rgba {
  const a = fg[3]
  return [
    fg[0] * a + bg[0] * (1 - a),
    fg[1] * a + bg[1] * (1 - a),
    fg[2] * a + bg[2] * (1 - a),
    1,
  ]
}

/** Splits top-level comma-separated arguments inside a CSS function call. */
function splitArgs(text: string): string[] {
  const parts: string[] = []
  let depth = 0
  let start = 0
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (ch === "(") depth++
    else if (ch === ")") depth--
    else if (ch === "," && depth === 0) {
      parts.push(text.slice(start, i).trim())
      start = i + 1
    }
  }
  parts.push(text.slice(start).trim())
  return parts
}

/** Evaluates a simple CSS `calc(...)` expression returning a number (percentages as 0..100). */
function evalCalc(expr: string): number | null {
  const tokens = expr.match(/\d+(?:\.\d+)?%?|[()+\-*/]/g)
  if (!tokens || tokens.join("").replace(/\s+/g, "") !== expr.replace(/\s+/g, "")) {
    return null
  }
  let pos = 0
  const parseExpr = (): number | null => {
    let left = parseTerm()
    if (left === null) return null
    while (pos < tokens.length && (tokens[pos] === "+" || tokens[pos] === "-")) {
      const op = tokens[pos++]
      const right = parseTerm()
      if (right === null) return null
      left = op === "+" ? left + right : left - right
    }
    return left
  }
  const parseTerm = (): number | null => {
    let left = parseFactor()
    if (left === null) return null
    while (pos < tokens.length && (tokens[pos] === "*" || tokens[pos] === "/")) {
      const op = tokens[pos++]
      const right = parseFactor()
      if (right === null) return null
      if (op === "/") {
        if (right === 0) return null
        left = left / right
      } else {
        left = left * right
      }
    }
    return left
  }
  const parseFactor = (): number | null => {
    const tok = tokens[pos]
    if (!tok) return null
    if (tok === "+" || tok === "-") {
      pos++
      const val = parseFactor()
      return val === null ? null : tok === "-" ? -val : val
    }
    if (tok === "(") {
      pos++
      const val = parseExpr()
      if (tokens[pos] !== ")") return null
      pos++
      return val
    }
    pos++
    const num = Number(tok.endsWith("%") ? tok.slice(0, -1) : tok)
    return Number.isFinite(num) ? num : null
  }
  const result = parseExpr()
  return pos === tokens.length ? result : null
}

/** Parses a percentage token (e.g. `12%`, `var(--hover-a)`, or `calc(10% + 12%)`). */
function parsePct(expr: string, env: Map<string, string>, depth: number): number | null {
  const s = expandVars(expr, env, depth).trim()
  const m = s.match(/^(-?\d+(?:\.\d+)?)%$/)
  if (m) return Number(m[1]) / 100
  if (s.startsWith("calc(") && s.endsWith(")")) {
    const val = evalCalc(s.slice(5, -1))
    return val === null ? null : val / 100
  }
  return null
}

function expandVars(expr: string, env: Map<string, string>, depth = 0): string {
  if (depth > 16 || !expr.includes("var(")) return expr.trim()
  let out = ""
  let i = 0
  while (i < expr.length) {
    const idx = expr.indexOf("var(", i)
    if (idx === -1) {
      out += expr.slice(i)
      break
    }
    out += expr.slice(i, idx)
    let d = 0
    let end = idx + 3
    for (; end < expr.length; end++) {
      if (expr[end] === "(") d++
      else if (expr[end] === ")") {
        d--
        if (d === 0) break
      }
    }
    const inner = expr.slice(idx + 4, end)
    const [rawName, ...rest] = splitArgs(inner)
    const name = rawName.trim().replace(/^--/, "")
    const rawVal = env.get(name)?.trim()
    const val =
      rawVal && rawVal.toLowerCase() !== "initial"
        ? rawVal
        : rest.join(", ").trim()
    out += val ? expandVars(val, env, depth + 1) : expr.slice(idx, end + 1)
    i = end + 1
  }
  return out.trim()
}

function parseColor(
  expr: string,
  env: Map<string, string>,
  depth = 0
): Rgba | null {
  if (depth > 16) return null
  const s = expandVars(expr, env, depth)
  if (!s) return null
  if (s === "transparent") return [0, 0, 0, 0]

  const hexMatch = s.match(/^#([0-9a-f]{6})$/i)
  if (hexMatch) {
    const n = parseInt(hexMatch[1], 16)
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, 1]
  }

  const relOklchMatch = s.match(
    /^oklch\(\s*from\s+(.+?)\s+(l|[\d.]+)\s+c\s+h(?:\s*\/\s*([\d.]+%?))?\s*\)$/i
  )
  if (relOklchMatch) {
    const base = parseColor(relOklchMatch[1].trim(), env, depth + 1)
    if (!base) return null
    const alpha = relOklchMatch[3]
      ? relOklchMatch[3].endsWith("%")
        ? Number(relOklchMatch[3].slice(0, -1)) / 100
        : Number(relOklchMatch[3])
      : base[3]
    if (relOklchMatch[2].toLowerCase() === "l")
      return [base[0], base[1], base[2], clamp01(alpha)]
    const [, A, B] = srgbToOklab(base)
    return oklabToSrgb(Number(relOklchMatch[2]), A, B, clamp01(alpha))
  }

  const oklchMatch = s.match(
    /^oklch\(\s*([\d.]+%?)\s+([\d.]+)\s+([\d.]+|none)(?:\s*\/\s*([\d.]+%?))?\s*\)$/i
  )
  if (oklchMatch) {
    const L = oklchMatch[1].endsWith("%")
      ? Number(oklchMatch[1].slice(0, -1)) / 100
      : Number(oklchMatch[1])
    const C = Number(oklchMatch[2])
    const H = oklchMatch[3] === "none" ? 0 : (Number(oklchMatch[3]) * Math.PI) / 180
    const alpha = oklchMatch[4]
      ? oklchMatch[4].endsWith("%")
        ? Number(oklchMatch[4].slice(0, -1)) / 100
        : Number(oklchMatch[4])
      : 1
    return oklabToSrgb(L, C * Math.cos(H), C * Math.sin(H), alpha)
  }

  if (s.startsWith("color-mix(") && s.endsWith(")")) {
    const parts = splitArgs(s.slice(10, -1))
    if (parts.length !== 3) return null
    const space = parts[0].replace(/^in\s+/i, "").trim().toLowerCase()
    const parseMixItem = (part: string): { color: Rgba; pct: number | null } | null => {
      const m = part.match(/^(.+?)\s+(-?\d+(?:\.\d+)?%|calc\(.+\))$/)
      if (m) {
        const color = parseColor(m[1], env, depth + 1)
        const pct = parsePct(m[2], env, depth + 1)
        return color ? { color, pct } : null
      }
      const color = parseColor(part, env, depth + 1)
      return color ? { color, pct: null } : null
    }
    const a = parseMixItem(parts[1])
    const b = parseMixItem(parts[2])
    if (!a || !b) return null
    const pct1 = a.pct === null ? (b.pct === null ? 0.5 : 1 - b.pct) : a.pct
    const pct2 = b.pct === null ? 1 - pct1 : b.pct
    const sum = pct1 + pct2
    const alphaMult = sum < 1 ? sum : 1
    const w1 = sum > 0 ? pct1 / sum : 0
    const w2 = sum > 0 ? pct2 / sum : 0
    const a1 = a.color[3] * w1
    const a2 = b.color[3] * w2
    const outA = (a1 + a2) * alphaMult
    if (outA <= 0) return [0, 0, 0, 0]
    const n1 = a1 / (a1 + a2)
    const n2 = a2 / (a1 + a2)
    if (space === "oklab") {
      const [L1, A1, B1] = srgbToOklab(a.color)
      const [L2, A2, B2] = srgbToOklab(b.color)
      return oklabToSrgb(
        L1 * n1 + L2 * n2,
        A1 * n1 + A2 * n2,
        B1 * n1 + B2 * n2,
        outA
      )
    }
    return [
      clamp01(a.color[0] * n1 + b.color[0] * n2),
      clamp01(a.color[1] * n1 + b.color[1] * n2),
      clamp01(a.color[2] * n1 + b.color[2] * n2),
      clamp01(outA),
    ]
  }

  return null
}

function formatResolved(
  name: string,
  env: Map<string, string>,
  surfaceBg: Rgba
): string {
  const raw = env.get(name)?.trim()
  if (!raw || raw.toLowerCase() === "initial") return ""
  const rgba = parseColor(raw, env)
  if (!rgba) return expandVars(raw, env)
  if (rgba[3] <= 0.001) return "transparent"
  if (rgba[3] >= 0.999) return toHex(rgba)
  const pct = Math.round(rgba[3] * 100)
  return `${toHex(compositeOver(rgba, surfaceBg))} (${pct}%)`
}

/**
 * Parses top-level CSS rule blocks and extracts custom properties (`--name: value;`)
 * for any selector matching `predicate`.
 */
function parseMatchingTokens(
  css: string,
  predicate: (selector: string) => boolean
): Map<string, string> {
  const whereValues = new Map<string, string>()
  const values = new Map<string, string>()
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, "")
  const blockRe = /([^{}@]+)\{([^{}]+)\}/g
  for (const match of clean.matchAll(blockRe)) {
    const selectors = splitArgs(match[1]).filter(Boolean)
    const matched = selectors.filter(predicate)
    if (matched.length === 0) continue
    const isWhereOnly = matched.every((s) => s.startsWith(":where("))
    for (const decl of match[2].matchAll(/--([\w-]+):\s*([^;]+);/g)) {
      if (isWhereOnly) whereValues.set(decl[1], decl[2].trim())
      else values.set(decl[1], decl[2].trim())
    }
  }
  return new Map([...whereValues, ...values])
}

function parseSelectorTokens(
  css: string,
  targetSelector: string
): Map<string, string> {
  const whereSelector = `:where(${targetSelector})`
  return parseMatchingTokens(
    css,
    (s) => s === targetSelector || s === whereSelector
  )
}

async function readThemeCssFiles() {
  const read = (file: string) =>
    readFile(path.join(/*turbopackIgnore: true*/ process.cwd(), file), "utf8")
  const [themesCss, kitCss] = await Promise.all([
    read("app/themes.css"),
    read("app/kit.css"),
  ])
  return { themesCss, kitCss }
}

/**
 * Reads surface-matched resolved Light + Dark hex values for a given theme preset
 * (merging `:root` / `.dark` base & status tokens in `app/themes.css`, accent
 * overrides, `app/kit.css` kit tokens, and `.bg-card > *` surface re-scoping).
 */
export async function readTokens(
  theme: ThemeId = DEFAULT_THEME
): Promise<Map<string, Token>> {
  const { themesCss, kitCss } = await readThemeCssFiles()

  const normalizeSel = (s: string) => s.replace(/\s+/g, " ").trim()
  const NIGHT_SIDEBAR_SELF =
    ':is(:root:not(.dark), .light) :is([data-slot="sidebar-inner"], [data-sidebar-surface]):not(.dark :is([data-slot="sidebar-inner"], [data-sidebar-surface]))'
  const NIGHT_SIDEBAR_WHERE =
    ':where(:is([data-slot="sidebar-inner"], [data-sidebar-surface]))'

  const cardSurfaceBlock = parseMatchingTokens(
    themesCss,
    (s) => s.includes(".bg-card") && s.endsWith("> *)")
  )
  const popoverSurfaceBlock = parseMatchingTokens(
    themesCss,
    (s) => s.includes(".bg-popover") && s.endsWith("> *)")
  )
  const sidebarSurfaceBlock = parseMatchingTokens(
    themesCss,
    (s) => s.includes(".bg-sidebar)") && s.endsWith("> *)")
  )
  const nightSidebarThemesBlock = parseMatchingTokens(themesCss, (s) => {
    const norm = normalizeSel(s)
    return norm === NIGHT_SIDEBAR_SELF || norm === NIGHT_SIDEBAR_WHERE
  })
  const nightSidebarKitBlock = parseMatchingTokens(
    kitCss,
    (s) => normalizeSel(s) === NIGHT_SIDEBAR_SELF
  )

  const pageLightEnv = new Map<string, string>([
    ...parseSelectorTokens(themesCss, ":root"),
    ...parseSelectorTokens(kitCss, ":root"),
    ...parseSelectorTokens(kitCss, ":root:not(.dark)"),
    ...parseSelectorTokens(
      themesCss,
      `[data-theme="${theme}"][data-contrast="balanced"]`
    ),
  ])
  const pageDarkEnv = new Map<string, string>([
    ...pageLightEnv,
    ...parseSelectorTokens(themesCss, ".dark"),
    ...parseSelectorTokens(kitCss, ".dark"),
    ...parseSelectorTokens(
      themesCss,
      `.dark[data-theme="${theme}"][data-contrast="balanced"]`
    ),
  ])

  const cardLightEnv = new Map<string, string>([
    ...pageLightEnv,
    ...cardSurfaceBlock,
  ])
  const cardDarkEnv = new Map<string, string>([
    ...pageDarkEnv,
    ...cardSurfaceBlock,
  ])
  const popoverLightEnv = new Map<string, string>([
    ...pageLightEnv,
    ...popoverSurfaceBlock,
  ])
  const popoverDarkEnv = new Map<string, string>([
    ...pageDarkEnv,
    ...popoverSurfaceBlock,
  ])
  const sidebarLightEnv = new Map<string, string>([
    ...pageLightEnv,
    ...nightSidebarThemesBlock,
    ...nightSidebarKitBlock,
    ["surface", "var(--sidebar)"],
  ])
  const sidebarDarkEnv = new Map<string, string>([
    ...pageDarkEnv,
    ...sidebarSurfaceBlock,
    ["surface", "var(--sidebar)"],
  ])

  const lightPageBg = parseColor("var(--background)", pageLightEnv) ?? [1, 1, 1, 1]
  const darkPageBg = parseColor("var(--background)", pageDarkEnv) ?? [0.1, 0.1, 0.1, 1]
  const lightCardBg = parseColor("var(--card)", cardLightEnv) ?? [1, 1, 1, 1]
  const darkCardBg = parseColor("var(--card)", cardDarkEnv) ?? [0.15, 0.15, 0.15, 1]
  const lightPopoverBg = parseColor("var(--popover)", popoverLightEnv) ?? lightCardBg
  const darkPopoverBg = parseColor("var(--popover)", popoverDarkEnv) ?? darkCardBg
  const lightSidebarBg = parseColor("var(--sidebar)", sidebarLightEnv) ?? darkPageBg
  const darkSidebarBg = parseColor("var(--sidebar)", sidebarDarkEnv) ?? darkPageBg
  const lightTooltipBg = parseColor("var(--tooltip)", pageLightEnv) ?? darkPageBg
  const darkTooltipBg = parseColor("var(--tooltip)", pageDarkEnv) ?? darkPageBg

  const tokens = new Map<string, Token>()
  const names = new Set([
    ...pageLightEnv.keys(),
    ...pageDarkEnv.keys(),
    ...cardLightEnv.keys(),
    ...cardDarkEnv.keys(),
    ...popoverLightEnv.keys(),
    ...popoverDarkEnv.keys(),
    ...sidebarLightEnv.keys(),
    ...sidebarDarkEnv.keys(),
  ])
  for (const name of names) {
    tokens.set(name, {
      name,
      light: formatResolved(name, cardLightEnv, lightCardBg),
      dark: formatResolved(name, cardDarkEnv, darkCardBg),
      pageLight: formatResolved(name, pageLightEnv, lightPageBg),
      pageDark: formatResolved(name, pageDarkEnv, darkPageBg),
      popoverLight: formatResolved(name, popoverLightEnv, lightPopoverBg),
      popoverDark: formatResolved(name, popoverDarkEnv, darkPopoverBg),
      sidebarLight: formatResolved(name, sidebarLightEnv, lightSidebarBg),
      sidebarDark: formatResolved(name, sidebarDarkEnv, darkSidebarBg),
      tooltipLight: formatResolved(name, pageLightEnv, lightTooltipBg),
      tooltipDark: formatResolved(name, pageDarkEnv, darkTooltipBg),
    })
  }
  return tokens
}
