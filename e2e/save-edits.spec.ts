import { expect, test, type Page } from "@playwright/test"

/**
 * Two people on one record: a save sends only what this reader changed. The
 * backend's part is played here, so nothing in the demo is changed.
 */
async function secondReader(
  page: Page,
  path: string,
  theirs: Record<string, unknown> = {},
  from = path
) {
  const read = await (await page.request.get(from)).json()
  const before = Array.isArray(read) ? read[0] : read
  const record = { ...before, ...theirs }
  const sent: Record<string, unknown>[] = []
  await page.route(`**${path}`, async (route) => {
    if (route.request().method() !== "PATCH") return route.continue()
    sent.push(route.request().postDataJSON())
    await route.fulfill({ json: Object.assign(record, sent.at(-1)) })
  })
  return { before, record, sent }
}

const forms = [
  {
    what: "a group",
    path: "/api/fleet/groups/grp-eu-payments",
    at: "/demo/groups/grp-eu-payments/edit",
    field: "Description",
    name: "description",
  },
  {
    what: "an item",
    path: "/api/items/item-001",
    at: "/demo/items/item-001/edit",
    field: "Description",
    name: "description",
  },
  {
    what: "a rule",
    path: "/api/rules/rule-001",
    from: "/api/rules",
    at: "/demo/rules?inspect=rule-001",
    field: "Channel",
    name: "channel",
  },
]

for (const { what, path, from, at, field, name } of forms)
  test(`saving one field of ${what} sends that field only`, async ({ page }) => {
    const { sent } = await secondReader(page, path, {}, from)
    await page.goto(at, { waitUntil: "networkidle" })
    const box = page.getByLabel(field).first()
    // Hydration may drop the selection under the first try.
    await expect(async () => {
      await box.fill("#new-words")
      await expect(box).toHaveValue("#new-words", { timeout: 500 })
    }).toPass()
    await page.getByRole("button", { name: /^Save/ }).click()
    await expect.poll(() => sent).toEqual([{ [name]: "#new-words" }])
  })

test("settings: what someone else changed stays, and is on the page after the save", async ({
  page,
}) => {
  const path = "/api/settings"
  const { before, record, sent } = await secondReader(page, path, {
    retentionDays: 77,
  })
  expect(before.retentionDays).not.toBe(77)
  await page.goto("/demo/settings", { waitUntil: "networkidle" })
  await page.locator("#workspace-name").fill("Night shift")
  await page.getByRole("button", { name: /^Save/ }).click()
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: /^Save/ })
    .click()
  await expect.poll(() => sent).toEqual([{ workspaceName: "Night shift" }])
  expect(record.retentionDays).toBe(77)
  await expect(page.locator("#retention-days")).toHaveValue("77")
  await expect(page.locator("#workspace-name")).toHaveValue("Night shift")
})

test("an override sends the threshold that was changed", async ({ page }) => {
  const policy = "/api/fleet/policies/pol-eu-payments"
  const { before } = await secondReader(page, policy)
  const entry = before.entries[0]
  const { sent } = await secondReader(
    page,
    `${policy}/entries/${entry.checkSlug}`,
    before
  )
  await page.goto("/demo/policies/pol-eu-payments", {
    waitUntil: "networkidle",
  })
  await page
    .getByRole("button", { name: `Override ${entry.checkLabel}` })
    .first()
    .click()
  const field = page.locator("#entry-critical-threshold")
  await field.fill("42")
  await field.blur()
  await page.getByRole("button", { name: "Save override" }).click()
  await expect.poll(() => sent).toEqual([{ criticalThreshold: 42 }])
})
