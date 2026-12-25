import { existsSync } from "node:fs"

import { expect, type Locator, type Page, test } from "@playwright/test"

import { waitForHydration } from "./audit"

test("number and date fields end where their form column ends", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto("/demo/items/item-001/edit")
  await page.waitForLoadState("networkidle")
  const [number, pair, day, icon, text] = await Promise.all(
    [
      page.locator("[data-slot=number-field]").nth(0),
      page.locator("[data-slot=number-field]").nth(1),
      page.locator("[data-slot=date-field]").nth(0),
      page.locator("#item-maintenance svg"),
      page.locator("#item-maintenance span"),
    ].map(async (l) => (await l.first().boundingBox())!)
  )
  // Pairs share a row, and the right one ends where the card's fields end.
  expect(pair.y).toBe(number.y)
  expect(pair.width).toBe(number.width)
  expect(day.width).toBe(number.width)
  const card = (await page
    .locator("[data-slot=field-row]")
    .filter({ has: page.locator("[data-slot=number-field]") })
    .first()
    .boundingBox())!
  expect(Math.abs(pair.x + pair.width - (card.x + card.width))).toBeLessThan(1)
  // A slider's value ends there too; alone it ends with the left one of a pair.
  const right = (l: { x: number; width: number }) => l.x + l.width
  const rate = (await page
    .locator("[data-slot=slider-value]")
    .first()
    .boundingBox())!
  expect(Math.abs(right(rate) - right(number))).toBeLessThan(1)
  await page.goto("/demo/settings")
  await page.waitForLoadState("networkidle")
  const threshold = (await page
    .locator("[data-slot=slider-value]")
    .first()
    .boundingBox())!
  const column = (await page
    .locator("[data-slot=field]:has([data-slot=slider])")
    .last()
    .boundingBox())!
  expect(Math.abs(right(threshold) - right(column))).toBeLessThan(1)
  // Alone on its row a date is as wide as one of a pair.
  await page.goto("/demo/groups/grp-eu-payments/edit")
  await page.waitForLoadState("networkidle")
  const alone = (await page
    .locator("[data-slot=date-time-field]")
    .boundingBox())!
  const half = (await page
    .locator("[data-slot=field-row] > [data-slot=field]")
    .first()
    .boundingBox())!
  expect(Math.abs(alone.width - half.width)).toBeLessThan(1)
  await page.goto("/demo/items/item-001/edit")
  await page.waitForLoadState("networkidle")
  // The date is next to its icon.
  expect(text.x - (icon.x + icon.width)).toBeLessThan(16)

  // A phone: the full width, inside the card.
  await page.setViewportSize({ width: 390, height: 844 })
  const name = (await page.locator("#item-name").boundingBox())!
  for (const slot of ["number-field", "date-field"]) {
    const box = (await page
      .locator(`[data-slot=${slot}]`)
      .first()
      .boundingBox())!
    expect(Math.abs(box.width - name.width)).toBeLessThanOrEqual(1)
  }
})

test("settings: a mistake shows before the confirm, and after it the field takes the cursor", async ({
  page,
}) => {
  await page.goto("/demo/settings")
  await page.waitForLoadState("networkidle")
  const dialog = page.getByRole("alertdialog")
  const name = page.locator("#workspace-name")
  const was = await name.inputValue()
  await name.fill("")
  await page.getByRole("button", { name: "Save settings" }).click()
  await expect(name).toBeFocused()
  await expect(dialog).toHaveCount(0)

  // The last card's field too, from wherever the page stands.
  await name.fill(was)
  const url = page.locator("#alert-webhook")
  await url.fill("abc")
  await page.setViewportSize({ width: 900, height: 600 })
  await page.evaluate(() => document.querySelector("#main")!.scrollTo(0, 0))
  await page.getByRole("button", { name: "Save settings" }).click()
  await expect(url).toBeFocused()
  await expect(url).toBeInViewport()
  await expect(dialog).toHaveCount(0)

  // Right again: the question shows what would change, and only that.
  await url.fill("https://hooks.example.com/x")
  await page.getByRole("button", { name: "Save settings" }).click()
  await expect(dialog).toContainText("Save 1 change?")
  await expect(dialog).toContainText("https://hooks.example.com/x")
  await expect(
    dialog.getByRole("button", { name: "Save settings" })
  ).toBeVisible()
})

