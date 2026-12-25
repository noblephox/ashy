import { expect, test, type Page } from "@playwright/test"

/**
 * The bulk bar (docs/KIT_MAP.md, "Tables"): one floating bar centred on the
 * page area, in three groups set apart by lines with equal space either side.
 * The selection chip opens Select this page / Select all / Clear; the table
 * head has no select-all box; the bar never covers the pager.
 */
test.skip(({ isMobile }) => isMobile, "the bar wraps on a phone")

const bar = (page: Page) => page.locator('#shell-foot [data-slot="bulk-bar"]')
const chip = (page: Page) => bar(page).locator('[data-slot="bulk-select"]')

async function enterSelectMode(page: Page, route: string) {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(route, { waitUntil: "networkidle" })
  await page.locator("tbody tr").first().click({ button: "right" })
  await expect(bar(page)).toBeVisible()
  // The entrance animation moves the bar: measure once it has settled.
  await page.waitForTimeout(250)
}

for (const route of ["/demo/executions", "/demo/items"]) {
  test(`${route}: the bar floats centred, in evenly spaced groups`, async ({
    page,
  }) => {
    await enterSelectMode(page, route)
    const geometry = await bar(page).evaluate((el) => {
      const rect = el.getBoundingClientRect()
      const foot = document
        .getElementById("shell-foot")!
        .getBoundingClientRect()
      const gaps = Array.from(
        el.querySelectorAll<HTMLElement>('[data-slot="bulk-line"]')
      ).map((line) => {
        const at = line.getBoundingClientRect()
        const before = line.previousElementSibling!.getBoundingClientRect()
        const after = line.nextElementSibling!.getBoundingClientRect()
        return [at.left - before.right, after.left - at.right]
      })
      return {
        centre: rect.left + rect.width / 2,
        footCentre: foot.left + foot.width / 2,
        height: rect.height,
        aboveFoot: foot.bottom - rect.bottom,
        gaps,
      }
    })
    expect(Math.abs(geometry.centre - geometry.footCentre)).toBeLessThanOrEqual(
      1
    )
    expect(geometry.height).toBe(50)
    // The same space round the buttons on all four sides.
    const sides = await bar(page).evaluate((el) => {
      const box = el.getBoundingClientRect()
      const buttons = [...el.querySelectorAll("button")].map((x) =>
        x.getBoundingClientRect()
      )
      return [
        Math.min(...buttons.map((b) => b.left)) - box.left,
        Math.min(...buttons.map((b) => b.top)) - box.top,
        box.right - Math.max(...buttons.map((b) => b.right)),
        box.bottom - Math.max(...buttons.map((b) => b.bottom)),
      ].map(Math.round)
    })
    expect(sides).toEqual([9, 9, 9, 9])
    // How many are selected is a value with a menu: a fill, and no edge.
    await page.mouse.move(0, 0)
    await expect(chip(page)).not.toHaveCSS("background-color", /, 0\)$/)
    const resting = await chip(page).evaluate(
      (el) => getComputedStyle(el).backgroundColor
    )
    await expect(chip(page)).toHaveCSS("border-top-color", /, 0\)$/)
    await chip(page).hover()
    await expect(chip(page)).not.toHaveCSS("background-color", resting)
    expect(geometry.aboveFoot).toBeGreaterThan(0)
    expect(geometry.gaps.length).toBe(2)
    for (const [before, after] of geometry.gaps) {
      expect(before).toBeGreaterThan(0)
      expect(Math.abs(before - after)).toBeLessThanOrEqual(1)
    }
    expect(
      Math.abs(geometry.gaps[0][0] - geometry.gaps[1][0])
    ).toBeLessThanOrEqual(1)
  })

  test(`${route}: the chip selects the page and clears; the head has no box`, async ({
    page,
  }) => {
    await enterSelectMode(page, route)
    await expect(page.locator('thead [role="checkbox"]')).toHaveCount(0)
    const rows = await page.locator('tbody [role="checkbox"]').count()
    expect(rows).toBeGreaterThan(1)
    await expect(chip(page)).toContainText("1 ")
    // The chip is one filled button: its hover fill reaches its edge.
    expect(
      await chip(page).evaluate((el) => getComputedStyle(el).backgroundClip)
    ).toBe("border-box")

    const edges = () =>
      bar(page).evaluate((el) =>
        [el, ...el.querySelectorAll("button")].map((part) => {
          const { left, right } = part.getBoundingClientRect()
          return [left, right]
        })
      )
    const before = await edges()
    await chip(page).click()
    await page.getByRole("menuitem", { name: /^Select this page/ }).click()
    await expect(
      page.locator('tbody [role="checkbox"][aria-checked="true"]')
    ).toHaveCount(rows)
    // Another count moves nothing in the bar.
    expect(await edges()).toEqual(before)

    await chip(page).click()
    await page.getByRole("menuitem", { name: "Clear selection" }).click()
    await expect(
      page.locator('tbody [role="checkbox"][aria-checked="true"]')
    ).toHaveCount(0)
    // Still in Select Mode: the bar stays, with nothing to act on.
    await expect(bar(page)).toBeVisible()
    await expect(chip(page)).toContainText("Select ")

    await bar(page).getByRole("button", { name: "Done", exact: true }).click()
    await expect(bar(page)).toHaveCount(0)
    await expect(page.locator('tbody [role="checkbox"]')).toHaveCount(0)
  })

  test(`${route}: scrolled to the end, the bar does not cover the pager`, async ({
    page,
  }) => {
    await enterSelectMode(page, route)
    await page
      .locator("#main")
      .evaluate((el) => el.scrollTo(0, el.scrollHeight))
    await page.waitForTimeout(100)
    const pager = await page
      .locator('[data-slot="table-foot"]')
      .last()
      .boundingBox()
    const floating = await bar(page).boundingBox()
    expect(pager!.y + pager!.height).toBeLessThanOrEqual(floating!.y)
  })
}

