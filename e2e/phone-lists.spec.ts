import { expect, test } from "@playwright/test"

/**
 * Lists on a phone (docs/KIT_MAP.md, "Tables"): every table is a list of
 * phone rows below `sm` (its `mobileRow`, else one the kit builds from the
 * columns), never a table scrolling sideways; Select sits at the end of the
 * Sort row; a phone held sideways gets the phone filter strip; page tabs
 * take a row of their own.
 */
test.skip(({ isMobile }) => !isMobile, "phone layout")

for (const route of [
  "/demo/rules",
  "/demo/schedules?tab=list",
  "/demo/reports/groups/grp-eu-payments",
  "/demo/policies/pol-eu-payments",
]) {
  test(`${route}: a table with no mobileRow is a list of phone rows`, async ({
    page,
  }) => {
    await page.goto(route, { waitUntil: "networkidle" })
    const table = page.locator('[data-slot="data-table"]').first()
    await expect(table.locator('[data-slot="phone-row"]').first()).toBeVisible()
    await expect(table.locator("table")).toHaveCount(0)
    const fits = await table.evaluate((el) => {
      const card = el.getBoundingClientRect()
      // What shows of each element: its box, cut by any clipping parent
      // (a truncated line is cut where its text ends in "...").
      const shownRight = (child: Element) => {
        let right = child.getBoundingClientRect().right
        for (
          let up = child.parentElement;
          up && up !== el;
          up = up.parentElement
        ) {
          if (getComputedStyle(up).overflowX !== "visible")
            right = Math.min(right, up.getBoundingClientRect().right)
        }
        return right
      }
      return Array.from(el.querySelectorAll('[data-slot="phone-row"] *')).every(
        (child) => shownRight(child) <= card.right + 0.5
      )
    })
    expect(fits).toBe(true)
    const scrolls = await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth
    )
    expect(scrolls).toBe(false)
  })
}

test("/demo/items: the Sort pill grows to its longest label, shown whole beside Select", async ({
  page,
}) => {
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 })
    await page.goto("/demo/items", { waitUntil: "networkidle" })
    const strip = page.locator('[data-slot="table-mobile-controls"]')
    const sort = strip.getByRole("button", { name: /^Sort/ })
    await sort.click()
    await page.getByRole("option", { name: "Throughput (highest)" }).click()
    await expect(sort).toContainText("Throughput (highest)")
    const cut = await sort
      .locator(".truncate")
      .evaluate((el) => el.scrollWidth - el.clientWidth)
    expect(cut, `cut at ${width}`).toBe(0)
    // A set pill is as wide as its value, like every filter; the row stays one line.
    const select = strip.getByRole("button", { name: "Select", exact: true })
    const [pill, button] = [
      (await strip.locator("[data-slot=filter-field]").boundingBox())!,
      (await select.boundingBox())!,
    ]
    expect(Math.abs(pill.y - button.y)).toBeLessThanOrEqual(1)
    expect(pill.x + pill.width).toBeLessThanOrEqual(button.x)
  }
})

for (const route of ["/demo/items", "/demo/rules", "/demo/executions"]) {
  test(`${route}: the foot is sent as it stays, without a second Select`, async ({
    page,
  }) => {
    await page.goto(route, { waitUntil: "networkidle" })
    const [live, sent] = await page.evaluate(async () => {
      const slot = '[data-slot="table-foot"]'
      const foot = document.querySelector(slot)!
      const html = await (await fetch(location.href)).text()
      const first = [
        ...new DOMParser()
          .parseFromString(html, "text/html")
          .querySelectorAll(slot),
      ].pop()!
      const look = (el: Element) =>
        [el, ...el.querySelectorAll("button")].map((part) => {
          const { x, width, height } = part.getBoundingClientRect()
          return [x, width, height].map(Math.round)
        }).filter(([, width]) => width > 0)
      const before = look(foot)
      const copy = document.importNode(first, true)
      foot.replaceWith(copy)
      return [before, look(copy)]
    })
    expect(sent).toEqual(live)
  })
}

