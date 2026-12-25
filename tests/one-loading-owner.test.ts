import { globSync, readFileSync } from "node:fs"
import { dirname } from "node:path"
import { describe, expect, it } from "vitest"

/**
 * One owner of a page's wait (docs/DESIGN_GUIDELINES.md §7, Tier 3): a second
 * one shows its skeleton before or after the first. What that looks like in a
 * browser is e2e/one-skeleton.spec.ts.
 */
describe("one owner of the wait", () => {
  const loadings = globSync("app/**/loading.tsx")

  it("no loading.tsx stands above another", () => {
    expect(loadings.length).toBeGreaterThan(0)
    const above = loadings.filter((file) =>
      loadings.some(
        (other) => other !== file && other.startsWith(`${dirname(file)}/`)
      )
    )
    expect(above).toEqual([])
  })

  it("no page draws its loading.tsx a second time", () => {
    const twice = globSync("app/**/page.tsx").filter((file) =>
      /from "[^"]*\/loading"/.test(readFileSync(file, "utf8"))
    )
    expect(twice).toEqual([])
  })
})
