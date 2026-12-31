import { expect, test, type Page } from "@playwright/test"

/**
 * A list keeps what the reader set across a reload (docs/KIT_MAP.md,
 * "Tables"): the search, the filters, the sort and the page live in the URL;
 * hidden columns, the page size and the sidebar live in cookies. Every list
 * screen is customised, reloaded, and compared.
 *
 * Which columns fit is settled with the first rows a table has. While one
 * filters none comes or goes; a reload starts with the filtered rows, and
 * where those are narrower one more column may fit. None may be lost.
 */
const LISTS = [
  "/demo/items",
  "/demo/executions",
  "/demo/rules",
  "/demo/activity",
  "/demo/schedules?tab=list",
  "/demo/stream",
  "/demo/system",
]

async function listState(page: Page) {
  return page.evaluate(() => {
    const table = document.querySelector("table")!
    const heads = Array.from(table.querySelectorAll("thead th")).filter(
      (th) => th.getBoundingClientRect().width > 0
    )
    const text = (el: Element | null | undefined) =>
      (el?.textContent ?? "").trim()
    return {
      search:
        document.querySelector<HTMLInputElement>(
          '[data-slot="filter-search"] input'
        )?.value ?? "",
      filters: Array.from(
        document.querySelectorAll(
          '[data-slot="filter-field"][data-active="true"]'
        ),
        text
      ).join(" | "),
      sort: Array.from(table.querySelectorAll("th[aria-sort]"))
        .filter((th) => th.getAttribute("aria-sort") !== "none")
        .map((th) => `${text(th)} ${th.getAttribute("aria-sort")}`)
        .join(", "),
      page: text(document.querySelector("[data-pager-jump]")),
      pageSize: text(document.querySelector('[data-slot="page-size-select"]')),
      columns: heads.map(text),
      // By column; an age ("4m ago") may have changed.
      firstRow: Object.fromEntries(
        heads.flatMap((th) => {
          const id = (th as HTMLElement).dataset.colId
          const cell = table.querySelector(`tbody tr td[data-col-id="${id}"]`)
          return cell && !cell.querySelector("time") ? [[id, text(cell)]] : []
        })
      ),
    }
  })
}

/** The state once it stays the same: a slow machine is still drawing. */
async function settledState(page: Page) {
  let last = await listState(page)
  for (let same = 0, tries = 0; same < 3 && tries < 40; tries++) {
    await page.waitForTimeout(250)
    const next = await listState(page)
    same = JSON.stringify(next) === JSON.stringify(last) ? same + 1 : 0
    last = next
  }
  return last
}

for (const route of LISTS) {
  test(`${route}: search, filter, sort and page survive a reload`, async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "desktop layout")
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(route, { waitUntil: "networkidle" })

    // Hide a column.
    await page.locator("thead th").first().click({ button: "right" })
    const box = page
      .locator(
        '[data-columns-menu] [role="checkbox"][aria-checked="true"]:not([aria-disabled="true"]):not([data-disabled])'
      )
      .first()
    const hidden = (await box.innerText()).trim()
    await box.click()
    await page.keyboard.press("Escape")
    await page.waitForTimeout(400)
    const start = await listState(page)
    expect(start.columns).not.toContain(hidden)

    // Each step is taken where the screen has the control.
    const step = async (action: () => Promise<void>) => {
      try {
        await action()
      } catch {
        // This list has no such control (or nothing left to page through).
      }
      await page.waitForTimeout(350)
    }
    await step(async () => {
      await page
        .locator('[data-slot="filter-search"] input')
        .first()
        .fill("e", { timeout: 1500 })
    })
    await step(async () => {
      await page
        .locator('[data-slot="filter-field"] button')
        .first()
        .click({ timeout: 1500 })
      await page
        .locator(
          '[role="option"]:not([aria-disabled="true"]):not([data-disabled])'
        )
        .first()
        .click({ timeout: 1500 })
      await page.keyboard.press("Escape")
    })
    await step(async () => {
      await page.locator("thead th button").first().click({ timeout: 1500 })
    })
    await step(async () => {
      await page
        .locator("[data-pager-next]:not([disabled])")
        .first()
        .click({ timeout: 1500 })
    })
    await page.waitForTimeout(400)

    const { columns, ...before } = await settledState(page)
    expect(columns).toEqual(start.columns)
    expect(Object.keys(before.firstRow).length).toBeGreaterThan(0)
    await page.reload({ waitUntil: "networkidle" })
    await page.waitForTimeout(400)
    const { columns: after, ...kept } = await settledState(page)
    expect(kept).toMatchObject(before)
    expect(after.filter((name) => columns.includes(name))).toEqual(columns)
    expect(after).not.toContain(hidden)
  })
}

