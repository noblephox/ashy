import { expect, test, type Page } from "@playwright/test"

import { waitForHydration } from "./audit"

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
    test.slow()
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

for (const { route, width, cell, lines } of [
  { route: "/demo/stream", width: 1100, cell: "service", lines: "one line" },
  { route: "/demo/activity", width: 820, cell: "summary", lines: "two lines" },
])
  test(`${route}: text cut after ${lines} says itself in full to the pointer, through the row's link`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto(route, { waitUntil: "networkidle" })
    const texts = page.locator(
      `td[data-col-id="${cell}"] :is(.truncate, .font-medium)`
    )
    await waitForHydration(texts.first())
    // No service in the demo is this long.
    if (cell === "service")
      await texts.first().evaluate((el) => {
        el.textContent = "a_service_with_a_name_longer_than_its_column"
      })
    // The newest entries may be short enough to fit: take one that is cut.
    const index = await texts.evaluateAll((all) =>
      all.findIndex(
        (el) =>
          el.scrollWidth > el.clientWidth + 1 ||
          el.scrollHeight > el.clientHeight + 4
      )
    )
    expect(index, "a text that is cut").toBeGreaterThanOrEqual(0)
    const cut = texts.nth(index)
    await cut.scrollIntoViewIfNeeded()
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

test("/demo/rules?sort=name at 1024px: Select Mode keeps wrapped row heights and cell positions stable", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1024, height: 768 })
  await page.goto("/demo/rules?sort=name", { waitUntil: "networkidle" })
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(120)
  const measure = () =>
    page.evaluate(() =>
      Array.from(document.querySelectorAll("tbody tr")).map((tr) => {
        const r = tr.getBoundingClientRect()
        const name = tr
          .querySelector('[data-slot="name-line"] > span')
          ?.getBoundingClientRect()
        const tag = tr
          .querySelector('[data-slot="tag"]')
          ?.getBoundingClientRect()
        return {
          top: r.top,
          height: r.height,
          nameRel: name ? name.top - r.top : 0,
          tagRel: tag ? tag.top - r.top : 0,
        }
      })
    )
  const before = await measure()
  await page.locator('tbody [data-slot="row-menu"]').first().click()
  await page.getByRole("menuitem", { name: "Select", exact: true }).click()
  await page.waitForTimeout(250)
  const during = await measure()
  for (let i = 0; i < before.length; i++) {
    expect(
      Math.abs(during[i].height - before[i].height),
      `row ${i} height: before=${before[i].height} during=${during[i].height}`
    ).toBeLessThanOrEqual(0.5)
    expect(
      Math.abs(during[i].top - before[i].top),
      `row ${i} top: before=${before[i].top} during=${during[i].top}`
    ).toBeLessThanOrEqual(0.5)
    expect(Math.abs(during[i].nameRel - before[i].nameRel)).toBeLessThanOrEqual(
      0.5
    )
    expect(Math.abs(during[i].tagRel - before[i].tagRel)).toBeLessThanOrEqual(
      0.5
    )
  }
  await page.getByRole("button", { name: "Done", exact: true }).click()
  await page.waitForTimeout(250)
  const after = await measure()
  for (let i = 0; i < before.length; i++) {
    expect(Math.abs(after[i].height - before[i].height)).toBeLessThanOrEqual(
      0.5
    )
    expect(Math.abs(after[i].top - before[i].top)).toBeLessThanOrEqual(0.5)
  }
})

