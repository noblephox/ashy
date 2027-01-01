import { expect, test, type Page } from "@playwright/test"

async function boxes(page: Page, selector: string) {
  await expect(page.locator(selector).first()).toBeVisible()
  // Only what is drawn: a page still streaming in holds a hidden copy for a moment.
  return page.locator(selector).evaluateAll((els) =>
    els
      .filter((el) => el.checkVisibility() && el.clientHeight > 0)
      .map((el) => {
        const { x, y, width, height } = el.getBoundingClientRect()
        return { x, y, right: x + width, width, height }
      })
  )
}

test("a donut in a wide card has its list beside the ring, up to the card's text edge", async ({
  page,
}) => {
  const donut = "[data-slot=donut-chart]"
  for (const width of [1440, 1920]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto("/demo/reports")
    await expect(page.locator(`${donut} svg text`).first()).toBeVisible()
    const [card] = await boxes(page, donut)
    const [ring] = await boxes(page, `${donut} [data-slot=chart]`)
    const [list] = await boxes(page, `${donut} [data-slot=chart-key]`)
    expect(list.x).toBeGreaterThanOrEqual(ring.right)
    expect(Math.abs(card.right - list.right)).toBeLessThanOrEqual(0.5)
    // No wider than this: the eye goes from a name to its figure.
    expect(list.width).toBeLessThanOrEqual(288)
  }
})

test("a chart fills its card beside a taller one, and gives the height back", async ({
  page,
}) => {
  test.skip(test.info().project.name !== "desktop", "sets its own width")
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto("/demo")
  const card = page
    .locator('[data-widget="chart-card"]')
    .filter({ hasText: "Request throughput" })
    .filter({ visible: true })
  await expect(card.locator(".recharts-legend-wrapper")).toBeVisible()
  const read = () =>
    card.evaluate((el) => {
      const box = el.getBoundingClientRect()
      const legend = el
        .querySelector(".recharts-legend-wrapper")!
        .getBoundingClientRect()
      const chart = el
        .querySelector("[data-slot=chart]")!
        .getBoundingClientRect()
      const next = el.nextElementSibling!.getBoundingClientRect()
      return {
        foot: Math.round(
          box.bottom -
            legend.bottom -
            parseFloat(getComputedStyle(el).paddingBottom)
        ),
        chart: Math.round(chart.height),
        level: next.top !== box.top || Math.abs(next.bottom - box.bottom) < 1,
      }
    })
  // Beside the donut, one above the other, and back: it must not keep growing.
  for (const [width, least, most] of [
    [1440, 300, 400],
    [820, 280, 280],
    [1024, 300, 400],
    [1920, 280, 280],
    [1440, 300, 400],
  ] as const) {
    await page.setViewportSize({ width, height: 900 })
    await expect
      .poll(async () => {
        const { foot, chart, level } = await read()
        return Math.abs(foot) <= 1 && level && chart >= least && chart <= most
          ? "fills"
          : `${width}px: ${foot}px free, chart ${chart}px`
      })
      .toBe("fills")
  }
})

test("a chart's axis labels are the muted text colour", async ({ page }) => {
  await page.goto("/demo")
  const label = page.locator("[data-slot=chart] svg text", {
    hasText: /^\d\d:00$/,
  })
  await expect(label.first()).toBeVisible()
  // Polled: the chart redraws its labels while it settles.
  await expect
    .poll(() =>
      label.first().evaluate((el) => {
        const probe = document.createElement("i")
        probe.style.color = "var(--muted-foreground)"
        document.body.append(probe)
        const muted = getComputedStyle(probe).color
        probe.remove()
        return getComputedStyle(el.closest("text") ?? el).fill === muted
      })
    )
    .toBe(true)
})

