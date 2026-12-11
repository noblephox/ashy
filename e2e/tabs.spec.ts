import { expect, test } from "@playwright/test"

// Tabs that switch the whole page stand on its title line, which they never
// make taller; the filters come next, 8px over every view.
for (const tab of ["heatmap", "upcoming", "list"]) {
  test(`page tabs stand beside the title: ${tab}`, async ({
    page,
    isMobile,
  }) => {
    await page.goto(`/demo/schedules?tab=${tab}`, { waitUntil: "networkidle" })
    const box = async (selector: string) =>
      (await page.locator(selector).first().boundingBox())!
    const title = await box("[data-slot=page] h1")
    const tabs = await box("[data-slot=page-views] [data-slot=tabs-list]")
    const header = await box("[data-slot=page] header")
    const filters = await box("[data-slot=filter-bar]")
    const panel = await box("[data-slot=tabs-content]")
    if (isMobile) {
      expect(tabs.x).toBe(title.x)
      expect(tabs.y - (title.y + title.height)).toBe(8)
    } else {
      expect(header.height).toBe(32)
      expect(tabs.y).toBe(title.y)
      expect(tabs.x - (title.x + title.width)).toBeCloseTo(16, 0)
    }
    expect(filters.y - (header.y + header.height)).toBe(isMobile ? 16 : 24)
    expect(panel.y - (filters.y + filters.height)).toBe(8)
  })
}

// The strip and what it switches read as one thing: 8px apart, and the
// views' filters between the two.
for (const route of ["/demo/system"]) {
  test(`tabs stand right above what they switch: ${route}`, async ({
    page,
  }) => {
    await page.goto(route, { waitUntil: "networkidle" })
    const box = async (slot: string) =>
      (await page.locator(`[data-slot=${slot}]`).first().boundingBox())!
    const tabs = await box("tabs-list")
    const filters = await box("filter-bar")
    const panel = await box("tabs-content")
    expect(
      Math.abs(filters.y - (tabs.y + tabs.height) - 8)
    ).toBeLessThanOrEqual(1)
    // The filters are the first thing in the view, or the last thing over it.
    const under =
      filters.y >= panel.y - 1 ? filters.y : filters.y + filters.height + 8
    expect(Math.abs(panel.y - under)).toBeLessThanOrEqual(1)
  })
}

test("the selected tab looks the same before and after hydration, and unlike a hovered one", async ({
  page,
  browser,
}) => {
  const look = (selector: string) => {
    const style = getComputedStyle(document.querySelector(selector)!)
    return `${style.backgroundColor} ${style.boxShadow}`
  }
  await page.goto("/demo/schedules", { waitUntil: "networkidle" })
  const pill = await page.evaluate(look, "[data-slot=tabs-indicator]")

  const still = await browser.newContext({
    javaScriptEnabled: false,
    colorScheme: await page.evaluate(() =>
      matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"
    ),
  })
  const first = await still.newPage()
  await first.goto(page.url())
  expect(await first.evaluate(look, "[data-slot=tabs-trigger]")).toBe(pill)
  await still.close()

  const other = page.getByRole("tab", { name: "Upcoming" })
  await other.hover()
  await page.waitForTimeout(200)
  expect(
    await page.evaluate(look, "[data-slot=tabs-trigger]:nth-of-type(2)")
  ).not.toBe(pill)
})

test("a switch in a form is as wide as its choices", async ({ page }) => {
  await page.goto("/demo/policies/pol-eu-payments", {
    waitUntil: "networkidle",
  })
  await page.getByRole("button", { name: "Actions for Error rate" }).click()
  await page.getByRole("menuitem").first().click()
  const track = page.locator("[data-slot=field] [data-slot=segmented]")
  await expect(track).toBeVisible()
  const end = await track.evaluate(
    (el) =>
      el.getBoundingClientRect().right -
      el.querySelector("[role=radio]:last-of-type")!.getBoundingClientRect()
        .right
  )
  expect(end).toBeLessThanOrEqual(4)
})
