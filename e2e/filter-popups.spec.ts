import { expect, test } from "@playwright/test"

/**
 * A filter pill's option list (docs/KIT_MAP.md, "Selects") fits its longest
 * option: no dead space between a label and its count, and nothing cut off.
 * It is never narrower than its pill or the words in its search box, and
 * stops at 352px.
 */
test.skip(({ isMobile }) => isMobile, "filters open in a sheet on a phone")

// Executions filters with QueryFilters (e2e/filter-query.spec.ts).
const ROUTES = ["/demo/items", "/demo/rules", "/demo/groups"]

for (const route of ROUTES) {
  test(`${route}: each filter's option list fits its longest option`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(route, { waitUntil: "networkidle" })
    const pills = page.locator(
      // A filter bar, above a table or on its own (cards, a tree).
      '[data-slot="filter-bar"] [data-slot="filter-field"] [aria-haspopup]'
    )
    const count = await pills.count()
    let measured = 0
    for (let i = 0; i < count; i++) {
      const pill = pills.nth(i)
      await pill.click()
      const popup = page.locator('[data-slot="select-content"][data-open]')
      if (!(await popup.count())) {
        await page.keyboard.press("Escape")
        continue
      }
      // The entrance animation scales the popup: measure once it has settled.
      await page.waitForTimeout(220)
      const anchor = (await pill
        .locator('xpath=ancestor::*[@data-slot="filter-field"][1]')
        .boundingBox())!.width
      const fit = await popup.evaluate((el) => {
        const text = (node: Element) => {
          const range = document.createRange()
          range.selectNodeContents(node)
          return range.getBoundingClientRect().width
        }
        const rows = Array.from(
          el.querySelectorAll<HTMLElement>('[role="option"]')
        )
        // Free space in a row: its inner width minus what its parts need.
        const slack = rows.map((row) => {
          const style = getComputedStyle(row)
          const inner =
            row.clientWidth -
            parseFloat(style.paddingLeft) -
            parseFloat(style.paddingRight)
          const parts = Array.from(row.children) as HTMLElement[]
          const needed = parts.reduce(
            (sum, part) =>
              sum +
              (part.querySelector(".truncate") || part.matches(".truncate")
                ? text(part)
                : part.getBoundingClientRect().width),
            0
          )
          const gaps = parseFloat(style.columnGap || "0") * (parts.length - 1)
          return inner - needed - gaps
        })
        const cut = rows.some((row) =>
          Array.from(row.querySelectorAll<HTMLElement>(".truncate")).some(
            (label) => label.scrollWidth > label.clientWidth
          )
        )
        return {
          width: el.getBoundingClientRect().width,
          tightest: Math.min(...slack),
          cut,
          // The popup's own 1px frame is outside its search row.
          search:
            Array.from(
              el.querySelectorAll<HTMLElement>(
                '[data-slot="select-search-room"]'
              )
            ).map((room) => {
              const style = getComputedStyle(room)
              return (
                text(room) +
                parseFloat(style.paddingLeft) +
                parseFloat(style.paddingRight) +
                8 +
                2
              )
            })[0] ?? 0,
        }
      })
      const floor = Math.max(anchor, fit.search)
      if (fit.width < 352 - 1)
        expect(fit.cut, `${route} filter ${i}`).toBe(false)
      // Wider than its floor only as far as its longest option needs.
      if (fit.width > floor + 1) {
        expect(fit.tightest, `${route} filter ${i}`).toBeLessThanOrEqual(1)
      }
      expect(fit.width).toBeGreaterThanOrEqual(floor - 1)
      expect(fit.width).toBeLessThanOrEqual(352 + 1)
      measured++
      await page.keyboard.press("Escape")
      await expect(popup).toHaveCount(0)
    }
    expect(measured).toBeGreaterThan(0)
  })
}

/**
 * A facet's counts leave out its own filter: ticking one option must not
 * zero the others (the kit disables an option that would match nothing).
 */
