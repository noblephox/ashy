import { expect, test, type Page } from "@playwright/test"

/**
 * What does not fit says so (docs/KIT_MAP.md, "Tables"): a ticked column
 * without room, a long tag beside a name, a long key in a phone row. The
 * test gives the lists their rows; nothing is written.
 */
test.skip(({ isMobile }) => isMobile, "Sets its own widths")

/** Each ticked or unticked column: whether its row says "No room". */
const menuRows = (page: Page) =>
  page.locator("[data-columns-menu] [role=checkbox]").evaluateAll((rows) =>
    rows.map((row) => {
      const words = row.querySelector('[data-slot="dropdown-menu-shortcut"]')
      return {
        label: row.querySelector('[data-slot="cut-text"]')?.textContent ?? "",
        ticked: row.getAttribute("aria-checked") === "true",
        noRoom: !!words && getComputedStyle(words).visibility === "visible",
      }
    })
  )

const heads = (page: Page) =>
  page
    .locator("#main thead th[data-col-id]")
    .evaluateAll((all) => all.map((th) => th.textContent?.trim() ?? ""))

/** "No room" stands on exactly the ticked columns that are not on screen. */
async function expectHonest(page: Page) {
  await expect(async () => {
    const shown = await heads(page)
    for (const { label, ticked, noRoom } of await menuRows(page))
      expect([label, noRoom]).toEqual([label, ticked && !shown.includes(label)])
  }).toPass({ timeout: 5000 })
}

test("the Columns menu says which ticked columns have no room, live", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1024, height: 900 })
  await page.goto("/demo/items", { waitUntil: "networkidle" })
  await page.locator("#main thead th").first().click({ button: "right" })
  const menu = page.locator("[data-columns-menu]")
  await expect(menu).toBeVisible()
  await expectHonest(page)
  const without = (await menuRows(page)).filter((row) => row.noRoom)
  expect(without.length).toBeGreaterThan(0)
  await expect(
    menu.getByRole("checkbox", { name: `${without[0].label} No room` })
  ).toBeVisible()

  // Another column goes: its room is given on, and the rows follow.
  // Not its box, which grows while the menu opens.
  const width = () => menu.evaluate((el) => (el as HTMLElement).offsetWidth)
  const before = await width()
  const shown = (await menuRows(page)).filter((r) => r.ticked && !r.noRoom)
  await menu.getByRole("checkbox", { name: shown.at(-1)!.label }).click()
  await expectHonest(page)
  expect(await width()).toBe(before)
})

test("a long tag gives way to the name, a short one to nothing", async ({
  page,
}) => {
  const TAG = "eu-central-1-replica-set-primary-only"
  await page.route(/\/api\/items\?/, async (route) => {
    const answer = await route.fetch()
    const list = await answer.json()
    list.items.forEach((item: { tags: string[] }, at: number) => {
      item.tags = [at % 2 ? "edge" : TAG]
    })
    await route.fulfill({ response: answer, json: list })
  })
  await page.setViewportSize({ width: 820, height: 900 })
  await page.goto("/demo/items", { waitUntil: "networkidle" })
  await page.getByRole("button", { name: /next/i }).click()
  const lines = page.locator("tbody [data-slot=name-line]")
  await expect(lines.first()).toContainText(TAG)
  const seen = await lines.evaluateAll((all) =>
    all.map((line) => {
      const name = line.firstElementChild as HTMLElement
      const text = line.querySelector("[data-slot=tag] > span") as HTMLElement
      return {
        long: text.textContent!.length > 10,
        share: name.clientWidth / line.clientWidth,
        nameCut: name.scrollWidth > name.clientWidth + 1,
        tagCut: text.scrollWidth > text.clientWidth,
        dots: getComputedStyle(text).textOverflow,
        past:
          line.lastElementChild!.getBoundingClientRect().right -
          line.getBoundingClientRect().right,
      }
    })
  )
  expect(seen.some((line) => line.long && line.tagCut)).toBe(true)
  for (const line of seen) {
    expect(line.past).toBeLessThan(1)
    if (line.nameCut) expect(line.share).toBeGreaterThan(0.45)
    if (line.tagCut) expect(line.dots).not.toBe("clip")
    if (!line.long) expect(line.tagCut).toBe(false)
  }
  // The rest of the tag is in the tooltip, over the row's link too.
  const cut = lines.first().locator("[data-slot=tag]")
  await cut.scrollIntoViewIfNeeded()
  const box = (await cut.boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await expect(page.locator(`tbody [title="${TAG}"]`)).toHaveCount(1)
})

test("on a phone a long key breaks inside the row", async ({ page }) => {
  const KEY = "warehouse_settlement_reconciliation_daily_v2"
  await page.route(/\/api\/activity\?/, async (route) => {
    const answer = await route.fetch()
    const list = await answer.json()
    for (const entry of list.entries)
      entry.summary = `${KEY}: checksum mismatch in 3 of 40 partitions of the ledger, and in the two that follow`
    await route.fulfill({ response: answer, json: list })
  })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/demo/activity", { waitUntil: "networkidle" })
  await page.getByRole("button", { name: /next/i }).click()
  const name = page
    .locator('[data-slot="phone-row"] .line-clamp-2', { hasText: KEY })
    .first()
  await expect(name).toBeVisible()
  const { over, clamped } = await name.evaluate((el) => {
    const range = document.createRange()
    range.selectNodeContents(el)
    const right = Math.max(...[...range.getClientRects()].map((r) => r.right))
    return {
      over: right - el.getBoundingClientRect().right,
      clamped: el.scrollHeight > el.clientHeight + 1,
    }
  })
  expect(over).toBeLessThan(1)
  expect(clamped).toBe(true)
})