test("a client-paged table keeps sort and page in the URL, and keeps them sane", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "desktop layout")
  await page.setViewportSize({ width: 1440, height: 900 })
  const range = page.locator("[data-pager-jump]")

  // A page past the end is clamped to the last one.
  await page.goto("/demo/schedules?tab=list&page=999", {
    waitUntil: "networkidle",
  })
  await expect(range).toContainText("61–72 of 72")
  await expect(page).toHaveURL(/page=4/)

  // Sorting goes back to page 1 and names the column in the URL.
  await page.locator("thead th button").first().click()
  await expect(page).toHaveURL(/sort=/)
  await expect(page).not.toHaveURL(/page=/)
  await expect(range).toContainText("1–20 of 72")

  // A new filter goes back to page 1 too.
  await page.locator("[data-pager-next]").click()
  await expect(page).toHaveURL(/page=2/)
  await page.locator('[data-slot="filter-search"] input').fill("ledger")
  await expect(page).not.toHaveURL(/page=/)
  await expect(page).toHaveURL(/q=ledger/)

  // Back from a detail page restores the list as it was left.
  await page.goto("/demo/executions", { waitUntil: "networkidle" })
  const first = page.locator("tbody tr").first()
  const beforeSort = (await first.textContent())!.slice(0, 20)
  await page.locator("thead th button").first().click()
  await expect(page).toHaveURL(/sort=/)
  await expect(page.locator("thead th").first()).toHaveAttribute(
    "aria-sort",
    "ascending"
  )
  await expect(first).not.toContainText(beforeSort)
  const name = (await first.textContent())!.slice(0, 20)
  await first.locator("a[data-row-link]").click()
  await expect(page).toHaveURL(/\/demo\/executions\/.+/)
  await page.goBack()
  await expect(page).toHaveURL(/sort=/)
  await expect(page.locator("tbody tr").first()).toContainText(name)
})

test("screens without a table keep their filters across a reload too", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "desktop layout")
  await page.setViewportSize({ width: 1440, height: 900 })

  // Alert groups: cards.
  await page.goto("/demo/groups", { waitUntil: "networkidle" })
  const cards = page.locator('[data-slot="link-card"]')
  const all = await cards.count()
  await page.locator('[data-slot="filter-search"] input').fill("edge")
  await expect(page).toHaveURL(/q=edge/)
  await expect.poll(() => cards.count()).toBeLessThan(all)
  const kept = await cards.count()
  expect(kept).toBeGreaterThan(0)
  await page.reload({ waitUntil: "networkidle" })
  await expect(page.locator('[data-slot="filter-search"] input')).toHaveValue(
    "edge"
  )
  await expect(cards).toHaveCount(kept)

  // Policies: a tree.
  await page.goto("/demo/policies", { waitUntil: "networkidle" })
  const rows = page.locator('[data-slot="tree-row"]')
  const whole = await rows.count()
  await page.locator('[data-slot="filter-search"] input').fill("payments")
  await expect(page).toHaveURL(/q=payments/)
  await expect.poll(() => rows.count()).toBeLessThan(whole)
  const found = await rows.count()
  expect(found).toBeGreaterThan(0)
  await page.reload({ waitUntil: "networkidle" })
  await expect(rows).toHaveCount(found)
})