for (const route of [...ROUTES, "/demo/activity"]) {
  test(`${route}: ticking one option leaves the others pickable`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(route, { waitUntil: "networkidle" })
    const pills = page.locator(
      // A filter bar, above a table or on its own (cards, a tree).
      '[data-slot="filter-bar"] [data-slot="filter-field"] [aria-haspopup]'
    )
    let checked = 0
    for (let i = 0; i < (await pills.count()); i++) {
      await pills.nth(i).click()
      const popup = page.locator('[data-slot="select-content"][data-open]')
      const multi =
        (await popup.count()) &&
        (await popup.locator('[data-slot="option-checkbox"]').count()) > 1
      if (!multi) {
        await page.keyboard.press("Escape")
        continue
      }
      const pickable = popup.locator('[role="option"]:not([disabled])')
      const before = await pickable.count()
      if (before < 2) {
        await page.keyboard.press("Escape")
        continue
      }
      await pickable.first().click()
      await page.waitForLoadState("networkidle")
      await page.waitForTimeout(250)
      expect(await pickable.count(), `${route} filter ${i}`).toBe(before)
      // Untick, so the next filter starts from the same rows.
      await popup
        .locator('[role="option"][aria-selected="true"]')
        .first()
        .click()
      // Until the counts are back to what they were, the next "before" is stale.
      await expect.poll(() => pickable.count()).toBe(before)
      await page.waitForLoadState("networkidle")
      await page.waitForTimeout(250)
      await page.keyboard.press("Escape")
      await expect(popup).toHaveCount(0)
      checked++
    }
    expect(checked).toBeGreaterThan(0)
  })
}

test("a tags list means any of its picks: no switch, and the list never shrinks", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto("/demo/items?tags=canary,rate-limited", {
    waitUntil: "networkidle",
  })
  const pill = page.locator("#demo-items-tags")
  await expect(pill).toHaveText(/canary\s*\+1/)
  await pill.click()
  const popup = page.locator('[data-slot="select-content"][data-open]')
  await page.waitForTimeout(220)
  await expect(popup.getByRole("radio")).toHaveCount(0)
  const width = (await popup.boundingBox())!.width
  await popup.getByRole("option", { name: /^canary\b/ }).click()
  await expect(pill).toHaveText(/rate-limited/)
  expect((await popup.boundingBox())!.width).toBeGreaterThanOrEqual(width - 1)
  await page.reload({ waitUntil: "networkidle" })
  await expect(pill).toHaveText(/rate-limited/)
  expect(page.url()).not.toMatch(/Match=/)
})

test("an open list gets wider and narrower with its pill", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto("/demo/items", { waitUntil: "networkidle" })
  const pill = page
    .locator('[data-slot="filter-bar"] [data-slot="filter-field"]')
    .filter({ hasText: "Category" })
  await pill.locator("[aria-haspopup]").click()
  const popup = page.locator('[data-slot="select-content"][data-open]')
  await page.waitForTimeout(220)
  const width = async () => Math.round((await popup.boundingBox())!.width)
  const first = await width()
  const options = popup.getByRole("option")
  const count = Math.min(await options.count(), 4)
  for (let i = 0; i < count; i++) await options.nth(i).click()
  await page.waitForTimeout(120)
  const widest = await width()
  for (let i = 0; i < count; i++) await options.nth(i).click()
  await page.waitForTimeout(120)
  expect(widest).toBeGreaterThanOrEqual(first)
  expect(await width()).toBe(first)
})

test("a long list ends halfway through a row, at the popup's edge, and whole once scrolled", async ({
  page,
}) => {
  await page.goto("/demo/items", { waitUntil: "networkidle" })
  await page.locator("#demo-items-owner").click()
  const popup = page.locator('[data-slot="select-content"][data-open]')
  await expect(popup).toBeVisible()
  // The entrance animation scales the popup: measure once it has settled.
  await page.waitForTimeout(220)
  const cut = await popup.evaluate((el) => {
    const view = el.querySelector('[data-slot="fade-scroll"]')!
    const end = el.getBoundingClientRect().bottom - el.clientTop
    const rows = [...view.querySelectorAll('[role="option"]')]
    const box = rows
      .map((row) => row.getBoundingClientRect())
      .find((row) => row.top < end && row.bottom > end)!
    const shown = (end - box.top) / box.height
    const atEdge = end - view.getBoundingClientRect().bottom
    view.scrollTop = view.scrollHeight
    const room = end - rows.at(-1)!.getBoundingClientRect().bottom
    return { atEdge, shown, room }
  })
  expect(cut.atEdge).toBeCloseTo(0, 0)
  expect(cut.shown).toBeCloseTo(0.5, 1)
  expect(cut.room).toBeCloseTo(4, 0)
})

