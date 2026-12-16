import { readFileSync } from "node:fs"
import { join } from "node:path"

import { describe, expect, it } from "vitest"

import {
  CONTRAST_IDS,
  DEFAULT_CONTRAST,
  DEFAULT_GRAY,
  DEFAULT_THEME,
  GRAY_IDS,
  THEME_IDS,
  type ContrastId,
  type GrayId,
  type ThemeId,
} from "@/lib/themes"
import { inGamut, mixOklab, overlay } from "../scripts/palette/color.mjs"
import { audit } from "../scripts/palette/rules.mjs"

/*
 * Colour rules that must hold for every accent in Light and Dark mode:
 * primary ink & hover clear WCAG AA, focus rings clear WCAG 1.4.11,
 * text & muted text clear AAA / AA on every surface, and status colours are
 * generated once per mode and identical across every accent.
 * Reads app/themes.css and app/kit.css directly.
 */

const STATUS = ["--ok", "--warn", "--destructive", "--info"] as const
const STATUS_TOKEN = /^--(ok|warn|info|danger)(-|$)|^--destructive$/
const MODES = ["light", "dual", "dark"] as const
type Mode = (typeof MODES)[number]
/** Every base at every contrast level, in every mode. */
const LOOKS: (readonly [Mode, GrayId, ContrastId])[] = MODES.flatMap((mode) =>
  GRAY_IDS.flatMap((gray) =>
    CONTRAST_IDS.map((level) => [mode, gray, level] as const)
  )
)
type Rule = { selector: string; tokens: [name: string, value: string][] }

function rules(file: string): Rule[] {
  const css = readFileSync(join(process.cwd(), file), "utf8").replace(
    /\/\*[\s\S]*?\*\//g,
    ""
  )
  return Array.from(css.matchAll(/([^{}]+)\{([^{}]*)\}/g), (m) => ({
    selector: (m[1].split(";").pop() ?? "").trim().replace(/\s+/g, " "),
    tokens: Array.from(
      m[2].matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g),
      (d): [string, string] => [d[1], d[2].replace(/\s+/g, " ").trim()]
    ),
  })).filter((rule) => rule.tokens.length > 0)
}

// In the order app/globals.css loads them.
const THEME_RULES = rules("app/themes.css")
const RULES = [...THEME_RULES, ...rules("app/kit.css")]

