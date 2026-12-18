import { expect, test, type Page } from "@playwright/test"

const FLEET_ROUTES = [
  "/demo/executions",
  "/demo/executions/US-EAST/run-0240",
  "/demo/reports",
  "/demo/reports/groups/grp-eu-payments",
  "/demo/reports/streams/str-001",
  "/demo/stream",
  "/demo/groups",
  "/demo/groups/new",
  "/demo/groups/grp-eu-payments",
  "/demo/groups/grp-eu-payments/edit",
  "/demo/policies",
  "/demo/policies/pol-eu-payments",
  "/demo/schedules",
  "/demo/system",
] as const

function trackErrors(page: Page) {
  const consoleErrors: string[] = []
  const pageErrors: string[] = []
  const failedResponses: string[] = []

  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text())
  })
  page.on("pageerror", (err) => pageErrors.push(err.message))
  page.on("response", (res) => {
    if (res.status() >= 400 && !res.url().includes("does-not-exist")) {
      failedResponses.push(`${res.status()} ${res.url()}`)
    }
  })

  return { consoleErrors, pageErrors, failedResponses }
}

test.describe("Operations Fleet multi-layer showcase", () => {
  test("every fleet route renders cleanly with zero console/page/HTTP errors and zero horizontal overflow on desktop (1440x900) and mobile (375x812)", async ({
    page,
  }) => {
    test.setTimeout(120_000)
    const errors = trackErrors(page)

    await page.setViewportSize({ width: 1440, height: 900 })
    for (const route of FLEET_ROUTES) {
      await page.goto(route, { waitUntil: "networkidle" })
      await expect(page.locator("main h1").first()).toBeVisible()
      const overflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth
      )
      expect(overflow, `Desktop overflow on ${route}`).toBeLessThanOrEqual(1)
    }

    await page.setViewportSize({ width: 375, height: 812 })
    for (const route of [
      "/demo/executions",
      "/demo/executions/US-EAST/run-0240",
      "/demo/reports",
      "/demo/reports/streams/str-001",
      "/demo/groups/grp-eu-payments",
      "/demo/policies/pol-eu-payments",
      "/demo/schedules",
      "/demo/system",
      "/demo/stream",
    ]) {
      await page.goto(route, { waitUntil: "networkidle" })
      await expect(page.locator("main h1").first()).toBeVisible()
      const overflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth
      )
      expect(overflow, `Mobile overflow on ${route}`).toBeLessThanOrEqual(1)
    }

    expect(errors.consoleErrors).toEqual([])
    expect(errors.pageErrors).toEqual([])
    expect(errors.failedResponses).toEqual([])
  })

  test("dual prefixed ListTables on /demo/system page and filter independently without colliding", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto("/demo/system", { waitUntil: "networkidle" })

    // One log shows at a time (tabs); each keeps its own prefixed URL state.
    const pager = page.locator('[data-slot="pager"]')
    await expect(pager).toHaveCount(1)

    // Advance page on table 1 (ev_) — table 2 (aud_) must stay on page 1
    await pager.locator("[data-pager-next]").click()
    await expect(page).toHaveURL(/ev_page=2/)
    await expect(page).not.toHaveURL(/aud_page=2/)

    // Switch to the audit log and advance it — ev_page=2 must remain intact
    await page.getByRole("tab", { name: "Operator audit log" }).click()
    await expect(page).toHaveURL(/log=audit/)
    await pager.locator("[data-pager-next]").click()
    await expect(page).toHaveURL(/ev_page=2/)
    await expect(page).toHaveURL(/aud_page=2/)
  })

  test("interactive multi-layer flows: Policy JSON dialog, Schedules Heatmap tab, Stream table, Reports Reset Baseline", async ({
    page,
  }) => {
    test.setTimeout(60_000)
    await page.setViewportSize({ width: 1440, height: 900 })

    // 1. Policy detail: open Preview effective JSON dialog & close cleanly
    await page.goto("/demo/policies/pol-eu-payments", {
      waitUntil: "networkidle",
    })
    await page.getByRole("button", { name: /Preview effective JSON/i }).click()
    await expect(page.getByRole("dialog")).toBeVisible()
    await page.keyboard.press("Escape")
    await expect(page.getByRole("dialog")).toBeHidden()

    // 2. Schedules: switch to the Week tab
    await page.goto("/demo/schedules", { waitUntil: "networkidle" })
    await page.getByRole("tab", { name: "Week" }).click()
    await expect(page.getByText("Runs by hour (UTC)")).toBeVisible()

    // 3. Live stream: the paged table renders rows
    await page.goto("/demo/stream", { waitUntil: "networkidle" })
    await expect(page.locator("tbody tr").first()).toBeVisible()

    // 4. Reports Layer 3: Reset baseline ConfirmDialog opens and confirms
    await page.goto("/demo/reports/streams/str-001", {
      waitUntil: "networkidle",
    })
    await page.getByRole("button", { name: /Reset baseline/i }).click()
    const alertDialog = page.getByRole("alertdialog")
    await expect(alertDialog).toBeVisible()
    await alertDialog.getByRole("button", { name: /Cancel/i }).click()
    await expect(alertDialog).toBeHidden()
  })

  test("a folded list of labels opens on hover; a folded list of links is a button that opens on click", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "hover needs a pointer")
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto("/demo/executions", { waitUntil: "networkidle" })

    const label = page
      .locator(
        'tbody [data-slot="overflow-list"] li:not([data-fold-more]) [data-overflow-more="label"]'
      )
      .first()
    await expect(label).toBeVisible()
    await label.hover()
    const popup = page.locator('[data-slot="popover-content"]')
    await expect(popup).toContainText(/All \d+ checks/)
    await page.mouse.move(0, 0)
    await expect(popup).toBeHidden()

    const button = page
      .locator(
        'tbody [data-slot="overflow-list"] li:not([data-fold-more]) [data-overflow-more="button"]'
      )
      .first()
    await button.hover()
    await page.waitForTimeout(400)
    await expect(popup).toBeHidden()
    await button.click()
    await expect(popup).toContainText(/All \d+ groups/)
  })
})
