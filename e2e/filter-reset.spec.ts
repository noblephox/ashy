import { expect, test, type Page } from "@playwright/test"

/**
 * The filter strip's Reset (docs/KIT_MAP.md, "Filters"): icon and label in
 * the pills' frame, with the content centred. It shows once any filter is set, pinned to the right end of the
 * strip's first row. Pills wrap before they reach it; it never moves.
 */
test.skip(({ isMobile }) => isMobile, "filters open in a sheet on a phone")

const reset = (page: Page) => page.locator('[data-slot="filter-reset"]')

async function geometry(page: Page) {
  return page.evaluate(() => {
    const box = (el: Element) => el.getBoundingClientRect()
    const bar = document.querySelector('[data-slot="filter-bar"]')!
    const button = box(bar.querySelector('[data-slot="filter-reset"]')!)
    const first = box(bar.querySelector('[data-slot="filter-search"]')!)
    const table = box(
      document.querySelector('[data-slot="list-table"] .surface, [data-slot="data-table"] .surface')!
    )
    const pills = Array.from(
      bar.querySelectorAll('[data-slot="filter-field"], [data-slot="filter-toggle"]')
    ).map(box)
    const el = bar.querySelector('[data-slot="filter-reset"]')!
    const ink = document.createRange()
    ink.selectNodeContents(el)
    const inked = ink.getBoundingClientRect()
    return {
      // Icon and label together sit in the middle of the button.
      offCentre:
        (inked.left + inked.right) / 2 - (button.left + button.right) / 2,
      label: el.textContent?.trim(),
      width: button.width,
      height: button.height,
      top: button.top - first.top,
      fromTableRight: table.right - button.right,
      rows: new Set(pills.map((pill) => Math.round(pill.top))).size,
      // A pill that shares the button's row must end before it starts.
      clear: pills.every(
        (pill) => pill.bottom <= button.top || pill.top >= button.bottom || pill.right <= button.left
      ),
    }
  })
}

test("no filter set: no Reset; one set: Reset at the strip's right end, content centred", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto("/demo/items", { waitUntil: "networkidle" })
  await expect(reset(page)).toHaveCount(0)

  await page.goto("/demo/items?status=failed", { waitUntil: "networkidle" })
  await expect(reset(page)).toBeVisible()
  await expect(reset(page)).toHaveAccessibleName("Reset filters")
  const at = await geometry(page)
  expect(at.width).toBe(80)
  expect(at.height).toBe(32)
  expect(Math.abs(at.offCentre)).toBeLessThanOrEqual(0.5)
  expect(at.label).toBe("Reset")
  expect(Math.abs(at.top)).toBeLessThanOrEqual(1)
  expect(Math.abs(at.fromTableRight)).toBeLessThanOrEqual(1)
  expect(at.clear).toBe(true)

  await reset(page).click()
  await expect(reset(page)).toHaveCount(0)
  // Focus stays with the filters, but the search box is not opened for typing.
  await expect(page.locator('[data-slot="filter-bar"]')).toBeFocused()
  await expect(page).not.toHaveURL(/status=/)
})

for (const width of [760, 900, 1024, 1180]) {
  test(`${width}px: pills wrap before Reset; it stays on the first row`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto(
      "/demo/items?status=failed,degraded&category=billing,sync&owner=Elena%20Vance,Marcus%20Chen&tags=canary&attention=1",
      { waitUntil: "networkidle" }
    )
    await expect(reset(page)).toBeVisible()
    const at = await geometry(page)
    expect(Math.abs(at.top)).toBeLessThanOrEqual(1)
    expect(Math.abs(at.fromTableRight)).toBeLessThanOrEqual(1)
    expect(at.clear).toBe(true)
  })
}
