import { expect, test, type Page } from "@playwright/test"

import { waitForHydration } from "./audit"

/**
 * A card in a sticky side column (MainAside, docs/KIT_MAP.md "Shell and
 * layout") reaches down to the foot of the table beside it, up to the page
 * area less the gap above and below it. Only when its content is taller than
 * that does it scroll inside. The gap above
 * the column when stuck and the gap under it at its tallest are one value,
 * and the one between the columns: `--card-gap`, 12px.
 */
test.skip(({ isMobile }) => isMobile, "the columns stack on a phone")

const GAP = 12

/** The page itself: a busy machine can still show its loading version. */
async function openStream(page: Page) {
  await page.goto("/demo/stream", { waitUntil: "networkidle" })
  await expect(
    page.locator("#main [data-row-link]:visible").first()
  ).toBeVisible()
  await expect(page.locator("#main [data-slot=page-skeleton]")).toHaveCount(0)
  await waitForHydration(page.locator("#main"))
}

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
      height: Math.round(box.height),
      area: Math.round(view.height),
      under: Math.round(view.bottom - box.bottom),
      between: Math.round(box.left - main.getBoundingClientRect().right),
      // Empty room inside the card under its content.
      slack: Math.round(
        box.bottom -
          content.lastElementChild!.getBoundingClientRect().bottom -
          parseFloat(getComputedStyle(card).paddingBottom) -
          parseFloat(getComputedStyle(content).paddingBottom)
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

test("a side card fills the page area beside a longer table, and its code fills the card", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await openStream(page)
  const rest = await measure(page)
  expect(rest.position, "live companion aside stays sticky").toBe("sticky")
  expect(rest.scrolls, "no scrolling inside").toBe(false)
  expect(Math.abs(rest.slack), "no empty room inside").toBeLessThan(2)
  expect(rest.height, "the page area less a gap above and below").toBe(
    rest.area - 2 * GAP
  )
  expect(rest.between, "gap between the columns").toBe(COLUMNS)

  await scrollTo(page, 100_000)
  await page.waitForTimeout(150)
  const stuck = await measure(page)
  expect(stuck.scrolls).toBe(false)
  // At the end of the page it ends with the table, over the pager.
  const table = (await page
    .locator("[data-slot=main-aside] [data-slot=data-table] .surface")
    .first()
    .boundingBox())!
  const card = (await page
    .locator("[data-slot=main-aside] > aside > *")
    .boundingBox())!
  expect(card.y + card.height).toBeCloseTo(table.y + table.height, 0)
})

test("a side card taller than the page area stops a gap short of it and scrolls inside", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 560 })
  await openStream(page)
  await scrollTo(page, 400)
  await page.waitForTimeout(150)
  const stuck = await measure(page)
  expect(stuck.above, "gap above").toBe(GAP)
  expect(stuck.under, "gap under").toBe(GAP)
  expect(stuck.scrolls, "its content scrolls inside").toBe(true)
})

test("a side card follows its table when a search leaves nothing, and back", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await openStream(page)
  const heights = () =>
    page.evaluate(() =>
      ["[data-slot=data-table] .surface:not([data-slot])", "aside > *"].map(
        (part) =>
          Math.round(
            document
              .querySelector(`[data-slot=main-aside] ${part}`)!
              .getBoundingClientRect().height
          )
      )
    )
  const full = await heights()
  const search = page.locator("#fleet-stream-search")
  await search.fill("zzzz")
  await expect(page.getByText("No event to show")).toBeVisible()
  const typed = await heights()
  await page.reload({ waitUntil: "networkidle" })
  await expect(page.getByText("No event to show")).toBeVisible()
  expect(typed, "typed as opened by its address").toEqual(await heights())
  expect(typed[1]).toBeLessThan(200)
  await search.fill("")
  await expect(page.getByText("No event to show")).toBeHidden()
  expect(await heights()).toEqual(full)
})

test("the table and the card beside it start level, under the filters", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await openStream(page)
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
    await page.goto("/components/tables/matrix", { waitUntil: "networkidle" })
    const main = (await page
      .locator("[data-slot=main-aside] > div")
      .boundingBox())!
    const aside = (await page
      .locator("[data-slot=main-aside] > aside")
      .boundingBox())!
    expect(aside.y - (main.y + main.height)).toBeCloseTo(gap, 0)
  }
})

test("without room beside the list an event opens over it, and closing it returns to the row", async ({
  page,
}) => {
  for (const width of [390, 820]) {
    await page.setViewportSize({ width, height: 900 })
    await openStream(page)
    const row = page.getByRole("button", { name: /^Inspect / }).nth(8)
    const top = () => page.locator("#main").evaluate((el) => el.scrollTop)
    await row.evaluate((el) => el.scrollIntoView({ block: "center" }))
    const place = await top()
    await row.click()
    const dialog = page.getByRole("dialog", { name: "Payload inspector" })
    await expect(dialog).toBeVisible()
    await expect(page).toHaveURL(/inspect=/)
    expect(await top(), "nothing scrolls").toBe(place)
    await page.keyboard.press("Escape")
    await expect(dialog).toBeHidden()
    await expect(row).toBeFocused()
    await expect(page).not.toHaveURL(/inspect=/)
    expect(await top()).toBe(place)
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
    expect(
      rest.asideWidth,
      'width="md" scales above 320px floor'
    ).toBeGreaterThanOrEqual(320)
    expect(rest.between).toBe(COLUMNS)
    expect(rest.scrolls).toBe(false)
  })
}
