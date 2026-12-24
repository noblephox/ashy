import { expect, test, type Page } from "@playwright/test"

/**
 * Deleting many rows (docs/KIT_MAP.md, "Tables"): the confirm names them and
 * asks for nothing to type, and Undo brings back exactly what went, as it was
 * and where it stood. Real writes: every test puts back what it deleted.
 */
test.skip(({ isMobile }) => isMobile, "Select Mode by right-click")
test.describe.configure({ mode: "serial" })

const bar = (page: Page) => page.locator('#shell-foot [data-slot="bulk-bar"]')
const title = (page: Page) => page.locator('[data-slot="toast-title"]')
const names = (page: Page) =>
  page.locator('tbody tr [data-slot="name-line"]')
const labels = (page: Page) =>
  names(page).evaluateAll((all) => all.map((el) => el.textContent))

/** What the backend holds, as the page asks for it. */
const stored = (page: Page, path: string) =>
  page.evaluate(async (url) => (await fetch(url)).json(), `/api${path}`)

/** Whatever happened before: every row is there again. */
async function putBack(page: Page, kind: "items" | "rules", ids: string[]) {
  await page.unrouteAll({ behavior: "ignoreErrors" })
  await page.evaluate(
    async ({ kind, ids }) => {
      for (const id of ids)
        await fetch(`/api/${kind}/${id}/restore`, { method: "POST" })
    },
    { kind, ids }
  )
}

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

test("items: the confirm names ten and how many more, Undo restores all as they were", async ({
  page,
}) => {
  const list = "/items?category=billing&pageSize=100"
  await page.goto("/demo/items?category=billing", { waitUntil: "networkidle" })
  const before = await stored(page, list)
  const rows = await labels(page)
  expect(rows.length).toBe(12)
  const ids = before.items.map((item: { id: string }) => item.id)
  try {
    await page.locator("tbody tr").first().click({ button: "right" })
    await bar(page).locator('[data-slot="bulk-select"]').click()
    await page.getByRole("menuitem", { name: /^Select this page/ }).click()
    const dialog = await openDelete(page)
    await expect(dialog).toContainText("Delete 12 selected items?")
    await expect(dialog).toContainText(" and 2 more from the active workspace.")
    await dialog.getByRole("button", { name: /^Delete/ }).click()
    await expect(title(page)).toHaveText("Deleted 12 items")
    await expect(names(page)).toHaveCount(0)
    expect((await stored(page, list)).total).toBe(0)

    await page.getByRole("button", { name: "Undo", exact: true }).click()
    await expect(title(page)).toHaveText("Restored 12 items")
    expect(await labels(page)).toEqual(rows)
    expect(await stored(page, list)).toEqual(before)
  } finally {
    await putBack(page, "items", ids)
  }
})

test("rules: Undo by keyboard restores ids, values and order; a refused one is said and tried again", async ({
  page,
}) => {
  await page.goto("/demo/rules", { waitUntil: "networkidle" })
  const before = await stored(page, "/rules")
  const rows = await labels(page)
  const ids = before.map((rule: { id: string }) => rule.id)
  try {
    await page.locator("tbody tr").nth(1).click({ button: "right" })
    await page.getByRole("menuitem", { name: "Select" }).click()
    const boxes = page.locator('tbody [role="checkbox"]')
    await boxes.nth(3).click()
    await boxes.nth(4).click()
    // The first restore is refused, the others and the second try go through.
    let refused = false
    await page.route("**/api/rules/*/restore", (route) => {
      if (refused) return route.continue()
      refused = true
      return route.fulfill({ status: 409, json: { error: "Rule is locked." } })
    })
    const dialog = await openDelete(page)
    await dialog.getByRole("button", { name: /^Delete/ }).click()
    await expect(title(page)).toHaveText("Deleted 3 rules")
    expect(await labels(page)).toHaveLength(rows.length - 3)

    await page.keyboard.press("F6")
    const undo = page.getByRole("button", { name: "Undo", exact: true })
    for (let i = 0; i < 4; i++) {
      if (await undo.evaluate((el) => el === document.activeElement)) break
      await page.keyboard.press("Tab")
    }
    await expect(undo).toBeFocused()
    await page.keyboard.press("Enter")
    await expect(title(page)).toHaveText("Restored 2 of 3 rules")
    await expect(page.getByText("Rule is locked.").first()).toBeVisible()
    // The first of the three is still missing; the others stand in their place.
    expect(await labels(page)).toEqual(rows.filter((_, at) => at !== 1))
    expect(
      await page.evaluate(() => document.activeElement === document.body)
    ).toBe(false)

    await page.getByRole("button", { name: "Try again" }).click()
    await expect(title(page)).toHaveText("Restored 3 rules")
    expect(await labels(page)).toEqual(rows)
    expect(await stored(page, "/rules")).toEqual(before)
  } finally {
    await putBack(page, "rules", ids)
  }
})

for (const { kind, path } of [
  { kind: "items", path: "/items?pageSize=200" },
  { kind: "rules", path: "/rules" },
] as const) {
  test(`${kind}: Undo on the next page, and the list has the rows again`, async ({
    page,
  }) => {
    await page.goto(`/demo/${kind}`, { waitUntil: "networkidle" })
    const before = await stored(page, path)
    const all: { id: string }[] = kind === "items" ? before.items : before
    const rows = await labels(page)
    try {
      await page.locator("tbody tr").first().click({ button: "right" })
      if (kind === "rules")
        await page.getByRole("menuitem", { name: "Select" }).click()
      await page.locator('tbody [role="checkbox"]').nth(1).click()
      const dialog = await openDelete(page)
      await dialog.getByRole("button", { name: /^Delete/ }).click()
      await expect(title(page)).toHaveText(`Deleted 2 ${kind}`)
      const nav = page.locator('[data-slot="sidebar"]')
      await nav.locator('a[href="/demo/settings"]').click()
      await expect(page).toHaveURL(/settings/)
      await page.getByRole("button", { name: "Undo", exact: true }).click()
      await expect(title(page)).toHaveText(`Restored 2 ${kind}`)
      await nav.locator(`a[href="/demo/${kind}"]`).click()
      await expect(names(page)).toHaveCount(rows.length)
      expect(await labels(page)).toEqual(rows)
      expect(await stored(page, path)).toEqual(before)
    } finally {
      await putBack(page, kind, all.map(({ id }) => id))
    }
  })
}