/** Everything selected, the page scrolled to its end before the bar grows. */
async function selectAllAtTheEnd(page: Page, width: number, then = width) {
  await page.setViewportSize({ width, height: 900 })
  await page.goto("/demo/items", { waitUntil: "networkidle" })
  await page.locator("tbody tr").first().click({ button: "right" })
  await expect(bar(page)).toBeVisible()
  await page.waitForTimeout(250)
  await page.locator("#main").evaluate((el) => el.scrollTo(0, el.scrollHeight))
  await chip(page).click()
  await page.getByRole("menuitem", { name: /^Select all/ }).click()
  await expect(chip(page)).toContainText("All ")
  await page.waitForTimeout(250)
  if (then !== width) {
    // A narrower window lays the list out again: back to its end.
    await page.setViewportSize({ width: then, height: 900 })
    await page.waitForTimeout(400)
    await page
      .locator("#main")
      .evaluate((el) => el.scrollTo(0, el.scrollHeight))
    await page.waitForTimeout(100)
  }
  return bar(page).evaluate((el) => {
    const middle = (slot: string) => {
      const box = el
        .querySelector(`[data-slot="${slot}"]`)!
        .getBoundingClientRect()
      return Math.round(box.top + box.height / 2)
    }
    const label = el.querySelector(
      '[data-slot="bulk-select"] .truncate .truncate'
    )!
    const foot = [...document.querySelectorAll('[data-slot="table-foot"]')].at(
      -1
    )!
    return {
      height: el.getBoundingClientRect().height,
      note: Boolean(
        el.querySelector('[data-slot="bulk-note"]')?.getClientRects().length
      ),
      cut: label.scrollWidth > label.clientWidth,
      doneBesideChip: middle("bulk-select") === middle("bulk-trailing"),
      overPager:
        foot.getBoundingClientRect().bottom > el.getBoundingClientRect().top,
    }
  })
}

