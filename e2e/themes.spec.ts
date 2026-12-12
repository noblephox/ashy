import { expect, test } from "@playwright/test"

test("switches themes via ThemeSwitcher, persists zero-FOUC via SSR cookie, and supports D + ⌘K", async ({
  page,
  isMobile,
}) => {
  await page.goto("/demo")
  await page.waitForLoadState("networkidle")

  await page.getByRole("button", { name: /^Appearance/ }).click()
  await page.getByRole("radio", { name: "Dark" }).click()
  await page.getByRole("radio", { name: "Lagoon" }).click()
  await page.getByRole("radio", { name: "Tide" }).click()
  await page.getByRole("radio", { name: /Deep/ }).click()
  await page.getByRole("radio", { name: "Soft" }).click()
  await page.getByRole("radio", { name: /^Highest contrast/ }).click()

  await expect(page.locator("html")).toHaveAttribute("data-theme", "lagoon")
  await expect(page.locator("html")).toHaveAttribute("data-base", "tide-deep")
  await expect(page.locator("html")).toHaveAttribute("data-intensity", "soft")
  await expect(page.locator("html")).toHaveAttribute("data-contrast", "7")
  await expect(page.locator("html")).toHaveClass(/\bdark\b/)

  // Reload and assert SSR HTML already carries data-theme="lagoon" and data-base="tide-deep" (zero FOUC).
  const response = await page.goto("/demo")
  const html = await response!.text()
  expect(html).toContain('data-theme="lagoon"')
  expect(html).toContain('data-base="tide-deep"')
  expect(html).toContain('data-intensity="soft"')
  expect(html).toContain('data-contrast="7"')
  await expect(page.locator("html")).toHaveAttribute("data-theme", "lagoon")
  await expect(page.locator("html")).toHaveAttribute("data-base", "tide-deep")

  if (!isMobile) {
    // D hotkey toggles dark -> light.
    await page.keyboard.press("d")
    await expect(page.locator("html")).not.toHaveClass(/\bdark\b/)

    // ⌘K / Ctrl+K switches color theme.
    await page.keyboard.press("Control+k")
    const combo = page.getByRole("combobox", {
      name: "Search pages and actions",
    })
    await combo.fill("Theme: Saffron")
    await page
      .getByRole("option", { name: "Theme: Saffron", exact: true })
      .click()
    await expect(page.locator("html")).toHaveAttribute("data-theme", "saffron")
  }
})
