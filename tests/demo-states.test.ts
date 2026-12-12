import { readdirSync, readFileSync } from "node:fs"
import path from "node:path"

import { describe, expect, it } from "vitest"

const ROOT = path.resolve(__dirname, "..")
const SCREENS = path.join(ROOT, "app/demo/(ashy)/_components")

/**
 * "Empty is not no-matches" (docs › States): a screen says NoMatches only
 * when a filter is set; with no filter and no records it says what would be
 * here (an EmptyState, or the table's own empty line) and offers the next
 * action. So every NoMatches in a demo screen is the "filters set" branch of
 * a conditional, never the only thing an empty list can show.
 */
describe("demo screens: empty states", () => {
  it("every NoMatches is the filtered branch of a conditional", () => {
    const bare: string[] = []
    for (const file of readdirSync(SCREENS)) {
      if (!file.endsWith(".tsx")) continue
      const lines = readFileSync(path.join(SCREENS, file), "utf8").split("\n")
      lines.forEach((line, index) => {
        if (!line.includes("<NoMatches")) return
        // The line just above opens the branch on a filter being set:
        // `activeFilters > 0 ? (` or `q ? (` (the search is the filter).
        const condition = lines[index - 1] ?? ""
        if (!/(?:[aA]ctiveFilters\b.*|\bq\s*)\?\s*\(\s*$/.test(condition)) {
          bare.push(`${file}:${index + 1}`)
        }
      })
    }
    expect(bare).toEqual([])
  })
})
