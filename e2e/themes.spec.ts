import { expect, test } from "@playwright/test"

test("switches themes via ThemeSwitcher, persists zero-FOUC via SSR cookie, and supports D + ⌘K", async ({
  page,
  isMobile,
}) => {
  await page.goto("/demo")
  await page.waitForLoadState("networkidle")

  await page.getByRole("button", { name: /^Appearance/ }).click()
  await page.getByRole("radio", { name: "Dark" }).click()
  await page.getByRole("radio", { name: "Teal" }).click()

  await expect(page.locator("html")).toHaveAttribute("data-theme", "teal")
  await expect(page.locator("html")).toHaveClass(/\bdark\b/)

  // Reload and assert SSR HTML already carries data-theme="teal" (zero FOUC).
  const response = await page.goto("/demo")
  const html = await response!.text()
  expect(html).toContain('data-theme="teal"')
  await expect(page.locator("html")).toHaveAttribute("data-theme", "teal")

  if (!isMobile) {
    // D hotkey toggles dark -> light.
    await page.keyboard.press("d")
    await expect(page.locator("html")).not.toHaveClass(/\bdark\b/)

    // ⌘K / Ctrl+K switches color theme.
    await page.keyboard.press("Control+k")
    const combo = page.getByRole("combobox", {
      name: "Search pages and actions",
    })
    await combo.fill("Theme: Amber")
    await page
      .getByRole("option", { name: "Theme: Amber", exact: true })
      .click()
    await expect(page.locator("html")).toHaveAttribute("data-theme", "amber")
  }
})