for (const route of [
  "/demo/items/new",
  "/demo/items/item-001/edit",
  "/demo/groups/grp-eu-payments/edit",
  "/demo/settings",
]) {
  test(`${route}: two columns of cards fill the page, one when it is narrow`, async ({
    page,
  }) => {
    const layout = async (width: number) => {
      await page.setViewportSize({ width, height: 900 })
      await page.goto(route, { waitUntil: "networkidle" })
      return page.locator("[data-slot=form-grid]").evaluate((grid) => {
        const box = (el: Element) => {
          const { x, y, width, right, bottom } = el.getBoundingClientRect()
          return { x, y, width, right, bottom }
        }
        return {
          grid: box(grid),
          columns: Array.from(grid.children, (column) =>
            Array.from(column.children, box)
          ),
          /** Text cut off by its own card. */
          clipped: Array.from(grid.querySelectorAll("input,button"))
            .filter((el) => {
              const card = el.closest("[data-slot=card]")!
              return (
                el.getBoundingClientRect().right >
                card.getBoundingClientRect().right
              )
            })
            .map((el) => el.id || el.getAttribute("aria-label")),
        }
      })
    }
    // Two columns from 52rem of form: a 1024px landscape tablet too.
    for (const width of [1440, 1280, 1024]) {
      const { grid, columns, clipped } = await layout(width)
      const [left, right] = columns
      expect(right[0].y).toBe(left[0].y)
      expect(right[0].x - left[0].right).toBeCloseTo(12, 0)
      expect(right[0].right).toBeCloseTo(grid.right, 0)
      for (const column of columns)
        column.slice(1).forEach((card, i) => {
          expect(card.y - column[i].bottom).toBeCloseTo(12, 0)
        })
      expect(clipped).toEqual([])
    }
    // Single column below 52rem: 12px card gap from sm (640px) up, 8px on phones (< 40rem).
    for (const [width, expectedGap] of [
      [768, 12],
      [390, 8],
    ] as const) {
      const { grid, columns, clipped } = await layout(width)
      const cards = columns.flat()
      cards.forEach((card, i) => {
        expect(card.width).toBeCloseTo(grid.width, 0)
        if (i > 0)
          expect(card.y - cards[i - 1].bottom).toBeCloseTo(expectedGap, 0)
      })
      expect(clipped).toEqual([])
    }
  })
}

test("edit item: Tab goes down the left column, then the right, and on to Save", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto("/demo/items/item-001/edit", { waitUntil: "networkidle" })
  await page.locator("#item-name").fill("renamed-item")
  await page.locator("#item-name").focus()
  const columns: string[] = []
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press("Tab")
    const at = await page.evaluate(() => {
      const el = document.activeElement!
      if (el.closest("[data-slot=form-bar]")) return "bar"
      const grid = document.querySelector("[data-slot=form-grid]")!
      return grid.children[0].contains(el) ? "left" : "right"
    })
    if (columns.at(-1) !== at) columns.push(at)
    if (at === "bar") break
  }
  expect(columns).toEqual(["left", "right", "bar"])
})

test("edit item: a new secret says so and can be undone; the JSON holds no field twice", async ({
  page,
}) => {
  await page.goto("/demo/items/item-001/edit", { waitUntil: "networkidle" })
  await expect(page.locator(".cm-content")).toContainText("retries")
  await expect(page.locator(".cm-content")).not.toContainText("concurrency")
  await page.getByRole("button", { name: "Rotate" }).click()
  await expect(
    page.getByText("New secret. The old one works until you save.")
  ).toBeVisible()
  await page.getByRole("button", { name: "Undo", exact: true }).click()
  await expect(page.getByRole("button", { name: "Rotate" })).toBeFocused()
  await expect(page.locator("[data-slot=form-bar-status]")).toHaveText(
    "No changes yet"
  )

  await page.goto("/demo/items/new", { waitUntil: "networkidle" })
  await expect(page.getByText("Made when you create the item")).toBeVisible()
})

