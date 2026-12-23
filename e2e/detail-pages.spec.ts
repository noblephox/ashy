import { expect, test } from "@playwright/test"

/** The detail pages: card titles, the run page's shards, the job's bar. */

test("card titles sit at one height; on a phone one beside a control moves down to the control's middle", async ({
  page,
}) => {
  // Below 40rem cards stand alone, so a title there lines up with its control
  // instead of with the neighbouring card's title (components/ui/card.tsx).
  const alone = page.viewportSize()!.width < 640
  for (const route of [
    "/demo/reports/streams/str-001",
    "/demo/items/item-001",
  ]) {
    await page.goto(route, { waitUntil: "networkidle" })
    const titles = await page
      // Cards and chart cards (ChartCard preserves data-slot="card" with data-widget="chart-card").
      .locator('[data-slot="card"]:has([data-slot="card-title"])')
      .evaluateAll((cards) =>
        cards.map((card) => {
          const title = card.querySelector('[data-slot="card-title"]')!
          const control = title
            .closest('[data-slot="card-header"]')
            ?.querySelector('[data-slot="card-action"]')
          const line = document.createRange()
          line.selectNodeContents(title)
          const middle = (box: DOMRect) => box.top + box.height / 2
          return {
            top: Math.round(
              title.getBoundingClientRect().top -
                card.getBoundingClientRect().top
            ),
            offControl: control
              ? Math.abs(
                  middle(control.getBoundingClientRect()) -
                    middle(line.getClientRects()[0]!)
                )
              : null,
          }
        })
      )
    expect(titles.length, route).toBeGreaterThan(2)
    const inLine = titles.filter((t) => !alone || t.offControl === null)
    expect(inLine.length, route).toBeGreaterThan(0)
    expect([...new Set(inLine.map((t) => t.top))], route).toHaveLength(1)
    for (const { top, offControl } of titles) {
      if (offControl === null) continue
      expect(offControl, route).toBeLessThanOrEqual(1.5)
      if (alone) expect(top, route).toBeGreaterThan(inLine[0]!.top)
    }
  }
})

test("a job's progress shows only while it runs", async ({ page }) => {
  await page.goto("/demo/groups/grp-eu-payments", { waitUntil: "networkidle" })
  await expect(page.getByText("Re-evaluation job")).toBeVisible()
  await expect(page.getByRole("progressbar")).toHaveCount(0)

  await page.goto("/demo/groups/grp-canary-shadow", {
    waitUntil: "networkidle",
  })
  await expect(
    page.getByRole("progressbar", { name: "Evaluation progress" })
  ).toHaveAttribute("aria-valuenow", "64")
})

test("a run's shard table has the page's width", async ({ page, isMobile }) => {
  await page.goto("/demo/executions/AP-SOUTH/run-0238", {
    waitUntil: "networkidle",
  })
  const shards = isMobile
    ? page.getByRole("list", { name: "Execution partitions" })
    : page.getByRole("table", { name: "Execution partitions" })
  const facts = page.locator('[data-slot="facts"]').first()
  const width = (await shards.boundingBox())!.width
  expect(width).toBeGreaterThan((await facts.boundingBox())!.width - 4)
  if (page.viewportSize()!.width >= 1280) {
    for (const name of ["Records", "Errors", "p95"]) {
      await expect(shards.getByRole("columnheader", { name })).toBeVisible()
    }
  }
})

