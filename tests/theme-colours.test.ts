import { readFileSync } from "node:fs"
import { join } from "node:path"

import { describe, expect, it } from "vitest"

import {
  DEFAULT_GRAY,
  DEFAULT_THEME,
  GRAY_IDS,
  THEME_IDS,
  type GrayId,
  type ThemeId,
} from "@/lib/themes"

/*
 * Colour rules that must hold for every accent in Light and Dark mode:
 * primary ink & hover clear WCAG AA, focus rings clear WCAG 1.4.11,
 * text & muted text clear AAA / AA on every surface, chart ink never reads
 * as a status, and status colours are identical across every accent.
 * Reads app/themes.css and app/kit.css directly.
 */

const STATUS = ["--ok", "--warn", "--destructive", "--info"] as const
const STATUS_TOKEN = /^--(ok|warn|info|danger)(-|$)|^--destructive$/
const MODES = ["light", "dark"] as const
type Mode = (typeof MODES)[number]
/** Every neutral scale in both modes. */
const LOOKS: (readonly [Mode, GrayId])[] = MODES.flatMap((mode) =>
  GRAY_IDS.map((gray) => [mode, gray] as const)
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

function tokensOf(theme: ThemeId, mode: Mode, surface: GrayId = DEFAULT_GRAY) {
  const root = document.createElement("html")
  root.className = mode
  root.dataset.theme = theme
  root.dataset.gray = surface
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
    /^color-mix\(\s*in oklch\s*,\s*(.+?)\s+([\d.]+)%\s*,\s*(.+)\s*\)$/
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
  it.each(
    LOOKS.flatMap(([mode, surface]) =>
      THEME_IDS.map((id) => [id, mode, surface] as const)
    )
  )(
    "%s %s %s: primary ink, hover, focus ring, and chart ink pass WCAG & status separation",
    (id, mode, surface) => {
      const token = tokensOf(id, mode, surface)
      const card = resolve(token("--card"), token)
      const ink = resolve(token("--chart-value"), token)
      for (const name of STATUS)
        expect(
          distance(ink, resolve(token(name), token)),
          `${id} ${mode}: chart-value distance from ${name}`
        ).toBeGreaterThan(0.1)
      expect(
        contrast(ink, card),
        `${id} ${mode}: chart-value vs card`
      ).toBeGreaterThanOrEqual(4.5)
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
    "%s %s: foreground (AAA) and muted-foreground (AA) hold on every surface plane",
    (mode, surface) => {
      const token = tokensOf(DEFAULT_THEME, mode, surface)
      const fg = resolve(token("--foreground"), token)
      const mutedFg = resolve(token("--muted-foreground"), token)
      for (const surface of [
        "--background",
        "--sidebar",
        "--card",
        "--popover",
        "--muted",
        "--secondary",
        "--accent",
        "--sidebar-accent",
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
    }
  )

  it.each(LOOKS)(
    "%s %s: Ash draws a neutral chart ink, clear chart grey steps, and 3:1 status marks",
    (mode, surface) => {
      const token = tokensOf(DEFAULT_THEME, mode, surface)
      const card = resolve(token("--card"), token)
      const ink = resolve(token("--chart-value"), token)
      const fg = resolve(token("--foreground"), token)
      expect(ink[1], `${mode}: ink chroma`).toBeLessThanOrEqual(
        Math.max(fg[1], card[1]) + 1e-6
      )
      const greys = ["--chart-ink-2", "--chart-ink-3", "--chart-ink-4"].map(
        (name) => resolve(token(name), token)
      )
      let previous = ink
      for (const [i, grey] of greys.entries()) {
        // ink-2 is a mark (3:1); in Light, ink-3 and ink-4 are paler context
        // steps (their values are in the legend and figures), only distinct.
        if (i === 0 || mode === "dark")
          expect(
            contrast(grey, card),
            `${mode}: ink-${i + 2} vs card`
          ).toBeGreaterThanOrEqual(3)
        expect(
          Math.abs(grey[0] - previous[0]),
          `${mode}: ink-${i + 2} step`
        ).toBeGreaterThanOrEqual(i === 0 ? 0.09 : 0.045)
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

  it.each(LOOKS)(
    "%s %s: a faint tint at most, cards apart from the canvas, hover apart from cards",
    (mode, gray) => {
      const token = tokensOf(DEFAULT_THEME, mode, gray)
      const l = (name: string) => resolve(token(name), token)
      for (const name of ["--background", "--sidebar", "--card", "--muted"])
        expect(l(name)[1], `${gray}: ${name} chroma`).toBeLessThanOrEqual(
          gray === "gray" ? 0 : 0.012
        )
      const away = (a: string, b: string) => Math.abs(l(a)[0] - l(b)[0])
      expect(away("--card", "--background")).toBeGreaterThanOrEqual(0.015)
      expect(away("--muted", "--card")).toBeGreaterThanOrEqual(0.02)
    }
  )

  it("no theme sets a status colour or its own chart ink", () => {
    const own = THEME_RULES.filter((rule) => /data-theme="/.test(rule.selector))
    expect(own.length).toBeGreaterThanOrEqual(THEME_IDS.length * 2)
    for (const { selector, tokens } of own)
      expect(
        tokens
          .map(([name]) => name)
          .filter((n) => STATUS_TOKEN.test(n) || n === "--chart-value"),
        selector
      ).toEqual([])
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