test("in the dark a popup wears a control-grade --popup-line border and quiet shadow", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "dark" })
  await page.goto("/demo/rules", { waitUntil: "networkidle" })
  await page.locator("#rules-status").click()
  const look = await page
    .locator('[data-slot="select-content"][data-open]')
    .evaluate((el) => {
      const style = getComputedStyle(el)
      return {
        borderWidth: style.borderTopWidth,
        borderColor: style.borderTopColor,
        popupLine: style.getPropertyValue("--popup-line").trim(),
        shadow: style.boxShadow,
      }
    })
  // Dark popups pair a 1px --popup-line border with a quiet omnidirectional shadow.
  expect(look.borderWidth).toBe("1px")
  expect(look.popupLine).toBeTruthy()
  expect(look.borderColor).not.toBe("rgba(0, 0, 0, 0)")
  expect(look.shadow).not.toBe("none")
})

test("nothing stands between filters and what they filter", async ({
  page,
}) => {
  test.setTimeout(120_000)
  for (const route of [
    "/demo/schedules",
    "/demo/schedules?tab=list",
    "/demo/stream",
    "/demo/system",
    "/demo/items",
    "/demo/executions",
    "/demo/activity",
    "/demo/rules",
    "/demo/groups",
    "/demo/policies",
  ]) {
    await page.goto(route, { waitUntil: "networkidle" })
    const under = await page
      .locator('[data-slot="filter-bar"]')
      .evaluateAll((bars) =>
        bars
          .filter((bar) => bar.checkVisibility())
          .map((bar) => {
            const box = bar.getBoundingClientRect()
            const at = document
              .elementsFromPoint(box.left + 40, box.bottom + 16)
              .map((el) =>
                el.closest(
                  '[data-slot="kpi-strip"], [data-slot="facts"], [data-slot="stat-grid"], [data-slot="kpi-card-grid"]'
                )
              )
            return at.some(Boolean)
          })
      )
    expect(under.length, route).toBeGreaterThan(0)
    expect(under, route).not.toContain(true)
  }
})

test("entry cards side by side (/demo/groups LinkCard grid) stand as far apart as under their filters (8px)", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto("/demo/groups", { waitUntil: "networkidle" })
  const gaps = await page.locator('[data-slot="card-grid"]').evaluate((el) => {
    const [a, b, , d] = [...el.children].map((c) => c.getBoundingClientRect())
    return [b.left - a.right, d.top - a.bottom].map(Math.round)
  })
  expect(gaps).toEqual([8, 8])
})

for (const mode of ["dark", "light"] as const) {
  test(`a lit entry card keeps its inner line, and it stays visible (${mode})`, async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "hover")
    await page.emulateMedia({ colorScheme: mode })
    await page.goto("/demo/groups", { waitUntil: "networkidle" })
    const card = page.locator("[data-slot=link-card] .row-host").first()
    /** The line's painted colour, and its contrast with the fill it lies in. */
    const look = () =>
      card.evaluate((el) => {
        const ctx = new OffscreenCanvas(1, 1).getContext("2d", {
          willReadFrequently: true,
        })!
        const part = el.querySelector(".border-t")!
        const fills: string[] = []
        for (let up: Element | null = part; up; up = up.parentElement)
          fills.unshift(getComputedStyle(up).backgroundColor)
        const painted = (layers: string[]) => {
          for (const layer of layers) {
            ctx.fillStyle = layer
            ctx.fillRect(0, 0, 1, 1)
          }
          return [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3)
        }
        const light = (rgb: number[]) => {
          const [r, g, b] = rgb.map((v) =>
            v / 255 <= 0.04045
              ? v / 255 / 12.92
              : ((v / 255 + 0.055) / 1.055) ** 2.4
          )
          return 0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05
        }
        const line = painted([...fills, getComputedStyle(part).borderTopColor])
        const fill = painted(fills)
        const [a, b] = [light(line), light(fill)]
        return {
          line: line.join(" "),
          fill: fill.join(" "),
          contrast: Math.max(a, b) / Math.min(a, b),
        }
      })
    const rest = await look()
    await card.hover()
    await expect.poll(async () => (await look()).fill).not.toBe(rest.fill)
    await page.waitForTimeout(250)
    const lit = await look()
    // The line lies in the lit fill, so it stands off it as much as at rest.
    expect(rest.contrast).toBeGreaterThan(1.3)
    expect(lit.contrast).toBeGreaterThan(rest.contrast - 0.02)
  })
}