test("a fired check has the same space on every side (16px, 12px on a phone), both collapsed and expanded", async ({
  page,
  isMobile,
}) => {
  const inset = isMobile ? 12 : 16
  await page.emulateMedia({ reducedMotion: "reduce" })
  await page.goto("/demo/executions/EU-WEST/run-0239", {
    waitUntil: "networkidle",
  })
  const accordion = page.locator('[data-slot="accordion"]')
  const collapsed = await accordion.evaluate((el) => {
    const card = el.closest('[data-slot="card"]')!.getBoundingClientRect()
    const rows = el.querySelectorAll(
      'button > span:not([data-slot="accordion-trigger-indicator"])'
    )
    const first = rows[0].getBoundingClientRect()
    const last = rows[rows.length - 1].getBoundingClientRect()
    return {
      left: first.left - card.left,
      top: first.top - card.top,
      bottom: card.bottom - last.bottom,
    }
  })
  expect(Math.abs(collapsed.left - inset)).toBeLessThanOrEqual(1)
  expect(Math.abs(collapsed.top - inset)).toBeLessThanOrEqual(1)
  expect(Math.abs(collapsed.bottom - inset)).toBeLessThanOrEqual(1)

  // Expanding the last accordion item must keep the same 16px bottom inset inside CardContent.
  const triggers = accordion.locator('[data-slot="accordion-trigger"]')
  const lastTrigger = triggers.last()
  const lastContent = accordion
    .locator('[data-slot="accordion-content"]')
    .last()
  await lastTrigger.click()
  await expect(lastTrigger).toHaveAttribute("aria-expanded", "true")
  await expect(lastContent).toBeVisible()
  await lastContent.evaluate((el) =>
    Promise.all(el.getAnimations().map((a) => a.finished.catch(() => {})))
  )
  await expect
    .poll(async () => {
      const expanded = await accordion.evaluate((el) => {
        const card = el.closest('[data-slot="card"]')!.getBoundingClientRect()
        const items = el.querySelectorAll('[data-slot="accordion-item"]')
        const lastItem = items[items.length - 1]
        const lastBlock =
          lastItem.querySelector('[data-slot="code-block"]') ??
          lastItem.querySelector('[data-slot="accordion-content"] > div')!
        const lastBox = lastBlock.getBoundingClientRect()
        const first = el
          .querySelector(
            'button > span:not([data-slot="accordion-trigger-indicator"])'
          )!
          .getBoundingClientRect()
        return {
          left: first.left - card.left,
          bottom: card.bottom - lastBox.bottom,
        }
      })
      return Math.max(
        Math.abs(expanded.bottom - expanded.left),
        Math.abs(expanded.bottom - inset)
      )
    })
    .toBeLessThanOrEqual(1.5)
})

test("execution detail: 8-cell Facts renders 1x8 on desktop, folds to 2x4 at 900px, and Raw execution metrics is visible without a disclosure", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "desktop container breakpoint transitions")
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto("/demo/executions/EU-WEST/run-0239", {
    waitUntil: "networkidle",
  })

  // Raw execution metrics renders as a 4-cell Facts strip (no collapsed Disclosure trigger).
  const rawHeading = page.getByRole("heading", {
    name: "Raw execution metrics",
  })
  await expect(rawHeading).toBeVisible()
  const rawSection = rawHeading.locator("xpath=ancestor::section[1]")
  const rawFacts = rawSection.locator('[data-slot="facts"]')
  await expect(rawFacts).toBeVisible()
  await expect(
    rawSection.locator('[data-slot="facts-list"] > div')
  ).toHaveCount(4)
  await expect(
    page.getByRole("button", { name: /Raw execution metrics/ })
  ).toHaveCount(0)

  // Framed Section aligns its heading to x = 16px (pl-4) while keeping right actions flush (pr-0).
  const copyJsonBtn = rawSection.getByRole("button", { name: "Copy JSON" })
  const [rawH2Box, rawFactsBox, copyJsonBox] = await Promise.all([
    rawHeading.boundingBox(),
    rawFacts.boundingBox(),
    copyJsonBtn.boundingBox(),
  ])
  expect(rawH2Box).not.toBeNull()
  expect(rawFactsBox).not.toBeNull()
  expect(copyJsonBox).not.toBeNull()
  expect(Math.abs(rawH2Box!.x - (rawFactsBox!.x + 16))).toBeLessThanOrEqual(2)
  expect(
    Math.abs(
      copyJsonBox!.x +
        copyJsonBox!.width -
        (rawFactsBox!.x + rawFactsBox!.width)
    )
  ).toBeLessThanOrEqual(2)

  // Section headings align optically at x = 16px with table first column / framed card content.
  const shardHeading = page.getByRole("heading", {
    name: "Partition breakdown",
  })
  const firstTableHead = page
    .getByRole("table", { name: "Execution partitions" })
    .locator("thead th")
    .first()
  const [shardH2Box, firstThBox] = await Promise.all([
    shardHeading.boundingBox(),
    firstTableHead.boundingBox(),
  ])
  expect(shardH2Box).not.toBeNull()
  expect(firstThBox).not.toBeNull()
  // th has pl-4 (16px); Section h2 sits at container.left + 16px.
  expect(Math.abs(shardH2Box!.x - (firstThBox!.x + 16))).toBeLessThanOrEqual(2)

  const rowCounts = async () =>
    page
      .locator('[data-slot="facts-list"]')
      .first()
      .locator("> div")
      .evaluateAll((cells) => {
        const rows = new Map<number, number>()
        for (const cell of cells) {
          const y = Math.round(cell.getBoundingClientRect().top / 4) * 4
          rows.set(y, (rows.get(y) ?? 0) + 1)
        }
        return [...rows.values()]
      })

  // Wide desktop (>= 60rem container): 1 row of 8 cells.
  expect(await rowCounts()).toEqual([8])

  // Narrower viewport (900px): folds cleanly to 2 rows of 4 cells.
  await page.setViewportSize({ width: 900, height: 900 })
  expect(await rowCounts()).toEqual([4, 4])
})

