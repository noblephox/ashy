import { expect, test, type Page } from "@playwright/test"

/**
 * QueryFilters on the demo's Executions (docs/KIT_MAP.md, "Filters"):
 * precise rules, filtered and counted by the backend, kept in one URL param.
 */
const chips = (page: Page) => page.locator('[data-slot="filter-chip"]')
/** Rows the filters leave: the pager's "of N", or the rows of a single page.
 *  No number while the list is loading: its placeholder rows are no answer. */
const total = async (page: Page) => {
  const loading = page.locator(
    'table[aria-busy="true"], #main [data-slot="skeleton"]'
  )
  if (await loading.count()) return NaN
  const jump = page.locator("[data-pager-jump]")
  if (!(await jump.count())) return page.locator("tbody tr").count()
  const label = (await jump.getAttribute("aria-label")) ?? ""
  return Number(label.match(/of ([\d,]+),/)?.[1].replace(/,/g, ""))
}

/** The same for a list that has rows, once they are there: a quiet network does
 *  not mean that yet. */
const loadedTotal = async (page: Page) => {
  let rows = NaN
  await expect.poll(async () => (rows = await total(page))).toBeGreaterThan(0)
  return rows
}

test.describe("desktop", () => {
  test.skip(({ isMobile }) => isMobile, "desktop layout")

  test("a rule is built Attribute -> Operator -> Value, lives in the URL, and survives reload and Back", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto("/demo/executions", { waitUntil: "networkidle" })
    const all = await loadedTotal(page)
    await expect(page.locator('[data-slot="filter-reset"]')).toHaveCount(0)

    await page.locator('[data-slot="filters-add"]').click()
    await page.getByRole("option", { name: "Records" }).click()
    // No default operator: the operator list opens itself.
    await page.getByRole("option", { name: "is greater than" }).click()
    // Then the value.
    await page.getByRole("textbox", { name: "Records", exact: true }).fill("20000")
    await page.keyboard.press("Enter")
    await expect(page).toHaveURL(/filter=records%3Agt%3A20000/)
    let byRecords = NaN
    await expect
      .poll(async () => (byRecords = await total(page)))
      .toBeLessThan(all)

    // Even a field with a defaultOperator opens the operator picker first,
    // then opens values with the backend's counts; several picks are OR.
    await page.locator('[data-slot="filters-add"]').click()
    await page.getByRole("option", { name: "Level" }).click()
    await page.getByRole("option", { name: "is any of" }).click()
    const popup = page.locator('[data-slot="select-content"][data-open]')
    await expect(
      popup.getByRole("option", { name: /^Critical, \d+$/ })
    ).toBeVisible()
    await popup.getByRole("option", { name: /^Critical/ }).click()
    await expect(page).toHaveURL(/level%3Aany_of%3Acritical/)
    await page.keyboard.press("Escape")
    await expect(chips(page)).toHaveCount(2)
    // The second rule's own answer, not the first one's still on screen.
    await expect.poll(() => total(page)).toBeLessThan(byRecords)
    const narrowed = await loadedTotal(page)

    await page.reload({ waitUntil: "networkidle" })
    await expect(chips(page)).toHaveCount(2)
    await expect(chips(page).nth(1)).toContainText("Critical")
    expect(await loadedTotal(page)).toBe(narrowed)

    // Open a row, come back: the rules are still there.
    await page.locator("tbody tr a[data-row-link]").first().click()
    await expect(page).toHaveURL(/\/demo\/executions\/.+/)
    await page.goBack()
    await expect(chips(page)).toHaveCount(2)

    // Reset clears them all.
    await page.locator('[data-slot="filter-reset"]').click()
    await expect(chips(page)).toHaveCount(0)
    await expect(page).not.toHaveURL(/filter=/)
  })

  test("a shared link opens with its rules on first paint; old params are ignored", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    const html = await (
      await page.request.get(
        "/demo/executions?filter=check:empty;level:is_not:ok&groupMatch=all&level=critical"
      )
    ).text()
    // Server-rendered: the chips are in the first HTML, nothing pops in.
    expect(html.match(/data-slot="filter-chip"/g)?.length).toBe(2)
    await page.goto(
      "/demo/executions?filter=check:empty;level:is_not:ok&groupMatch=all",
      { waitUntil: "networkidle" }
    )
    await expect(chips(page)).toHaveCount(2)
    await expect(chips(page).first()).toContainText("is empty")
    // "is empty" has no value segment.
    await expect(
      chips(page).first().locator('[data-slot="filter-value"]')
    ).toHaveCount(0)
    await expect(page.locator("tbody tr").first()).not.toContainText("Normal")
  })

  test("chips are the pills' frame; a popup is the kit's list", async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: "dark" })
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto("/demo/executions?filter=level:any_of:critical", {
      waitUntil: "networkidle",
    })
    const look = await page.evaluate(() => {
      const box = (s: string) =>
        document.querySelector(s)!.getBoundingClientRect()
      const style = (s: string) => getComputedStyle(document.querySelector(s)!)
      return {
        chip: box('[data-slot="filter-chip"]').height,
        add: box('[data-slot="filters-add"]').height,
        search: box('[data-slot="filter-search"]').height,
        radius: style('[data-slot="filter-chip"]').borderTopLeftRadius,
        font: style('[data-slot="filter-operator"]').fontSize,
      }
    })
    expect(look).toEqual({
      chip: 32,
      add: 32,
      search: 32,
      radius: "10px",
      font: "14px",
    })
    await page.locator('[data-slot="filter-value"]').click()
    const popup = page.locator('[data-slot="select-content"][data-open]')
    await expect(popup).toBeVisible()
    const edge = await popup.evaluate((el) => {
      const style = getComputedStyle(el)
      return {
        borderWidth: style.borderTopWidth,
        borderColor: style.borderTopColor,
        popupLine: style.getPropertyValue("--popup-line").trim(),
        shadow: style.boxShadow,
      }
    })
    expect(edge.borderWidth).toBe("1px")
    expect(edge.popupLine).toBeTruthy()
    expect(edge.borderColor).not.toBe("rgba(0, 0, 0, 0)")
    expect(edge.shadow).not.toBe("none")
  })

  test("keyboard: arrows move between chips, Delete removes one", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(
      "/demo/executions?filter=level:any_of:critical;records:gt:1000;source:is:manual",
      { waitUntil: "networkidle" }
    )
    await chips(page).first().focus()
    await page.keyboard.press("ArrowRight")
    await expect(chips(page).nth(1)).toBeFocused()
    await page.keyboard.press("End")
    await expect(chips(page).nth(2)).toBeFocused()
    await page.keyboard.press("Delete")
    await expect(chips(page)).toHaveCount(2)
    await expect(page).not.toHaveURL(/source/)
    await expect(chips(page).nth(1)).toBeFocused()
    await page.keyboard.press("Backspace")
    await expect(chips(page)).toHaveCount(1)
    await expect(chips(page).first()).toBeFocused()
    await page.keyboard.press("Delete")
    await expect(chips(page)).toHaveCount(0)
    await expect(page.locator('[data-slot="filters-add"]')).toBeFocused()
  })
})