test("a chart has the same axis labels in the same places with reduced motion", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "sets its own width")
  await page.setViewportSize({ width: 390, height: 900 })
  const labels = () =>
    page.locator("[data-slot=chart]").evaluateAll((charts) =>
      charts.map((chart) => {
        const box = chart.getBoundingClientRect()
        return [
          ...chart.querySelectorAll(".recharts-cartesian-axis-tick-value"),
        ].map((label) => {
          const { x, y } = label.getBoundingClientRect()
          return `${label.textContent} ${Math.round(x - box.x)},${Math.round(y - box.y)}`
        })
      })
    )
  const settled = async (reducedMotion: "reduce" | "no-preference") => {
    await page.emulateMedia({ reducedMotion })
    await page.goto("/widgets", { waitUntil: "networkidle" })
    await expect(
      page.locator(".recharts-cartesian-axis-tick-value").first()
    ).toBeVisible()
    await page.waitForTimeout(1000)
    return labels()
  }
  const moving = await settled("no-preference")
  expect(moving.flat().length).toBeGreaterThan(0)
  expect(await settled("reduce")).toEqual(moving)
})

test("a card's control stands on its padding or its title's line, and moves no title", async ({
  page,
}) => {
  for (const route of [
    "/demo",
    "/demo/settings",
    "/demo/schedules",
    "/demo/executions/EU-WEST/run-0239",
  ]) {
    await page.goto(route, { waitUntil: "networkidle" })
    const cards = page.locator("[data-slot=page-body] [data-slot=card]", {
      has: page.locator("[data-slot=card-action]"),
    })
    await expect(cards.first()).toBeVisible()
    const gaps = await cards.evaluateAll((els) =>
      els.map((card) => {
        const middle = (box: DOMRect) => box.top + box.height / 2
        const title = card.querySelector("[data-slot=card-title]")!
        const line = document.createRange()
        line.selectNodeContents(title)
        const control = card.querySelector(
          "[data-slot=card-action]"
        )!.firstElementChild!
        return {
          top:
            control.getBoundingClientRect().top -
            card.getBoundingClientRect().top -
            parseFloat(getComputedStyle(card).paddingTop),
          offLine:
            middle(control.getBoundingClientRect()) -
            middle(line.getClientRects()[0]!),
          titleTop:
            title.getBoundingClientRect().top -
            card.getBoundingClientRect().top -
            parseFloat(getComputedStyle(card).paddingTop),
          small: control.getBoundingClientRect().height <= 24,
        }
      })
    )
    for (const { top, offLine, titleTop, small } of gaps) {
      expect(Math.abs(titleTop), route).toBeLessThanOrEqual(0.5)
      // What fits the line is centred on it, a full-size control starts with it.
      expect(Math.abs(small ? offLine : top), route).toBeLessThanOrEqual(1.5)
    }
  }
})

test("a row of KPI cards has its labels and figures level, and cuts none", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "sets its own widths")
  for (const route of ["/demo", "/demo/reports", "/widgets"]) {
    await page.goto(route, { waitUntil: "networkidle" })
    const cards = page.locator("[data-widget=kpi-card]")
    await expect(cards.first()).toBeVisible()
    for (const width of [375, 390, 430, 820, 1000, 1280, 1440]) {
      await page.setViewportSize({ width, height: 900 })
      const bad = await cards.evaluateAll((els) => {
        const rows = new Map<number, { label: number; figure: number }[]>()
        const cut: string[] = []
        for (const card of els) {
          const label = card.querySelector(".kicker")!
          const figure = [...card.querySelectorAll("*")].find(
            (el) => parseFloat(getComputedStyle(el).fontSize) >= 20
          )!
          for (const el of [label, figure])
            if (el.scrollWidth > el.clientWidth) cut.push(el.textContent ?? "")
          const top = Math.round(card.getBoundingClientRect().top)
          const box = figure.getBoundingClientRect()
          rows.set(top, [
            ...(rows.get(top) ?? []),
            {
              label: label.getBoundingClientRect().top,
              figure: box.top + box.height / 2,
            },
          ])
        }
        const spread = (all: number[]) => Math.max(...all) - Math.min(...all)
        const uneven = [...rows.values()].filter(
          (row) =>
            spread(row.map((card) => card.label)) > 1 ||
            spread(row.map((card) => card.figure)) > 1
        )
        return { cut, uneven }
      })
      expect(bad, `${route} at ${width}px`).toEqual({ cut: [], uneven: [] })
    }
  }
})

