import { expect, test } from "@playwright/test"

/**
 * Back waits for the list as long as the server needs: the place and the row
 * come back with it, however late. Only the reader scrolling, pressing or
 * typing meanwhile ends that.
 */
test("Back returns to the place when the answer takes over ten seconds", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "sizes its own window")
  test.setTimeout(90_000)
  await page.setViewportSize({ width: 820, height: 1180 })
  await page.goto("/demo/executions?pageSize=50", { waitUntil: "networkidle" })
  await page.waitForTimeout(500)
  const main = page.locator("#main")
  await main.hover()
  await page.mouse.wheel(0, 600)
  await page.waitForTimeout(500)
  const place = await main.evaluate((el) => el.scrollTop)
  expect(place).toBeGreaterThan(300)
  const href = await page
    .locator("#main a[data-row-link]")
    .evaluateAll((links) =>
      links
        .find((link) => {
          const { top, height } = link.getBoundingClientRect()
          return height > 0 && top > 300
        })!
        .getAttribute("href")
    )
  const row = page.locator(`#main a[href="${href}"]:visible`).first()
  await row.click({ position: { x: 60, y: 12 } })
  await page.waitForURL(`**${href}`)
  // Nothing kept from before: Back has to ask the server.
  await page.reload({ waitUntil: "networkidle" })
  await page.waitForTimeout(500)
  await page.route(
    (url) => url.searchParams.has("_rsc"),
    async (route) => {
      await new Promise((done) => setTimeout(done, 11_000))
      await route.continue().catch(() => {})
    }
  )
  await page.evaluate(() => history.back())
  await expect(row).toBeVisible({ timeout: 40_000 })
  await expect.poll(() => main.evaluate((el) => el.scrollTop)).toBe(place)
  await expect(row).toBeFocused()
})
