import { expect, test } from "@playwright/test"

test("switches themes via ThemeSwitcher, persists zero-FOUC via SSR cookie, and supports D + ⌘K", async ({
  page,
  isMobile,
}) => {
  await page.goto("/demo")
  await page.waitForLoadState("networkidle")

  await page.getByRole("button", { name: /^Appearance/ }).click()
  await page.getByRole("radio", { name: "Dark" }).click()
  await page.getByRole("button", { name: /^Customize/ }).click()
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
    await combo.fill("Accent: Saffron")
    await page
      .getByRole("option", { name: "Accent: Saffron", exact: true })
      .click()
    await expect(page.locator("html")).toHaveAttribute("data-theme", "saffron")

    // ⌘K applies a named look (all four axes).
    await page.keyboard.press("Control+k")
    await combo.fill("Look: Slate")
    await page.getByRole("option", { name: "Look: Slate", exact: true }).click()
    await expect(page.locator("html")).toHaveAttribute("data-theme", "frost")
    await expect(page.locator("html")).toHaveAttribute("data-base", "nord-haze")
    await expect(page.locator("html")).toHaveAttribute("data-contrast", "5")
  }
})

test("starts on the default look at Medium and applies a named look before first paint", async ({
  page,
  context,
}) => {
  await context.clearCookies()
  const first = await page.goto("/demo")
  const html = await first!.text()
  // No cookie: the shell defaults, which are the first look (Medium intensity).
  expect(html).toContain('data-theme="ash"')
  expect(html).toContain('data-base="mono"')
  expect(html).toContain('data-intensity="medium"')
  expect(html).toContain('data-contrast="5"')

  await page.emulateMedia({ colorScheme: "dark" })
  const trigger = page.getByRole("button", { name: /^Appearance/ })
  await expect(trigger).toHaveAccessibleName(/^Appearance \(Graphite,/)
  await trigger.click()
  const looks = page.getByRole("radiogroup", { name: "Look" })
  await expect(looks.getByRole("radio", { name: "Graphite" })).toHaveAttribute(
    "aria-checked",
    "true"
  )
  // Keyboard: arrows move between looks, Enter applies, Escape closes.
  await looks.getByRole("radio", { name: "Graphite" }).focus()
  await page.keyboard.press("ArrowRight")
  await expect(looks.getByRole("radio", { name: "Night" })).toBeFocused()
  await page.keyboard.press("Enter")
  await expect(page.locator("html")).toHaveAttribute("data-base", "stone-mist")
  await expect(page.locator("html")).toHaveAttribute("data-contrast", "2")
  await page.keyboard.press("Escape")
  await expect(looks).toBeHidden()

  const again = await page.goto("/demo")
  const stamped = await again!.text()
  expect(stamped).toContain('data-base="stone-mist"')
  expect(stamped).toContain('data-contrast="2"')
  await expect(
    page.getByRole("button", { name: /^Appearance \(Night,/ })
  ).toBeVisible()
})