test("a list opened from a pill at the right end lines up with the pill's right edge", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "sets its own widths")
  for (const width of [820, 1440, 1920])
    for (const query of ["", "?sort=health"]) {
      await page.setViewportSize({ width, height: 900 })
      await page.goto(`/demo/groups${query}`, { waitUntil: "networkidle" })
      const pill = page.locator(
        "[data-slot=table-mobile-controls] [data-slot=filter-field]"
      )
      await pill.getByRole("button").first().click()
      const list = page.locator("[data-slot=select-content]")
      await expect(list).toBeVisible()
      await page.waitForTimeout(250)
      const [a, b] = [(await pill.boundingBox())!, (await list.boundingBox())!]
      expect(
        Math.abs(a.x + a.width - (b.x + b.width)),
        `${width}px ${query}`
      ).toBeLessThanOrEqual(1)
    }
})

test("the same fact starts at the same place in every entry card", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "sets its own widths")
  for (const width of [390, 820, 1040, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto("/demo/groups", { waitUntil: "networkidle" })
    const starts = await page
      .locator("[data-slot=link-card]")
      .evaluateAll((cards) => {
        const at: Record<string, number[]> = {}
        for (const card of cards)
          for (const fact of card.querySelectorAll("dl > div"))
            (at[fact.querySelector("dt")!.textContent!] ??= []).push(
              fact.getBoundingClientRect().left -
                card.getBoundingClientRect().left
            )
        return Object.fromEntries(
          Object.entries(at).map(([name, all]) => [
            name,
            Math.max(...all) - Math.min(...all) < 0.6,
          ])
        )
      })
    expect(starts, `${width}px`).toEqual({
      Health: true,
      Incidents: true,
      Streams: true,
      Updated: true,
    })
  }
})

test("entry cards sort and page like a table, and keep it in the URL", async ({
  page,
}) => {
  await page.goto("/demo/groups", { waitUntil: "networkidle" })
  const names = () =>
    page
      .getByRole("listitem")
      .locator("a")
      .evaluateAll((links) =>
        links.map((link) => link.getAttribute("aria-label"))
      )
  const before = await names()
  await page.getByRole("button", { name: /^Sort/ }).click()
  await page.getByRole("option", { name: "Health (lowest)" }).click()
  await expect(page).toHaveURL(/sort=health/)
  await expect.poll(names).not.toEqual(before)
  const sorted = await names()
  await page.reload({ waitUntil: "networkidle" })
  await expect.poll(names).toEqual(sorted)
  await expect(page.locator("[data-pager]")).toContainText("1–12 of 12")
})

test("a LinkCard shows its facts whole at every width, and a longer label wraps the row", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "sets its own widths")
  await page.goto("/demo/groups", { waitUntil: "networkidle" })
  const cards = page.locator("[data-slot=link-card]")
  await expect(cards.first()).toBeVisible()
  const cut = () =>
    cards.evaluateAll((els) =>
      els
        .flatMap((card) => [...card.querySelectorAll("dt, dd")])
        .filter((el) => el.scrollWidth > el.clientWidth)
        .map((el) => el.textContent)
    )
  const widths = [375, 700, 820, 1040, 1080, 1100, 1280, 1300, 1440]
  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 })
    expect(await cut(), `${width}px`).toEqual([])
  }
  // The kit's promise for any label, not only the short ones of this page.
  await cards.evaluateAll((els) => {
    for (const card of els)
      card.querySelectorAll("dt")[1].textContent = "Unresolved incidents"
  })
  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 })
    expect(await cut(), `longer label at ${width}px`).toEqual([])
  }
})