test("on a phone the chips open in the filter sheet", async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, "phone layout")
  await page.goto("/demo/executions?filter=level:any_of:critical", {
    waitUntil: "networkidle",
  })
  const trigger = page.locator('[data-slot="filter-sheet-trigger"]')
  await expect(trigger).toHaveAccessibleName("Filters, 1 set")
  await expect(chips(page)).toHaveCount(0)
  await trigger.click()
  const sheet = page.locator('[data-slot="drawer-popup"]')
  await expect(sheet.locator('[data-slot="filter-chip"]')).toHaveCount(1)
  await expect(sheet.getByRole("button", { name: "Add filter" })).toBeVisible()
})

test("on a phone the value list opens inside the screen", async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, "phone layout")
  await page.goto("/demo/executions", { waitUntil: "networkidle" })
  const screen = page.viewportSize()!.width
  await page.locator('[data-slot="filter-sheet-trigger"]').click()
  const sheet = page.locator('[data-slot="drawer-popup"]')
  await sheet.getByRole("button", { name: "Add filter" }).click()
  await page.getByRole("option", { name: "Level" }).click()
  await page.getByRole("option", { name: "is any of" }).click()
  await expect(page.getByRole("option", { name: /^Critical/ })).toBeVisible()
  // A popup past the edge widens a phone's page, and the sheet slides away.
  await page.waitForTimeout(400)
  expect(await page.evaluate(() => window.innerWidth)).toBe(screen)
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth)
  ).toBe(screen)
  await expect(sheet.getByRole("button", { name: "Done" })).toBeInViewport()
})

test("a phone held sideways (844x390) gets the phone strip too", async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, "touch layout")
  await page.setViewportSize({ width: 844, height: 390 })
  await page.goto("/demo/executions?filter=level:any_of:critical", {
    waitUntil: "networkidle",
  })
  const trigger = page.locator('[data-slot="filter-sheet-trigger"]')
  await expect(trigger).toBeVisible()
  await expect(trigger).toHaveAccessibleName("Filters, 1 set")
  await expect(chips(page)).toHaveCount(0)
})

test("a click that gives up a half-made filter counts where it lands", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "a phone's filters stand in a sheet")
  await page.goto("/demo/executions?filter=records:gt:100")
  await page.waitForLoadState("networkidle")
  const half = async () => {
    await page.locator('[data-slot="filters-add"]').click()
    await page.getByRole("option", { name: "Level", exact: true }).click()
    await expect(page.getByRole("option", { name: "is any of" })).toBeVisible()
    await expect(chips(page)).toHaveCount(2)
  }
  await half()
  await page.locator("main input[type=search]").click()
  await expect(chips(page)).toHaveCount(1)
  await page.keyboard.type("dis")
  await expect(page.locator("main input[type=search]")).toHaveValue("dis")
  // Another chip's menu opens with the same click.
  await half()
  await page.getByRole("button", { name: "Records filter actions" }).click()
  await expect(page.getByRole("menuitem", { name: "Duplicate" })).toBeVisible()
  await expect(chips(page)).toHaveCount(1)
  await page.keyboard.press("Escape")
  // Its own condition can be changed: it is still being made.
  await half()
  await page.getByRole("option", { name: "is any of" }).click()
  await page.getByRole("button", { name: /^Level condition/ }).click()
  await expect(page.getByRole("option", { name: "is none of" })).toBeVisible()
  // From the keyboard the focus goes back to where it began.
  await page.keyboard.press("Escape")
  await expect(chips(page)).toHaveCount(1)
  await expect(page.locator('[data-slot="filters-add"]')).toBeFocused()
})