test("new item: one press marks every wrong field, and a click in the bar goes to one", async ({
  page,
}) => {
  await page.goto("/demo/items/new", { waitUntil: "networkidle" })
  await page.locator("#item-name").fill("Bad Name")
  await page.locator("#item-timeout").fill("")
  await page.getByRole("button", { name: "Create item" }).click()
  const status = page.locator("[data-slot=form-bar-status]")
  await expect(status).toHaveText("2 fields to fix: Name, Timeout")
  await expect(page.locator("#item-name")).toBeFocused()
  await status.getByRole("button", { name: "Timeout" }).click()
  await expect(page.locator("#item-timeout")).toBeFocused()
  // The name is taken: only the backend knows, and it lands on the field.
  await page.locator("#item-name").fill("tax-reconciler")
  await page.locator("#item-timeout").fill("500")
  await page.getByRole("button", { name: "Create item" }).click()
  await expect(
    page.locator("[data-name=name] [data-slot=field-error]")
  ).toContainText("already exists")
})

test("clearable date and date-range fields keep their hovered background while hovering their × button", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "hover needs a pointer")
  await page.setViewportSize({ width: 1280, height: 800 })
  const checkHover = async (
    wrapperSelector: string,
    triggerSelector: string
  ) => {
    const wrapper = page.locator(wrapperSelector).first()
    const trigger = page.locator(triggerSelector).first()
    const clear = wrapper.locator('[data-slot="clear-button"]').first()
    const settleBg = (locator: typeof trigger) =>
      locator.evaluate(async (el) => {
        await new Promise((r) =>
          requestAnimationFrame(() => requestAnimationFrame(r))
        )
        await Promise.all(
          el.getAnimations().map((a) => a.finished.catch(() => {}))
        )
        return getComputedStyle(el).backgroundColor
      })

    await wrapper.scrollIntoViewIfNeeded()
    await page.mouse.move(10, 10)
    const restBg = await settleBg(trigger)

    const triggerBox = (await trigger.boundingBox())!
    await page.mouse.move(
      triggerBox.x + 24,
      triggerBox.y + triggerBox.height / 2
    )
    const hoveredBg = await settleBg(trigger)
    expect(hoveredBg).not.toBe(restBg)

    const clearBox = (await clear.boundingBox())!
    await page.mouse.move(
      clearBox.x + clearBox.width / 2,
      clearBox.y + clearBox.height / 2
    )
    const triggerBgOverClear = await settleBg(trigger)
    const clearBgOverClear = await settleBg(clear)
    expect(triggerBgOverClear).toBe(hoveredBg)
    expect(clearBgOverClear).not.toBe("rgba(0, 0, 0, 0)")
  }

  for (const mode of ["dark", "light"] as const) {
    await page.goto("/demo/settings", { waitUntil: "networkidle" })
    await page.evaluate((m) => {
      document.documentElement.classList.remove("light", "dark")
      document.documentElement.classList.add(m)
    }, mode)
    await checkHover(
      '[data-slot="date-field"]:has(#settings-maint-date)',
      "#settings-maint-date"
    )

    await page.goto("/components/selects", { waitUntil: "networkidle" })
    await page.evaluate((m) => {
      document.documentElement.classList.remove("light", "dark")
      document.documentElement.classList.add(m)
    }, mode)
    await checkHover(
      '[data-slot="date-range-field"]',
      '[data-slot="date-range-field"] > button:first-child'
    )
  }
})

