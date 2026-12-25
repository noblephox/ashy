import { expect, test, type Page } from "@playwright/test"

import { waitForHydration } from "./audit"

/**
 * Cards in columns side by side end on one line (MainAside, FormGrid,
 * SplitRow, CardGrid): the last card of the shorter column grows to the foot
 * of the longer one, with nothing in the room if need be. What is in it stays
 * at its top. In one column nothing is stretched.
 */
test.skip(({ isMobile }) => isMobile, "the columns stack on a phone")

const ROUTES = [
  "/demo/settings",
  "/demo/items/new",
  "/demo/items/item-001",
  "/demo/items/item-001/edit",
  "/demo/groups/new",
  "/demo/groups/grp-eu-payments",
  "/demo/reports/streams/str-001",
  "/demo/executions/US-EAST/run-0240",
  "/demo/stream",
  "/demo",
]

const feet = (page: Page) =>
  page.evaluate(() => {
    const out: string[] = []
    let rows = 0
    const box = (el: Element) => el.getBoundingClientRect()
    for (const grid of document.querySelectorAll(
      "[data-slot=form-grid],[data-slot=main-aside],[data-slot=split-row],[data-slot=card-grid]"
    )) {
      const cells = [...grid.children].filter(
        (el) => el.checkVisibility() && box(el).height > 0
      )
      // The last row of cells: level at the top, so side by side.
      const last = cells.filter(
        (el) => Math.abs(box(el).top - box(cells.at(-1)!).top) < 1
      )
      if (last.length < 2) continue
      rows++
      const ends = last.map((el) =>
        Math.max(
          ...[el, ...el.querySelectorAll("*")]
            .filter((x) => x.matches("[data-slot=card],.surface"))
            .map((x) => box(x).bottom)
        )
      )
      const off = Math.max(...ends) - Math.min(...ends)
      if (off > 0.6)
        out.push(`${grid.getAttribute("data-slot")}: ${off.toFixed(1)}px`)
    }
    return { rows, out }
  })

for (const route of ROUTES) {
  test(`${route}: columns side by side end on one line`, async ({ page }) => {
    // High enough for the sticky inspector to reach the end of its table.
    for (const width of [1024, 1280, 1440, 1920]) {
      await page.setViewportSize({ width, height: 1400 })
      await page.goto(route, { waitUntil: "networkidle" })
      await expect
        .poll(() => feet(page), { message: `${route} at ${width}px` })
        .toEqual({ rows: expect.any(Number), out: [] })
      expect((await feet(page)).rows).toBeGreaterThan(0)
    }
  })
}

test("what stands in a card that was stretched stays at its top", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.goto("/demo/groups/new", { waitUntil: "networkidle" })
  const gaps = await page
    .locator("[data-slot=form-grid] [data-slot=card]")
    .evaluateAll((cards) =>
      cards.map((card) => {
        const [head, content] = card.children
        return Math.round(
          content.getBoundingClientRect().top -
            head.getBoundingClientRect().bottom
        )
      })
    )
  expect(gaps.length).toBeGreaterThan(1)
  expect(new Set(gaps).size).toBe(1)
})

test("the message of an empty table stands in the middle of its card, stretched or not", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  for (const [route, height] of [
    // Beside the inspector: the card ends where that one does.
    ["/demo/stream?q=zzzz", null],
    ["/demo/items?q=zzzz", 112],
  ] as const) {
    await page.goto(route, { waitUntil: "networkidle" })
    // Until then it stands twice in the page, for a phone and for a desktop.
    await waitForHydration(page.locator("#main"))
    const text = page.getByText(/^No .* match these filters\.$/)
    await expect(text).toBeVisible()
    const at = await text.evaluate((el) => {
      const middle = (r: DOMRect) => r.top + r.height / 2
      const card = el
        .closest(".surface:not([data-slot])")!
        .getBoundingClientRect()
      return {
        off: middle(el.getBoundingClientRect()) - middle(card),
        height: Math.round(card.height),
      }
    })
    expect(Math.abs(at.off), route).toBeLessThanOrEqual(1)
    if (height) expect(at.height).toBe(height)
    else expect(at.height).toBeGreaterThan(112)
  }
})

test("a table with few rows ends with the inspector beside it, its pager 8px below", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  for (const [search, rows] of [
    ["zzzz", 0],
    ["tr_1000", 1],
    ["f7", 3],
  ] as const) {
    await page.goto(`/demo/stream?q=${search}`, { waitUntil: "networkidle" })
    const at = await page.locator("[data-slot=main-aside]").evaluate((grid) => {
      const box = (part: string) =>
        grid.querySelector(part)!.getBoundingClientRect()
      const card = box("[data-slot=data-table] .surface:not([data-slot])")
      const lines = [...grid.querySelectorAll("tbody tr.row-host")]
      return {
        foot: card.bottom - box(":scope > aside > *").bottom,
        pager: Math.round(box("[data-pager]").top - card.bottom),
        rows: lines.map((row) =>
          Math.round(row.getBoundingClientRect().top - card.top)
        ),
      }
    })
    expect(Math.abs(at.foot), search).toBeLessThanOrEqual(0.6)
    expect(at.pager, search).toBe(8)
    // The rows keep their place and height: a 36px head, then 44px each.
    expect(at.rows, search).toEqual(
      Array.from({ length: rows }, (_, i) => 36 + i * 44)
    )
  }
})
