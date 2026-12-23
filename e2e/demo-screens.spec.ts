import fs from "node:fs"
import { expect, test, type Page } from "@playwright/test"

import { DEMO_ROUTES } from "./routes"

test.skip(({ isMobile }) => isMobile, "This spec sets its own widths")

/** How far the page can be scrolled sideways. The document itself never
 *  overflows here: the content scrolls inside the shell's main scroller. */
function sideways(page: Page) {
  return page
    .locator('[data-slot="main-scroll"]')
    .evaluate((main) => main.scrollWidth - main.clientWidth)
}

test.describe("demo screens fit a phone", () => {
  const routes = [
    ...DEMO_ROUTES,
    "/demo/schedules?tab=upcoming",
    "/demo/schedules?tab=list",
  ]
  for (const width of [360, 390]) {
    for (const route of routes) {
      test(`${route} has no sideways scroll at ${width}px`, async ({
        page,
      }) => {
        await page.setViewportSize({ width, height: 844 })
        await page.goto(route, { waitUntil: "networkidle" })
        expect(await sideways(page)).toBeLessThanOrEqual(0)
      })
    }
  }
})

test("System: the log stands under the figures, and its Level filter says how many of each", async ({
  page,
}) => {
  await page.goto("/demo/system", { waitUntil: "networkidle" })
  // Nothing between them repeats the log's own rows or levels.
  await expect(page.locator('[data-slot="activity-feed"]')).toHaveCount(0)
  await expect(page.locator('[data-widget="chart-card"]')).toHaveCount(0)
  const strip = page.locator('[data-slot="kpi-strip"]')
  const status = await strip.innerText()

  await page.getByRole("tab", { name: "Engine events" }).waitFor()
  const filters = page.getByRole("button", { name: "Filters" })
  if (await filters.isVisible()) await filters.click()
  await page.locator("#demo-system-events-severity").click()
  const options = page.getByRole("option")
  await expect(options).toHaveCount(4)
  for (const [i, level] of ["Critical", "Warning", "Info", "Normal"].entries())
    await expect(options.nth(i)).toHaveText(new RegExp(`^${level}\\s*\\d+$`))
  await page.keyboard.press("Escape")
  if (await page.getByRole("dialog").isVisible())
    await page.keyboard.press("Escape")

  // The figures are the engine's, not the search's.
  await page.locator("#demo-system-events-search").fill("no such event")
  await expect(page.getByText("No engine events match").first()).toBeVisible()
  expect(await strip.innerText()).toBe(status)
})

test("schedules Export CSV leaves next_run_at empty for paused rows", async ({
  page,
}) => {
  await page.goto("/demo/schedules?tab=list", { waitUntil: "networkidle" })
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Export CSV" }).click(),
  ])
  const csvPath = await download.path()
  expect(csvPath).toBeTruthy()
  const lines = fs.readFileSync(csvPath!, "utf8").trim().split(/\r?\n/)
  const data = lines.slice(1).map((line) => line.split(","))
  const paused = data.filter((cols) => cols[7] === "false")
  const active = data.filter((cols) => cols[7] === "true")
  expect(paused.length).toBeGreaterThan(0)
  expect(paused.every((cols) => cols[9] === "")).toBe(true)
  expect(active.every((cols) => cols[9] !== "")).toBe(true)
})
