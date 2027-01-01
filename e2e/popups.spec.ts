import { expect, test, type Locator, type Page } from "@playwright/test"

import { waitForHydration } from "./audit"

/** Menus, dialogs and the palette: size and focus, measured in the demo. */
test.skip(({ isMobile }) => isMobile, "desktop layout")

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
})

test("the Columns menu works from the keyboard and stays open while toggling", async ({
  page,
}) => {
  await page.goto("/demo/rules", { waitUntil: "networkidle" })
  const head = page.locator("thead th").nth(1).getByRole("button")
  await head.focus()
  await page.keyboard.press("Shift+F10")
  const menu = page.getByRole("dialog", { name: "Show columns" })
  const box = (name: string) => menu.getByRole("checkbox", { name })
  // The first one that may be hidden; Rule always shows.
  await expect(box("Status")).toBeFocused()
  await page.keyboard.press("Tab")
  await expect(box("Target item")).toBeFocused()
  await page.keyboard.press("Shift+Tab")
  await expect(box("Status")).toBeFocused()
  await page.keyboard.press("End")
  await expect(box("Updated")).toBeFocused()
  await page.keyboard.press("Space")
  await expect(page.locator("thead")).not.toContainText("Updated")
  await expect(box("Updated")).toHaveAttribute("aria-checked", "false")
  await page.keyboard.press("Escape")
  await expect(menu).toHaveCount(0)
  await expect(head).toBeFocused()
})

test("the palette opens at its full height the first time", async ({
  page,
}) => {
  await page.goto("/demo/rules", { waitUntil: "networkidle" })
  await page.evaluate(() => {
    const heights: number[] = []
    Object.assign(window, { heights })
    const look = () => {
      const dialog = document.querySelector<HTMLElement>(
        "[data-slot=dialog-content]"
      )
      if (dialog) heights.push(dialog.offsetHeight)
      requestAnimationFrame(look)
    }
    look()
  })
  await page.keyboard.press("ControlOrMeta+k")
  await expect(page.locator("[data-slot=command-input]")).toBeFocused()
  await page.waitForTimeout(500)
  const heights = await page.evaluate(
    () => (window as unknown as { heights: number[] }).heights
  )
  expect(Math.max(...heights) - Math.min(...heights)).toBeLessThan(8)
})

test("the JSON dialog is wide enough for the code and scrolls it inside", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 600 })
  await page.goto("/demo/policies/pol-eu-payments", {
    waitUntil: "networkidle",
  })
  await page.getByRole("button", { name: /JSON/ }).click()
  const dialog = page.getByRole("dialog", { name: "Effective policy JSON" })
  await expect(dialog).toBeVisible()
  // The wide preset, centred.
  await expect
    .poll(() => dialog.evaluate((el: HTMLElement) => el.offsetWidth))
    .toBe(672)
  const geometry = () =>
    dialog.evaluate((el: HTMLElement) => {
      const code = el.querySelector<HTMLElement>(
        "[data-slot=code-block-content]"
      )!
      return {
        height: el.getBoundingClientRect().height,
        dialogScrolls: el.scrollHeight > el.clientHeight + 1,
        codeScrolls: code.scrollHeight > code.clientHeight + 1,
      }
    })
  await expect.poll(async () => (await geometry()).codeScrolls).toBe(true)
  const { height, dialogScrolls } = await geometry()
  // Never taller than the viewport (16px margin each side); only the code scrolls.
  expect(height).toBeLessThanOrEqual(600 - 32 + 1)
  expect(dialogScrolls).toBe(false)
})

test("a limit shows its own unit", async ({ page }) => {
  await page.goto("/demo/policies/pol-eu-payments", {
    waitUntil: "networkidle",
  })
  const row = (name: string) =>
    page.locator("tbody tr").filter({ hasText: name })
  await expect(row("duration (ms)")).toContainText(/\d\sms/)
  // Effective checks uses canonical pageSize=10; count (msgs) sits on page 2.
  await page.goto("/demo/policies/pol-eu-payments?page=2", {
    waitUntil: "networkidle",
  })
  await expect(row("count (msgs)")).toContainText(/\d\smsgs/)
  await expect(row("count (msgs)")).not.toContainText(/\d\sms(?!gs)/)
})

test("a notice is a link as a whole, with its tick above it", async ({
  page,
}) => {
  await page.goto("/demo/rules", { waitUntil: "networkidle" })
  await page.getByRole("button", { name: /^Notifications/ }).click()
  const row = page
    .getByRole("listitem")
    .filter({ hasText: "export-bundler failed" })
  await row.getByRole("button", { name: /^Mark / }).click()
  await expect(page).toHaveURL(/\/demo\/rules$/)
  await row.getByRole("link", { name: /^Open: export-bundler/ }).click()
  await expect(page).toHaveURL(/\/demo\/items\//)
})

test("the table's Select and Columns buttons keep their 32px height on keyboard focus", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto("/demo/reports/groups/grp-eu-core", {
    waitUntil: "networkidle",
  })
  const lastLink = page
    .locator("#fleet-group-streams-table tbody a[data-row-link]")
    .last()
  await lastLink.focus()
  for (const slot of ["table-foot-select", "table-foot-columns"]) {
    await page.keyboard.press("Tab")
    const box = await page.locator(`[data-slot="${slot}"]`).boundingBox()
    expect(box?.height, slot).toBe(32)
  }
})