test("settings General card: uniform ~16px inter-field gaps, ~16px bottom padding, and Switch does not jump vertically on toggle", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "desktop form rhythm measurement")
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto("/demo/settings", { waitUntil: "networkidle" })

  const generalCard = page
    .locator('[data-slot="card"]')
    .filter({
      has: page.locator('[data-slot="card-title"]', { hasText: /^General$/ }),
    })
    .first()
  await expect(generalCard).toBeVisible()

  const spacing = await generalCard.evaluate((card) => {
    const group = card.querySelector('[data-slot="field-group"]')!
    const rows = Array.from(group.children).map((el) =>
      el.getBoundingClientRect()
    )
    const gaps = rows
      .slice(1)
      .map((rect, i) => Math.round(rect.top - rows[i].bottom))
    const bottomPad = Math.round(
      card.getBoundingClientRect().bottom - rows[rows.length - 1].bottom
    )
    return { gaps, bottomPad }
  })
  expect(spacing.gaps.length).toBeGreaterThanOrEqual(2)
  for (const gap of spacing.gaps) {
    expect(gap).toBeGreaterThanOrEqual(14)
    expect(gap).toBeLessThanOrEqual(18)
  }
  expect(spacing.bottomPad).toBeGreaterThanOrEqual(14)
  expect(spacing.bottomPad).toBeLessThanOrEqual(18)

  // Toggling a Switch keeps its top position steady (items-start, 0px jump) on both /demo/settings and hinted 2-line switches.
  const sw = page.getByRole("switch", { name: "Strict slug validation" })
  await expect(sw).toBeVisible()
  const before = (await sw.boundingBox())!
  await sw.click()
  const after = (await sw.boundingBox())!
  expect(Math.abs(after.y - before.y)).toBeLessThanOrEqual(1)
})

test("edit item at 1280px: hinted 2-line autoRetry Switch has 0px toggle jump and DateTimeField fits without truncation", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "desktop 1280px DateTimeField & switch stability check")
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto("/demo/items/item-018/edit", { waitUntil: "networkidle" })

  // Hinted 2-line switch stays top-aligned with <= 1px vertical movement on toggle.
  const autoRetry = page.locator('[data-name="autoRetry"] [role="switch"]')
  await expect(autoRetry).toBeVisible()
  const before = (await autoRetry.boundingBox())!
  await autoRetry.click()
  const after = (await autoRetry.boundingBox())!
  expect(Math.abs(after.y - before.y)).toBeLessThanOrEqual(1)

  // Populated DateTimeField inside 2-up FieldRow wide has zero horizontal truncation at 1280px.
  const nextRunTrigger = page.locator("#item-next-run")
  await expect(nextRunTrigger).toBeVisible()
  const truncation = await nextRunTrigger.evaluate((btn) => {
    const textSpan = btn.querySelector<HTMLElement>("span.truncate")
    if (!textSpan) return { text: "", overflow: 0 }
    return {
      text: textSpan.textContent?.trim() ?? "",
      overflow: textSpan.scrollWidth - textSpan.clientWidth,
    }
  })
  expect(truncation.text.length).toBeGreaterThan(0)
  expect(truncation.overflow).toBeLessThanOrEqual(1)

  // Its icon and date start where the plain date field's beside it do.
  const starts = await page
    .locator("#item-maintenance, #item-next-run")
    .evaluateAll((buttons) =>
      buttons.map((button) => {
        const left = button.getBoundingClientRect().left
        return ["svg", "span.truncate"].map((part) =>
          Math.round(
            button.querySelector(part)!.getBoundingClientRect().left - left
          )
        )
      })
    )
  expect(starts).toHaveLength(2)
  expect(starts[1]).toEqual(starts[0])
})

