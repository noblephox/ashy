import { expect, test } from "@playwright/test"

import {
  auditCells,
  auditCellTokens,
  auditColumnShares,
  auditFoldControls,
  auditRepeatedTitles,
  auditRowCursors,
  settle,
} from "./audit"
import { ALL_ROUTES } from "./routes"

/**
 * Widths are a sweep, not three breakpoints: fold/squeeze logic (OverflowList,
 * the column budget) breaks inside narrow bands between breakpoints.
 */
const WIDTHS = [
  1024, 1072, 1120, 1168, 1216, 1280, 1328, 1366, 1408, 1440, 1472, 1504, 1552,
  1600, 1920,
]

test.skip(({ isMobile }) => isMobile, "tables are cards on a phone")

for (const route of ALL_ROUTES) {
  test(`${route}: table cells contain their content, nothing overlaps inside them, weighted columns keep their shares`, async ({
    page,
  }) => {
    test.slow()
    await page.emulateMedia({ reducedMotion: "reduce" })
    await page.setViewportSize({ width: WIDTHS[0], height: 900 })
    await page.goto(route, { waitUntil: "networkidle" })
    // Every folded list is React's own now, not the first paint's stand-in.
    await expect(
      page.locator('[data-slot="overflow-list"]:visible > [data-fold-more]')
    ).toHaveCount(0, { timeout: 15_000 })
    // One line per kind of violation per column: how many rows, at which
    // widths, and the first example.
    const seen = new Map<
      string,
      { example: string; rows: Set<string>; widths: Set<number> }
    >()
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 900 })
      await settle(page)
      for (const issue of [
        ...(await auditCells(page)),
        ...(await auditColumnShares(page)),
        ...(await auditFoldControls(page)),
        ...(await auditCellTokens(page)),
        ...(await auditRepeatedTitles(page)),
        ...(await auditRowCursors(page)),
      ]) {
        const row = / r(\d+) c/.exec(issue)?.[1] ?? ""
        const key = issue
          .replace(/ r\d+ c/, " c")
          .replace(/ "[^"]*"/g, "")
          .replace(/[\d.]+px/, "")
        const entry = seen.get(key) ?? {
          example: issue,
          rows: new Set(),
          widths: new Set(),
        }
        entry.rows.add(row)
        entry.widths.add(width)
        seen.set(key, entry)
      }
    }
    expect(
      Array.from(
        seen.values(),
        (v) =>
          `${v.example} (${v.rows.size} rows) @ ${[...v.widths].join(", ")}`
      )
    ).toEqual([])
  })
}