test("/demo/items: Select is at the end of the Sort row, not the footer", async ({
  page,
}) => {
  await page.goto("/demo/items", { waitUntil: "networkidle" })
  const strip = page.locator('[data-slot="table-mobile-controls"]')
  const select = strip.getByRole("button", { name: "Select", exact: true })
  await expect(select).toBeVisible()
  await expect(page.locator('[data-slot="table-foot-select"]')).toHaveCount(0)
  const [sortBox, selectBox, stripBox] = await Promise.all([
    strip.locator("button").first().boundingBox(),
    select.boundingBox(),
    strip.boundingBox(),
  ])
  expect(Math.abs(sortBox!.y - selectBox!.y)).toBeLessThanOrEqual(1)
  expect(
    Math.abs(selectBox!.x + selectBox!.width - (stripBox!.x + stripBox!.width))
  ).toBeLessThanOrEqual(1)
  await select.click()
  await expect(
    page.getByRole("checkbox", { name: "Select alert-router" })
  ).toBeVisible()
})

test("a phone held sideways gets search and a Filters button", async ({
  page,
}) => {
  await page.setViewportSize({ width: 844, height: 390 })
  await page.goto("/demo/items", { waitUntil: "networkidle" })
  await expect(page.locator('[data-slot="filter-sheet-trigger"]')).toBeVisible()
  await expect(page.locator('[data-slot="filter-pills"]')).toHaveCount(0)
  await expect(page.locator('[data-slot="filter-field"]')).toHaveCount(0)
})

test("/demo/schedules at 360: the tabs fit the page", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  await page.goto("/demo/schedules", { waitUntil: "networkidle" })
  const strip = page.locator('[data-slot="tabs-list"]').first()
  const fits = await strip.evaluate(
    (el) => el.scrollWidth <= el.clientWidth + 0.5
  )
  expect(fits).toBe(true)
  const list = await page.getByRole("tab", { name: "List" }).boundingBox()
  const header = await page.locator("main header").first().boundingBox()
  expect(list!.x + list!.width).toBeLessThanOrEqual(header!.x + header!.width)
})

test("the 30-day strip: a tap picks a day and says what happened", async ({
  page,
}) => {
  await page.goto("/demo/reports/groups/grp-eu-payments", {
    waitUntil: "networkidle",
  })
  const day = page.locator("[data-day]").nth(10)
  await day.tap()
  await expect(day).toHaveAttribute("aria-pressed", "true")
  const detail = page.locator('[data-slot="chart-detail"]')
  await expect(detail).toContainText(/\d{2} \w{3} · \w+ \d+ executions?/)
  // Keyboard: the arrows carry the pick; Escape puts it down.
  await day.focus()
  await page.keyboard.press("ArrowRight")
  await expect(page.locator("[data-day]").nth(11)).toHaveAttribute(
    "aria-pressed",
    "true"
  )
  await page.keyboard.press("Escape")
  await expect(detail).toHaveCount(0)
  await page.keyboard.press("Enter")
  await expect(detail).toBeVisible()
  await detail.getByRole("button", { name: "Clear selected day" }).click()
  await expect(detail).toHaveCount(0)
})

test("/demo/reports/groups/grp-eu-core: member streams can be sorted and keep Errors unclipped", async ({
  page,
}) => {
  await page.goto("/demo/reports/groups/grp-eu-core", {
    waitUntil: "networkidle",
  })
  const strip = page.locator('[data-slot="table-mobile-controls"]')
  const sort = strip.getByRole("button", { name: /^Sort/ })
  await expect(sort).toBeVisible()

  const clippedCount = () =>
    page.evaluate(
      () =>
        Array.from(
          document.querySelectorAll('[data-slot="phone-row"] .overflow-x-clip')
        ).filter((el) => el.scrollWidth > el.clientWidth + 1).length
    )
  expect(await clippedCount()).toBe(0)

  await sort.click()
  await page.getByRole("option", { name: "Errors (highest)" }).click()
  await expect(
    page.locator('[data-slot="phone-row"] [data-slot="name-line"]').first()
  ).toHaveText("dispatch_edge")

  await strip.getByRole("button", { name: "Select", exact: true }).click()
  expect(await clippedCount()).toBe(0)
})