test("edit item on a tablet held sideways: the longest date and the time are whole", async ({
  browser,
  isMobile,
}) => {
  test.skip(isMobile, "sets its own touch screen")
  const context = await browser.newContext({
    viewport: { width: 1080, height: 810 },
    hasTouch: true,
    isMobile: true,
  })
  const page = await context.newPage()
  await page.goto("/demo/items/item-018/edit", { waitUntil: "networkidle" })
  for (const width of [1080, 1133]) {
    await page.setViewportSize({ width, height: 810 })
    const cut = await page
      .locator("[data-slot=date-time-field]")
      .first()
      .evaluate((field) => {
        const date = field.querySelector("span.truncate")!
        const time = field.querySelector("input")!
        date.textContent = "28 May 2026"
        time.value = ""
        return {
          touch: matchMedia("(pointer: coarse)").matches,
          date: date.scrollWidth - date.clientWidth,
          time: time.scrollWidth - time.clientWidth,
        }
      })
    expect(cut).toEqual({ touch: true, date: 0, time: 0 })
  }
  await context.close()
})

test("new item on touch: every picker's arrow is as far from its field's edge", async ({
  browser,
  isMobile,
}) => {
  test.skip(isMobile, "sets its own touch screen")
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  })
  const page = await context.newPage()
  await page.goto("/demo/items/new", { waitUntil: "networkidle" })
  for (const width of [390, 1080]) {
    await page.setViewportSize({ width, height: 844 })
    const ends = await page
      .locator(
        "form :is([data-slot=combobox-trigger], [data-slot=select-trigger], [data-slot=date-field]) > svg:last-child"
      )
      .evaluateAll((arrows) =>
        arrows.map((arrow) => {
          const field =
            arrow.closest("[data-slot=input-group]") ?? arrow.parentElement!
          return Math.round(
            field.getBoundingClientRect().right -
              arrow.getBoundingClientRect().right
          )
        })
      )
    expect(ends.length).toBeGreaterThan(2)
    expect(new Set(ends).size, `${width}px: ${ends}`).toBe(1)
  }
  await context.close()
})

test("a switch stands right before its label, on its line, and the space between counts", async ({
  page,
  isMobile,
}) => {
  for (const [route, count] of [
    ["/demo/settings", 3],
    ["/demo/items/item-001/edit", 1],
    ["/components/inputs", 1],
    ["/patterns/settings", 1],
  ] as const) {
    await page.goto(route, { waitUntil: "networkidle" })
    const found = await page.getByRole("switch").evaluateAll((all) =>
      all
        .filter(
          (el) => el.checkVisibility() && el.getAttribute("aria-labelledby")
        )
        .map((el) => {
          const label = document.getElementById(
            el.getAttribute("aria-labelledby")!
          )!
          const text = document.createRange()
          text.selectNodeContents(label)
          const line = text.getClientRects()[0]
          const box = el.getBoundingClientRect()
          const field = el.closest("[data-slot=field]")!.getBoundingClientRect()
          return {
            indent: Math.round(box.left - field.left),
            gap: Math.round(line.left - box.right),
            level:
              Math.abs((box.top + box.bottom - line.top - line.bottom) / 2) <=
              1.5,
          }
        })
    )
    expect(found.length, route).toBeGreaterThanOrEqual(count)
    for (const one of found)
      expect(one, route).toEqual({ indent: 0, gap: 12, level: true })
  }

  // Beside the track, and on touch over and under the word, a press still counts.
  await page.goto("/demo/settings", { waitUntil: "networkidle" })
  const control = page.getByRole("switch", { name: "Strict slug validation" })
  await control.scrollIntoViewIfNeeded()
  const label = (await page.locator("#strict-validation-label").boundingBox())!
  const spots = [[label.x - 2, label.y + label.height / 2]]
  if (isMobile)
    spots.push([label.x + 40, label.y - 8], [label.x + 40, label.y + 27])
  for (const [x, y] of spots) {
    const was = await control.getAttribute("aria-checked")
    await (isMobile ? page.touchscreen.tap(x, y) : page.mouse.click(x, y))
    await expect(control).not.toHaveAttribute("aria-checked", was!)
  }
})

