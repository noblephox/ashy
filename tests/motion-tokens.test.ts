import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"

import { cn } from "cn"
import { describe, expect, it } from "vitest"

import { DURATION, EASE_DRAWER, EASE_OUT } from "@/lib/motion"

/** docs/DESIGN_GUIDELINES.md, "Motion Budget": six speeds, two curves. */

const ROOT = process.cwd()
const css = readFileSync(join(ROOT, "app/kit.css"), "utf8")
const token = (name: string) =>
  css.match(new RegExp(`^  --${name}: ([^;]+);`, "m"))?.[1]

const sources = ["app", "components", "hooks"].flatMap((dir) =>
  readdirSync(join(ROOT, dir), { recursive: true, encoding: "utf8" })
    .filter((file) => /\.(tsx?|css)$/.test(file))
    .map((file) => join(dir, file))
)

const SPEEDS = "100|150|200|250|300|400"
/** What sets a speed or a curve by hand. Loops (spin, pulse) are not here. */
const BY_HAND = [
  new RegExp(
    `(?<![\\w-])(?:duration|delay)-(?!(?:0|${SPEEDS})(?![\\w.]))\\d[\\w.]*`,
    "g"
  ),
  /(?<![\w-])(?:duration|delay)-\[[^\]]*\d(?:ms|s)\b[^\]]*\]/g,
  /cubic-bezier\([^)]*\)/g,
  /(?<![\w-])ease-(?:in|in-out|linear|\[[^\]]*\])(?![\w-])/g,
  /\[(?:transition|animation):[^\]]*?(?<![\d.])[1-9]\d*m?s\b[^\]]*\]/g,
  /(?<![\w-])(?:transition|animation)(?:-duration|-delay)?:[^;{}]*?(?<![\w.-])[1-9]\d*m?s\b[^;{}]*/g,
]
/** Not a speed anyone sees: autofill's paint, the switch of the line under a title, the
 *  line that creeps while a page is on its way. */
const ALLOWED = /9999s|scroll-edge-t|progress-indeterminate 1\.4s|scale_20s/

describe("motion tokens", () => {
  it("are the same numbers in CSS and in scripts", () => {
    for (const ms of Object.values(DURATION))
      expect(token(`transition-duration-${ms}`)).toBe(`${ms}ms`)
    expect(css.match(/--transition-duration-\d+:/g)).toHaveLength(
      Object.keys(DURATION).length
    )
    expect(token("ease-out")).toBe(EASE_OUT)
    expect(token("ease-drawer")).toBe(EASE_DRAWER)
  })

  it("are the only speeds and curves in the kit and its screens", () => {
    const found = sources.flatMap((file) => {
      // Text on the docs pages is about motion; it sets none.
      if (file.endsWith("foundations/motion/page.tsx")) return []
      const text = readFileSync(join(ROOT, file), "utf8")
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/^\s*(?:\/\/|--(?:transition-duration|ease)-).*$/gm, "")
      // An `ease-in` in a class; in CSS the other rules read the whole line.
      const rules = file.endsWith(".css")
        ? BY_HAND.filter((rule) => !rule.source.includes("in-out"))
        : BY_HAND
      return rules
        .flatMap((rule) => text.match(rule) ?? [])
        .filter((hit) => !ALLOWED.test(hit))
        .map((hit) => `${file}: ${hit.replace(/\s+/g, " ").slice(0, 120)}`)
    })
    expect(found).toEqual([])
  })

  it("give way to a caller's own", () => {
    expect(cn("duration-150 ease-out", "duration-200")).toBe(
      "ease-out duration-200"
    )
    expect(cn("ease-out", "ease-(--ease-drawer)")).toBe("ease-(--ease-drawer)")
  })
})