test("/demo/rules: mobile Sort selector sorts rules and updates URL", async ({
  page,
}) => {
  await page.goto("/demo/rules", { waitUntil: "networkidle" })
  const strip = page.locator('[data-slot="table-mobile-controls"]')
  const sort = strip.getByRole("button", { name: /^Sort/ })
  await expect(sort).toBeVisible()
  await sort.click()
  await page.getByRole("option", { name: "Rule (Z–A)" }).click()
  await expect(page).toHaveURL(/[?&]sort=-name/)
})

test("/demo/activity: a row opens its details, which link to the event's target", async ({
  page,
}) => {
  await page.goto("/demo/activity", { waitUntil: "networkidle" })
  await page
    .locator("main li")
    .filter({ hasText: "item.config_updated" })
    .first()
    .click()
  const chip = page
    .getByRole("dialog")
    .locator('[data-slot="entity-chip"]')
    .first()
  await expect(chip).toBeVisible()
  const href = await chip.getAttribute("href")
  expect(href).toMatch(/^\/demo\/items\//)
  await chip.click()
  await expect(page).toHaveURL(new RegExp(`${href}$`))
})

test("/demo/reports/groups/grp-canary-shadow: Level sort puts Critical above Normal", async ({
  page,
}) => {
  await page.goto("/demo/reports/groups/grp-canary-shadow", {
    waitUntil: "networkidle",
  })
  const strip = page.locator('[data-slot="table-mobile-controls"]')
  const sort = strip.getByRole("button", { name: /^Sort/ })
  // Reorder alphabetically first so a Normal stream starts at the top.
  await sort.click()
  await page.getByRole("option", { name: "Stream (A–Z)" }).click()
  await expect(
    page.locator('[data-slot="phone-row"] [data-slot="name-line"]').first()
  ).toHaveText("audit_sync")
  await expect(
    page.locator('[data-slot="phone-row"] [data-slot="badge"]').first()
  ).toHaveText("Normal")

  await sort.click()
  await page.getByRole("option", { name: "Level (worst)" }).click()
  await expect(page).toHaveURL(/[?&]sort=level/)
  await expect(
    page.locator('[data-slot="phone-row"] [data-slot="name-line"]').first()
  ).toHaveText("webhook_sync")
  await expect(
    page.locator('[data-slot="phone-row"] [data-slot="badge"]')
  ).toHaveText(["Critical", "Normal", "Normal"])
})

test("/demo: Needs attention EntityRow hides secondary tags so names stay readable", async ({
  page,
}) => {
  await page.goto("/demo", { waitUntil: "networkidle" })
  const rows = page.locator('[data-slot="entity-row"]')
  await expect(rows.first()).toBeVisible()
  const stats = await rows.evaluateAll((els) =>
    els.map((el) => {
      const name = el.querySelector('[data-slot="name-line"] > span')
      const tag = el.querySelector('[data-slot="tag"]')
      return {
        truncated: name ? name.scrollWidth > name.clientWidth + 1 : false,
        tagVisible: tag
          ? getComputedStyle(tag).display !== "none" &&
            tag.getBoundingClientRect().width > 0
          : false,
      }
    })
  )
  expect(stats.every((s) => !s.tagVisible)).toBe(true)
  expect(stats.every((s) => !s.truncated)).toBe(true)
})

test("/demo/stream: phone rows show service, message, and latency without clipping", async ({
  page,
}) => {
  await page.goto("/demo/stream", { waitUntil: "networkidle" })
  const table = page.locator('[data-slot="data-table"]').first()
  await expect(table.locator("table")).toHaveCount(0)
  const ok = await table.evaluate((el) => {
    const card = el.getBoundingClientRect()
    const row = el.querySelector("li")
    if (!row) return false
    const service = row.querySelector(".font-mono")
    const msg = row.querySelector("[data-slot=phone-fact]")
    const latency = Array.from(row.querySelectorAll("span, div")).find((s) =>
      /^\d[\d,]*\s*ms$/.test(s.textContent?.trim() ?? "")
    )
    if (!service || !msg || !latency) return false
    return [service, msg, latency].every((node) => {
      const r = node.getBoundingClientRect()
      return (
        r.width > 0 && r.left >= card.left - 0.5 && r.right <= card.right + 0.5
      )
    })
  })
  expect(ok).toBe(true)
})
