import { expect, test, type Page } from "@playwright/test"

/**
 * Column widths (docs/KIT_MAP.md, "Tables"): worked out while rendering, so
 * the server's first paint is final; no head is ever cut; Select Mode hides
 * no column and moves none further than its own 40px.
 */
test.skip(({ isMobile }) => isMobile, "tables are cards on a phone")

const ROUTES = [
  "/demo/items",
  "/demo/executions",
  "/demo/rules",
  "/demo/activity",
  "/demo/stream",
  "/demo/policies/pol-eu-payments",
  "/demo/schedules?tab=list",
  "/demo/system?tab=log",
  "/demo/reports/groups/grp-eu-payments",
]

const heads = (page: Page) =>
  page
    .locator('table[data-slot="table"]')
    .first()
    .locator("th")
    .evaluateAll((ths) =>
      ths
        .filter((th) => th.getBoundingClientRect().width > 0)
        .map((th) => {
          const box = th.getBoundingClientRect()
          const label = th.querySelector<HTMLElement>("button > span")
          return {
            id: (th as HTMLElement).dataset.colId ?? "select",
            left: Math.round(box.left),
            cut: label
              ? label.scrollWidth > label.clientWidth
              : th.scrollWidth > th.clientWidth,
          }
        })
    )

for (const route of ROUTES) {
  test(`${route}: the server's columns are the final ones, and no head is cut`, async ({
    page,
  }) => {
    for (const width of [1024, 1280, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 })
      // The server's page alone: its inline scripts run, React never does.
      await page.route("**/_next/static/**/*.js*", (r) => r.abort())
      await page.goto(route, { waitUntil: "load" })
      await page.locator("th").first().waitFor()
      const first = await heads(page)
      await page.unroute("**/_next/static/**/*.js*")
      await page.goto(route, { waitUntil: "networkidle" })
      await page.waitForTimeout(300)
      const final = await heads(page)
      expect(
        first.length,
        `${width}px: the server sent a table`
      ).toBeGreaterThan(1)
      const from = (list: typeof first) => list.map((h) => `${h.id}@${h.left}`)
      // Below 1280px the sidebar folds itself once React runs.
      if (width >= 1280) expect(from(first), `${width}px`).toEqual(from(final))
      expect(
        final.filter((h) => h.cut).map((h) => h.id),
        `${width}px: cut heads`
      ).toEqual([])
    }
  })
}

for (const [route, width] of [
  ["/demo/executions", 1440],
  ["/demo/executions", 1280],
  ["/demo/items", 1440],
  ["/demo/rules", 1280],
] as const) {
  test(`${route} at ${width}px: selecting hides no column and moves none past 40px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto(route, { waitUntil: "networkidle" })
    const before = await heads(page)
    await page.locator("tbody tr").nth(2).click({ button: "right" })
    const item = page.getByRole("menuitem", { name: "Select", exact: true })
    if (await item.isVisible().catch(() => false)) await item.click()
    await page.waitForTimeout(400)
    const during = await heads(page)
    expect(during.map((h) => h.id)).toEqual([
      "select",
      ...before.map((h) => h.id),
    ])
    for (const [i, head] of before.entries()) {
      const moved = during[i + 1].left - head.left
      expect(moved, head.id).toBeGreaterThanOrEqual(0)
      expect(moved, head.id).toBeLessThanOrEqual(40)
    }
    await page.getByRole("button", { name: "Done", exact: true }).click()
    await page.waitForTimeout(400)
    expect(await heads(page)).toEqual(before)
  })
}

test("cut text says itself in full to the pointer, through the row's link", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1100, height: 900 })
  await page.goto("/demo/activity", { waitUntil: "networkidle" })
  const cut = page
    .locator('td[data-col-id="summary"] [data-slot="name-line"] .truncate')
    .first()
  const box = (await cut.boundingBox())!
  await page.mouse.move(box.x + 40, box.y + 6)
  await page.mouse.move(box.x + 44, box.y + 6)
  await expect(page.locator("[data-cut-title]")).toHaveAttribute(
    "title",
    (await cut.textContent())!
  )
  await page.mouse.move(5, 5)
  await expect(page.locator("[data-cut-title]")).toHaveCount(0)
})

test("/demo/activity Target column fits its EntityChip labels", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto("/demo/activity", { waitUntil: "networkidle" })
  const target = await page.evaluate(() => {
    const th = document.querySelector('th[data-col-id="target"]')
    const cuts = [
      ...document.querySelectorAll(
        'td[data-col-id="target"] [data-slot="entity-chip"] [data-slot="cut-text"]'
      ),
    ]
    return {
      thWidth: th ? Math.round(th.getBoundingClientRect().width) : 0,
      count: cuts.length,
      zeroWidth: cuts.filter((el) => el.getBoundingClientRect().width < 20)
        .length,
    }
  })
  expect(target.count).toBeGreaterThan(0)
  expect(target.thWidth).toBeGreaterThan(100)
  expect(target.zeroWidth).toBe(0)
})