test("item detail: Sample rate inline meter keeps >= 60px bar width and Recent activity sits full-width below MainAside", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "desktop MainAside layout check")
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto("/demo/items/item-001", { waitUntil: "networkidle" })

  const sampleMeter = page
    .locator(
      '[data-slot="meter"][data-variant="inline"][data-hide-label="true"] [role="meter"]'
    )
    .first()
  await expect(sampleMeter).toBeVisible()
  const meterBox = (await sampleMeter.boundingBox())!
  expect(meterBox.width).toBeGreaterThanOrEqual(60)

  const recentSection = page
    .getByRole("heading", { name: "Recent activity" })
    .locator("xpath=ancestor::section[1]")
  await expect(recentSection).toBeVisible()
  const layout = await recentSection.evaluate((section) => {
    const mainAside = document.querySelector('[data-slot="main-aside"]')!
    const mainCol = mainAside.firstElementChild!
    return {
      insideMainAside: mainAside.contains(section),
      sectionTop: section.getBoundingClientRect().top,
      mainAsideBottom: mainAside.getBoundingClientRect().bottom,
      sectionWidth: section.getBoundingClientRect().width,
      mainColWidth: mainCol.getBoundingClientRect().width,
    }
  })
  expect(layout.insideMainAside).toBe(false)
  expect(layout.sectionTop).toBeGreaterThanOrEqual(layout.mainAsideBottom - 1)
  expect(layout.sectionWidth).toBeGreaterThan(layout.mainColWidth + 100)

  // Section heading ("Recent activity") aligns optically with CardTitle ("General") at x = 16px.
  const [recentH2Box, cardTitleBox] = await Promise.all([
    page.getByRole("heading", { name: "Recent activity" }).boundingBox(),
    page
      .locator('[data-slot="card-title"]', { hasText: "General" })
      .boundingBox(),
  ])
  expect(recentH2Box).not.toBeNull()
  expect(cardTitleBox).not.toBeNull()
  expect(Math.abs(recentH2Box!.x - cardTitleBox!.x)).toBeLessThanOrEqual(2)
})

test("detail rails stay non-sticky and keep owner names & job IDs on 1 line", async ({
  page,
  isMobile,
}) => {
  test.skip(
    isMobile,
    "desktop MainAside proportion and single-line metadata check"
  )
  await page.setViewportSize({ width: 1440, height: 900 })

  await page.goto("/demo/items/item-018", { waitUntil: "networkidle" })
  const itemAsidePosition = await page
    .locator('[data-slot="main-aside"] > aside')
    .evaluate((el) => getComputedStyle(el).position)
  expect(itemAsidePosition).not.toBe("sticky")

  const ownerSpan = page
    .locator('[data-slot="main-aside"] > aside')
    .getByText("Soren Lindqvist")
  await expect(ownerSpan).toBeVisible()
  const ownerBox = (await ownerSpan.boundingBox())!
  expect(ownerBox.height).toBeLessThanOrEqual(28)

  await page.goto("/demo/groups/grp-eu-payments", { waitUntil: "networkidle" })
  const jobId = page
    .locator('[data-slot="main-aside"] > aside')
    .getByText("job-grp-eu-payments")
  await expect(jobId).toBeVisible()
  const jobIdBox = (await jobId.boundingBox())!
  expect(jobIdBox.height).toBeLessThanOrEqual(28)
})