test("a pasted number is the number that was copied", async ({ page }) => {
  await page.goto("/demo/items/item-001/edit")
  await page.waitForLoadState("networkidle")
  const timeout = page.locator("#item-timeout")
  const before = await timeout.inputValue()
  const paste = async (text: string) => {
    await timeout.click()
    await timeout.press("ControlOrMeta+a")
    await timeout.evaluate((input, copied) => {
      const clipboardData = new DataTransfer()
      clipboardData.setData("text/plain", copied)
      input.dispatchEvent(
        new ClipboardEvent("paste", {
          clipboardData,
          bubbles: true,
          cancelable: true,
        })
      )
    }, text)
  }
  // Refused: the field keeps its number and says why.
  await paste("12 34")
  await expect(timeout).toHaveValue(before)
  await expect(page.getByText(/^"12 34" is not a number/)).toBeVisible()
  await paste("2\u202f500 ms\n")
  await timeout.press("Tab")
  await expect(timeout).toHaveValue("2,500")
  await expect(page.getByText(/is not a number/)).toHaveCount(0)
})

for (const engine of ["chromium", "webkit", "firefox"] as const)
  test(`${engine}: a limited number keeps its way back, is sent as shown, and Home and End move the cursor`, async ({
    playwright,
    baseURL,
    isMobile,
  }) => {
    test.skip(isMobile, "one keyboard")
    test.skip(!existsSync(playwright[engine].executablePath()), "not installed")
    const browser = await playwright[engine].launch()
    const page = await browser.newPage({ baseURL })
    try {
      const sent: { timeoutMs?: number; box: string }[] = []
      const timeout = page.locator("#item-timeout")
      await page.route("**/api/**", async (route) => {
        if (route.request().method() === "GET") return route.fallback()
        sent.push({
          timeoutMs: route.request().postDataJSON()?.timeoutMs,
          box: await timeout.inputValue(),
        })
        await route.fulfill({ status: 503, json: { detail: "Not now" } })
      })
      await page.goto("/demo/items/item-001/edit")
      await page.waitForLoadState("networkidle")
      const undo = page.getByRole("button", { name: "Undo Timeout" })
      const before = await timeout.inputValue()

      await timeout.press("Home")
      await timeout.press("Shift+End")
      await expect(timeout).toHaveValue(before)
      expect(
        await timeout.evaluate((el: HTMLInputElement) => [
          el.selectionStart,
          el.selectionEnd,
        ])
      ).toEqual([0, before.length])

      await page.keyboard.type("99999")
      await page.keyboard.press("Tab")
      await expect(timeout).toHaveValue("60,000")
      await expect(
        page.getByText(`At most 60,000; was ${before} ms`)
      ).toBeVisible()
      await expect(undo).toBeFocused()
      await page.keyboard.press("Enter")
      await expect(timeout).toHaveValue(before)

      for (const key of ["Enter", "ControlOrMeta+s"]) {
        // Afresh: a save under way takes no second one.
        await page.goto("/demo/items/item-001/edit")
        await page.waitForLoadState("networkidle")
        await timeout.fill("99999")
        await timeout.press(key)
        await expect.poll(() => sent.length).toBeGreaterThan(0)
        expect(sent.splice(0)).toEqual([{ timeoutMs: 60000, box: "60,000" }])
      }
    } finally {
      await browser.close()
    }
  })

test("a refused number set right with + is saved at the first press", async ({
  page,
}) => {
  await page.goto("/demo/settings")
  await page.waitForLoadState("networkidle")
  const box = page.locator("#refresh-sec")
  const field = page.locator("[data-slot=number-field]", { has: box })
  const asks = page.getByRole("alertdialog")
  const refuse = async () => {
    await box.click()
    await page.keyboard.press("ControlOrMeta+a")
    await page.keyboard.type("1,2,3")
  }
  await refuse()
  await field.locator("[data-slot=number-field-increment]").click()
  // Only asks: nothing is saved here.
  await page.locator("#shell-foot button[type=submit]").click()
  await expect(asks).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(asks).toHaveCount(0)

  // By Enter: the first press says why not, the second sends what stands there.
  await refuse()
  await page.keyboard.press("Enter")
  await expect(
    page.getByText(/is not a number; \d+ is still set/)
  ).toBeVisible()
  await expect(asks).toHaveCount(0)
  await page.keyboard.press("Enter")
  await expect(asks).toBeVisible()
})

