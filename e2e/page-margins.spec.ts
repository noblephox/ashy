import { expect, test } from "@playwright/test"

/**
 * One number round a page: the same margin on every side and between blocks,
 * with the lane kept for the scrollbar counted in the right margin. The pinned
 * form bar keeps that edge too.
 */
test.skip(({ isMobile }) => isMobile, "This spec sets its own widths")

for (const { width, gap } of [
  { width: 1440, gap: 24 },
  { width: 820, gap: 24 },
  { width: 390, gap: 16 },
]) {
  // A page taller than the window, one shorter than it, and one with a form bar.
  for (const route of [
    "/demo/reports",
    "/demo/policies",
    "/demo/groups/grp-eu-payments/edit",
  ]) {
    test(`${route} keeps ${gap}px round the page at ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 1000 })
      await page.goto(route, { waitUntil: "networkidle" })
      const found = await page.evaluate(() => {
        const main = document.querySelector('[data-slot="main-scroll"]')!
        const stack = document.querySelector('[data-slot="page-body"]')!
        const view = main.getBoundingClientRect()
        const box = stack.getBoundingClientRect()
        const save = document.querySelector(
          '[data-slot="form-bar"] button[type="submit"]'
        )
        return {
          left: box.left - view.left,
          right: view.right - box.right,
          top: box.top + main.scrollTop - view.top,
          bottom: main.scrollHeight - (box.bottom + main.scrollTop - view.top),
          between: parseFloat(getComputedStyle(stack).rowGap),
          save: save
            ? view.right - save.getBoundingClientRect().right
            : undefined,
          tall: main.scrollHeight > main.clientHeight,
        }
      })
      expect(found.left, "left").toBeCloseTo(gap, 0)
      expect(found.right, "right").toBeCloseTo(gap, 0)
      expect(found.top, "top").toBeCloseTo(gap, 0)
      expect(found.between, "between blocks").toBe(gap)
      if (found.tall)
        expect(Math.abs(found.bottom - gap), "bottom").toBeLessThanOrEqual(1)
      if (found.save !== undefined)
        expect(found.save, "Save's right edge").toBeCloseTo(gap, 0)
    })
  }
}

test("the top bar keeps the run number whole on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/demo/executions/AP-SOUTH/run-0238")
  const crumb = page.locator('[data-slot="breadcrumb-page"]')
  await expect(crumb).toContainText("run-0238")
  // The name arrives after the bare id: wait for "name · id".
  await expect(crumb.locator("span")).toHaveCount(2)
  const id = crumb.locator("span").last()
  await expect(id).toHaveText(/run-0238$/)
  const cut = await id.evaluate((el) => {
    const bar = el.closest("header")!.querySelector(".ml-auto")!
    return {
      cut: el.scrollWidth - el.clientWidth,
      over: el.getBoundingClientRect().right - bar.getBoundingClientRect().left,
    }
  })
  expect(cut.cut).toBeLessThanOrEqual(1)
  expect(cut.over).toBeLessThanOrEqual(0)
})

test("a link card lights up and wears one ring, like a table row", async ({
  page,
}) => {
  await page.goto("/demo/groups", { waitUntil: "networkidle" })
  const card = page.locator('[data-slot="link-card"]').first()
  const host = card.locator("> .row-host")
  const fill = () => host.evaluate((el) => getComputedStyle(el).backgroundColor)
  const rest = await fill()
  await card.hover()
  await expect.poll(fill).not.toBe(rest)
  const edge = await card.evaluate((el) => getComputedStyle(el).boxShadow)
  await page.mouse.move(0, 0)
  await page.locator("#main h1").focus()
  for (let i = 0; i < 20; i += 1) {
    await page.keyboard.press("Tab")
    if (await card.evaluate((el) => el.contains(document.activeElement))) break
  }
  await expect.poll(fill).not.toBe(rest)
  // The ring is the link's, inside the card: the card's own edge stays.
  expect(await card.evaluate((el) => getComputedStyle(el).boxShadow)).toBe(edge)
})

test("/layouts screen cards fit within the mobile column without horizontal overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/layouts", { waitUntil: "networkidle" })
  const report = await page.evaluate(() => {
    const main = document.querySelector("#main")!
    const grid = document.querySelector(
      '#screens [data-slot="card-grid"], #screens ul'
    )!
    const gridRect = grid.getBoundingClientRect()
    const items = Array.from(grid.querySelectorAll(":scope > *"))
    const maxLiOver = Math.max(
      ...items.map((li) => li.getBoundingClientRect().right - gridRect.right)
    )
    const maxPreOver = Math.max(
      ...items.map((li) => {
        const pre = li.querySelector("pre")
        if (!pre) return 0
        return (
          pre.getBoundingClientRect().right - li.getBoundingClientRect().right
        )
      })
    )
    return {
      count: items.length,
      mainOverflow: main.scrollWidth - main.clientWidth,
      maxLiOver,
      maxPreOver,
    }
  })
  expect(report.count).toBeGreaterThan(0)
  expect(report.mainOverflow).toBeLessThanOrEqual(0)
  expect(report.maxLiOver).toBeLessThanOrEqual(0.5)
  expect(report.maxPreOver).toBeLessThanOrEqual(0.5)
})
