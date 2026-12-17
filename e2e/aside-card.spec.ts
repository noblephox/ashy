import { expect, test, type Page } from "@playwright/test"

/**
 * A card in a sticky side column (MainAside, docs/KIT_MAP.md "Shell and
 * layout") is as tall as its content, up to the page area less the gap above
 * and below it. Only past that does it scroll inside. The gap above
 * the column when stuck and the gap under it at its tallest are one value:
 * 24px. The columns are 12px apart (`--card-gap`).
 */
test.skip(({ isMobile }) => isMobile, "the columns stack on a phone")

const GAP = 24
/** Between the columns: they are one block, like any neighbouring cards. */
const COLUMNS = 12

async function measure(page: Page) {
  return page.evaluate(() => {
    const scroller = document.querySelector('[data-slot="main-scroll"]')!
    const grid = document.querySelector('[data-slot="main-aside"]')!
    const main = grid.firstElementChild!
    const aside = grid.querySelector(":scope > aside")!
    const card = aside.firstElementChild!
    const content = card.querySelector('[data-slot="card-content"]')!
    const view = scroller.getBoundingClientRect()
    const box = card.getBoundingClientRect()
    return {
      above: Math.round(box.top - view.top),
      under: Math.round(view.bottom - box.bottom),
      between: Math.round(box.left - main.getBoundingClientRect().right),
      // Empty room inside the card under its content.
      slack: Math.round(
        box.bottom -
          content.lastElementChild!.getBoundingClientRect().bottom -
          parseFloat(getComputedStyle(card).paddingBottom)
      ),
      scrolls: content.scrollHeight - content.clientHeight > 1,
      position: getComputedStyle(aside).position,
      asideWidth: Math.round(aside.getBoundingClientRect().width),
    }
  })
}

const scrollTo = (page: Page, top: number) =>
  page.evaluate((y) => {
    document.querySelector('[data-slot="main-scroll"]')!.scrollTop = y
  }, top)

test("a side card that fits is exactly as tall as its content", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto("/demo/stream", { waitUntil: "networkidle" })
  const rest = await measure(page)
  expect(rest.position, "live companion aside stays sticky").toBe("sticky")
  expect(rest.scrolls, "no scrolling inside").toBe(false)
  expect(Math.abs(rest.slack), "no empty room inside").toBeLessThan(2)
  expect(rest.between, "gap between the columns").toBe(COLUMNS)

  await scrollTo(page, 100_000)
  await page.waitForTimeout(150)
  const stuck = await measure(page)
  expect(stuck.above, "gap above when stuck").toBe(GAP)
  expect(stuck.scrolls).toBe(false)
})

test("a side card taller than the page area stops a gap short of it and scrolls inside", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 560 })
  await page.goto("/demo/stream", { waitUntil: "networkidle" })
  await scrollTo(page, 400)
  await page.waitForTimeout(150)
  const stuck = await measure(page)
  expect(stuck.above, "gap above").toBe(GAP)
  expect(stuck.under, "gap under").toBe(GAP)
  expect(stuck.scrolls, "its content scrolls inside").toBe(true)
})

test("the table and the card beside it start level, under the filters", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto("/demo/stream", { waitUntil: "networkidle" })
  const box = async (selector: string) =>
    (await page.locator(selector).first().boundingBox())!
  const filters = await box("[data-slot=filter-bar]")
  const table = await box("[data-slot=data-table] .surface")
  const card = await box("[data-slot=main-aside] > aside > *")
  expect(card.y).toBeCloseTo(table.y, 0)
  expect(filters.width).toBeCloseTo(card.x + card.width - table.x, 0)
})

test("a side card dropped under a table keeps the page's gap", async ({
  page,
}) => {
  for (const [width, gap] of [
    [390, 16],
    [800, 24],
  ]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto("/demo/stream", { waitUntil: "networkidle" })
    const main = (await page
      .locator("[data-slot=main-aside] > div")
      .boundingBox())!
    const aside = (await page
      .locator("[data-slot=main-aside] > aside")
      .boundingBox())!
    expect(aside.y - (main.y + main.height)).toBeCloseTo(gap, 0)
  }
})

for (const route of [
  "/demo/items/item-001",
  "/demo/groups/grp-eu-payments",
  "/demo/reports/streams/str-001",
]) {
  test(`${route}: static detail rail is non-sticky (width="md"), keeps the one gap, and never scrolls when it fits`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 1200 })
    await page.goto(route, { waitUntil: "networkidle" })
    const rest = await measure(page)
    expect(rest.position, "static detail rail is not sticky").not.toBe("sticky")
    expect(rest.asideWidth, 'width="md" scales above 320px floor').toBeGreaterThanOrEqual(320)
    expect(rest.between).toBe(COLUMNS)
    expect(rest.scrolls).toBe(false)
  })
}
