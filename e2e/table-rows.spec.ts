import { expect, test } from "@playwright/test"

/**
 * When a row lights up (docs/KIT_MAP.md, "Tables"): while something inside it
 * is open, so the open menu or popup has a visible owner.
 */
test.skip(
  ({ isMobile }) => isMobile,
  "tables are cards on a phone; hover needs a pointer"
)

const rowBackground = (row: import("@playwright/test").Locator) =>
  row.evaluate((el) => getComputedStyle(el).backgroundColor)

test("an open row menu lights its row", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto("/demo/rules", { waitUntil: "networkidle" })
  const menu = page.locator('tbody [data-slot="row-menu"]').first()
  await expect(menu).toBeVisible()
  const row = menu.locator("xpath=ancestor::tr[1]")
  await page.mouse.move(0, 0)
  const resting = await rowBackground(row)
  await menu.focus()
  await page.keyboard.press("Enter")
  await expect(
    page.locator('[data-slot="dropdown-menu-content"]')
  ).toBeVisible()
  await page.waitForTimeout(250)
  expect(await rowBackground(row)).not.toBe(resting)
})
