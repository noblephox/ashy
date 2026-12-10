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
  await page.goto("/demo/executions?unjudged=1", { waitUntil: "networkidle" })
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

test("an alert group's page pauses and activates it", async ({ page }) => {
  await page.goto("/demo/groups/grp-edge-gateways", {
    waitUntil: "networkidle",
  })
  const header = page.locator('[data-slot="page-actions"]')
  const toggle = header.getByRole("button", { name: /^(Pause|Activate)$/ })
  const first = (await toggle.textContent())!.trim()
  const second = first === "Pause" ? "Activate" : "Pause"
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
  await expect(page.getByText("Baseline reset for 1 stream")).toBeVisible()
})

test("right-clicking a rule opens its row menu", async ({ page }) => {
  await page.goto("/demo/rules", { waitUntil: "networkidle" })
  await page.locator("tbody tr").nth(1).click({ button: "right" })
  await expect(page.getByRole("menu")).toBeVisible()
  await expect(page.getByRole("menuitem").first()).toBeVisible()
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