test.describe("touch", () => {
  test.use({ hasTouch: true })
  test("the table's Select and Columns buttons keep their side padding", async ({
    page,
  }) => {
    await page.goto("/demo/rules", { waitUntil: "networkidle" })
    for (const name of ["Select", "Columns"]) {
      const button = page
        .locator("[data-slot=table-foot]")
        .getByRole("button", { name, exact: true })
      // Shown by focus here, by the coarse pointer on a phone: the same reset.
      await button.focus()
      await page.keyboard.press("Shift+Tab")
      await page.keyboard.press("Tab")
      const pad = await button.evaluate((el) => {
        const edge = el.getBoundingClientRect()
        const icon = el.querySelector("svg")!.getBoundingClientRect()
        const text = el.querySelector("span")!.getBoundingClientRect()
        return [icon.left - edge.left, edge.right - text.right]
      })
      expect(Math.min(...pad)).toBeGreaterThan(8)
    }
  })
})

test("the columns menu opens on its first box and is walked by keyboard", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "keyboard")
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto("/demo/rules", { waitUntil: "networkidle" })
  const opener = page.locator('[data-slot="table-foot-columns"]')
  await opener.focus()
  await page.keyboard.press("Enter")
  const menu = page.locator(
    '[data-slot="dropdown-menu-content"][data-columns-menu]'
  )
  const box = (name: string) => menu.getByRole("checkbox", { name })
  await expect(box("Status")).toBeFocused()
  await page.keyboard.press("ArrowDown")
  await expect(box("Target item")).toBeFocused()
  await page.keyboard.press("Tab")
  await expect(box("Channel")).toBeFocused()
  await page.keyboard.press("End")
  await expect(box("Updated")).toBeFocused()
  // Ticking keeps it open; Escape closes it and gives the focus back.
  await page.keyboard.press("Space")
  await expect(menu).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(menu).toHaveCount(0)
  await expect(opener).toBeFocused()
})

test("a click outside an open menu or select only closes it", async ({
  page,
}) => {
  const writes: string[] = []
  await page.route("**/api/**", (route) => {
    if (route.request().method() === "GET") return route.continue()
    writes.push(route.request().url())
    return route.fulfill({ status: 503, body: "" })
  })
  /** A real click where the element is, whatever lies on top of it there. */
  const clickAt = async (target: Locator) => {
    const box = (await target.boundingBox())!
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  }
  await page.goto("/demo/items", { waitUntil: "networkidle" })
  await page.locator("tbody tr").first().click({ button: "right" })
  const bar = page.locator('#shell-foot [data-slot="bulk-bar"]')
  const pause = bar.getByRole("button", { name: "Pause" })
  const menu = page.getByRole("menu")
  await bar.locator('[data-slot="bulk-select"]').click()
  await expect(menu).toBeVisible()
  await page.waitForTimeout(250)
  await clickAt(pause)
  await expect(menu).toHaveCount(0)
  await page.waitForTimeout(300)
  expect(writes).toEqual([])
  // With nothing open the same click acts.
  await clickAt(pause)
  await expect.poll(() => writes.length).toBe(1)

  // A select inside a dialog: its options take the click, what is beside it not.
  await page.goto("/demo/rules", { waitUntil: "networkidle" })
  await page.getByRole("button", { name: "New rule" }).first().click()
  const dialog = page.getByRole("dialog")
  const trigger = dialog.locator("#rule-trigger")
  const option = page.getByRole("option", { name: "Schedule" })
  await trigger.click()
  await option.click({ timeout: 5000 })
  await expect(trigger).toContainText("Schedule")
  await expect(option).toHaveCount(0)
  await trigger.click()
  await expect(option).toBeVisible()
  await page.waitForTimeout(250)
  // Beside the list, not under it: "+" of the threshold.
  const amount = dialog.getByLabel("Threshold", { exact: true })
  const more = dialog.getByRole("button", { name: /increase|more|add/i })
  const before = await amount.inputValue()
  await clickAt(more)
  await expect(option).toHaveCount(0)
  await expect(amount).toHaveValue(before)
  await expect(dialog).toBeVisible()
})

test("a double click on its button leaves a dialog open", async ({ page }) => {
  await page.goto("/demo/rules", { waitUntil: "networkidle" })
  const opener = page.getByRole("button", { name: "New rule" }).first()
  const box = (await opener.boundingBox())!
  const dialog = page.getByRole("dialog")
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.up()
  // The second click lands on the backdrop, not on the button again.
  await expect(dialog).toBeVisible()
  await page.mouse.down({ clickCount: 2 })
  await page.mouse.up({ clickCount: 2 })
  await page.waitForTimeout(400)
  await expect(dialog).toBeVisible()
  // A single click there still closes it.
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  await expect(dialog).toHaveCount(0)
})