test("a chart or a ranked list fills a card stretched to its neighbour, and lets go again", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "cards stand alone on a phone")
  for (const [route, title, part] of [
    ["/demo", "Request throughput", "[data-slot=chart]"],
    ["/demo/reports", "Top firing checks", "[data-slot=ranked-list]"],
  ]) {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(route, { waitUntil: "networkidle" })
    // Five checks are as tall as the neighbour: a short list has to stretch.
    await page.addStyleTag({
      content:
        "[data-slot=ranked-list] [role=row]:nth-child(n + 3) { display: none }",
    })
    const card = page.locator("[data-widget=chart-card]", { hasText: title })
    const under = () =>
      card.evaluate(
        (el, part) =>
          el.getBoundingClientRect().bottom -
          el.querySelector(part)!.getBoundingClientRect().bottom,
        part
      )
    await expect.poll(under, route).toBeLessThanOrEqual(17)
    // Alone on its row it is as tall as it asks to be.
    const tall = (await card.boundingBox())!.height
    await page.setViewportSize({ width: 900, height: 900 })
    await expect
      .poll(async () => (await card.boundingBox())!.height, route)
      .toBeLessThan(tall)
  }
})

test("a chart tooltip keeps the name apart from its value", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto("/demo")
  const chart = page.locator("figure [data-slot=chart]").first()
  await expect(chart.locator("svg text").first()).toBeVisible()
  await chart.scrollIntoViewIfNeeded()
  const box = (await chart.boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  const value = page
    .locator(".recharts-tooltip-wrapper [data-slot=chart-tooltip-value]")
    .first()
  await expect(value).toBeVisible()
  const gap = await value.evaluate(
    (el) =>
      el.getBoundingClientRect().left -
      el.previousElementSibling!.querySelector("span")!.getBoundingClientRect()
        .right
  )
  expect(gap).toBeGreaterThanOrEqual(15)
})

test("KPI cards are one height with or without a trend, two per row on a phone", async ({
  page,
}) => {
  const rows = (all: Awaited<ReturnType<typeof boxes>>) =>
    new Set(all.map((box) => Math.round(box.y))).size
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto("/demo", { waitUntil: "networkidle" })
  const wide = await boxes(page, "[data-widget=kpi-card]")
  expect(wide).toHaveLength(4)
  expect(rows(wide)).toBe(1)
  // Cards with and without a trend share the row's height.
  for (const card of wide) expect(card.height).toBeCloseTo(wide[0].height, 0)

  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/demo", { waitUntil: "networkidle" })
  expect(rows(await boxes(page, "[data-widget=kpi-card]"))).toBe(2)
  expect(rows(await boxes(page, "[data-slot=kpi-strip-item]"))).toBe(3)
})

test("the strip of figures is the same on a list page and on a detail page", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const strip = async (route: string, slot: string) => {
    await page.goto(route, { waitUntil: "networkidle" })
    return page
      .locator(`[data-slot=${slot}] > .surface-divided:visible`)
      .first()
      .evaluate((list) => {
        const top = list.getBoundingClientRect().top
        return Array.from(list.children, (cell) => {
          const [label, figure] = Array.from(cell.children, (part) =>
            part.getBoundingClientRect()
          )
          const box = cell.getBoundingClientRect()
          return {
            height: Math.round(box.height),
            left: Math.round(box.left),
            label: Math.round(label.top - top),
            figure: Math.round(figure.top - label.bottom),
            shortLine: getComputedStyle(cell, "::before").content !== "none",
          }
        })
      })
  }
  const list = await strip("/demo/system", "kpi-strip")
  expect(list).toHaveLength(4)
  expect(list[0].height).toBe(69)
  expect(list[1].shortLine).toBe(false)
  expect(await strip("/demo/items/item-001", "facts")).toEqual(list)
})

