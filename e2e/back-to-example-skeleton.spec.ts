import { expect, test } from "@playwright/test"

/**
 * Loading states shows page skeletons as examples, for good. They are part of
 * the page, not a page still loading: Back returns to the place there too.
 */
test("Back returns to the place on a page that shows skeletons as examples", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 800 })
  await page.goto("/patterns/states", { waitUntil: "networkidle" })
  await page.waitForTimeout(500)
  const main = page.locator("#main")
  await main.hover()
  await page.mouse.wheel(0, 1500)
  await page.waitForTimeout(700)
  const place = await main.evaluate((el) => el.scrollTop)
  expect(place).toBeGreaterThan(1000)
  await page.locator('a[href="/patterns/copy"]:visible').first().click()
  await page.waitForURL("**/patterns/copy")
  await page.waitForTimeout(800)
  await page.evaluate(() => setTimeout(() => history.back()))
  await page.waitForURL("**/patterns/states")
  await expect
    .poll(() => main.evaluate((el) => el.scrollTop), { timeout: 5000 })
    .toBe(place)
})
