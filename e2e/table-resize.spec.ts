import { expect, test } from "@playwright/test"

/**
 * A table resizes without a flicker (docs/KIT_MAP.md, "Tables"): while the
 * sidebar opens or closes, no row changes height in any frame. Chip lists
 * re-fold in the frame the width changes and never wrap in a cell.
 */
test.skip(({ isMobile }) => isMobile, "the sidebar is a sheet on a phone")

for (const route of ["/demo/executions", "/demo/items", "/demo/policies"]) {
  test(`${route}: rows keep their height on every frame of a sidebar toggle`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(route, { waitUntil: "networkidle" })
    await page.waitForTimeout(800)
    for (const direction of ["collapse", "expand"]) {
      await page.evaluate(() => {
        const table = document.querySelector("table")!
        const heights = () =>
          Array.from(table.querySelectorAll("tbody tr"), (row) =>
            Math.round(row.getBoundingClientRect().height)
          ).join(",")
        const state = { first: heights(), changed: [] as string[], done: false }
        ;(window as unknown as { __rows: typeof state }).__rows = state
        const start = performance.now()
        const tick = (now: number) => {
          const current = heights()
          if (current !== state.first)
            state.changed.push(`${Math.round(now - start)}ms: ${current}`)
          if (now - start < 700) requestAnimationFrame(tick)
          else state.done = true
        }
        requestAnimationFrame(tick)
      })
      await page.locator('[data-slot="sidebar-trigger"]').first().click()
      await page.waitForFunction(
        () => (window as unknown as { __rows: { done: boolean } }).__rows.done
      )
      const changed = await page.evaluate(
        () =>
          (window as unknown as { __rows: { changed: string[] } }).__rows
            .changed
      )
      expect(
        changed,
        `${direction}: frames where a row changed height`
      ).toEqual([])
    }
  })
}
