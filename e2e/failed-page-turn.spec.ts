import { expect, test, type Page } from "@playwright/test"

/**
 * A page turn fails at the foot of a list: the message is where the reader is,
 * nothing scrolls, and when Retry works the strip goes the same way.
 */
const TURN = "**/api/items?*"

const topOf = (page: Page, slot: string) =>
  page
    .locator(`#main ${slot}`)
    .filter({ visible: true })
    .first()
    .evaluate((el) => Math.round(el.getBoundingClientRect().top))

async function failAtTheFoot(page: Page) {
  await page.goto("/demo/items", { waitUntil: "networkidle" })
  await page.waitForTimeout(500)
  const main = page.locator("#main")
  await main.evaluate((el) => el.scrollTo({ top: el.scrollHeight }))
  await page.route(TURN, (route) => route.fulfill({ status: 503, json: {} }))
  const pager = await topOf(page, "[data-slot=pager]")
  await main
    .getByRole("button", { name: /^Next/ })
    .filter({ visible: true })
    .click()
  await expect(main.getByRole("alert")).toHaveCount(1)
  return { main, pager, strip: main.getByRole("alert") }
}

test("a failed page turn is told where the reader stands, and Retry keeps the place", async ({
  page,
}) => {
  const { pager, strip } = await failAtTheFoot(page)
  await expect(strip).toBeInViewport({ ratio: 1 })
  await expect.poll(() => topOf(page, "[data-slot=pager]")).toBe(pager)
  await page.unroute(TURN)
  await strip.getByRole("button", { name: "Retry" }).press("Enter")
  await expect(strip).toHaveCount(0)
  await expect.poll(() => topOf(page, "[data-slot=pager]")).toBe(pager)
})

test("in the middle of the list the rows stay where they are when Retry works", async ({
  page,
}) => {
  const { main, strip } = await failAtTheFoot(page)
  await main.evaluate((el) => el.scrollTo({ top: 200 }))
  await page.waitForTimeout(300)
  await expect(strip).toBeInViewport({ ratio: 1 })
  const row = ":is(tbody tr, ul[data-table-home] > li):nth-child(10)"
  const before = await topOf(page, row)
  await page.unroute(TURN)
  const box = (await strip.getByRole("button", { name: "Retry" }).boundingBox())!
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  await expect(strip).toHaveCount(0)
  await page.waitForTimeout(300)
  expect(await topOf(page, row)).toBe(before)
})

test("the keyboard reaches Retry without a scroll, and no row hides under the strip", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "a keyboard")
  const { main, strip } = await failAtTheFoot(page)
  const y = () => main.evaluate((el) => Math.round(el.scrollTop))
  const before = await y()
  await strip.getByRole("button", { name: "Retry" }).focus()
  expect(await y()).toBe(before)
  // Up through the rows from the pager.
  await main
    .getByRole("button", { name: /^Next/ })
    .filter({ visible: true })
    .focus()
  const foot = (await strip.boundingBox())!
  for (let press = 0; press < 22; press++) {
    await page.keyboard.press("Shift+Tab")
    const top = await page.evaluate(() => {
      const el = document.activeElement!
      return el.closest("tbody")
        ? el.closest("tr")!.getBoundingClientRect().top
        : null
    })
    if (top !== null) expect(top).toBeGreaterThan(foot.y + foot.height - 2)
  }
})
