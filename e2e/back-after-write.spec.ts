import { expect, test } from "@playwright/test"

/**
 * A change on a record (Pause here, Save the same) and then Back: the list one
 * had turned to its second page comes back with the row one left in focus, as
 * it does when nothing was changed. The write is answered here.
 */
test("Back after a change returns the keyboard to the row of a turned list", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "sizes its own window")
  await page.setViewportSize({ width: 1440, height: 800 })
  await page.goto("/demo/items", { waitUntil: "networkidle" })
  const main = page.locator("#main")
  await main.getByRole("button", { name: "Next", exact: true }).click()
  await page.waitForURL("**/demo/items?page=2")
  await page.waitForLoadState("networkidle")
  await page.waitForTimeout(800)
  const row = main.locator("a[data-row-link]:visible").nth(8)
  const href = (await row.getAttribute("href"))!
  const record = await (await page.request.get(`/api${href.slice(5)}`)).json()
  await page.route(/\/api\/items\/[^/]+\/(pause|resume)$/, (route) =>
    route.fulfill({ json: record })
  )
  await row.focus()
  await page.keyboard.press("Enter")
  await page.waitForURL(`**${href}`)
  await main.getByRole("button", { name: /^(Pause|Resume)$/ }).click()
  await page.waitForTimeout(1000)
  await page.evaluate(() => setTimeout(() => history.back()))
  await page.waitForURL("**/demo/items?page=2")
  await expect(main.locator(`a[href="${href}"]:visible`)).toBeFocused({
    timeout: 8000,
  })
})
