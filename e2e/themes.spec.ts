import { expect, test } from "@playwright/test"

test("switches mode and accent via ThemeSwitcher, persists zero-FOUC via SSR cookie, and supports D + ⌘K", async ({
  page,
  isMobile,
}) => {
  await page.goto("/demo")
  await page.waitForLoadState("networkidle")

  await page.getByRole("button", { name: /^Appearance/ }).click()
  await page.getByRole("radio", { name: "Dark" }).click()
  await page.getByRole("radio", { name: "Gold" }).click()

  await page.getByRole("radio", { name: "Sand" }).click()

  await expect(page.locator("html")).toHaveAttribute("data-theme", "gold")
  await expect(page.locator("html")).toHaveAttribute("data-gray", "sand")
  await expect(page.locator("html")).toHaveClass(/\bdark\b/)

  // Reload and assert SSR HTML already carries the accent and neutral (zero FOUC).
  const response = await page.goto("/demo")
  const html = await response!.text()
  expect(html).toContain('data-theme="gold"')
  expect(html).toContain('data-gray="sand"')
  await expect(page.locator("html")).toHaveAttribute("data-theme", "gold")

  if (!isMobile) {
    // D hotkey toggles dark -> light.
    await page.keyboard.press("d")
    await expect(page.locator("html")).not.toHaveClass(/\bdark\b/)

    // ⌘K / Ctrl+K switches accent.
    await page.keyboard.press("Control+k")
    const combo = page.getByRole("combobox", {
      name: "Search pages and actions",
    })
    await combo.fill("Accent: Blue")
    await page
      .getByRole("option", { name: "Accent: Blue", exact: true })
      .click()
    await expect(page.locator("html")).toHaveAttribute("data-theme", "blue")
  }
})

test("starts on default ash accent when no cookie is set and supports keyboard accent navigation", async ({
  page,
  context,
}) => {
  await context.clearCookies()
  const first = await page.goto("/demo")
  const html = await first!.text()
  expect(html).toContain('data-theme="ash"')
  expect(html).toContain('data-gray="gray"')

  await page.emulateMedia({ colorScheme: "dark" })
  const trigger = page.getByRole("button", { name: /^Appearance/ })
  await expect(trigger).toHaveAccessibleName(/^Appearance \(Ash,/)
  await trigger.click()

  const accents = page.getByRole("radiogroup", { name: "Color theme" })
  await expect(accents.getByRole("radio", { name: "Ash" })).toHaveAttribute(
    "aria-checked",
    "true"
  )
  await accents.getByRole("radio", { name: "Ash" }).focus()
  await page.keyboard.press("ArrowRight")
  await expect(accents.getByRole("radio", { name: "Gold" })).toBeFocused()
  await expect(page.locator("html")).toHaveAttribute("data-theme", "gold")
  await page.keyboard.press("Escape")
  await expect(accents).toBeHidden()

  const again = await page.goto("/demo")
  expect(await again!.text()).toContain('data-theme="gold"')
  await expect(
    page.getByRole("button", { name: /^Appearance \(Gold,/ })
  ).toBeVisible()
})
