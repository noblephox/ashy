import { existsSync, globSync, readFileSync } from "node:fs"
import { expect, it } from "vitest"

/**
 * A panel deletes the showcase by one list of folders
 * (docs/BUILDING_WITH_ASHY.md §1 step 6), and everything left still builds
 * and passes. So whatever needs the docs, the demo or the examples stands in
 * one of these folders, this file included.
 */
const SHOWCASE = [
  "app/(docs)",
  "app/demo",
  "app/mock-backend",
  "components/docs",
  "components/examples",
  "tests/showcase",
  "e2e",
]
const leaves = (file: string) =>
  SHOWCASE.some((dir) => file.startsWith(`${dir}/`))

/** A path into one of them, imported or read. A lint fixture is only a name,
 *  and asking whether a folder is there needs none. */
const INTO = new RegExp(
  `(?<!existsSync\\()["'\`](?:@/|(?:\\.\\.?/)*)(?:${SHOWCASE.map((dir) =>
    dir.replace(/[()]/g, "\\$&")
  ).join("|")})(?:/(?!["'\`])(?![^"'\`]*fixture)|["'\`])`
)

it("the guide names every folder of the showcase", () => {
  const guide = readFileSync("docs/BUILDING_WITH_ASHY.md", "utf8")
  const step = guide.split("\n").find((line) => line.includes("rm -r "))
  for (const dir of SHOWCASE) {
    expect(existsSync(dir), dir).toBe(true)
    expect(step, dir).toMatch(
      new RegExp(`(^|[\\s"'])${dir.replace(/[()]/g, "\\$&")}($|[\\s"'])`)
    )
  }
})

it("nothing that stays in a panel needs a file that goes", () => {
  const stay = globSync(
    "{app,components,hooks,lib,tests}/**/*.{ts,tsx,css}"
  ).filter((file) => !leaves(file))
  expect(stay.length).toBeGreaterThan(200)
  const tied = stay.filter((file) =>
    INTO.test(readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, ""))
  )
  expect(tied, "move it, or the case that needs it, to tests/showcase/").toEqual(
    []
  )
})
