import { expect, test } from "@playwright/test"

/**
 * When the data for Back cannot be fetched (a new version was deployed, the
 * line dropped for a moment), Next loads the page as a new document. That is
 * still Back: the list stands where it was left.
 */
test("Back that has to load the page anew still returns to the place", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 700 })
  await page.goto("/demo/items", { waitUntil: "networkidle" })
  await page.waitForTimeout(500)
  const main = page.locator("#main")
  await main.hover()
  await page.mouse.wheel(0, 200)
  await page.waitForTimeout(500)
  const place = await main.evaluate((el) => el.scrollTop)
  expect(place).toBeGreaterThan(100)
  const row = page.locator("#main tbody tr:visible").nth(8)
  await row.click({ position: { x: 60, y: 12 } })
  await page.waitForURL("**/demo/items/*")
  // Nothing kept from before: Back has to ask the server.
  await page.reload({ waitUntil: "networkidle" })
  await page.waitForTimeout(500)
  await page.route(
    (url) => url.searchParams.has("_rsc"),
    (route) => route.abort()
  )
  await page.evaluate(() => history.back())
  await page.waitForURL((url) => url.pathname === "/demo/items")
  await expect(
    page.locator("#main a[data-row-link]:visible").first()
  ).toBeVisible()
  await expect.poll(() => main.evaluate((el) => el.scrollTop)).toBe(place)
})
