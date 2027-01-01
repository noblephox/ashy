import { expect, test } from "@playwright/test"

/** The detail pages: card titles, the run page's shards, the job's bar. */

for (const route of [
  "/demo",
  "/demo/reports/streams/str-001",
  "/demo/settings",
  "/widgets",
])
  test(`${route}: a control in a card's corner has the same room over it as beside it, and the titles of a row are level`, async ({
    page,
  }) => {
    for (const width of test.info().project.name === "phone"
      ? [390]
      : [820, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 })
      await page.goto(route, { waitUntil: "networkidle" })
      const cards = await page
        .locator('main [data-slot="card"]:has(> [data-slot="card-header"])')
        .evaluateAll((all) =>
          all
            .filter((card) => card.checkVisibility())
            .map((card) => {
              const box = card.getBoundingClientRect()
              const words = document.createRange()
              words.selectNodeContents(
                card.querySelector('[data-slot="card-title"]')!
              )
              const line = words.getClientRects()[0]!
              const middle = (line.top + line.bottom) / 2
              const control = card
                .querySelector(
                  '[data-slot="card-action"] :is(button, [data-slot="tag"])'
                )
                ?.getBoundingClientRect()
              return {
                name: words.toString(),
                top: Math.round(box.top),
                title: middle - box.top,
                uneven: control
                  ? Math.abs(
                      control.top - box.top - (box.right - control.right)
                    )
                  : 0,
                // What fits the title's line is centred on it. A full-size
                // control starts level with the title instead.
                offTheLine:
                  control && control.height <= 24
                    ? Math.abs((control.top + control.bottom) / 2 - middle)
                    : 0,
              }
            })
        )
      expect(cards.length, route).toBeGreaterThan(1)
      for (const card of cards) {
        const at = `${route} at ${width}px, ${card.name}`
        expect(card.uneven, at).toBeLessThanOrEqual(1.2)
        expect(card.offTheLine, at).toBeLessThanOrEqual(1.5)
        for (const beside of cards.filter((c) => c.top === card.top))
          expect(Math.abs(beside.title - card.title), at).toBeLessThan(0.6)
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

test("fired checks have the same space at the sides and below (16px, 12px on a phone), both collapsed and expanded", async ({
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
    const rows = el.querySelectorAll("button > span")
    const first = rows[0].getBoundingClientRect()
    const last = rows[rows.length - 1].getBoundingClientRect()
    return {
      left: first.left - card.left,
      bottom: card.bottom - last.bottom,
    }
  })
  expect(Math.abs(collapsed.left - inset)).toBeLessThanOrEqual(1)
  expect(Math.abs(collapsed.bottom - inset)).toBeLessThanOrEqual(1)

  // The first item's fill has an edge of its own: a line, 8px under the title.
  const line = await accordion.evaluate((el) => {
    const title = el
      .closest('[data-slot="card"]')!
      .querySelector('[data-slot="card-title"]')!
    return {
      under:
        el.getBoundingClientRect().top - title.getBoundingClientRect().bottom,
      width: getComputedStyle(el).borderTopWidth,
    }
  })
  expect(line).toEqual({ under: 8, width: "1px" })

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
        const first = el.querySelector("button > span")!.getBoundingClientRect()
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

test("no detail page has a hole beside its rail, or a card for one row of chips", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "rails stand beside the main column on desktop")
  await page.setViewportSize({ width: 1440, height: 900 })
  for (const route of [
    "/demo/executions/US-EAST/run-0240",
    "/demo/executions/EU-WEST/run-0239",
    "/demo/executions/AP-SOUTH/run-0232",
    "/demo/policies/pol-eu-payments",
    "/demo/policies/pol-base",
    "/demo/items/item-001",
    "/demo/groups/grp-eu-payments",
    "/demo/reports/streams/str-001",
  ]) {
    await page.goto(route, { waitUntil: "networkidle" })
    const found = await page.evaluate(() => {
      const aside = document.querySelector('[data-slot="main-aside"]')
      const bottom = (el: Element) =>
        Math.max(
          ...[...el.querySelectorAll('[data-slot="card"]')].map(
            (card) => card.getBoundingClientRect().bottom
          )
        )
      return {
        apart: aside
          ? bottom(aside.children[0]) - bottom(aside.children[1])
          : 0,
        chipsOnly: [
          ...document.querySelectorAll('main [data-slot="card-content"]'),
        ].filter((content) => {
          const clone = content.cloneNode(true) as Element
          clone
            .querySelectorAll(
              '[data-slot="entity-chip"], [data-slot="tag"], dt, [aria-hidden="true"]'
            )
            .forEach((el) => el.remove())
          return !clone.textContent?.trim()
        }).length,
      }
    })
    expect(found.apart, route).toBeLessThanOrEqual(120)
    // The main column never ends above its rail.
    expect(found.apart, route).toBeGreaterThanOrEqual(-0.5)
    expect(found.chipsOnly, route).toBe(0)
  }
})

test("a value with a copy button stands level with the value beside it", async ({
  page,
}) => {
  await page.setViewportSize({ width: 820, height: 1180 })
  await page.goto("/demo/items/item-001", { waitUntil: "networkidle" })
  // How far each value's text stands under its label, whatever is beside it.
  const drops = await page.evaluate(() =>
    Array.from(document.querySelectorAll('#main [data-slot="definition"] > dd'))
      .flatMap((dd) => {
        const walk = document.createTreeWalker(dd, NodeFilter.SHOW_TEXT)
        const words = walk.nextNode()
        // A secret is a field: no text to stand anywhere.
        if (!words) return []
        const range = document.createRange()
        range.selectNodeContents(words)
        const text = range.getClientRects()[0]
        const label = dd.previousElementSibling!.getBoundingClientRect()
        return {
          mono: /mono/i.test(getComputedStyle(words.parentElement!).fontFamily),
          copy: Boolean(dd.querySelector('[aria-label^="Copy"]')),
          drop: (text.top + text.bottom) / 2 - label.bottom,
          height: dd.getBoundingClientRect().height,
        }
      })
      .filter((value) => value.mono)
  )
  const copy = drops.find((value) => value.copy)!
  const plain = drops.find((value) => !value.copy)!
  expect(Math.abs(copy.drop - plain.drop)).toBeLessThan(0.6)
  expect(copy.height).toBe(plain.height)
})

test("execution detail: 8-cell Facts renders 1x8 on desktop, folds to 2x4 at 900px, and metrics are a strip where no check fired", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "desktop container breakpoint transitions")
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto("/demo/executions/AP-SOUTH/run-0232", {
    waitUntil: "networkidle",
  })

  const rawHeading = page.getByRole("heading", { name: "Metrics" })
  await expect(rawHeading).toBeVisible()
  const rawSection = rawHeading.locator("xpath=ancestor::section[1]")
  const rawFacts = rawSection.locator('[data-slot="facts"]')
  await expect(rawFacts).toBeVisible()
  await expect(
    rawSection.locator('[data-slot="facts-list"] > div')
  ).toHaveCount(6)

  // Framed Section heading and actions share the edges of the block under them.
  const copyJsonBtn = rawSection.getByRole("button", { name: "Copy JSON" })
  const [rawH2Box, rawFactsBox, copyJsonBox] = await Promise.all([
    rawHeading.boundingBox(),
    rawFacts.boundingBox(),
    copyJsonBtn.boundingBox(),
  ])
  expect(rawH2Box).not.toBeNull()
  expect(rawFactsBox).not.toBeNull()
  expect(copyJsonBox).not.toBeNull()
  // The title 4px in, the button on the edge.
  expect(rawH2Box!.x - rawFactsBox!.x).toBeCloseTo(4, 0)
  expect(
    Math.abs(
      copyJsonBox!.x +
        copyJsonBox!.width -
        (rawFactsBox!.x + rawFactsBox!.width)
    )
  ).toBeLessThanOrEqual(2)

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
  expect(shardH2Box!.x - firstThBox!.x).toBeCloseTo(4, 0)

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

  // The heading shares the edge of the cards above and below it.
  const [recentH2Box, cardBox] = await Promise.all([
    page.getByRole("heading", { name: "Recent activity" }).boundingBox(),
    page
      .locator('[data-slot="card"]', { hasText: "General" })
      .first()
      .boundingBox(),
  ])
  expect(recentH2Box).not.toBeNull()
  expect(cardBox).not.toBeNull()
  expect(recentH2Box!.x - cardBox!.x).toBeCloseTo(4, 0)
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
      '[data-slot="definition"] > dd, [data-slot="card-content"] dl > * .font-mono:not([data-slot="tag"])'
    )
    await expect(lines.first(), route).toBeVisible()
    // A code value in a definition is a span in the value's line: it is the line that counts.
    const heights = await lines.evaluateAll((els) => [
      ...new Set(
        els
          .filter((el) => {
            const words = document
              .createTreeWalker(el, NodeFilter.SHOW_TEXT)
              .nextNode()?.parentElement
            return words && /mono/i.test(getComputedStyle(words).fontFamily)
          })
          .map((el) => (el.matches("dd") ? el : (el.closest("dd") ?? el)))
          .map((el) => getComputedStyle(el).lineHeight)
      ),
    ])
    expect(heights, route).toEqual(["20px"])
  }
})

