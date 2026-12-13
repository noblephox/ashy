import { expect, test } from "@playwright/test"

test("number and date fields are as wide as their values, not their form column", async ({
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
  expect(number.width).toBeLessThan(260)
  expect(day.width).toBeLessThan(260)
  // Pairs share a row.
  expect(pair.y).toBe(number.y)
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
      expect(right[0].x - left[0].right).toBeCloseTo(8, 0)
      expect(right[0].right).toBeCloseTo(grid.right, 0)
      for (const column of columns)
        column.slice(1).forEach((card, i) => {
          expect(card.y - column[i].bottom).toBeCloseTo(8, 0)
        })
      expect(clipped).toEqual([])
    }
    for (const width of [768, 390]) {
      const { grid, columns, clipped } = await layout(width)
      const cards = columns.flat()
      cards.forEach((card, i) => {
        expect(card.width).toBeCloseTo(grid.width, 0)
        if (i > 0) expect(card.y - cards[i - 1].bottom).toBeCloseTo(8, 0)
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
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
        await Promise.all(el.getAnimations().map((a) => a.finished.catch(() => {})))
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