test("a chart card's head is one line, and its note gives way to the title", async ({
  page,
}) => {
  await page.goto("/demo/reports", { waitUntil: "networkidle" })
  const card = page
    .locator("[data-widget=chart-card]")
    .filter({ hasText: "Top firing checks" })
  const note = card.locator(
    "[data-slot=card-header] [data-slot=chart-card-meta]"
  )
  await expect(note).toBeVisible()
  const read = () =>
    card.evaluate((el) => {
      const title = el.querySelector("[data-slot=card-title]")!
      const note = el.querySelector(
        "[data-slot=card-header] [data-slot=chart-card-meta]"
      )!
      const [a, b] = [title, note].map((e) => e.getBoundingClientRect())
      return {
        // Baseline-aligned 16px title (24px box) and 12px meta (16px box):
        // meta sits inside the title's line box (centers ~2px apart on baseline).
        sameLine: Math.abs(a.y + a.height / 2 - b.y - b.height / 2),
        titleHeight: a.height,
        noteCut: note.scrollWidth > note.clientWidth,
      }
    })
  const wide = await read()
  expect(wide.sameLine).toBeLessThanOrEqual(4)
  expect(wide.noteCut).toBe(false)
  await card.evaluate((el) => (el.style.width = "13rem"))
  const narrow = await read()
  expect(narrow.titleHeight).toBe(wide.titleHeight)
  expect(narrow.sameLine).toBeLessThanOrEqual(4)
  expect(narrow.noteCut).toBe(true)
})

test("every row of the needs-attention list keeps its error rate readable on a phone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/demo")
  const facts = page
    .getByRole("list", { name: "Items needing attention" })
    .locator("[data-slot=entity-row] [data-slot=fact-line]")
  await expect(facts.first()).toBeVisible()
  for (const text of await facts.allInnerTexts())
    expect(text).toMatch(/^[\d.]+% errors · p95/)
})

test("a strip's note stands on its figure's line, and never leaves its cell", async ({
  page,
}) => {
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 })
    for (const route of [
      "/demo",
      "/demo/system",
      "/demo/schedules",
      "/demo/reports/groups/grp-eu-payments",
    ]) {
      await page.goto(route, { waitUntil: "networkidle" })
      const cells = await page
        .locator("[data-slot=figure-line]:has([data-slot=figure-note])")
        .evaluateAll((lines) =>
          lines.map((line) => {
            const note = line.querySelector("[data-slot=figure-note]")!
            const box = line.getBoundingClientRect()
            return {
              height: box.height,
              out: note.getBoundingClientRect().right - box.right,
            }
          })
        )
      expect(cells.length, route).toBeGreaterThanOrEqual(4)
      for (const cell of cells) {
        expect(cell.out, route).toBeLessThanOrEqual(0.5)
        // One 24px line; on a phone the 16px note may drop under the figure (gap-y-0.5 -> 42px).
        expect(cell.height, route).toBeLessThanOrEqual(width > 1000 ? 24 : 42)
      }
    }
  }
})

test("the figures of a chart's key end on one edge, whatever their share", async ({
  page,
}) => {
  await page.goto("/demo/reports", { waitUntil: "networkidle" })
  const figures = await boxes(page, "[data-slot=chart-key] dt + dd")
  expect(figures.length).toBeGreaterThanOrEqual(3)
  for (const box of figures) expect(box.right).toBeCloseTo(figures[0].right, 0)
})

test("the schedules list's columns line up from row to row", async ({
  page,
}) => {
  for (const width of [1440, 1024, 768]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto("/demo/schedules?tab=list", {
      waitUntil: "networkidle",
    })
    const rows = await page
      .locator("#fleet-schedules-table tbody tr")
      .evaluateAll((all) =>
        all.map((row) =>
          [...row.querySelectorAll<HTMLElement>("td")]
            .filter((cell) => cell.getBoundingClientRect().width > 0)
            .map((cell) => {
              const rect = cell.getBoundingClientRect()
              return `${Math.round(rect.x)}:${Math.round(rect.right)}`
            })
            .join("|")
        )
      )
    expect(rows.length).toBeGreaterThan(5)
    expect(new Set(rows).size, `${width}px`).toBe(1)
  }
})