test("the note about other pages gives way before the bar takes two rows", async ({
  page,
}) => {
  const whole = { cut: false, doneBesideChip: true, overPager: false }
  expect(await selectAllAtTheEnd(page, 1024)).toEqual({
    ...whole,
    height: 50,
    note: true,
  })
  expect(await selectAllAtTheEnd(page, 820)).toEqual({
    ...whole,
    height: 50,
    note: false,
  })
  // Nothing is lost for a screen reader.
  await expect(
    page
      .getByRole("status")
      .filter({ hasText: /^All \d+ items selected · \d+ on other pages$/ })
  ).toHaveCount(1)
  // Too narrow for one row: Done stays beside the chip, the actions go under.
  expect(await selectAllAtTheEnd(page, 640, 560)).toEqual({
    ...whole,
    height: 90,
    note: true,
  })
})

test("/demo/items: the Delete question names the items on other pages", async ({
  page,
}) => {
  await enterSelectMode(page, "/demo/items")
  const table = page.locator("#workspace-items-table")
  const first = await table
    .getByRole("checkbox", { checked: true })
    .getAttribute("aria-label")
  const question = page.getByRole("alertdialog")
  const ask = async () => {
    await bar(page).getByRole("button", { name: "Delete" }).click()
    return (await question.innerText()).replace(/\s+/g, " ")
  }
  await page.locator("[data-pager-next]").first().click()
  await expect(chip(page)).toContainText("on another page")
  expect(await ask()).toContain(
    `Removes ${first!.replace("Select ", "")} (on another page) from`
  )
  await question.getByRole("button", { name: "Cancel" }).click()
  await expect(question).toHaveCount(0)

  // Also pages that were never shown.
  await chip(page).click()
  await page.getByRole("menuitem", { name: /^Select all/ }).click()
  await expect(chip(page)).toContainText("on other pages")
  expect(await ask()).not.toMatch(/item-\d/)
})

test("/demo/items: in Select Mode no Tab stop hides under the bar", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto("/demo/items", { waitUntil: "networkidle" })
  await page.getByRole("button", { name: "Select", exact: true }).focus()
  await page.keyboard.press("Enter")
  await expect(bar(page)).toBeVisible()
  await page.waitForTimeout(250)
  // The footer's controls (Columns, the pager, rows per page) come next.
  for (let i = 0; i < 5; i++) {
    await page.keyboard.press("Tab")
    await page.waitForTimeout(100)
    const seen = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement
      if (el.closest('[data-slot="bulk-bar"]')) return "bar"
      const r = el.getBoundingClientRect()
      const top = document.elementFromPoint(
        r.x + r.width / 2,
        r.y + r.height / 2
      )
      return el.contains(top)
        ? "seen"
        : (el.getAttribute("aria-label") ?? el.textContent)
    })
    if (seen === "bar") break
    expect(seen).toBe("seen")
  }
})

test("/demo/items at 768x768: keyboard footer Select scrolls clear of the floating BulkBar", async ({
  page,
}) => {
  await page.setViewportSize({ width: 768, height: 768 })
  await page.goto("/demo/items", { waitUntil: "networkidle" })
  const trigger = page.locator('[data-slot="table-foot-select"]')
  await trigger.focus()
  await page.keyboard.press("Enter")
  await expect(bar(page)).toBeVisible()
  // The page scrolls once the room under it has opened: wait for the bar to
  // come to rest and the scroll to follow, not for a number of milliseconds.
  await expect
    .poll(() =>
      page.evaluate(() => {
        const floating = document.querySelector('[data-slot="bulk-bar"]')!
        if (floating.getAnimations().some((a) => a.playState !== "finished"))
          return "the bar is moving"
        const gap =
          floating.getBoundingClientRect().top -
          document.activeElement!.getBoundingClientRect().bottom
        return gap >= 0 ? "clear" : `${-gap}px under the bar`
      })
    )
    .toBe("clear")
  await expect(trigger).toBeFocused()
})

