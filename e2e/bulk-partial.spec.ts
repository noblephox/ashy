import { expect, test, type Page, type Route } from "@playwright/test"

/**
 * A bulk action that did only some says so everywhere the same way: how many of
 * how many, why, and the refused rows stay ticked (docs/KIT_MAP.md, "Tables").
 * Nothing is written: the test answers every write.
 */
test.skip(({ isMobile }) => isMobile, "Select Mode by right-click")

const bar = (page: Page) => page.locator('#shell-foot [data-slot="bulk-bar"]')
const toast = (page: Page) => page.locator('[data-slot="toast"]').first()
const ticked = (page: Page) =>
  page.locator('tbody [role="checkbox"][aria-checked="true"]')
const LOCKED = { status: 409, json: { error: "Locked by a sync." } }

async function open(page: Page, path: string, rows: number) {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(path, { waitUntil: "networkidle" })
  await page.locator("tbody tr").first().click({ button: "right" })
  const boxes = page.locator('tbody [role="checkbox"]')
  for (let at = 1; at < rows; at++) await boxes.nth(at).click()
  await expect(ticked(page)).toHaveCount(rows)
}

/** Answers the writes to `url` with `json`, the second with a refusal. */
async function refuseSecond(page: Page, url: string, json: unknown) {
  const sent: string[] = []
  await page.route(url, async (route: Route) => {
    if (route.request().method() === "GET") return route.fallback()
    sent.push(new URL(route.request().url()).pathname)
    await route.fulfill(sent.length === 2 ? LOCKED : { json })
  })
  return sent
}

test("a policy's checks: the refused one is passed and said", async ({
  page,
}) => {
  await open(page, "/demo/policies/pol-eu-payments", 3)
  const policy = await page.evaluate(async () =>
    (await fetch("/api/fleet/policies/pol-eu-payments")).json()
  )
  const sent = await refuseSecond(page, "**/entries/**", policy)
  await bar(page).getByRole("button", { name: "Disabled" }).click()
  await expect(toast(page)).toContainText("Set 2 of 3 checks to Disabled")
  await expect(toast(page)).toContainText("Locked by a sync.")
  expect(sent).toHaveLength(3)
  await expect(ticked(page)).toHaveCount(3)
})

test("a group report's baselines: the dialog closes and the toast says how many", async ({
  page,
}) => {
  await open(page, "/demo/reports/groups/grp-eu-payments", 3)
  const sent = await refuseSecond(page, "**/streams/**", {})
  await bar(page).getByRole("button", { name: "Reset baseline" }).click()
  const dialog = page.getByRole("alertdialog")
  await dialog.getByRole("button", { name: "Reset baseline" }).click()
  await expect(toast(page)).toContainText("Reset baseline for 2 of 3 streams")
  await expect(toast(page)).toContainText("Locked by a sync.")
  await expect(dialog).toHaveCount(0)
  expect(sent).toHaveLength(3)
  await expect(ticked(page)).toHaveCount(3)
})

test("executions: some acknowledged; then all, and focus goes to the table", async ({
  page,
}) => {
  await open(page, "/demo/executions?filter=unjudged%3Ais%3Atrue", 3)
  const gone = new Set<string>()
  let refuse = true
  await page.route("**/api/fleet/executions/bulk", async (route) => {
    const { keys } = route.request().postDataJSON() as { keys: string[] }
    const failed = refuse ? keys.slice(-1) : []
    for (const key of keys) if (!failed.includes(key)) gone.add(key)
    await route.fulfill({
      json: {
        updated: keys.length - failed.length,
        failed: failed.map((key) => ({ key, reason: "Locked by a sync." })),
      },
    })
  })
  await page.route(/\/api\/fleet\/executions\?/, async (route) => {
    const answer = await route.fetch()
    const list = (await answer.json()) as {
      items: { key: string }[]
      total: number
    }
    await route.fulfill({
      response: answer,
      json: {
        ...list,
        items: list.items.filter(({ key }) => !gone.has(key)),
        total: list.total - gone.size,
      },
    })
  })
  const acknowledge = bar(page).getByRole("button", { name: "Acknowledge" })
  await acknowledge.click()
  await expect(toast(page)).toContainText("Acknowledged 2 of 3 executions")
  await expect(toast(page)).toContainText("Locked by a sync.")
  await expect(ticked(page)).toHaveCount(1)

  refuse = false
  await acknowledge.click()
  await expect(toast(page)).toContainText("Acknowledged 1 execution")
  await expect(ticked(page)).toHaveCount(0)
  await expect(page.locator("table[data-table-home]")).toBeFocused()
})