test("a table on one page has no footer on desktop, until a key opens it", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "a touch screen keeps its Columns button there")
  await page.goto("/demo/reports/groups/grp-eu-payments", {
    waitUntil: "networkidle",
  })
  const table = page.locator("[data-slot=data-table]")
  const surface = page.locator("[data-slot=data-table] .surface")
  const under = async () => {
    const [a, b] = [
      (await table.boundingBox())!,
      (await surface.boundingBox())!,
    ]
    return a.y + a.height - (b.y + b.height)
  }
  expect(await under()).toBeLessThanOrEqual(1)
  const columns = page.locator("[data-slot=table-foot-columns]")
  for (let i = 0; i < 80; i++) {
    await page.keyboard.press("Tab")
    if (await columns.evaluate((el) => el === document.activeElement)) break
  }
  await expect(columns).toBeFocused()
  expect(await under()).toBeGreaterThan(30)
})

test("GaugeChart center total sits inside the hollow below the half-ring arc", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto("/widgets", { waitUntil: "networkidle" })
  const gauge = page.locator("[data-slot=gauge-chart]").first()
  await gauge.scrollIntoViewIfNeeded()
  await expect(gauge.locator("svg text tspan").first()).toBeVisible()
  const geometry = await gauge.evaluate((el) => {
    const sectors = Array.from(
      el.querySelectorAll(".recharts-pie-sector path")
    ).map((p) => p.getBoundingClientRect())
    const arcTop = Math.min(...sectors.map((s) => s.top))
    const arcBottom = Math.max(...sectors.map((s) => s.bottom))
    // outerRadius=110, innerRadius=86 -> ring thickness is 24px
    const innerTop = arcTop + 24
    const [total, caption] = Array.from(
      el.querySelectorAll("svg text tspan")
    ).map((t) => t.getBoundingClientRect())
    return {
      innerTop,
      arcBottom,
      totalTop: total.top,
      captionBottom: caption.bottom,
    }
  })
  expect(geometry.totalTop).toBeGreaterThan(geometry.innerTop)
  expect(geometry.captionBottom).toBeLessThanOrEqual(geometry.arcBottom)
})

