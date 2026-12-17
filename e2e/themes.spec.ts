import { expect, test } from "@playwright/test"

test("switches mode and accent via ThemeSwitcher, persists zero-FOUC via SSR cookie, and supports D + ⌘K", async ({
  page,
  isMobile,
}) => {
  await page.goto("/demo")
  await page.waitForLoadState("networkidle")

  await page.getByRole("button", { name: /^Appearance/ }).click()
  await page.getByRole("radio", { name: "Dark" }).click()
  await page.getByRole("radio", { name: "Marigold" }).click()

  await page.getByRole("radio", { name: "Sand" }).click()
  await page.getByRole("radio", { name: "Crisp" }).click()

  await expect(page.locator("html")).toHaveAttribute("data-theme", "marigold")
  await expect(page.locator("html")).toHaveAttribute("data-gray", "sand")
  await expect(page.locator("html")).toHaveAttribute("data-contrast", "crisp")
  await expect(page.locator("html")).toHaveClass(/\bdark\b/)

  // Reload and assert SSR HTML already carries the accent and neutral (zero FOUC).
  const response = await page.goto("/demo")
  const html = await response!.text()
  expect(html).toContain('data-theme="marigold"')
  expect(html).toContain('data-gray="sand"')
  expect(html).toContain('data-contrast="crisp"')
  expect(html).toContain('data-mode="dark"')
  await expect(page.locator("html")).toHaveAttribute("data-theme", "marigold")

  if (!isMobile) {
    // D hotkey toggles dark -> back to Light.
    await page.keyboard.press("d")
    await expect(page.locator("html")).not.toHaveClass(/\bdark\b/)

    // ⌘K / Ctrl+K switches accent.
    await page.keyboard.press("Control+k")
    const combo = page.getByRole("combobox", {
      name: "Search pages and actions",
    })
    await combo.fill("Accent: Sky")
    await page
      .getByRole("option", { name: "Accent: Sky", exact: true })
      .click()
    await expect(page.locator("html")).toHaveAttribute("data-theme", "sky")
  }
})

test("starts on the default Light mode and Ash accent when no cookie is set and supports keyboard accent navigation", async ({
  page,
  context,
}) => {
  await context.clearCookies()
  const first = await page.goto("/demo")
  const html = await first!.text()
  expect(html).toContain('data-theme="ash"')
  expect(html).toContain('data-mode="light"')
  expect(html).toContain('data-gray="graphite"')
  expect(html).toContain('data-contrast="balanced"')

  await page.emulateMedia({ colorScheme: "dark" })
  const trigger = page.getByRole("button", { name: /^Appearance/ })
  await expect(trigger).toHaveAccessibleName(/^Appearance \(Ash,/)
  await trigger.click()

  const accents = page.getByRole("radiogroup", { name: "Color theme" })
  await expect(accents.getByRole("radio", { name: "Ash", exact: true })).toHaveAttribute(
    "aria-checked",
    "true"
  )
  await accents.getByRole("radio", { name: "Ash", exact: true }).focus()
  await page.keyboard.press("ArrowRight")
  await expect(accents.getByRole("radio", { name: "Flamingo" })).toBeFocused()
  await expect(page.locator("html")).toHaveAttribute("data-theme", "flamingo")
  await page.keyboard.press("Escape")
  await expect(accents).toBeHidden()

  const again = await page.goto("/demo")
  expect(await again!.text()).toContain('data-theme="flamingo"')
  await expect(
    page.getByRole("button", { name: /^Appearance \(Flamingo,/ })
  ).toBeVisible()
})

test("a first visit follows a dark device before first paint, else Light; a choice wins over both", async ({
  page,
  context,
}) => {
  const html = page.locator("html")
  await context.clearCookies()
  await page.emulateMedia({ colorScheme: "dark" })
  await page.goto("/demo", { waitUntil: "commit" })
  await expect(html).toHaveAttribute("data-mode", "dark")
  await page.waitForLoadState("networkidle")
  await expect(
    page.getByRole("button", { name: /^Appearance \(Ash, Dark\)/ })
  ).toBeVisible()

  await page.emulateMedia({ colorScheme: "light" })
  await page.goto("/demo")
  await expect(html).toHaveAttribute("data-mode", "light")

  await page.waitForLoadState("networkidle")
  await page.getByRole("button", { name: /^Appearance/ }).click()
  await page.getByRole("radio", { name: "Light" }).click()
  await page.emulateMedia({ colorScheme: "dark" })
  const response = await page.goto("/demo")
  expect(await response!.text()).toContain('data-mode="light"')
  await expect(html).toHaveAttribute("data-mode", "light")
})
