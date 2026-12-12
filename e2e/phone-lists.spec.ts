import { expect, test } from "@playwright/test"

/**
 * Lists on a phone (docs/KIT_MAP.md, "Tables"): every table is a list of
 * phone rows below `sm` (its `mobileRow`, else one the kit builds from the
 * columns), never a table scrolling sideways; Select sits at the end of the
 * Sort row; a phone held sideways gets the phone filter strip; page tabs
 * take a row of their own.
 */
test.skip(({ isMobile }) => !isMobile, "phone layout")

for (const route of [
  "/demo/rules",
  "/demo/stream",
  "/demo/reports/groups/grp-eu-payments",
  "/demo/policies/pol-eu-payments",
]) {
  test(`${route}: a table with no mobileRow is a list of phone rows`, async ({
    page,
  }) => {
    await page.goto(route, { waitUntil: "networkidle" })
    const table = page.locator('[data-slot="data-table"]').first()
    await expect(table.locator('[data-slot="phone-row"]').first()).toBeVisible()
    await expect(table.locator("table")).toHaveCount(0)
    const fits = await table.evaluate((el) => {
      const card = el.getBoundingClientRect()
      // What shows of each element: its box, cut by any clipping parent
      // (a truncated line is cut where its text ends in "...").
      const shownRight = (child: Element) => {
        let right = child.getBoundingClientRect().right
        for (
          let up = child.parentElement;
          up && up !== el;
          up = up.parentElement
        ) {
          if (getComputedStyle(up).overflowX !== "visible")
            right = Math.min(right, up.getBoundingClientRect().right)
        }
        return right
      }
      return Array.from(el.querySelectorAll('[data-slot="phone-row"] *')).every(
        (child) => shownRight(child) <= card.right + 0.5
      )
    })
    expect(fits).toBe(true)
    const scrolls = await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth
    )
    expect(scrolls).toBe(false)
  })
}

test("/demo/items: Select is at the end of the Sort row, not the footer", async ({
  page,
}) => {
  await page.goto("/demo/items", { waitUntil: "networkidle" })
  const strip = page.locator('[data-slot="table-mobile-controls"]')
  const select = strip.getByRole("button", { name: "Select", exact: true })
  await expect(select).toBeVisible()
  await expect(page.locator('[data-slot="table-foot-select"]')).toHaveCount(0)
  const [sortBox, selectBox, stripBox] = await Promise.all([
    strip.locator("button").first().boundingBox(),
    select.boundingBox(),
    strip.boundingBox(),
  ])
  expect(Math.abs(sortBox!.y - selectBox!.y)).toBeLessThanOrEqual(1)
  expect(
    Math.abs(selectBox!.x + selectBox!.width - (stripBox!.x + stripBox!.width))
  ).toBeLessThanOrEqual(1)
  await select.click()
  await expect(
    page.getByRole("checkbox", { name: "Select alert-router" })
  ).toBeVisible()
})

test("a phone held sideways gets search and a Filters button", async ({
  page,
}) => {
  await page.setViewportSize({ width: 844, height: 390 })
  await page.goto("/demo/items", { waitUntil: "networkidle" })
  await expect(page.locator('[data-slot="filter-sheet-trigger"]')).toBeVisible()
  await expect(page.locator('[data-slot="filter-pills"]')).toHaveCount(0)
  await expect(page.locator('[data-slot="filter-field"]')).toHaveCount(0)
})

test("/demo/schedules at 360: the page tabs span the header", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 })
  await page.goto("/demo/schedules", { waitUntil: "networkidle" })
  const views = page.locator('[data-slot="page-views"]')
  const fits = await views.evaluate(
    (el) => el.scrollWidth <= el.clientWidth + 0.5
  )
  expect(fits).toBe(true)
  const list = await page.getByRole("tab", { name: "List" }).boundingBox()
  const header = await page.locator("main header").first().boundingBox()
  expect(list!.x + list!.width).toBeLessThanOrEqual(header!.x + header!.width)
})

test("the 30-day strip: a tap picks a day and says what happened", async ({
  page,
}) => {
  await page.goto("/demo/reports/groups/grp-eu-payments", {
    waitUntil: "networkidle",
  })
  const day = page.locator("[data-day]").nth(10)
  await day.tap()
  await expect(day).toHaveAttribute("aria-pressed", "true")
  const detail = page.locator('[data-slot="day-strip-detail"]')
  await expect(detail).toContainText(/\d{2} \w{3} · \w+ · \d+ executions?/)
  // Keyboard: the arrows carry the pick; Escape puts it down.
  await day.focus()
  await page.keyboard.press("ArrowRight")
  await expect(page.locator("[data-day]").nth(11)).toHaveAttribute(
    "aria-pressed",
    "true"
  )
  await page.keyboard.press("Escape")
  await expect(detail).toHaveCount(0)
  await page.keyboard.press("Enter")
  await expect(detail).toBeVisible()
  await detail.getByRole("button", { name: "Clear selected day" }).click()
  await expect(detail).toHaveCount(0)
})