const weight = (selector: string) =>
  (selector.match(/[.[]|:(?!is|where|not)/g) ?? []).length

function tokensOf(
  theme: ThemeId,
  mode: Mode,
  surface: GrayId = DEFAULT_GRAY,
  level: ContrastId = DEFAULT_CONTRAST
) {
  const root = document.createElement("html")
  root.className = mode === "dark" ? "dark" : "light"
  root.dataset.mode = mode
  root.dataset.theme = theme
  root.dataset.gray = surface
  root.dataset.contrast = level
  const won = new Map<string, { value: string; weight: number }>()
  for (const rule of RULES)
    for (const raw of rule.selector.split(",").map((s) => s.trim())) {
      const where = raw.match(/^:where\((.+)\)$/)
      const selector = where ? where[1] : raw
      const single = selector.replace(/:root/g, "html")
      if (!/^[\w.[\]="^$-]+$/.test(single) || !root.matches(single)) continue
      for (const [name, value] of rule.tokens) {
        const w = where ? 0 : weight(selector)
        if (w >= (won.get(name)?.weight ?? 0))
          won.set(name, { value, weight: w })
      }
    }
  return (name: string) => {
    const token = won.get(name)
    if (!token) throw new Error(`${theme} ${mode}: no ${name}`)
    return token.value
  }
}

type Oklch = [l: number, c: number, h: number]

function evalCalc(expr: string): number {
  const tokens = expr.match(/-?\d*\.?\d+(?:e-?\d+)?|[a-z]+\(|[()+*/,-]/g) ?? []
  if (tokens.join("") !== expr.replace(/\s+/g, ""))
    throw new Error(`cannot evaluate calc(${expr})`)
  let i = 0
  const peek = () => tokens[i]
  const next = () => tokens[i++]
  const primary = (): number => {
    const t = next()
    if (t === "(" || t === "calc(") {
      const v = sum()
      if (next() !== ")") throw new Error(`cannot evaluate calc(${expr})`)
      return v
    }
    if (t === "min(" || t === "max(" || t === "clamp(") {
      const args = [sum()]
      while (peek() === ",") {
        next()
        args.push(sum())
      }
      if (next() !== ")") throw new Error(`cannot evaluate calc(${expr})`)
      if (t === "min(") return Math.min(...args)
      if (t === "max(") return Math.max(...args)
      return Math.min(Math.max(args[0], args[1]), args[2])
    }
    if (t === "-") return -primary()
    if (t !== undefined && /^-?[\d.]/.test(t)) return Number(t)
    throw new Error(`cannot evaluate calc(${expr})`)
  }
  const product = (): number => {
    let v = primary()
    while (peek() === "*" || peek() === "/")
      v = next() === "*" ? v * primary() : v / primary()
    return v
  }
  const sum = (): number => {
    let v = product()
    while (peek() === "+" || peek() === "-" || /^-\d|^-\./.test(peek() ?? ""))
      if (peek() === "+" || peek() === "-")
        v = next() === "+" ? v + product() : v - product()
      else v += product()
    return v
  }
  const value = sum()
  if (i !== tokens.length) throw new Error(`cannot evaluate calc(${expr})`)
  return value
}

function splitTop(text: string): string[] {
  const parts: string[] = []
  let depth = 0
  let current = ""
  for (const ch of text) {
    if (ch === "(") depth++
    if (ch === ")") depth--
    if (ch === " " && depth === 0) {
      if (current) parts.push(current)
      current = ""
    } else current += ch
  }
  if (current) parts.push(current)
  return parts
}

const num = (n: number) => n.toFixed(6)

function withVars(text: string, token: (name: string) => string): string {
  return text.replace(
    /var\((--[\w-]+)(?:\s*,\s*([^()]+))?\)/g,
    (_, name: string, fallback?: string) => {
      try {
        return token(name)
      } catch (error) {
        if (fallback !== undefined) return fallback.trim()
        throw error
      }
    }
  )
}

function channel(
  expr: string,
  [l, c, h]: Oklch,
  token: (name: string) => string
): number {
  const e = withVars(expr, token)
    .replace(/\bl\b/g, num(l))
    .replace(/\bc\b/g, num(c))
    .replace(/\bh\b/g, num(h))
  return evalCalc(e)
}

function resolve(value: string, token: (name: string) => string): Oklch {
  const text = value.trim()
  if (text === "black") return [0, 0, 0]
  if (text === "white") return [1, 0, 0]
  const whole = text.match(/^var\((--[\w-]+)\)$/)
  if (whole) return resolve(token(whole[1]), token)
  const mix = text.match(
    /^color-mix\(\s*in ok(?:lch|lab)\s*,\s*(.+?)\s+([\d.]+)%\s*,\s*(.+)\s*\)$/
  )
  if (mix) {
    const a = resolve(mix[1], token)
    const pct = Number(mix[2]) / 100
    const b = resolve(mix[3], token)
    const l = a[0] * pct + b[0] * (1 - pct)
    const c = a[1] * pct + b[1] * (1 - pct)
    const h = a[1] > 0 ? a[2] : b[2]
    return [l, c, h]
  }
  const srgbMix = text.match(
    /^color-mix\(\s*in srgb\s*,\s*(.+?)\s+(var\([^)]+\)|[\d.]+%)\s*,\s*(.+)\s*\)$/
  )
  if (srgbMix) {
    const top = resolve(srgbMix[1], token)
    let share = srgbMix[2]
    while (share.startsWith("var(")) share = withVars(share, token)
    const pct = Number(share.replace("%", "")) / 100
    if (srgbMix[3].trim() === "transparent") return top
    const below = resolve(srgbMix[3], token)
    return overlay(below, top, pct) as Oklch
  }
  // color-mix(in oklab, A, B): an even mix (the sidebar's half step).
  const labMix = text.match(/^color-mix\(\s*in oklab\s*,\s*(.+)\)$/)
  if (labMix) {
    const [x, y] = splitTop(labMix[1].trim().replace(/,\s*/g, " ")).length === 2
      ? splitTop(labMix[1].trim().replace(/,\s*/g, " "))
      : labMix[1].split(/,(?![^(]*\))/).map((v) => v.trim())
    return mixOklab(resolve(x, token), resolve(y, token)) as Oklch
  }
  const relative = text.match(/^oklch\(\s*from\s+(.*)\)$/)
  if (relative) {
    const [source, ...channels] = splitTop(relative[1].trim())
    const from = resolve(source, token)
    const [l, c, h] = channels.map((expr) => channel(expr, from, token))
    return [l, c, h]
  }
  const flat = withVars(text, token)
  if (flat !== text) return resolve(flat, token)
  const plain = text.match(/^oklch\((.*)\)$/)
  const parts = plain ? splitTop(plain[1].trim()) : []
  if (parts.length !== 3) throw new Error(`cannot read the colour ${value}`)
  const [l, c, h] = parts.map((part) => evalCalc(part))
  return [l, c, h]
}

function lab([l, c, h]: Oklch) {
  const rad = (h * Math.PI) / 180
  return [l, c * Math.cos(rad), c * Math.sin(rad)] as const
}
const distance = (a: Oklch, b: Oklch) => {
  const [x, y] = [lab(a), lab(b)]
  return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2])
}
function luminance(colour: Oklch) {
  const [L, a, b] = lab(colour)
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  const clip = (x: number) => Math.min(1, Math.max(0, x))
  return (
    0.2126 * clip(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s) +
    0.7152 * clip(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s) +
    0.0722 * clip(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s)
  )
}
function contrast(a: Oklch, b: Oklch) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

describe("theme colours", () => {
  it("the palette passes every rule in docs/COLOR.md", () => {
    // Thousands of looks: seconds of work, more on a busy machine.
    expect(audit()).toEqual([])
  }, 30_000)

  it.each(
    LOOKS.flatMap(([mode, surface, level]) =>
      THEME_IDS.map((id) => [id, mode, surface, level] as const)
    )
  )(
    "%s %s %s %s: primary ink, hover and focus ring pass WCAG; the chart ink is neutral, apart from every status line",
    (id, mode, surface, level) => {
      const token = tokensOf(id, mode, surface, level)
      const ink = resolve(token("--chart-value"), token)
      // Charts are neutral: the same greys whatever the accent.
      expect(token("--chart-value")).toBe("var(--chart-1)")
      expect(ink[1], `${id} ${mode}: chart ink chroma`).toBeLessThanOrEqual(0.03)
      for (const name of ["--chart-ok", "--chart-warn", "--chart-info", "--chart-danger"])
        expect(
          distance(ink, resolve(token(name), token)),
          `${id} ${mode}: chart-value distance from ${name}`
        ).toBeGreaterThan(0.08)
      expect(
        contrast(
          resolve(token("--primary"), token),
          resolve(token("--primary-foreground"), token)
        ),
        `${id} ${mode}: primary vs primary-foreground`
      ).toBeGreaterThanOrEqual(4.5)
      expect(
        contrast(
          resolve(token("--primary-hover"), token),
          resolve(token("--primary-foreground"), token)
        ),
        `${id} ${mode}: primary-hover vs primary-foreground`
      ).toBeGreaterThanOrEqual(4.5)
      const ring = resolve(token("--ring"), token)
      for (const ringSurface of [
        "--card",
        "--background",
        "--muted",
        "--popover",
      ] as const) {
        expect(
          contrast(ring, resolve(token(ringSurface), token)),
          `${id} ${mode}: ring vs ${ringSurface}`
        ).toBeGreaterThanOrEqual(3.0)
      }
    }
  )

  it.each(LOOKS)(
    "%s %s %s: highlights take the base's colour, whatever the accent",
    (mode, surface, level) => {
      const of = (theme: ThemeId) => {
        const token = tokensOf(theme, mode, surface, level)
        return (name: string) => resolve(token(name), token)
      }
      const ash = of("ash")
      const coral = of("coral")
      for (const name of ["--table-hover", "--accent", "--muted", "--label", "--on-card-wash"]) {
        expect(coral(name), name).toEqual(ash(name))
        if (surface === "graphite") expect(ash(name)[1], name).toBeLessThan(1e-3)
        else expect(ash(name)[1], name).toBeGreaterThan(5e-4)
      }
      // The sidebar is the base's in every mode, whatever the accent.
      for (const name of ["--sidebar", "--sidebar-accent"])
        expect(coral(name), name).toEqual(ash(name))
      const token = tokensOf("ash", mode, surface, level)
      // A tag is one opaque fill, laid on its surface, whatever its row does.
      expect(token("--label")).toContain("var(--surface)")
      expect(token("--state-hover")).toContain("var(--wash)")
      // What you point at shows: a menu item or button steps past the page, a
      // wide row stays paler than it.
      // Every fill is laid on what it sits on: a theme root's is the page.
      // (The rules do the same on cards, popovers and status boxes: R21.)
      expect(token("--surface")).toBe("var(--background)")
      for (const [name, least] of [
        ["--accent", 1.14],
        ["--label", 1.09],
        ["--segment-track", 1.09],
        ["--track", 1.09],
        ["--muted", 1.06],
        ["--table-hover", 1.045],
      ] as const)
        expect(
          contrast(ash(name), ash("--background")),
          `${name} on the page`
        ).toBeGreaterThanOrEqual(least)
      expect(contrast(ash("--background"), ash("--card"))).toBeGreaterThanOrEqual(1.1)
    }
  )

  it.each(LOOKS)(
    "%s %s %s: foreground (AAA) and muted-foreground (AA) hold on every surface plane",
    (mode, surface, level) => {
      const token = tokensOf(DEFAULT_THEME, mode, surface, level)
      const fg = resolve(token("--foreground"), token)
      const mutedFg = resolve(token("--muted-foreground"), token)
      for (const surface of [
        "--background",
        "--card",
        "--popover",
        "--muted",
        "--secondary",
        "--accent",
        "--table-hover",
        "--label",
        "--segment-track",
      ]) {
        const bg = resolve(token(surface), token)
        expect(
          contrast(fg, bg),
          `${mode}: foreground on ${surface}`
        ).toBeGreaterThanOrEqual(7.0)
        expect(
          contrast(mutedFg, bg),
          `${mode}: muted-foreground on ${surface}`
        ).toBeGreaterThanOrEqual(4.5)
      }
      // The sidebar carries its own texts: a cool base's is night in Light.
      for (const fill of ["--sidebar", "--sidebar-accent"]) {
        const bg = resolve(token(fill), token)
        expect(
          contrast(resolve(token("--sidebar-foreground"), token), bg)
        ).toBeGreaterThanOrEqual(7)
        expect(
          contrast(resolve(token("--sidebar-muted"), token), bg)
        ).toBeGreaterThanOrEqual(4.5)
      }
    }
  )

  it.each(
    GRAY_IDS.flatMap((gray) => CONTRAST_IDS.map((level) => [gray, level] as const))
  )("%s %s: Light has a white sidebar, Dual the base's night one and a coloured page", (gray, level) => {
    const light = tokensOf(DEFAULT_THEME, "light", gray, level)
    const dual = tokensOf(DEFAULT_THEME, "dual", gray, level)
    expect(resolve(light("--sidebar"), light)[0]).toBe(1)
    expect(resolve(dual("--sidebar"), dual)[0]).toBeLessThan(0.3)
    // Cards and text are the same; Dual's page is deeper and more coloured.
    for (const name of ["--card", "--foreground", "--on-card-wash"])
      expect(resolve(dual(name), dual)).toEqual(resolve(light(name), light))
    const [pale, deep] = [light, dual].map((t) => resolve(t("--background"), t))
    expect(deep[0]).toBeLessThan(pale[0] - 0.03)
    if (gray !== "graphite") expect(deep[1]).toBeGreaterThan(pale[1] * 2)
  })

  it.each(MODES)("%s: crisp, balanced and soft really differ in contrast", (mode) => {
    const at = (level: ContrastId, name: string) => {
      const token = tokensOf(DEFAULT_THEME, mode, DEFAULT_GRAY, level)
      return contrast(resolve(token(name), token), resolve(token("--card"), token))
    }
    for (const name of ["--foreground", "--muted-foreground", "--placeholder", "--input"]) {
      expect(at("crisp", name), name).toBeGreaterThan(at("balanced", name) * 1.1)
      expect(at("balanced", name), name).toBeGreaterThan(at("soft", name) * 1.1)
    }
  })

  it.each(MODES.flatMap((mode) => THEME_IDS.map((id) => [mode, id] as const)))(
    "%s %s: no selection fill on rows or choice cards (checkbox/outline carries selection)",
    (mode, id) => {
      const token = tokensOf(id, mode)
      expect(() => token("--table-selected")).toThrow()
      expect(() => token("--primary-tint")).toThrow()
      expect(token("--state-selected")).toContain("var(--press-ink)")
    }
  )

  it.each(
    LOOKS.flatMap(([mode, surface, level]) =>
      THEME_IDS.map((id) => [id, mode, surface, level] as const)
    )
  )(
    "%s %s %s %s: sidebar ring is in sRGB gamut and clears 3:1 on sidebar and active item",
    (id, mode, surface, level) => {
      const token = tokensOf(id, mode, surface, level)
      const sbRing = resolve(token("--sidebar-ring"), token)
      expect(inGamut(sbRing), `${id} ${mode} ${surface} ${level}: sidebar-ring in sRGB`).toBe(true)
      for (const fill of ["--sidebar", "--sidebar-accent"])
        expect(
          contrast(sbRing, resolve(token(fill), token)),
          `${id} ${mode} ${surface} ${level}: sidebar-ring vs ${fill}`
        ).toBeGreaterThanOrEqual(3.0)
    }
  )

  it.each(LOOKS)(
    "%s %s %s: syntax tokens are in sRGB gamut and clear 4.5:1 on card",
    (mode, surface, level) => {
      const token = tokensOf(DEFAULT_THEME, mode, surface, level)
      const card = resolve(token("--card"), token)
      for (const name of [
        "--syntax-fn",
        "--syntax-keyword",
        "--syntax-string",
        "--syntax-number",
      ]) {
        const col = resolve(token(name), token)
        expect(inGamut(col), `${mode} ${name} in sRGB`).toBe(true)
        expect(contrast(col, card), `${mode} ${name} vs card`).toBeGreaterThanOrEqual(4.5)
      }
    }
  )

  it.each(LOOKS)(
    "%s %s %s: clear chart grey steps and 3:1 status marks",
    (mode, surface, level) => {
      const token = tokensOf("ash", mode, surface, level)
      const card = resolve(token("--card"), token)
      const greys = ["--chart-1", "--chart-2", "--chart-3", "--chart-4"].map(
        (name) => resolve(token(name), token)
      )
      let previous: Oklch | null = null
      for (const [i, grey] of greys.entries()) {
        // The first two are marks (3:1); the rest are paler (their values are
        // in the legend and figures), only distinct.
        if (i < 2)
          expect(
            contrast(grey, card),
            `${mode}: chart-${i + 1} vs card`
          ).toBeGreaterThanOrEqual(3)
        if (previous)
          expect(
            Math.abs(grey[0] - previous[0]),
            `${mode}: chart-${i + 1} step`
          ).toBeGreaterThanOrEqual(0.07)
        previous = grey
      }
      for (const name of ["--warn", "--destructive"])
        expect(
          contrast(resolve(token(name), token), card),
          `${mode}: ${name} vs card`
        ).toBeGreaterThanOrEqual(3)
    }
  )

  it.each(MODES)(
    "%s: Warning sits a clear lightness step from Critical",
    (mode) => {
      const token = tokensOf(DEFAULT_THEME, mode)
      const warn = resolve(token("--warn"), token)
      const danger = resolve(token("--destructive"), token)
      expect(warn[0] - danger[0]).toBeGreaterThanOrEqual(0.08)
      expect(distance(warn, danger)).toBeGreaterThan(0.15)
    }
  )

  it("no theme sets a status colour (statuses never move)", () => {
    const own = THEME_RULES.filter((rule) => /data-theme="/.test(rule.selector))
    expect(own.length).toBeGreaterThanOrEqual(THEME_IDS.length * 2)
    for (const { selector, tokens } of own)
      expect(
        tokens.map(([name]) => name).filter((n) => STATUS_TOKEN.test(n)),
        selector
      ).toEqual([])
  })

  it("status colours are generated once per mode, never hand-set in app/kit.css", () => {
    const kit = readFileSync(join(process.cwd(), "app/kit.css"), "utf8")
    expect(kit).not.toMatch(/^\s+--(ok|warn|info|danger)(-fg|-bg)?:\s/m)
    expect(kit).not.toMatch(/^\s+--chart-(ok|warn|info|danger):\s/m)
    const themes = readFileSync(join(process.cwd(), "app/themes.css"), "utf8")
    expect(themes.match(/^  --ok-fg: /gm)?.length).toBe(2)
    expect(themes.match(/^  --destructive: /gm)?.length).toBe(2)
  })

  it.each(MODES)(
    "%s: the status colours are identical in every accent",
    (mode) => {
      const names = [
        ...STATUS,
        "--ok-fg",
        "--warn-fg",
        "--danger-fg",
        "--info-fg",
      ]
      const seen = new Set(
        THEME_IDS.map((id) => names.map(tokensOf(id, mode)).join(" | "))
      )
      expect(seen.size).toBe(1)
    }
  )
})
