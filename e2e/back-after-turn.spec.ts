import { expect, test } from "@playwright/test"

/**
 * A row far down a long list is opened on a phone, the phone is turned on the
 * record, then Back: the list is a table now, with rows of another height. The
 * row one left has the focus and must be on screen, as it is without a turn.
 */
test("Back after turning the phone on the record shows the row that was left", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "sizes its own window")
  await page.setViewportSize({ width: 390, height: 780 })
  await page.goto("/demo/items?pageSize=50", { waitUntil: "networkidle" })
  const main = page.locator("#main")
  const row = main.locator("a[data-row-link]:visible").nth(40)
  const href = (await row.getAttribute("href"))!
  await row.evaluate((a) => a.scrollIntoView({ block: "center" }))
  await page.waitForTimeout(500)
  await row.click({ position: { x: 5, y: 5 } })
  await page.waitForURL(`**${href}`)
  await page.waitForTimeout(800)
  await page.setViewportSize({ width: 844, height: 390 })
  await page.waitForTimeout(400)
  await page.evaluate(() => setTimeout(() => history.back()))
  await page.waitForURL("**/demo/items?pageSize=50")
  const left = main.locator(`a[href="${href}"]:visible`)
  await expect(left).toBeFocused({ timeout: 8000 })
  await expect(left).toBeInViewport()
})

test("the back link does too, from a table to phone rows, and turned again on the list", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "sizes its own window")
  await page.setViewportSize({ width: 844, height: 390 })
  // Another page of the list: its rows come after those of the first.
  await page.goto("/demo/items?page=2", { waitUntil: "networkidle" })
  const main = page.locator("#main")
  const row = main.locator("a[data-row-link]:visible").nth(9)
  const href = (await row.getAttribute("href"))!
  await row.evaluate((a) => a.scrollIntoView({ block: "center" }))
  await page.waitForTimeout(500)
  const top = async () =>
    Math.round(
      (await main.locator(`a[href="${href}"]:visible`).boundingBox())!.y
    )
  const before = await top()
  await row.click({ position: { x: 5, y: 5 } })
  await page.waitForURL(`**${href}`)
  await page.waitForTimeout(800)
  await page.setViewportSize({ width: 390, height: 780 })
  await page.getByRole("link", { name: /^Back to/ }).click()
  await page.waitForURL("**/demo/items?page=2")
  const left = main.locator(`a[href="${href}"]:visible`)
  await expect(left).toBeFocused({ timeout: 8000 })
  await page.waitForTimeout(800)
  expect(Math.abs((await top()) - before)).toBeLessThanOrEqual(1)
  await page.setViewportSize({ width: 844, height: 390 })
  await page.waitForTimeout(400)
  await expect(left).toBeInViewport()
})
