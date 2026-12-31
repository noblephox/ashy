import { expect, test } from "@playwright/test"

/**
 * The row-actions rule in the demo (.agents/skills/ashy/SKILL.md §4): what a
 * list does in bulk, the entity's own page does with a button; a row menu
 * opens on right-click.
 */
test.skip(({ isMobile }) => isMobile, "desktop layout")

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
})

test("an execution's page acknowledges it and queues a replay", async ({
  page,
}) => {
  // A run nobody has judged yet (QueryFilters rule in the URL).
  await page.goto("/demo/executions?filter=unjudged:is:true", {
    waitUntil: "networkidle",
  })
  await page.locator("tbody tr a[data-row-link]").first().click()
  await expect(page).toHaveURL(/\/demo\/executions\/.+\/run-/)

  const acknowledge = page.getByRole("button", { name: "Acknowledge" })
  await expect(acknowledge).toBeEnabled()
  await acknowledge.click()
  await expect(page.getByText(/^Acknowledged run-/)).toBeVisible()
  await expect(
    page.getByRole("button", { name: "Acknowledged" })
  ).toBeDisabled()

  await page.getByRole("button", { name: "Queue replay" }).click()
  await expect(page.getByText(/^Queued replay for run-/)).toBeVisible()
})

test("an alert group's page pauses and resumes it", async ({ page }) => {
  await page.goto("/demo/groups/grp-edge-gateways", {
    waitUntil: "networkidle",
  })
  const header = page.locator('[data-slot="page-actions"]')
  const toggle = header.getByRole("button", { name: /^(Pause|Resume)$/ })
  // innerText: the button also holds its hidden "...ing" label.
  const first = (await toggle.innerText()).trim()
  const second = first === "Pause" ? "Resume" : "Pause"
  await toggle.click()
  await expect(header.getByRole("button", { name: second })).toBeVisible()
  await header.getByRole("button", { name: second }).click()
  await expect(header.getByRole("button", { name: first })).toBeVisible()
})

test("member streams are selectable and reset their baselines in bulk", async ({
  page,
}) => {
  await page.goto("/demo/reports/groups/grp-eu-payments", {
    waitUntil: "networkidle",
  })
  // Right-click enters Select Mode with that row selected.
  await page.locator("tbody tr").first().click({ button: "right" })
  await expect(page.locator('[data-slot="bulk-bar"]')).toBeVisible()
  await page
    .locator('[data-slot="bulk-bar"]')
    .getByRole("button", { name: "Reset baseline" })
    .click()
  const dialog = page.getByRole("alertdialog")
  await expect(dialog).toContainText("Reset baseline for 1 stream?")
  await dialog.getByRole("button", { name: "Reset baseline" }).click()
  // The dialog asks with the same words, and may still be closing.
  await expect(
    page
      .locator('[data-slot="toast"]')
      .getByText("Reset baseline for 1 stream", { exact: true })
  ).toBeVisible()
  await expect(dialog).toHaveCount(0)
})

test("right-clicking a rule opens its menu at the pointer, the keyboard under its button", async ({
  page,
}) => {
  await page.goto("/demo/rules", { waitUntil: "networkidle" })
  const row = page.locator("tbody tr").nth(1)
  const button = row.locator("[data-slot=row-menu]")
  const menu = page.getByRole("menu")
  const place = async () => {
    await expect(menu).toBeVisible()
    await menu.evaluate((el) =>
      Promise.all(el.getAnimations().map((a) => a.finished.catch(() => {})))
    )
    return (await menu.boundingBox())!
  }
  const box = (await row.boundingBox())!
  const pointer = { x: box.x + 90, y: box.y + 20 }
  const rightClick = () =>
    page.mouse.click(pointer.x, pointer.y, { button: "right" })

  await rightClick()
  await expect(page.getByRole("menuitem").first()).toBeVisible()
  const at = await place()
  expect(Math.abs(at.x - pointer.x)).toBeLessThanOrEqual(1)
  expect(Math.abs(at.y - pointer.y)).toBeLessThanOrEqual(1)
  await expect(button).toHaveAttribute("aria-expanded", "true")
  await page.keyboard.press("Escape")
  await expect(menu).toHaveCount(0)
  await expect(button).toBeFocused()

  // Under the button, also when the Menu key sends its contextmenu event after.
  const under = (await button.boundingBox())!
  for (const key of ["Shift+F10", "ContextMenu"]) {
    await page.keyboard.press(key)
    await expect(menu).toBeVisible()
    await button.dispatchEvent("contextmenu", {
      clientX: pointer.x,
      clientY: pointer.y,
    })
    const below = await place()
    expect(below.y).toBeGreaterThanOrEqual(under.y + under.height)
    expect(
      Math.abs(below.x + below.width - under.x - under.width)
    ).toBeLessThanOrEqual(1)
    await page.keyboard.press("Escape")
    await expect(menu).toHaveCount(0)
  }

  // It is pinned to the screen: the page moving under it closes it.
  await rightClick()
  await expect(menu).toBeVisible()
  const { width, height } = page.viewportSize()!
  await page.setViewportSize({ width: width - 60, height })
  await expect(menu).toHaveCount(0)
})