test("chart tooltips position next to the pointer on first hover and re-entry, never at top-left", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "pointer hover tooltip test")
  await page.setViewportSize({ width: 1440, height: 900 })

  const assertPositioned = async (
    chart: ReturnType<Page["locator"]>,
    pointerRelX: number,
    maxDistX: number
  ) => {
    const tooltip = chart.locator('[data-slot="chart-tooltip"]').first()
    await expect(tooltip).toBeVisible()
    const pos = await chart.evaluate((chartEl) => {
      const chartRect = chartEl.getBoundingClientRect()
      const wrapper = chartEl.querySelector(".recharts-tooltip-wrapper")!
      const wRect = wrapper.getBoundingClientRect()
      return {
        transform: getComputedStyle(wrapper).transform,
        hasSide:
          wrapper.classList.contains("recharts-tooltip-wrapper-left") ||
          wrapper.classList.contains("recharts-tooltip-wrapper-right"),
        relX: wRect.left - chartRect.left,
        relY: wRect.top - chartRect.top,
        width: wRect.width,
      }
    })
    expect(pos.transform).not.toBe("none")
    expect(pos.hasSide).toBe(true)
    // Never stuck at the chart's top-left origin when hovering elsewhere.
    if (pointerRelX > 150) {
      expect(pos.relX > 20 || pos.relY > 20).toBe(true)
    }
    const distX = Math.min(
      Math.abs(pos.relX - pointerRelX),
      Math.abs(pos.relX + pos.width - pointerRelX)
    )
    expect(distX).toBeLessThanOrEqual(maxDistX)
  }

  // 1. /demo TimeSeries: first hover, cold re-entry, warm re-entry
  await page.goto("/demo", { waitUntil: "networkidle" })
  const throughputChart = page
    .locator("[data-widget=chart-card]")
    .filter({ hasText: "Request throughput" })
    .locator("[data-slot=chart]")
    .first()
  await expect(throughputChart.locator("svg text").first()).toBeVisible()
  await throughputChart.scrollIntoViewIfNeeded()
  const box = (await throughputChart.boundingBox())!

  await page.mouse.move(box.x + box.width * 0.72, box.y + box.height * 0.5)
  await assertPositioned(throughputChart, box.width * 0.72, 120)

  // Cold re-entry after leaving
  await page.mouse.move(10, 10)
  await page.waitForTimeout(320)
  await page.mouse.move(box.x + box.width * 0.8, box.y + box.height * 0.45)
  await assertPositioned(throughputChart, box.width * 0.8, 120)

  // Warm re-entry after brief leave
  await page.mouse.move(10, 10)
  await page.waitForTimeout(50)
  await page.mouse.move(box.x + box.width * 0.65, box.y + box.height * 0.5)
  await assertPositioned(throughputChart, box.width * 0.65, 120)

  // 2. /demo DonutChart first hover
  const donutChart = page
    .locator("[data-widget=chart-card]")
    .filter({ hasText: "Items by category" })
    .locator("[data-slot=chart]")
    .first()
  await expect(donutChart.locator("svg").first()).toBeVisible()
  const dBox = (await donutChart.boundingBox())!
  await page.mouse.move(
    dBox.x + dBox.width / 2 + 58,
    dBox.y + dBox.height / 2 + 58
  )
  await assertPositioned(donutChart, dBox.width / 2 + 58, 180)

  // 3. /widgets SeriesChart & GaugeChart first hover
  await page.goto("/widgets", { waitUntil: "networkidle" })
  const seriesChart = page
    .locator("[data-slot=series-chart] [data-slot=chart]")
    .first()
  await expect(seriesChart.locator("svg text").first()).toBeVisible()
  await seriesChart.scrollIntoViewIfNeeded()
  const scBox = (await seriesChart.boundingBox())!
  await page.mouse.move(
    scBox.x + scBox.width * 0.72,
    scBox.y + scBox.height * 0.5
  )
  await assertPositioned(seriesChart, scBox.width * 0.72, 120)

  const gaugeChart = page
    .locator("[data-slot=gauge-chart] [data-slot=chart]")
    .first()
  await expect(gaugeChart.locator("svg").first()).toBeVisible()
  await gaugeChart.scrollIntoViewIfNeeded()
  const gBox = (await gaugeChart.boundingBox())!
  // GaugeChart centers its half-ring at cy = outerRadius + 4 = gBox.height - 4;
  // mid-ring radius ~96px at 30deg sits at (+83, -48) from (cx, cy).
  await page.mouse.move(gBox.x + gBox.width / 2 + 83, gBox.y + gBox.height - 52)
  await assertPositioned(gaugeChart, gBox.width / 2 + 83, 140)
})

test("a divided strip never shows an empty cell, at any width", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "sets its own widths")
  test.setTimeout(90_000)
  for (const route of [
    "/demo/stream",
    "/demo/policies/pol-eu-payments",
    "/demo/executions/AP-SOUTH/run-0232",
  ]) {
    await page.goto(route, { waitUntil: "networkidle" })
    for (const width of [390, 700, 900, 1100, 1250, 1440, 1800]) {
      await page.setViewportSize({ width, height: 900 })
      await page.waitForTimeout(150)
      const empty = await page
        .locator(".surface-divided")
        .evaluateAll((strips) =>
          strips
            .filter((strip) => strip.getBoundingClientRect().width > 0)
            .map((strip) => {
              const box = strip.getBoundingClientRect()
              const cells = [...strip.children].map((cell) =>
                cell.getBoundingClientRect()
              )
              const filled = cells.reduce(
                (sum, c) => sum + c.width * c.height,
                0
              )
              // The 1px lines between the cells are all that may stay uncovered.
              return 1 - filled / (box.width * box.height)
            })
        )
      expect(empty.length, `${route} at ${width}px`).toBeGreaterThan(0)
      for (const share of empty)
        expect(share, `${route} at ${width}px: uncovered share`).toBeLessThan(
          0.03
        )
    }
  }
})

