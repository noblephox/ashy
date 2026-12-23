import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"

import { describe, expect, it } from "vitest"

/**
 * Chromium lays a stretched column that may wrap out again for every grid
 * around it. In a page with a few grids inside each other that never ended:
 * /components/tables/matrix hung, with no script running. So no class string
 * has both, and no rule in the stylesheet wraps a column.
 */
const files = ["components", "app"].flatMap((dir) =>
  readdirSync(join(process.cwd(), dir), { recursive: true, encoding: "utf8" })
    .filter((file) => /\.tsx?$/.test(file))
    .map((file) => join(dir, file))
)
const wrapsAColumn = (classes: string) => {
  const names = classes.split(/\s+/).map((name) => name.split(":").at(-1))
  return names.includes("flex-col") && names.includes("flex-wrap")
}

describe("layout cost", () => {
  it("no flex column wraps", () => {
    expect(wrapsAColumn("flex sm:flex-col flex-wrap")).toBe(true)
    const found = files.flatMap((file) =>
      [...readFileSync(file, "utf8").matchAll(/(["'`])((?:(?!\1)[^\n])*)\1/g)]
        .filter(([, , text]) => wrapsAColumn(text))
        .map(([, , text]) => `${file}: ${text.slice(0, 80)}`)
    )
    expect(found).toEqual([])
    const css = readFileSync(join(process.cwd(), "app/kit.css"), "utf8")
    expect(css).not.toMatch(
      /flex-flow:[^;]*column[^;]*wrap|flex-flow:[^;]*wrap[^;]*column/
    )
  })
})