test("clicking a rule opens its dialog, kept in the URL across a reload", async ({
  page,
}) => {
  await page.goto("/demo/rules", { waitUntil: "networkidle" })
  const row = page.locator("tbody tr").nth(1)
  const name = (await row.locator("td").nth(0).innerText())
    .split("\n")[0]
    .trim()
  // A row that opens something lights up and shows a hand.
  await row.hover()
  expect(await row.evaluate((el) => getComputedStyle(el).cursor)).toBe(
    "pointer"
  )
  await row.click({ position: { x: 400, y: 10 } })
  const dialog = page.getByRole("dialog")
  await expect(dialog).toBeVisible()
  await expect(dialog.getByRole("heading")).toContainText(name)
  // What the rule is, read-only, above the form; no side sheet.
  await expect(dialog).toContainText("Expression")
  await expect(dialog).toContainText("Matches (24h)")
  await expect(dialog).toContainText("Owner")
  await expect(page.locator("[data-slot=sheet-content]")).toHaveCount(0)
  await expect(
    dialog.getByRole("button", { name: /^(Mute|Enable)$/ })
  ).toBeVisible()
  await expect(page).toHaveURL(/[?&]inspect=/)

  await page.reload({ waitUntil: "networkidle" })
  await expect(page.getByRole("dialog").getByRole("heading")).toContainText(
    name
  )
  await page.keyboard.press("Escape")
  await expect(page.getByRole("dialog")).toHaveCount(0)
  await expect(page).not.toHaveURL(/inspect=/)

  // Reopening the same rule via ⌘K (?inspect=<id>) opens the dialog again,
  // and Browser Back closes it when ?inspect is cleared.
  await page.getByRole("button", { name: "Search pages and actions" }).click()
  const search = page.getByRole("combobox", {
    name: "Search pages and actions",
  })
  await search.fill(name)
  const match = page
    .locator('[cmdk-item][data-value^="search:workspace-rules:rule-"]')
    .first()
  await expect(match).toBeVisible()
  await match.click()
  await expect(page).toHaveURL(/[?&]inspect=/)
  await expect(page.getByRole("dialog").getByRole("heading")).toContainText(
    name
  )

  await page.goBack()
  await expect(page).not.toHaveURL(/inspect=/)
  await expect(page.getByRole("dialog")).toHaveCount(0)
})

test("a live stream row has nothing but its opener: no menu on right-click", async ({
  page,
}) => {
  await page.goto("/demo/stream", { waitUntil: "networkidle" })
  await page.locator("tbody tr").first().click({ button: "right" })
  await page.waitForTimeout(300)
  await expect(
    page.getByRole("menuitem", { name: /Copy trace|Inspect payload/ })
  ).toHaveCount(0)
})

test("a confirm opened from a row's menu hands the keyboard back to the row", async ({
  page,
}) => {
  await page.goto("/demo/rules", { waitUntil: "networkidle" })
  const button = page.locator("tbody tr").nth(2).locator("[data-slot=row-menu]")
  const question = page.getByRole("alertdialog")

  await button.click()
  await page.getByRole("menuitem", { name: "Delete" }).click()
  await expect(question).toBeVisible()
  await question.getByRole("button", { name: "Cancel" }).click()
  await expect(question).toHaveCount(0)
  await expect(button).toBeFocused()

  // Two dialogs close at once: the one underneath hands it back.
  await button.click()
  await page.getByRole("menuitem", { name: "Edit rule" }).click()
  await page.locator("#rule-name").fill("changed-name")
  await page.keyboard.press("Escape")
  await question.getByRole("button", { name: "Discard changes" }).click()
  await expect(page.getByRole("dialog")).toHaveCount(0)
  await page.waitForTimeout(100)
  await expect(button).toBeFocused()
})

test("page actions stand beside the title while they fit, and a longer word leaves them there", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "the widths are set here")
  const row = page.locator('[data-slot="title-row"]:visible')
  await page.setViewportSize({ width: 820, height: 1000 })
  await page.goto("/demo/groups/grp-eu-payments", { waitUntil: "networkidle" })
  await expect(row).toHaveAttribute("data-actions", "below")

  await page.goto("/demo/items/item-001", { waitUntil: "networkidle" })
  await expect(row).toHaveAttribute("data-actions", "beside")
  expect((await row.boundingBox())!.height).toBe(32)

  // The narrowest window where Pause still fits: Resume would not.
  let width = 820
  while ((await row.getAttribute("data-actions")) === "beside") {
    width -= 4
    await page.setViewportSize({ width, height: 1000 })
    await page.waitForTimeout(120)
  }
  await page.setViewportSize({ width: width + 4, height: 1000 })
  await expect(row).toHaveAttribute("data-actions", "beside")
  // Paused from then on, also for the page's own look every few seconds.
  let paused = false
  await page.route(/\/items\/item-001(\/pause)?$/, async (route) => {
    const pause = route.request().url().endsWith("/pause")
    paused ||= pause
    if (!paused) return route.fallback()
    const item = await route.fetch({
      url: route
        .request()
        .url()
        .replace(/\/pause$/, ""),
      method: "GET",
    })
    await route.fulfill({ json: { ...(await item.json()), status: "paused" } })
  })
  await page.getByRole("button", { name: "Pause" }).click()
  await expect(page.getByRole("button", { name: "Resume" })).toBeVisible()
  expect((await row.boundingBox())!.height).toBe(32)
})
