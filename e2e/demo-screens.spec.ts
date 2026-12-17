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

test("searching the System log leaves the cards above it alone", async ({
  page,
}) => {
  await page.goto("/demo/system", { waitUntil: "networkidle" })
  const card = page
    .locator('[data-widget="chart-card"]')
    .filter({ hasText: "Events by level" })
  const feed = page.getByRole("list", { name: "Latest engine events" })
  const levels = await card.locator('[data-slot="chart-key"]').innerText()
  await expect(feed.getByRole("listitem")).toHaveCount(5)

  await page
    .getByRole("searchbox", { name: "Search engine events" })
    .or(page.getByRole("textbox", { name: "Search engine events" }))
    .fill("no such event")
  await expect(page.getByText("No engine events match").first()).toBeVisible()

  await expect(feed.getByRole("listitem")).toHaveCount(5)
  expect(await card.locator('[data-slot="chart-key"]').innerText()).toBe(levels)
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
