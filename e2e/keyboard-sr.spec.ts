import { expect, test, type Page } from "@playwright/test"

/*
 * Keyboard guards (review round B): a whole QueryFilters rule built with
 * keys only, the Pager leaving arrows to the filter chips, the schedules
 * week as one Tab stop, and a form's two columns on a landscape tablet.
 */

const focusedName = (page: Page) =>
  page.evaluate(
    () =>
      document.activeElement?.getAttribute("aria-label") ??
      document.activeElement?.textContent?.trim() ??
      ""
  )

test.describe("desktop", () => {
  test.skip(({ isMobile }) => isMobile, "desktop layout")

  test("QueryFilters: a rule is built with the keyboard alone", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto("/demo/executions", { waitUntil: "networkidle" })
    await page.locator('[data-slot="filters-add"]').focus()
    await page.keyboard.press("Enter")
    const search = page.getByRole("searchbox", { name: "Search attributes" })
    await expect(search).toBeFocused()

    // Tab never traps focus: it closes the popup and lets focus move on
    // (matching OptionList / Base UI Popover); ArrowDown reopens from the trigger.
    await page.keyboard.press("Tab")
    await expect(search).toBeHidden()
    await page.locator('[data-slot="filters-add"]').focus()
    await page.keyboard.press("ArrowDown")
    await expect(search).toBeFocused()

    // The arrows move the lit row, which the search names to a screen reader;
    // the cursor stays in the search.
    const lit = (index: number) =>
      expect
        .poll(async () => {
          const option = page.getByRole("option").nth(index)
          return (
            (await option.getAttribute("data-lit")) !== null &&
            (await search.getAttribute("aria-activedescendant")) ===
              (await option.getAttribute("id"))
          )
        })
        .toBe(true)
    await lit(0)
    await page.keyboard.press("ArrowDown")
    await lit(1)
    await page.keyboard.press("ArrowUp")
    await lit(0)
    await expect(search).toBeFocused()

    // Enter in the search picks the first match; Records has no default
    // operator, so the condition list opens with focus in it.
    await page.keyboard.type("records")
    await page.keyboard.press("Enter")
    const greater = page.getByRole("option", { name: "is greater than" })
    await expect(
      page.getByRole("listbox", { name: "Records conditions" })
    ).toBeVisible()
    for (
      let i = 0;
      i < 10 &&
      !(await greater.evaluate((el) => el === document.activeElement));
      i++
    )
      await page.keyboard.press("ArrowDown")
    await expect(greater).toBeFocused()
    await page.keyboard.press("Space")

    // The value editor opens; wait for focus to land in its input, then type and apply.
    await expect(
      page.locator('[data-slot="popover-content"] input').first()
    ).toBeFocused()
    await page.keyboard.type("20000")
    await page.keyboard.press("Enter")
    await expect(page).toHaveURL(/filter=records%3Agt%3A20000/)

    // A field with a defaultOperator still opens the condition list first with
    // its default pre-focused; Space confirms it, then Space picks an option
    // and Escape closes.
    await page.locator('[data-slot="filters-add"]').focus()
    await page.keyboard.press("Enter")
    await page.keyboard.type("level")
    await page.keyboard.press("Enter")
    await expect(
      page.getByRole("listbox", { name: "Level conditions" })
    ).toBeVisible()
    await expect(page.getByRole("option", { name: "is any of" })).toBeFocused()
    await page.keyboard.press("Space")
    await expect(
      page.getByRole("listbox", { name: "Level", exact: true })
    ).toBeVisible()
    await page.keyboard.press("Space")
    await page.keyboard.press("Escape")
    await expect(page).toHaveURL(/level%3Aany_of%3A/)
  })

  test("the Pager leaves arrow keys to a focused filter chip", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto("/demo/executions?filter=level:any_of:critical|warn", {
      waitUntil: "networkidle",
    })
    const range = page.locator('[data-pager="bottom"]').first()
    const before = await range.innerText()
    for (const target of [
      '[data-slot="filter-chip"]',
      '[data-slot="filter-operator"]',
    ]) {
      await page.locator(target).first().focus()
      await page.keyboard.press("ArrowRight")
      await page.waitForTimeout(300)
      expect(await range.innerText()).toBe(before)
    }
    // With nothing that uses arrows focused, the page turns.
    await page.evaluate(() =>
      (document.activeElement as HTMLElement | null)?.blur()
    )
    await page.keyboard.press("ArrowRight")
    await expect(range).not.toHaveText(before)
  })

  test("schedules: the week heatmap is one Tab stop, arrows move inside", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto("/demo/schedules", { waitUntil: "networkidle" })
    const grid = page.getByRole("grid", { name: "Runs by day and hour, UTC" })
    await expect(grid.locator('[tabindex="0"]')).toHaveCount(1)
    await grid.locator('[tabindex="0"]').focus()
    const start = await focusedName(page)
    await page.keyboard.press("ArrowRight")
    expect(await focusedName(page)).not.toBe(start)
    await page.keyboard.press("ArrowDown")
    expect(await focusedName(page)).toMatch(/^Tuesday /)
    await page.keyboard.press("End")
    expect(await focusedName(page)).toMatch(/^Tuesday /)
    // The roving stop follows focus; Tab leaves the week in one press.
    await expect(grid.locator('[tabindex="0"]')).toHaveCount(1)
    await page.keyboard.press("Tab")
    expect(
      await page.evaluate(
        () => !document.activeElement?.closest('[role="grid"]')
      )
    ).toBe(true)
  })

  test("report calendar: the day the keyboard is on has a ring", async ({
    page,
  }) => {
    await page.goto("/demo/reports/groups/grp-eu-payments", {
      waitUntil: "networkidle",
    })
    await page.locator('[data-day][tabindex="0"]').focus()
    await page.keyboard.press("ArrowRight")
    const day = page.locator("[data-day]").nth(1)
    await expect(day).toBeFocused()
    await expect(day).toHaveCSS("outline-style", "solid")
    await expect(day).toHaveCSS("outline-width", "2px")
  })

  test("a form is two columns on a 1024px landscape tablet, one at 768", async ({
    page,
  }) => {
    for (const [width, height, columns] of [
      [1024, 768, 2],
      [768, 1024, 1],
    ] as const) {
      await page.setViewportSize({ width, height })
      await page.goto("/demo/items/item-001/edit", { waitUntil: "networkidle" })
      const tracks = await page
        .locator('[data-slot="form-grid"]')
        .evaluate(
          (el) => getComputedStyle(el).gridTemplateColumns.split(" ").length
        )
      expect(tracks, `${width}px`).toBe(columns)
    }
  })
})
