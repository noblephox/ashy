import { expect, test, type Page } from "@playwright/test"

/**
 * Deleting many rows (docs/KIT_MAP.md, "Tables"): the confirm names them and
 * asks for nothing to type, and Undo brings back exactly what went. Nothing is
 * written: the test answers every write and the list, so other tests see all
 * rows. What the store itself restores is in `tests/showcase/demo-store.test.ts`.
 */
test.skip(({ isMobile }) => isMobile, "Select Mode by right-click")

const bar = (page: Page) => page.locator('#shell-foot [data-slot="bulk-bar"]')
const title = (page: Page) => page.locator('[data-slot="toast-title"]')
const names = (page: Page) => page.locator('tbody tr [data-slot="name-line"]')
const labels = (page: Page) =>
  names(page).evaluateAll((all) => all.map((el) => el.textContent))
const undo = (page: Page) =>
  page.getByRole("button", { name: "Undo", exact: true })

/** The deleted ids, and every restore asked for, instead of the backend. */
type Fake = { gone: Set<string>; restored: string[][]; refuse?: string }

async function fakeItems(page: Page): Promise<Fake> {
  const fake: Fake = { gone: new Set(), restored: [] }
  await page.route("**/api/items/bulk", async (route) => {
    const { ids, action } = route.request().postDataJSON() as {
      ids: string[]
      action: string
    }
    if (action === "restore") fake.restored.push(ids)
    for (const id of ids)
      if (action === "restore") fake.gone.delete(id)
      else fake.gone.add(id)
    await route.fulfill({ json: { succeeded: ids, failed: [] } })
  })
  await page.route(/\/api\/items(\?|$)/, async (route) => {
    const answer = await route.fetch()
    const list = (await answer.json()) as {
      items: { id: string }[]
      total: number
    }
    await route.fulfill({
      response: answer,
      json: {
        ...list,
        items: list.items.filter(({ id }) => !fake.gone.has(id)),
        total: list.total - fake.gone.size,
      },
    })
  })
  return fake
}

async function fakeRules(page: Page): Promise<Fake> {
  const rules = (await page.evaluate(async () =>
    (await fetch("/api/rules")).json()
  )) as { id: string }[]
  const fake: Fake = { gone: new Set(), restored: [] }
  await page.route("**/api/rules/**", async (route) => {
    const [id, restore] = new URL(route.request().url()).pathname
      .split("/")
      .slice(3)
    if (!restore) fake.gone.add(id)
    else {
      if (fake.refuse === id) {
        fake.refuse = undefined
        return route.fulfill({ status: 409, json: { error: "Rule is locked." } })
      }
      fake.gone.delete(id)
      fake.restored.push([id])
    }
    await route.fulfill({ json: rules.find((rule) => rule.id === id) })
  })
  return fake
}

/** Opens the confirm; nothing in it is to be typed into. */
async function openDelete(page: Page) {
  await bar(page).getByRole("button", { name: "Delete" }).click()
  const dialog = page.getByRole("alertdialog")
  await expect(dialog).toBeVisible()
  await expect(dialog.locator("input")).toHaveCount(0)
  return dialog
}

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
})

test("items: the confirm names ten and how many more, and Undo brings all back", async ({
  page,
}) => {
  await page.goto("/demo/items?category=billing", { waitUntil: "networkidle" })
  const fake = await fakeItems(page)
  const rows = await labels(page)
  expect(rows.length).toBeGreaterThan(10)
  await page.locator("tbody tr").first().click({ button: "right" })
  await bar(page).locator('[data-slot="bulk-select"]').click()
  await page.getByRole("menuitem", { name: /^Select this page/ }).click()
  const dialog = await openDelete(page)
  await expect(dialog).toContainText(`Delete ${rows.length} selected items?`)
  await expect(dialog).toContainText(
    ` and ${rows.length - 10} more from the active workspace.`
  )
  await dialog.getByRole("button", { name: /^Delete/ }).click()
  await expect(title(page)).toHaveText(`Deleted ${rows.length} items`)
  await expect(names(page)).toHaveCount(0)
  const deleted = [...fake.gone]
  expect(deleted).toHaveLength(rows.length)

  await undo(page).click()
  await expect(title(page)).toHaveText(`Restored ${rows.length} items`)
  expect(fake.restored).toEqual([deleted])
  await expect(names(page)).toHaveCount(rows.length)
  expect(await labels(page)).toEqual(rows)
  // They come back as rows, not as a selection.
  await expect(
    page.locator('tbody [role="checkbox"][aria-checked="true"]')
  ).toHaveCount(0)
})

test("rules: Undo by keyboard; a refused one is said, and Try again takes up the rest", async ({
  page,
}) => {
  await page.goto("/demo/rules", { waitUntil: "networkidle" })
  const fake = await fakeRules(page)
  const rows = await labels(page)
  await page.locator("tbody tr").nth(1).click({ button: "right" })
  await page.getByRole("menuitem", { name: "Select" }).click()
  const boxes = page.locator('tbody [role="checkbox"]')
  await boxes.nth(3).click()
  await boxes.nth(4).click()
  const dialog = await openDelete(page)
  await dialog.getByRole("button", { name: /^Delete/ }).click()
  await expect(title(page)).toHaveText("Deleted 3 rules")
  expect(await labels(page)).toEqual(
    rows.filter((_, at) => ![1, 3, 4].includes(at))
  )
  // The bar's Delete has nothing to act on: focus is on the table, not lost.
  await expect(page.locator("#workspace-rules-table table")).toBeFocused()

  const deleted = [...fake.gone]
  fake.refuse = deleted[0]
  await page.keyboard.press("F6")
  await expect(undo(page)).toBeFocused()
  await page.keyboard.press("Enter")
  await expect(title(page)).toHaveText("Restored 2 of 3 rules")
  await expect(page.getByText("Rule is locked.").first()).toBeVisible()
  // The first of the three is still missing; the others stand in their place.
  expect(await labels(page)).toEqual(rows.filter((_, at) => at !== 1))
  await expect(page.locator('[data-slot="toast"]')).toBeFocused()

  await page.getByRole("button", { name: "Try again" }).click()
  await expect(title(page)).toHaveText("Restored 3 rules")
  expect(await labels(page)).toEqual(rows)
  expect(fake.restored).toEqual([[deleted[1]], [deleted[2]], [deleted[0]]])
})

test("Undo works on the next page too", async ({ page }) => {
  await page.goto("/demo/items", { waitUntil: "networkidle" })
  const fake = await fakeItems(page)
  await page.locator("tbody tr").first().click({ button: "right" })
  await page.locator('tbody [role="checkbox"]').nth(1).click()
  const dialog = await openDelete(page)
  await dialog.getByRole("button", { name: /^Delete/ }).click()
  await expect(title(page)).toHaveText("Deleted 2 items")
  const deleted = [...fake.gone]
  await page.locator('[data-slot="sidebar"] a[href="/demo/settings"]').click()
  await expect(page).toHaveURL(/settings/)
  await undo(page).click()
  await expect(title(page)).toHaveText("Restored 2 items")
  expect(fake.restored).toEqual([deleted])
})
