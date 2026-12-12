import { readFileSync } from "node:fs"
import { join } from "node:path"

import { describe, expect, it } from "vitest"

import {
  BASE_IDS,
  CONTRASTS,
  DEFAULT_BASE,
  DEFAULT_CONTRAST,
  DEFAULT_INTENSITY,
  DEFAULT_THEME,
  INTENSITIES,
  INTENSITY_SCALE,
  THEME_IDS,
  type BaseId,
  type Contrast,
  type Intensity,
  type ThemeId,
} from "@/lib/themes"

/*
 * Colour rules that must hold for every accent x base x mode, whatever its
 * colours are: the chart ink never reads as a status, buttons and surfaces
 * clear WCAG AA, focus rings clear WCAG 1.4.11, and status colours are the
 * same everywhere. Reads the CSS itself.
 */

const STATUS = ["--ok", "--warn", "--destructive", "--info"] as const
const STATUS_TOKEN = /^--(ok|warn|info|danger)(-|$)|^--destructive$/
const MODES = ["light", "dark"] as const
type Mode = (typeof MODES)[number]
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

/** The tokens of `<html class={mode} data-theme={theme} data-base={base} data-intensity={intensity}>`, as the cascade picks them. */
function tokensOf(
  theme: ThemeId,
  mode: Mode,
  base: BaseId = DEFAULT_BASE,
  intensity: Intensity = DEFAULT_INTENSITY,
  contrast: Contrast = DEFAULT_CONTRAST
) {
  const root = document.createElement("html")
  root.className = mode
  root.dataset.theme = theme
  root.dataset.base = base
  root.dataset.intensity = intensity
  root.dataset.contrast = contrast
  const won = new Map<string, { value: string; weight: number }>()
  for (const rule of RULES)
    for (const raw of rule.selector.split(",").map((s) => s.trim())) {
      // :where(...) matches like its argument with zero specificity.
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
    if (!token) throw new Error(`${theme}/${base} ${mode}: no ${name}`)
    return token.value
  }
}

type Oklch = [l: number, c: number, h: number]

function evalCalc(expr: string): number {
  const clean = expr.trim()
  if (/^-?[\d.]+$/.test(clean)) return Number(clean)
  const addSub = clean.match(/^(-?[\d.]+)\s*([+-])\s*(-?[\d.]+)$/)
  if (addSub) {
    const a = Number(addSub[1])
    const b = Number(addSub[3])
    return addSub[2] === "+" ? a + b : a - b
  }
  const factors = clean.split(/\s*\*\s*/)
  if (factors.length > 1 && factors.every((f) => /^-?[\d.]+$/.test(f))) {
    return factors.reduce((acc, f) => acc * Number(f), 1)
  }
  throw new Error(`cannot evaluate calc(${expr})`)
}

/** Splits on spaces outside parentheses: "var(--x) l calc(c * 0.6) h" -> 4 parts. */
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

