import { expect, test } from "@playwright/test"

/**
 * A page turn failed, so the error's strip is stuck under the top bar. The
 * phone is turned: the rows one was reading must stay, as without a strip.
 */
test("turning the phone keeps the row in view while an error strip is up", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "sizes its own window")
  await page.setViewportSize({ width: 390, height: 780 })
  await page.goto("/demo/executions?pageSize=50", { waitUntil: "networkidle" })
  const main = page.locator("#main")
  await main.evaluate((el) => el.scrollTo({ top: el.scrollHeight }))
  await page.route("**/api/fleet/executions?*", (route) =>
    route.fulfill({ status: 503, json: {} })
  )
  await main
    .getByRole("button", { name: /^Next/ })
    .filter({ visible: true })
    .click()
  await expect(main.getByRole("alert")).toHaveCount(1)
  await main.evaluate((el) => el.scrollTo({ top: el.scrollHeight / 2 }))
  await page.waitForTimeout(500)
  /** The first row in view, by its place in the list. */
  const first = () =>
    main.evaluate((el) => {
      const edge = el.getBoundingClientRect().top
      return Array.from(
        el.querySelectorAll("tbody tr, ul[data-table-home] > li")
      )
        .filter((row) => row.getClientRects().length > 0)
        .findIndex((row) => row.getBoundingClientRect().bottom > edge + 2)
    })
  const before = await first()
  expect(before).toBeGreaterThan(8)
  await page.setViewportSize({ width: 844, height: 390 })
  await page.waitForTimeout(700)
  // The strip hides one or two more rows in one version than in the other.
  expect(Math.abs((await first()) - before)).toBeLessThanOrEqual(2)
})