test("an owner is a plain name, level with the other values in its row", async ({
  page,
}) => {
  await page.setViewportSize({ width: 820, height: 1000 })
  await page.goto("/demo/items/item-001", { waitUntil: "networkidle" })
  const metadata = page
    .locator('[data-slot="definition-list"]')
    .filter({ hasText: "Owner" })
    .last()
  await expect(metadata).toBeVisible()
  await expect(metadata.locator('[data-slot="avatar"]')).toHaveCount(0)
  const [id, owner] = await metadata.locator("dd").evaluateAll((values) =>
    values.slice(0, 2).map((value) => {
      const height = value.getBoundingClientRect().height
      // What the letters stand on: the id is in another font, whose box has
      // another middle on the same line.
      const words = document
        .createTreeWalker(value, NodeFilter.SHOW_TEXT)
        .nextNode()!
      const mark = document.createElement("span")
      mark.style.cssText = "display: inline-block; width: 0; height: 0"
      words.parentElement!.insertBefore(mark, words)
      const baseline = mark.getBoundingClientRect().bottom
      mark.remove()
      return { baseline, height }
    })
  )
  expect(Math.abs(owner.baseline - id.baseline)).toBeLessThanOrEqual(0.5)
  expect(owner.height).toBe(id.height)
})

test("each event in an item's Recent activity shows its level as an icon and names it once", async ({
  page,
}) => {
  await page.goto("/demo/items/item-006", { waitUntil: "networkidle" })
  const feed = page.getByRole("list", { name: "Recent events" })
  const marks = feed.locator('[data-slot="activity-badge"]')
  await expect(marks.first()).toBeVisible()
  for (const mark of await marks.all())
    await expect(mark.locator("svg")).toBeVisible()
  expect(
    await feed
      .locator('[data-slot="activity-title"] .sr-only')
      .allTextContents()
  ).toEqual(["Warning: ", "Warning: ", "Info: ", "Normal: "])
})

