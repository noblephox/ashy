import { readFileSync } from "node:fs"
import { join } from "node:path"

import { describe, expect, it } from "vitest"

import { THEME_IDS } from "@/lib/themes"

/*
 * Colour rules that must hold for every theme, whatever its colours are:
 * the chart ink never reads as a status, it is legible on a card, and the
 * status colours are the same everywhere. Reads the CSS itself.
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

/** The tokens of `<html class={mode} data-theme={theme}>`, as the cascade picks them. */
function tokensOf(theme: string, mode: Mode) {
  const root = document.createElement("html")
  root.className = mode
  root.dataset.theme = theme
  const won = new Map<string, { value: string; weight: number }>()
  for (const rule of RULES)
    for (const selector of rule.selector.split(",").map((s) => s.trim())) {
      const single = selector.replace(/:root/g, "html")
      if (!/^[\w.[\]="-]+$/.test(single) || !root.matches(single)) continue
      for (const [name, value] of rule.tokens) {
        const w = weight(selector)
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

function resolve(value: string, token: (name: string) => string): Oklch {
  const flat = value.replace(/var\((--[\w-]+)\)/g, (_, name) => token(name))
  if (flat !== value) return resolve(flat, token)
  const relative = value.match(
    /^oklch\(from (oklch\(.+?\)) ([\d.]+) min\(c, ([\d.]+)\) h\)$/
  )
  if (relative) {
    const [, c, h] = resolve(relative[1], token)
    return [Number(relative[2]), Math.min(c, Number(relative[3])), h]
  }
  const plain = value
    .replace(/calc\(([\d.]+) \* ([\d.]+)\)/g, (_, a, b) => String(a * b))
    .match(/^oklch\(\s*([\d.]+) ([\d.]+) ([\d.]+)\s*\)$/)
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
    "%s %s: the chart ink is not a status colour, and shows on a card",
    (id, mode) => {
      const token = tokensOf(id, mode)
      const ink = resolve(token("--chart-value"), token)
      for (const name of STATUS)
        expect(
          distance(ink, resolve(token(name), token)),
          `distance from ${name}`
        ).toBeGreaterThan(0.1)
      expect(
        contrast(ink, resolve(token("--card"), token))
      ).toBeGreaterThanOrEqual(4.5)
    }
  )

  it("the ink stays clear of every status whatever hue a theme picks", () => {
    for (const mode of MODES) {
      const token = tokensOf("neutral", mode)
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