test("a code value is as tall as a plain one, so rows and cards stay in step", async ({
  page,
}) => {
  for (const route of [
    "/demo/groups/grp-eu-payments",
    "/demo/items/item-001",
    "/demo/settings",
  ]) {
    await page.goto(route, { waitUntil: "networkidle" })
    const lines = page.locator(
      '[data-slot="definition"] > dd.font-mono, [data-slot="card-content"] dl > * .font-mono:not([data-slot="tag"])'
    )
    await expect(lines.first(), route).toBeVisible()
    const heights = await lines.evaluateAll((els) => [
      ...new Set(els.map((el) => getComputedStyle(el).lineHeight)),
    ])
    expect(heights, route).toEqual(["20px"])
  }
})

test("a name beside an avatar is level with the other values in its row", async ({
  page,
}) => {
  await page.setViewportSize({ width: 820, height: 1000 })
  await page.goto("/demo/items/item-001", { waitUntil: "networkidle" })
  const metadata = page.locator('[data-slot="definition-list"]').filter({
    has: page.locator('dd [data-slot="avatar"]'),
  })
  await expect(metadata).toBeVisible()
  const [id, owner] = await metadata.locator("dd").evaluateAll((values) =>
    values.slice(0, 2).map((value) => {
      const name = value.querySelector(":scope > span > span:last-child")
      const range = document.createRange()
      range.selectNodeContents(name ?? value)
      const text = range.getBoundingClientRect()
      return {
        middle: text.top + text.height / 2,
        height: value.getBoundingClientRect().height,
      }
    })
  )
  expect(Math.abs(owner.middle - id.middle)).toBeLessThanOrEqual(0.5)
  expect(owner.height).toBe(id.height)
})

test("each event in an item's Recent activity shows its level as an icon and names it once", async ({
  page,
}) => {
  await page.goto("/demo/items/item-006", { waitUntil: "networkidle" })
  const marks = page
    .getByRole("list", { name: "Recent events" })
    .locator('[data-slot="item-media"]')
  await expect(marks.first()).toBeVisible()
  expect(await marks.allTextContents()).toEqual(["Warning", "Info", "Normal"])
  for (const mark of await marks.all())
    await expect(mark.locator("svg")).toBeVisible()
})

test("an item's newest event is never cut on a phone: it takes a second line", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  // A degraded one: the threshold and the time stand at the end of the line.
  await page.goto("/demo/items/item-006", { waitUntil: "networkidle" })
  const events = page
    .getByRole("list", { name: "Recent events" })
    .locator('[data-slot="item-title"] > span')
  await expect(events.first()).toBeVisible()
  const cut = await events.evaluateAll((lines) =>
    lines
      .filter(
        (line) =>
          line.scrollWidth > line.clientWidth ||
          line.scrollHeight > line.clientHeight + 1
      )
      .map((line) => line.textContent)
  )
  expect(cut).toEqual([])
})

test("an alert group's policy link shows its whole name", async ({ page }) => {
  test.skip(test.info().project.name !== "desktop", "sets its own widths")
  // The longest names a single one of the four columns cut.
  for (const id of ["grp-us-ingest", "grp-outbound-webhooks"]) {
    await page.goto(`/demo/groups/${id}`, { waitUntil: "networkidle" })
    const policy = page
      .locator('[data-slot="definition"]', { hasText: "Policy" })
      .getByRole("link")
    for (const width of [820, 1366, 1440]) {
      await page.setViewportSize({ width, height: 900 })
      await expect(policy).toBeVisible()
      const cut = await policy.evaluate((link) =>
        [link, ...link.querySelectorAll("*")].some(
          (part) =>
            getComputedStyle(part).textOverflow === "ellipsis" &&
            part.scrollWidth > part.clientWidth
        )
      )
      expect(cut, `${id} at ${width}px`).toBe(false)
    }
  }
})
