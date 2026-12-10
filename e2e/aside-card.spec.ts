import { expect, test, type Page } from "@playwright/test"

/**
 * A card in a sticky side column (MainAside, docs/KIT_MAP.md "Shell and
 * layout") is as tall as its content, up to the page area less the gap above
 * and below it. Only past that does it scroll inside. The gap between the
 * columns, the gap above the column when stuck and the gap under it at its
 * tallest are one value: 24px.
 */
test.skip(({ isMobile }) => isMobile, "the columns stack on a phone")

const GAP = 24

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
  expect(rest.scrolls, "no scrolling inside").toBe(false)
  expect(Math.abs(rest.slack), "no empty room inside").toBeLessThan(2)
  expect(rest.between, "gap between the columns").toBe(GAP)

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

for (const route of [
  "/demo/items/item-001",
  "/demo/groups/grp-eu-payments",
  "/demo/reports/streams/str-001",
]) {
  test(`${route}: the side column keeps the one gap, and never scrolls when it fits`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 1200 })
    await page.goto(route, { waitUntil: "networkidle" })
    const rest = await measure(page)
    expect(rest.between).toBe(GAP)
    expect(rest.scrolls).toBe(false)
  })
}