test("a review has the carousel's full width, is never cut, and nothing moves between reviews", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/widgets", { waitUntil: "networkidle" })
  const carousel = page.locator('[data-slot="quote-carousel"]')
  const shape = () =>
    carousel.evaluate((root) => {
      const box = root.getBoundingClientRect()
      const texts = [
        ...root.querySelectorAll<HTMLElement>("p:not([aria-live])"),
      ].filter((p) => !p.closest("[aria-hidden]"))
      const text = texts[0]!.getBoundingClientRect()
      return {
        shown: texts.length,
        fullWidth: Math.abs(text.width - box.width) < 1,
        cut: texts[0]!.scrollHeight > texts[0]!.clientHeight + 1,
        height: box.height,
        textTop: text.top - box.top,
      }
    })
  const first = await shape()
  expect(first).toMatchObject({ shown: 1, fullWidth: true, cut: false })
  for (const count of ["2 of 3", "3 of 3"]) {
    await carousel.getByRole("button", { name: "Next" }).click()
    await expect(carousel.getByText(count)).toBeAttached()
    expect(await shape()).toEqual(first)
  }
})

/** How far a cross's square is from the top and the end side of what it closes, and from the middle of its first line. */
const corner = (page: Page, surface: string) =>
  page
    .locator(surface)
    .first()
    .evaluate((el) => {
      const box = el.getBoundingClientRect()
      const cross = [...el.querySelectorAll("button")]
        .at(-1)!
        .getBoundingClientRect()
      const title = document.createRange()
      title.selectNodeContents(
        el.querySelector("[data-slot$=title]") ?? el.querySelector("p")!
      )
      const line = title.getClientRects()[0]
      return {
        uneven: Math.abs(cross.top - box.top - (box.right - cross.right)) > 0.6,
        offTheLine:
          Math.abs((cross.top + cross.bottom - line.top - line.bottom) / 2) > 1,
        // As large as the title's letters.
        size:
          [...el.querySelectorAll("button")]
            .at(-1)!
            .querySelector("svg")!
            .getBoundingClientRect().height ===
          parseFloat(
            getComputedStyle(title.startContainer as Element).fontSize
          ),
        // Letters begin 5px into their 20px line.
        room: Math.abs(line.top + 4 - box.top - (line.left - box.left)) <= 3,
      }
    })

test("the cross of a panel in a card, and of a toast, stands evenly in its corner, on the title's line", async ({
  page,
  isMobile,
}) => {
  const press = (name: string) => {
    const target = page.locator(name).first()
    return isMobile ? target.tap() : target.click()
  }
  const even = { uneven: false, offTheLine: false, size: true, room: true }
  await page.goto("/demo/schedules", { waitUntil: "networkidle" })
  await press('[data-heat="4:6"]')
  await expect(page.locator("[data-slot=chart-detail]")).toBeVisible()
  expect(await corner(page, "[data-slot=chart-detail]")).toEqual(even)

  await page.goto("/demo/reports/groups/grp-eu-payments", {
    waitUntil: "networkidle",
  })
  await press("[data-day]")
  await expect(page.locator("[data-slot=chart-detail]")).toBeVisible()
  expect(await corner(page, "[data-slot=chart-detail]")).toEqual(even)

  // With an action beside the cross, which is higher than the title's line.
  await page.goto("/components/feedback", { waitUntil: "networkidle" })
  await press('main button:has-text("Revoke 3 keys")')
  const toast = page.locator("[data-slot=toast]")
  await expect(toast).toBeVisible()
  await expect
    .poll(() => toast.evaluate((el) => el.getAnimations().length))
    .toBe(0)
  const { uneven, offTheLine } = await corner(page, "[data-slot=toast]")
  expect({ uneven, offTheLine }).toEqual({ uneven: false, offTheLine: false })
})