/** A message over an open form, with the cursor in its first field. */
async function messageOverForm(page: Page) {
  await page.goto("/components/overlays", { waitUntil: "networkidle" })
  await page.getByRole("button", { name: "Delete schedule" }).click()
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Delete schedule" })
    .click()
  await expect(page.locator("[data-slot=toast]")).toBeVisible()
  await page.getByRole("button", { name: /^Edit form \(default/ }).click()
  const form = page.locator("[data-slot=dialog-content][data-open]")
  const field = form.getByRole("textbox").first()
  await expect(field).toBeFocused()
  return { toast: page.locator("[data-slot=toast]"), form, field }
}

test("Escape in a message closes the message, not the dialog under it", async ({
  page,
}) => {
  const { toast, form, field } = await messageOverForm(page)
  await page.keyboard.press("F6")
  await expect(toast).toBeFocused()
  await page.keyboard.press("Escape")
  await expect(toast).toHaveCount(0)
  await expect(field).toBeFocused()
  await page.keyboard.press("Escape")
  await expect(form).toHaveCount(0)
})

test("closing a message never loses the cursor", async ({ page }) => {
  const { toast, field } = await messageOverForm(page)
  const cross = toast.locator("[data-slot=toast-close]")
  await cross.click()
  await expect(toast).toHaveCount(0)
  await expect(field).toBeFocused()

  // With no dialog, reached by Tab and closed by keyboard.
  await page.goto("/components/feedback", { waitUntil: "networkidle" })
  await page.getByRole("button", { name: "Revoke 3 keys" }).click()
  await expect(toast).toBeVisible()
  const last = page.locator("a[href]:visible").last()
  await last.focus()
  await expect(async () => {
    await page.keyboard.press("Tab")
    await expect(cross).toBeFocused({ timeout: 100 })
  }).toPass({ timeout: 5000, intervals: [0] })
  await page.keyboard.press("Enter")
  await expect(toast).toHaveCount(0)
  await expect(last).toBeFocused()
})

test("the line between groups is as far from its rows in every menu", async ({
  page,
}) => {
  await page.goto("/components/overlays", { waitUntil: "networkidle" })
  /** Room above and below the first line of the open menu. */
  const room = async (menu: string) => {
    const line = page.locator(
      `[data-slot="${menu}-content"] [data-slot="${menu}-separator"]`
    )
    await line.first().waitFor()
    await page.waitForTimeout(250)
    return line.first().evaluate((el) => {
      const box = el.getBoundingClientRect()
      const above = el.previousElementSibling!.getBoundingClientRect()
      const below = el.nextElementSibling!.getBoundingClientRect()
      return [box.top - above.bottom, below.top - box.bottom].map(Math.round)
    })
  }
  await page.locator('[data-slot="context-menu-trigger"]').first().click({
    button: "right",
  })
  const rightClick = await room("context-menu")
  await page.keyboard.press("Escape")
  await expect(page.getByRole("menu")).toHaveCount(0)
  await page
    .getByRole("button", { name: "Actions for invoice-dispatcher" })
    .first()
    .click()
  expect(await room("dropdown-menu")).toEqual(rightClick)
})

test("a popup closes once its button is scrolled out of view, and only then", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 700 })
  await page.goto("/components/lists", { waitUntil: "networkidle" })
  const button = page
    .getByRole("button", { name: /^Show all 24 labels/ })
    .filter({ visible: true })
    .first()
  // A key pressed before the page is alive opens nothing.
  await waitForHydration(button)
  await button.scrollIntoViewIfNeeded()
  await button.focus()
  await page.keyboard.press("Enter")
  const popup = page.locator('[data-slot="popover-content"][data-open]')
  await expect(popup).toBeVisible()
  const main = page.locator("#main")
  const scroll = async (by: number) => {
    await main.evaluate((el, top) => el.scrollBy(0, top), by)
    await page.waitForTimeout(300)
    return main.evaluate((el) => el.scrollTop)
  }

  await popup
    .locator('[data-slot="fade-scroll"]')
    .evaluate((el) => el.scrollBy(0, 200))
  await page.waitForTimeout(300)
  await expect(popup, "scrolled inside").toBeVisible()
  // As a phone's keyboard does.
  await page.setViewportSize({ width: 1440, height: 330 })
  await page.waitForTimeout(300)
  await expect(popup, "a smaller window").toBeVisible()
  await page.setViewportSize({ width: 1440, height: 700 })
  await scroll(40)
  await expect(popup, "the button still shows").toBeVisible()

  const place = await scroll(1200)
  await expect(popup).toHaveCount(0)
  // Focus on the hidden button would pull the page back to it.
  await expect(main).toBeFocused()
  expect(await main.evaluate((el) => el.scrollTop)).toBe(place)
})