for (const route of ["/demo/groups", "/demo/policies"]) {
  test(`${route}: the filter row keeps 8px above what it filters, match or none`, async ({
    page,
  }) => {
    for (const query of ["", "?q=zzzz"]) {
      await page.goto(route + query, { waitUntil: "networkidle" })
      const gap = await page
        .locator('[data-slot="filtered"], [data-slot="card-list"]')
        .evaluate(
          (el) =>
            el.children[1].getBoundingClientRect().top -
            el.children[0].getBoundingClientRect().bottom
        )
      expect(gap, route + query).toBe(8)
    }
  })
}

test("a list opened from the keyboard under a resting mouse lights one row", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto("/demo/items", { waitUntil: "networkidle" })
  const pill = page.getByRole("button", { name: "Status" }).first()
  const options = page.getByRole("listbox").getByRole("option")
  const lit = () =>
    options.evaluateAll((rows) =>
      rows.flatMap((row, i) =>
        row.matches(":hover, :focus") &&
        getComputedStyle(row).backgroundColor !== "rgba(0, 0, 0, 0)"
          ? [i]
          : []
      )
    )
  await pill.press("ArrowDown")
  await expect(options.first()).toBeFocused()
  await page.waitForTimeout(220)
  const row = (await options.nth(2).boundingBox())!
  await page.keyboard.press("Escape")
  await expect(options).toHaveCount(0)

  await page.mouse.move(row.x + 30, row.y + 12)
  await pill.press("ArrowDown")
  await expect(options.first()).toBeFocused()
  await page.waitForTimeout(220)
  expect(await options.nth(2).evaluate((el) => el.matches(":hover"))).toBe(true)
  expect(await lit()).toEqual([0])
  // The mouse takes over once it moves, the keyboard with the next arrow.
  await page.mouse.move(row.x + 34, row.y + 12)
  await expect.poll(lit).toEqual([2])
  await page.keyboard.press("ArrowUp")
  await expect.poll(lit).toEqual([1])
})

for (const [route, opener, letter] of [
  ["/demo/items", '[data-slot="select-trigger"]:has-text("Owner")', "a"],
  ["/demo/executions", '[data-slot="filters-add"]', "r"],
])
  test(`${route}: under a search box the lit row is the one Enter picks`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(route, { waitUntil: "networkidle" })
    const options = page.getByRole("listbox").getByRole("option")
    const lit = () =>
      options.evaluateAll((rows) =>
        rows.flatMap((row, i) =>
          getComputedStyle(row).backgroundColor === "rgba(0, 0, 0, 0)"
            ? []
            : [i]
        )
      )
    await page.locator(opener).first().click()
    await expect(page.getByRole("searchbox").last()).toBeFocused()
    await expect.poll(lit).toEqual([0])
    // The mouse takes it, and a letter brings it back to the first match.
    await page.waitForTimeout(220)
    const row = (await options.nth(2).boundingBox())!
    await page.mouse.move(row.x + 30, row.y + 10)
    await page.mouse.move(row.x + 34, row.y + 12)
    await expect.poll(lit).toEqual([2])
    await page.keyboard.type(letter)
    await expect.poll(lit).toEqual([0])
    // The mouse again: Enter goes where the light is.
    await page.mouse.move(row.x + 40, row.y + 12)
    await expect.poll(lit).toEqual([2])
    await options.evaluateAll((rows) =>
      rows.forEach((el, i) =>
        el.addEventListener("click", () => (document.title = `picked ${i}`))
      )
    )
    await page.keyboard.press("Enter")
    await expect(page).toHaveTitle("picked 2")
  })

test("under a search box Down goes on from the lit row, and Enter picks it", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto("/demo/items", { waitUntil: "networkidle" })
  await page.locator("#demo-items-owner").click()
  const box = page.getByRole("searchbox", { name: "Search owners" })
  await expect(box).toBeFocused()
  await page.keyboard.type("a")
  const options = page.getByRole("listbox").getByRole("option")
  const second = (await options.nth(1).getAttribute("aria-label"))!
  await page.keyboard.press("ArrowDown")
  await expect(options.nth(1)).toHaveAttribute("data-lit")
  await expect(box).toBeFocused()
  await expect(box).toHaveAttribute(
    "aria-activedescendant",
    (await options.nth(1).getAttribute("id"))!
  )
  await page.keyboard.press("Enter")
  await expect(page.locator("#demo-items-owner")).toHaveText(
    second.replace(/, [\d,]+$/, "")
  )
})
