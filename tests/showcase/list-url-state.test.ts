import { readdirSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"

/**
 * A list keeps what the reader set across a reload
 * (.agents/skills/ashy/SKILL.md §4): on every screen, filters come from
 * `useSearchState` and a `DataTable` has `urlState`. The docs pages and the
 * studio are showcases, not screens.
 */
const SHOWCASES = ["app/(docs)", "app/studio"]

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (SHOWCASES.includes(path)) return []
    if (statSync(path).isDirectory()) return files(path)
    return path.endsWith(".tsx") ? [path] : []
  })
}

const screens = files("app").map((path) => ({
  path,
  source: readFileSync(path, "utf8"),
}))

describe("list state lives in the URL", () => {
  it("every DataTable on a screen has urlState", () => {
    const tables = screens.filter(({ source }) => /<DataTable\b/.test(source))
    expect(tables.length).toBeGreaterThan(5)
    const without = tables
      .filter(
        ({ source }) =>
          (source.match(/<DataTable\b/g) ?? []).length !==
          (source.match(/^\s+urlState\b/gm) ?? []).length
      )
      .map(({ path }) => path)
    expect(without).toEqual([])
  })

  it("every screen with a FilterBar reads its filters with useSearchState", () => {
    const filtered = screens.filter(({ source }) => /<FilterBar\b/.test(source))
    expect(filtered.length).toBeGreaterThan(5)
    const local = filtered
      .filter(({ source }) => !/\buseSearchState\(/.test(source))
      .map(({ path }) => path)
    expect(local).toEqual([])
  })
})
