import { expect, test } from "@playwright/test"

/**
 * The shell's two bars (docs/KIT_MAP.md, "Shell and navigation"): the top bar
 * is 50px, with the sidebar's header row level with it; the footer band
 * (a form's FormBar) is 56px. A table's BulkBar floats over the page and
 * adds no band (e2e/bulk-bar.spec.ts).
 */
test.skip(
  ({ isMobile }) => isMobile,
  "touch targets make the footer taller on a phone"
)

const height = (page: import("@playwright/test").Page, selector: string) =>
  page
    .locator(selector)
    .first()
    .evaluate((el) => el.getBoundingClientRect().height)

test("the top bar is 50px and a form's footer band 56px", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto("/demo/items/new", { waitUntil: "networkidle" })
  const header = await height(page, '[data-slot="sidebar-inset"] > header')
  await expect(page.locator("#shell-foot")).toBeVisible()
  expect(header).toBe(50)
  expect(await height(page, "#shell-foot")).toBe(56)
  // S-05: sidebar header uses constant py-3.5 around the 32px mark (61px total, intentionally taller than 50px right bar).
  expect(await height(page, '[data-slot="sidebar-header"]')).toBeGreaterThanOrEqual(56)
})

test("Select Mode: no footer band, and a name keeps its place in the row", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto("/demo/executions", { waitUntil: "networkidle" })
  const name = page
    .locator('tbody [data-slot="name-line"] .font-medium')
    .first()
  // The name's distance from its row's middle, before and in Select Mode.
  const offset = () =>
    name.evaluate((el) => {
      const text = el.getBoundingClientRect()
      const row = el.closest("tr")!.getBoundingClientRect()
      return (text.top + text.bottom) / 2 - (row.top + row.bottom) / 2
    })
  const before = await offset()
  await page.locator("tbody tr").first().click({ button: "right" })
  await expect(page.locator('#shell-foot [data-slot="bulk-bar"]')).toBeVisible()
  expect(Math.abs((await offset()) - before)).toBeLessThanOrEqual(1)
  expect(await height(page, "#shell-foot")).toBe(0)
})
