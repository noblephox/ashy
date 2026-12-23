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

for (const width of [900, 1024, 1180]) {
  test(`${width}px: Reset is on row 1 from the first paint, never moved up at hydration`, async ({
    page,
  }) => {
    // Record Reset's row on every frame from the moment it is in the page,
    // before any of the page's own scripts have run.
    await page.addInitScript(() => {
      const tops: number[] = []
      ;(window as unknown as { __resetTops: number[] }).__resetTops = tops
      const t0 = performance.now()
      const frame = () => {
        const bar = document.querySelector('[data-slot="filter-bar"]')
        const slot = bar?.querySelector('[data-slot="filter-reset-slot"]')
        if (bar && slot && bar.getBoundingClientRect().width > 0)
          tops.push(
            Math.round(
              slot.getBoundingClientRect().top - bar.getBoundingClientRect().top
            )
          )
        if (performance.now() - t0 < 3000) requestAnimationFrame(frame)
      }
      requestAnimationFrame(frame)
    })
    await page.setViewportSize({ width, height: 900 })
    await page.goto(
      "/demo/items?status=failed,degraded&category=billing,sync&owner=Elena%20Vance,Marcus%20Chen&tags=canary&attention=1",
      { waitUntil: "networkidle" }
    )
    await expect(reset(page)).toBeVisible()
    await page.waitForTimeout(500)
    const tops = await page.evaluate(
      () => (window as unknown as { __resetTops: number[] }).__resetTops
    )
    expect(tops.length).toBeGreaterThan(0)
    expect(new Set(tops)).toEqual(new Set([0]))
  })
}

test("/demo/items: Status and Attention combine (AND) and stay in the URL", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto("/demo/items", { waitUntil: "networkidle" })

  // Pick Status = Failed, then tick Attention: both stay in the URL.
  await page.locator("#demo-items-status").click()
  await page.getByRole("option", { name: /Failed/ }).click()
  await page.keyboard.press("Escape")
  await expect(page).toHaveURL(/status=failed/)

  const toggle = page.locator('[data-slot="filter-toggle"]')
  await toggle.click()
  await expect(page).toHaveURL(/status=failed/)
  await expect(page).toHaveURL(/attention=1/)
  await expect(toggle.getByRole("checkbox")).toHaveAttribute(
    "aria-checked",
    "true"
  )
  await expect(page.locator("#demo-items-status")).toContainText("Failed")

  // Under Attention, picking another Status keeps Attention, and non-attention
  // statuses report 0 matches.
  await page.locator("#demo-items-status").click()
  const list = page.locator('[data-slot="select-content"][data-open]')
  await expect(list.getByRole("option", { name: "Active, 0" })).toBeDisabled()
  await expect(list.getByRole("option", { name: "Paused, 0" })).toBeDisabled()
  await list.getByRole("option", { name: /Degraded/ }).click()
  await page.keyboard.press("Escape")
  await expect(page).toHaveURL(/status=failed(%2C|,)degraded/)
  await expect(page).toHaveURL(/attention=1/)

  // Reset clears both.
  await reset(page).click()
  await expect(page).not.toHaveURL(/status=/)
  await expect(page).not.toHaveURL(/attention=/)
  await expect(reset(page)).toHaveCount(0)

  // Reverse order: tick Attention first, then pick Degraded -> both stay.
  await toggle.click()
  await expect(page).toHaveURL(/attention=1/)
  await page.locator("#demo-items-status").click()
  await page.getByRole("option", { name: /Degraded/ }).click()
  await page.keyboard.press("Escape")
  await expect(page).toHaveURL(/attention=1/)
  await expect(page).toHaveURL(/status=degraded/)
})

test("Reset keeps ?sort= while clearing search, filters and page across list screens", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })

  // /demo/items (FilterBar)
  await page.goto("/demo/items?q=sync&status=failed&sort=-name&page=2", {
    waitUntil: "networkidle",
  })
  await expect(reset(page)).toBeVisible()
  await reset(page).click()
  await expect(reset(page)).toHaveCount(0)
  await expect(page).toHaveURL(/sort=-name/)
  await expect(page).not.toHaveURL(/q=/)
  await expect(page).not.toHaveURL(/status=/)
  await expect(page).not.toHaveURL(/page=/)

  // /demo/activity (FilterBar)
  await page.goto("/demo/activity?severity=error&sort=actor&page=2", {
    waitUntil: "networkidle",
  })
  await expect(reset(page)).toBeVisible()
  await reset(page).click()
  await expect(reset(page)).toHaveCount(0)
  await expect(page).toHaveURL(/sort=actor/)
  await expect(page).not.toHaveURL(/severity=/)
  await expect(page).not.toHaveURL(/page=/)

  // /demo/executions (QueryFilters)
  await page.goto("/demo/executions?q=billing&sort=records&page=2", {
    waitUntil: "networkidle",
  })
  await expect(reset(page)).toBeVisible()
  await reset(page).click()
  await expect(reset(page)).toHaveCount(0)
  await expect(page).toHaveURL(/sort=records/)
  await expect(page).not.toHaveURL(/q=/)
  await expect(page).not.toHaveURL(/page=/)
})

test("on a tablet the filters of Schedules and Alert groups share the search's row", async ({
  page,
}) => {
  await page.setViewportSize({ width: 820, height: 1100 })
  for (const route of ["/demo/schedules", "/demo/groups"]) {
    await page.goto(route, { waitUntil: "networkidle" })
    const tops = () =>
      page
        .locator(
          '[data-slot="filter-bar"] :is([data-slot="filter-search"], [data-slot="filter-field"])'
        )
        .evaluateAll((els) =>
          els.map((el) => Math.round(el.getBoundingClientRect().top))
        )
    const before = await tops()
    expect(new Set(before).size, route).toBe(1)
    // Typing brings Reset, into its kept place.
    await page.locator('[data-slot="filter-search"] input').fill("e")
    await expect(reset(page)).toBeVisible()
    expect(await tops(), route).toEqual(before)
  }
})