test("an item's newest event is never cut on a phone: it takes a second line", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  // A degraded one: the threshold and the time stand at the end of the line.
  await page.goto("/demo/items/item-006", { waitUntil: "networkidle" })
  const events = page
    .getByRole("list", { name: "Recent events" })
    .locator('[data-slot="activity-title"]')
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
      // The columns settle a moment after the window has its new width.
      await expect
        .poll(
          () =>
            policy.evaluate((link) =>
              [link, ...link.querySelectorAll("*")].some(
                (part) =>
                  getComputedStyle(part).textOverflow === "ellipsis" &&
                  part.scrollWidth > part.clientWidth
              )
            ),
          { message: `${id} at ${width}px`, timeout: 2000 }
        )
        .toBe(false)
    }
  }
})

test("a strip of facts folds before a label or a chip in it is cut", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "a sweep of desktop widths")
  await page.goto("/demo/policies/pol-eu-payments", {
    waitUntil: "networkidle",
  })
  const strip = page.locator('[data-slot="facts-list"]').first()
  const cut: string[] = []
  for (let width = 640; width <= 1440; width += 20) {
    await page.setViewportSize({ width, height: 900 })
    await page.waitForTimeout(80)
    const texts = await strip
      .locator("*")
      .evaluateAll((all) =>
        all
          .filter(
            (el) =>
              el.clientWidth > 0 &&
              !el.closest("[data-fold-probe]") &&
              getComputedStyle(el).textOverflow !== "clip" &&
              el.scrollWidth > el.clientWidth + 1
          )
          .map((el) => el.textContent)
      )
    if (texts.length) cut.push(`${width}: ${texts.join(", ")}`)
  }
  expect(cut).toEqual([])
})
