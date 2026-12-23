import { expect, test } from "@playwright/test"

/**
 * Optical centring in table rows (docs/DESIGN_GUIDELINES.md §6): letters and
 * inline boxes sit on the visible row's centre (the 43px above the rule).
 * Measured in the browser, since only a real layout has font metrics.
 */
test("row text and boxes sit on the row's centre", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "the desktop table")
  await page.goto("/demo/items")
  const table = page.getByRole("table", { name: "Workspace items" })
  await expect(table.locator("tbody tr").first()).toBeVisible()
  const offsets = await table.evaluate((t: HTMLTableElement) => {
    const ctx = document.createElement("canvas").getContext("2d")!
    const row = t.tBodies[0].rows[0]
    const firstCell = row.cells[0]
    const r = firstCell.getBoundingClientRect()
    const borderBottom =
      parseFloat(getComputedStyle(firstCell).borderBottomWidth) || 0
    const mid = r.top + (r.height - borderBottom) / 2
    const text: number[] = []
    const boxes: number[] = []
    for (const cell of Array.from(row.cells)) {
      if (cell.getBoundingClientRect().width === 0) continue
      const walk = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT)
      for (let n = walk.nextNode(); n; n = walk.nextNode()) {
        const el = n.parentElement!
        if (!n.textContent?.trim() || el.closest(".sr-only,[aria-hidden=true]"))
          continue
        if (el.closest(".inline-flex")) continue
        const cs = getComputedStyle(el)
        ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`
        const m = ctx.measureText("H")
        const range = document.createRange()
        range.selectNodeContents(n)
        const rect = range.getClientRects()[0]
        if (!rect) continue
        const content = m.fontBoundingBoxAscent + m.fontBoundingBoxDescent
        const baseline =
          rect.top + (rect.height - content) / 2 + m.fontBoundingBoxAscent
        text.push(baseline - m.actualBoundingBoxAscent / 2 - mid)
      }
      for (const box of Array.from(
        cell.querySelectorAll<HTMLElement>(
          "[data-slot=badge],[data-slot=tag],[data-slot=row-menu],[role=checkbox]"
        )
      )) {
        const b = box.getBoundingClientRect()
        if (b.width === 0 && b.height === 0) continue
        boxes.push((b.top + b.bottom) / 2 - mid)
      }
    }
    return { text, boxes, height: r.height }
  })
  expect(offsets.height).toBe(44)
  expect(offsets.text.length).toBeGreaterThan(2)
  // Letters: within a pixel (the font-box centring left them ~2px low).
  for (const off of offsets.text) expect(Math.abs(off)).toBeLessThanOrEqual(1)
  for (const off of offsets.boxes)
    expect(Math.abs(off)).toBeLessThanOrEqual(0.5)
})

/**
 * Firefox does not trim (`text-box`) a box with `overflow: hidden`, so there a
 * name beside an id hung 6px low and lost its descenders. CI has no Firefox
 * and one rule is not worth a whole browser: this checks the cause, which every
 * engine reports.
 */
test("a name beside an id is cut with overflow clip, which Firefox can trim", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "the desktop table")
  await page.goto("/demo/executions")
  const names = page.locator('td [data-slot="name-line"] .truncate')
  await expect(names.first()).toBeVisible()
  const overflow = await names.evaluateAll((all) => [
    ...new Set(all.map((el) => getComputedStyle(el).overflow)),
  ])
  expect(overflow).toEqual(["clip"])
})

test("a number or date in its own element is level with plain text in its row", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "the desktop table")
  await page.goto("/demo/executions")
  const rows = page.locator("tbody tr")
  await expect(rows.first().locator('td[data-col-id="firedAt"]')).toBeVisible()
  // A tenth of a pixel apart is enough to be painted a whole pixel apart.
  const apart = await rows.evaluateAll((all) =>
    all.map((row) => {
      const tops = ["records", "durationSec", "firedAt"].map((id) => {
        const cell = row.querySelector(`td[data-col-id="${id}"]`)!
        const range = document.createRange()
        range.selectNodeContents(
          document.createTreeWalker(cell, NodeFilter.SHOW_TEXT).nextNode()!
        )
        return range.getBoundingClientRect().top
      })
      return Math.max(...tops) - Math.min(...tops)
    })
  )
  expect(apart.length).toBeGreaterThan(5)
  expect(Math.max(...apart)).toBeLessThan(0.05)
})
