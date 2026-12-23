// @vitest-environment node
import { readFileSync } from "node:fs"
import { join } from "node:path"

import tailwind from "@tailwindcss/postcss"
import postcss, { type Rule } from "postcss"
import { beforeAll, describe, expect, it } from "vitest"

import { ON_SURFACE } from "../scripts/palette/spec.mjs"

/*
 * What the surface rules cost, counted in the CSS the browser gets. A rule that
 * ends in `> *` is tried on every element of a page at every restyle, so their
 * number is the price of a click. Milliseconds would depend on the machine.
 */
describe("the surface rules stay cheap", () => {
  const rules: Rule[] = []

  beforeAll(async () => {
    const from = join(process.cwd(), "app", "globals.css")
    const { root } = await postcss([tailwind({ optimize: { minify: false } })]).process(readFileSync(from, "utf8"), { from })
    root.walkRules((rule) => void rules.push(rule))
  }, 60_000)

  const sets = (rule: Rule) =>
    rule.nodes.flatMap((node) => (node.type === "decl" && node.prop.startsWith("--") ? [node.prop] : []))
  const triedOnEverything = (rule: Rule) => rule.selector.startsWith(":where(") && /> \*\)/.test(rule.selector)

  it("every fill is laid in the same one rule", () => {
    const laying = rules.filter((rule) => triedOnEverything(rule) && sets(rule).includes("--state-hover"))
    expect(laying).toHaveLength(1)
    expect(sets(laying[0])).toEqual(Object.keys(ON_SURFACE))
  })

  it("few rules are tried on every element to set tokens", () => {
    const tried = rules.filter((rule) => triedOnEverything(rule) && sets(rule).some((name) => !name.startsWith("--tw-")))
    expect(tried.length).toBeGreaterThan(0)
    expect(tried.length).toBeLessThanOrEqual(24)
  })

  it("reduced motion starts no transitions at all", () => {
    // A duration without a property means "all": every element would start some.
    const everywhere: Rule[] = []
    postcss.parse(readFileSync(join(process.cwd(), "app", "kit.css"), "utf8")).walkAtRules("media", (media) => {
      if (!media.params.includes("prefers-reduced-motion: reduce")) return
      media.walkRules((rule) => void (rule.selectors.includes("::before") && everywhere.push(rule)))
    })
    const transitions = everywhere.flatMap((rule) =>
      rule.nodes.flatMap((node) => (node.type === "decl" && node.prop.startsWith("transition") ? [node.toString()] : []))
    )
    expect(transitions).toEqual(["transition: none !important"])
  })
})