/** The label of the button, or the day, that has the focus. */
const focused = (page: Page) =>
  page.evaluate(() => {
    const el = document.activeElement as HTMLElement
    return el.dataset.day ?? (el.getAttribute("aria-label") || el.innerText)
  })

test("in every date popup Tab goes from the picked day to Apply, and back", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name === "phone", "a keyboard")
  const key = (name: string) => page.keyboard.press(name)
  const popup = page.locator("[data-slot=unified-calendar]")
  const pick = async (trigger: Locator, range = false) => {
    await trigger.focus()
    await key("Enter")
    await expect.poll(() => focused(page)).toMatch(/^\d{4}-\d\d-\d\d$/)
    const start = await focused(page)
    if (range) await key("Enter")
    await key(range ? "ArrowLeft" : "ArrowDown")
    await expect.poll(() => focused(page)).not.toBe(start)
    const day = await focused(page)
    await key("Enter")
    await key("Tab")
    await expect.poll(() => focused(page)).toBe("Apply")
    await key("Shift+Tab")
    await expect.poll(() => focused(page)).toBe(day)
    await key("Tab")
    await key("Enter")
    await expect(popup).toHaveCount(0)
    await expect(trigger).toBeFocused()
    return String(Number(day.slice(8)))
  }
  await page.goto("/demo/items/new")
  await page.waitForLoadState("networkidle")
  for (const id of ["#item-maintenance", "#item-next-run"]) {
    const trigger = page.locator(id)
    const day = await pick(trigger)
    await expect(trigger).toContainText(new RegExp(`\\b0?${day} [A-Z]`))
  }
  await page.goto("/components/selects")
  await page.waitForLoadState("networkidle")
  const trigger = page.getByRole("button", { name: "Window" })
  const day = await pick(trigger, true)
  await expect(trigger).toContainText(new RegExp(`\\b0?${day}\\b`))
})

test("the boxes of is between stay level with a message under either or both", async ({
  page,
}, testInfo) => {
  await page.goto("/demo/executions")
  await page.waitForLoadState("networkidle")
  if (testInfo.project.name === "phone") return test.skip()
  await page.locator("[data-slot=filters-add]").click()
  await page.getByRole("option", { name: "Records" }).click()
  await page.getByRole("option", { name: "is between" }).click()
  const editor = page.locator("[data-slot=filter-editor]")
  const boxes = editor.locator("[data-slot=number-field-group]")
  const tops = () =>
    boxes.evaluateAll((all) => all.map((el) => el.getBoundingClientRect().top))
  await expect(boxes).toHaveCount(2)
  for (const at of [0, 1]) {
    await boxes.nth(at).locator("input").fill("1,2,3")
    await page.keyboard.press("Tab")
    await expect(editor.getByRole("alert")).toHaveCount(at + 1)
    const [from, to] = await tops()
    expect(to).toBe(from)
    const word = (await editor.getByText("to", { exact: true }).boundingBox())!
    expect(word.y).toBe(from)
    expect(word.height).toBe(32)
  }
})

test("a press into a full time box takes the whole time, the next one sets the cursor", async ({
  page,
  isMobile,
}) => {
  await page.goto("/demo/items/item-001/edit", { waitUntil: "networkidle" })
  const time = page.locator("input[aria-label^='Next run']")
  await waitForHydration(time)
  await (isMobile ? time.tap() : time.click())
  await page.keyboard.type("0930")
  await expect(time).toHaveValue("0930")
  // Later than a double press, which takes all of it again.
  await page.waitForTimeout(700)
  await (isMobile ? time.tap() : time.click())
  expect(
    await time.evaluate((el: HTMLInputElement) =>
      Math.abs(el.selectionEnd! - el.selectionStart!)
    )
  ).toBe(0)
  await time.dblclick()
  await page.keyboard.type("1415")
  await time.blur()
  await expect(time).toHaveValue("14:15")
})