/** One channel of a relative colour: a number, l/c/h, calc(...) or min(...). */
function channel(
  expr: string,
  [l, c, h]: Oklch,
  token: (name: string) => string
): number {
  const e = expr
    .replace(/var\((--[\w-]+)\)/g, (_, name) => token(name))
    .replace(/\bl\b/g, num(l))
    .replace(/\bc\b/g, num(c))
    .replace(/\bh\b/g, num(h))
  if (/^-?[\d.]+$/.test(e)) return Number(e)
  const calc = e.match(/^calc\((.+)\)$/)
  if (calc) return evalCalc(calc[1])
  const min = e.match(/^min\(([^,]+),([^)]+)\)$/)
  if (min) return Math.min(Number(min[1]), Number(min[2]))
  throw new Error(`cannot read the channel ${expr}`)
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
    // Mixing with achromatic black/white keeps the chromatic hue cleanly.
    const l = a[0] * pct + b[0] * (1 - pct)
    const c = a[1] * pct + b[1] * (1 - pct)
    const h = a[1] > 0 ? a[2] : b[2]
    return [l, c, h]
  }
  if (text.startsWith("oklch(from ")) {
    const [source, ...channels] = splitTop(text.slice(11, -1))
    const from = resolve(source, token)
    const [l, c, h] = channels.map((expr) => channel(expr, from, token))
    return [l, c, h]
  }
  const flat = text.replace(/var\((--[\w-]+)\)/g, (_, name) => token(name))
  if (flat !== text) return resolve(flat, token)
  const evaluated = text.replace(/calc\(([^()]+)\)/g, (_, inner) =>
    String(evalCalc(inner))
  )
  const plain = evaluated.match(
    /^oklch\(\s*(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s*\)$/
  )
  if (!plain) throw new Error(`cannot read the colour ${value}`)
  return [Number(plain[1]), Number(plain[2]), Number(plain[3])]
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
  it.each(THEME_IDS.flatMap((id) => MODES.map((mode) => [id, mode] as const)))(
    "%s %s: chart ink, primary ink, and focus ring pass on all 28 bases (suggested or not) at every contrast and intensity",
    (id, mode) => {
      for (const base of BASE_IDS)
      for (const level of CONTRASTS)
      for (const intensity of INTENSITIES) {
        const token = tokensOf(id, mode, base, intensity, level)
        const card = resolve(token("--card"), token)
        const ink = resolve(token("--chart-value"), token)
        for (const name of STATUS)
          expect(
            distance(ink, resolve(token(name), token)),
            `${id}/${base}/${level}/${intensity} ${mode}: distance from ${name}`
          ).toBeGreaterThan(0.1)
        expect(
          contrast(ink, card),
          `${id}/${base}/${level}/${intensity} ${mode}: chart-value vs card`
        ).toBeGreaterThanOrEqual(4.5)
        expect(
          contrast(
            resolve(token("--primary"), token),
            resolve(token("--primary-foreground"), token)
          ),
          `${id}/${base}/${level}/${intensity} ${mode}: primary vs primary-foreground`
        ).toBeGreaterThanOrEqual(4.5)
        expect(
          contrast(
            resolve(token("--primary-hover"), token),
            resolve(token("--primary-foreground"), token)
          ),
          `${id}/${base}/${level}/${intensity} ${mode}: primary-hover vs primary-foreground`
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
            `${id}/${base}/${level}/${intensity} ${mode}: ring vs ${ringSurface}`
          ).toBeGreaterThanOrEqual(3.0)
        }
      }
    }
  )

  it.each(
    BASE_IDS.flatMap((base) =>
      CONTRASTS.flatMap((level) =>
        MODES.map((mode) => [base, level, mode] as const)
      )
    )
  )(
    "base %s, %s contrast, %s: foreground (AAA) and muted-foreground (AA) hold on all surfaces",
    (base, level, mode) => {
      const token = tokensOf(
        DEFAULT_THEME,
        mode,
        base,
        DEFAULT_INTENSITY,
        level
      )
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
          `${base}/${level} ${mode}: foreground on ${surface}`
        ).toBeGreaterThanOrEqual(7.0)
        expect(
          contrast(mutedFg, bg),
          `${base}/${level} ${mode}: muted-foreground on ${surface}`
        ).toBeGreaterThanOrEqual(4.5)
      }
    }
  )

  it.each(INTENSITIES)(
    "intensity %s scales the accent and chart chroma as lib/themes.ts says",
    (intensity) => {
      const scale = INTENSITY_SCALE[intensity]
      for (const id of THEME_IDS) {
        const vivid = tokensOf(id, "light", DEFAULT_BASE, "vivid")
        const token = tokensOf(id, "light", DEFAULT_BASE, intensity)
        for (const [name, k] of [
          ["--primary", scale.accent],
          ["--ring", scale.accent],
          ["--chart-1", scale.chart],
        ] as const) {
          const [l, c, h] = resolve(token(name), token)
          const [vl, vc, vh] = resolve(vivid(name), vivid)
          expect([l, h], `${id} ${name}`).toEqual([vl, vh])
          expect(c, `${id} ${name}`).toBeCloseTo(vc * k, 5)
        }
      }
    }
  )

  it("themes set raw --theme-* accents; the derived accent rule has zero specificity so a pasted preset's own --primary wins", () => {
    const derived = THEME_RULES.filter((rule) =>
      rule.tokens.some(([name]) => name === "--primary")
    )
    expect(derived).toHaveLength(1)
    for (const part of derived[0].selector.split(","))
      expect(part.trim()).toMatch(/^:where\(/)
  })

    it.each(MODES)(
    "%s: every base at the same contrast has the same canvas lightness",
    (mode) => {
      for (const level of CONTRASTS) {
        const canvas = new Set(
          BASE_IDS.map((base) => {
            const token = tokensOf(
              DEFAULT_THEME,
              mode,
              base,
              DEFAULT_INTENSITY,
              level
            )
            return resolve(token("--background"), token)[0].toFixed(4)
          })
        )
        expect([...canvas], `${mode} ${level}`).toHaveLength(1)
      }
    }
  )

  it("the ink stays clear of every status whatever hue a theme picks", () => {
    for (const mode of MODES) {
      const token = tokensOf(DEFAULT_THEME, mode)
      for (let hue = 0; hue < 360; hue += 5) {
        const tinted = (name: string) =>
          name === "--chart-1" ? `oklch(0.6 0.25 ${hue})` : token(name)
        const ink = resolve(tinted("--chart-value"), tinted)
        for (const name of STATUS)
          expect(
            distance(ink, resolve(token(name), token)),
            `${mode}, hue ${hue}: distance from ${name}`
          ).toBeGreaterThan(0.1)
      }
    }
  })

  it("no theme or base sets a status colour or its own chart ink", () => {
    const own = THEME_RULES.filter((rule) =>
      /data-theme="|data-base[=^$]/.test(rule.selector)
    )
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
    "%s: the status colours are the same in every theme",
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