test("/demo/items: Escape dismisses an open Tooltip without exiting Select Mode", async ({
  page,
}) => {
  await enterSelectMode(page, "/demo/items")
  await page.locator('[data-slot="sidebar-trigger"]').hover()
  await expect(
    page.locator('[data-slot="tooltip-content"][data-open]')
  ).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(
    page.locator('[data-slot="tooltip-content"][data-open]')
  ).toHaveCount(0)
  await expect(bar(page)).toBeVisible()
  await expect(chip(page)).toContainText("1 ")
  await page.keyboard.press("Escape")
  await expect(bar(page)).toHaveCount(0)
})

test("a bulk action that did only some says how many, and the refused stay selected", async ({
  page,
}) => {
  const checked = page.locator('tbody [role="checkbox"][aria-checked="true"]')
  const boxes = page.locator('tbody [role="checkbox"]')
  // Every write is answered here: two go through, the third is refused.
  await page.route("**/api/**/items/bulk", async (route) => {
    const { ids } = route.request().postDataJSON() as { ids: string[] }
    await route.fulfill({
      json: {
        succeeded: ids.slice(0, 2),
        failed: [{ id: ids[2], reason: "Locked by a sync." }],
      },
    })
  })
  await enterSelectMode(page, "/demo/items")
  await boxes.nth(1).click()
  await boxes.nth(2).click()
  await expect(checked).toHaveCount(3)
  await bar(page).getByRole("button", { name: "Delete" }).click()
  await page.getByRole("button", { name: "Delete selected" }).click()
  await expect(page.locator('[data-slot="toast-title"]')).toHaveText(
    "Deleted 2 of 3 items"
  )
  await expect(page.getByText("Locked by a sync.").first()).toBeVisible()
  await expect(chip(page)).toContainText("1 ")

  // Rules go one by one: the first is already gone, the second is refused.
  const answers = [404, 409, 200, 200]
  await page.route("**/api/**/rules/*", (route) => {
    const status = answers.shift() ?? 500
    return route.fulfill({
      status,
      json: status === 409 ? { error: "Rule is locked." } : {},
    })
  })
  await page.goto("/demo/rules", { waitUntil: "networkidle" })
  await page.locator("tbody tr").first().click({ button: "right" })
  await page.getByRole("menuitem", { name: "Select" }).click()
  for (const at of [1, 2, 3]) await boxes.nth(at).click()
  await expect(checked).toHaveCount(4)
  await bar(page).getByRole("button", { name: "Delete" }).click()
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: /^Delete/ })
    .click()
  await expect(page.locator('[data-slot="toast-title"]')).toHaveText(
    "Deleted 3 of 4 rules"
  )
  await expect(page.getByRole("alertdialog")).toHaveCount(0)
  await expect(checked).toHaveCount(1)
})

/** The card's own ring, over the rows: what it draws, and its corners. */
const tableRing = (page: Page) =>
  page.evaluate(() => {
    const table = document.activeElement!
    const card = table.closest(".surface")
    if (!table.matches("table[data-table-home]") || !card)
      return "not the table"
    const ring = getComputedStyle(card, "::before")
    if (ring.content === "none") return "no ring"
    const round =
      ring.borderTopLeftRadius === getComputedStyle(card).borderTopLeftRadius
    return round && /2px inset/.test(ring.boxShadow) ? "ring" : "another ring"
  })

test("the table that takes the focus back shows a ring to the keyboard, none to a mouse", async ({
  page,
}) => {
  const done = bar(page).getByRole("button", { name: "Done", exact: true })
  await enterSelectMode(page, "/demo/items")
  await done.focus()
  await page.keyboard.press("Enter")
  await expect.poll(() => tableRing(page)).toBe("ring")

  await enterSelectMode(page, "/demo/items")
  await done.click()
  await expect.poll(() => tableRing(page)).toBe("no ring")
})