for (const [route, columns] of [
  ["/demo/rules", ["targetItemName"]],
  ["/demo/stream", ["service"]],
  ["/demo/system", ["target"]],
  ["/demo/executions", ["service", "groupNames"]],
] as const) {
  test(`${route}: a column goes before an id, a chip or a target is cut`, async ({
    page,
  }) => {
    test.slow()
    await page.route("**/api/**", (r) =>
      r.request().method() === "GET" ? r.fallback() : r.abort()
    )
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(route, { waitUntil: "networkidle" })
    await page.evaluate(() => document.fonts.ready)
    const sweep = async (mode: string) => {
      const cut: string[] = []
      for (let width = 660; width <= 1460; width += 20) {
        await page.setViewportSize({ width, height: 900 })
        await page.waitForTimeout(120)
        const count = () =>
          page
            .locator(columns.map((id) => `td[data-col-id="${id}"]`).join())
            .evaluateAll((cells) => {
              const list = '[data-slot="overflow-list"]'
              /** What a folded list keeps beside its chips for the focus ring. */
              const room = (el: Element | null) =>
                el ? parseFloat(getComputedStyle(el).paddingRight) : 0
              const isCut = (el: Element) => {
                if (el.closest("[data-fold-probe]") || el.clientWidth <= 0)
                  return false
                if (el.matches(list)) {
                  const end = el.getBoundingClientRect().right - room(el)
                  return [...el.children].some(
                    (chip) => chip.getBoundingClientRect().right > end + 1
                  )
                }
                return (
                  getComputedStyle(el).textOverflow !== "clip" &&
                  el.scrollWidth - room(el.querySelector(list)) >
                    el.clientWidth + 1
                )
              }
              return cells.filter((cell) =>
                [cell, ...cell.querySelectorAll("*")].some(isCut)
              ).length
            })
        // The sidebar may be folding at this width: only what stays is cut.
        let n = await count()
        if (n) {
          await page.waitForTimeout(500)
          n = await count()
        }
        if (n) cut.push(`${mode} ${width}: ${n}`)
      }
      return cut
    }
    expect(await sweep("rest")).toEqual([])
    if (route !== "/demo/rules") return
    await page.locator("tbody td").nth(1).click({ button: "right" })
    await page.getByRole("menuitem", { name: "Select", exact: true }).click()
    await expect(page.locator('[data-select-mode="true"]')).not.toHaveCount(0)
    expect(await sweep("selecting")).toEqual([])
  })
}

test("/demo/items at 768px: in Select Mode a tag goes before the name beside it is cut", async ({
  page,
}) => {
  await page.setViewportSize({ width: 768, height: 1000 })
  await page.goto("/demo/items", { waitUntil: "networkidle" })
  await page.evaluate(() => document.fonts.ready)
  const names = () =>
    page.locator('tbody [data-slot="name-line"]').evaluateAll((lines) =>
      lines.map((line) => {
        const name = line.firstElementChild!
        const tag = line.querySelector('[data-slot="tag"]')
        const row = line.closest("tr")!.getBoundingClientRect()
        const text = document.createRange()
        text.selectNodeContents(name)
        return {
          cut: name.scrollWidth > name.clientWidth + 1,
          tag: Boolean(
            tag &&
            tag.getBoundingClientRect().top <
              line.getBoundingClientRect().bottom
          ),
          top: Math.round(row.top),
          nameTop: Math.round(text.getBoundingClientRect().top - row.top),
        }
      })
    )
  const before = await names()
  await page.locator("tbody tr").nth(1).click({ button: "right" })
  await page.waitForTimeout(400)
  const during = await names()
  expect(during.filter((n) => n.cut)).toEqual([])
  const tags = (all: typeof before) => all.filter((n) => n.tag).length
  expect(tags(during)).toBeLessThan(tags(before))
  expect(during.map((n) => [n.top, n.nameTop])).toEqual(
    before.map((n) => [n.top, n.nameTop])
  )
  await page.getByRole("button", { name: "Done", exact: true }).click()
  await page.waitForTimeout(400)
  expect(await names()).toEqual(before)
})

test("server-paged ListTable sorting does not shift column headers horizontally", async ({
  page,
}) => {
  for (const [route, width, colId] of [
    ["/demo/executions", 1024, "durationSec"],
    ["/demo/activity", 1440, "target"],
  ] as const) {
    await page.setViewportSize({ width, height: 768 })
    await page.goto(route, { waitUntil: "networkidle" })
    const before = await heads(page)
    const firstBefore = await page.locator("tbody tr").first().innerText()
    await page.locator(`thead th[data-col-id="${colId}"] button`).click()
    await page.waitForFunction(
      (prev) =>
        document.querySelector<HTMLElement>("tbody tr")?.innerText !== prev,
      firstBefore
    )
    await page.waitForTimeout(200)
    expect(await heads(page), `${route} sort ${colId}`).toEqual(before)
  }
})

test("/demo/rules: EntityChip cell wrapper keeps overflow visible for focus rings", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto("/demo/rules", { waitUntil: "networkidle" })
  const style = await page.evaluate(() => {
    const wrap = document.querySelector<HTMLElement>(
      '[data-cell-wrap="truncate"]:has(> [data-slot="entity-chip"])'
    )
    if (!wrap) return null
    const cs = getComputedStyle(wrap)
    return {
      display: cs.display,
      overflowX: cs.overflowX,
      overflowY: cs.overflowY,
    }
  })
  expect(style).toEqual({
    display: "flex",
    overflowX: "visible",
    overflowY: "visible",
  })
})
