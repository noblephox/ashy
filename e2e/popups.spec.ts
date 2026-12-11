import { expect, test } from "@playwright/test"

/** Menus, sheets and the palette: size and focus, measured in the demo. */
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

test("a sheet takes the width its screen gives it", async ({ page }) => {
  await page.goto("/demo/policies/pol-eu-payments", {
    waitUntil: "networkidle",
  })
  await page.getByRole("button", { name: /JSON/ }).click()
  const sheet = page.locator("[data-slot=sheet-content]")
  await expect
    .poll(() => sheet.evaluate((el: HTMLElement) => el.offsetWidth))
    .toBe(512)
})

test("a limit shows its own unit", async ({ page }) => {
  await page.goto("/demo/policies/pol-eu-payments", {
    waitUntil: "networkidle",
  })
  const row = (name: string) =>
    page.locator("tbody tr").filter({ hasText: name })
  await expect(row("count (msgs)")).toContainText(/\d msgs/)
  await expect(row("count (msgs)")).not.toContainText(/\d ms(?!gs)/)
  await expect(row("duration (ms)")).toContainText(/\d ms/)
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
  const menu = page.locator('[data-slot="columns-context-menu"]')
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
