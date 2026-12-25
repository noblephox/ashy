import { expect, test, type Page } from "@playwright/test"

/**
 * A refresh fails over a list: one message floats at the page's foot, wherever
 * one has scrolled to, and nothing moves when it comes, stays or goes.
 */
const TURN = "**/api/items?*"

const message = (page: Page) => page.locator("#shell-foot").getByRole("alert")

const topOf = (page: Page, slot: string) =>
  page
    .locator(`#main ${slot}`)
    .filter({ visible: true })
    .first()
    .evaluate((el) => Math.round(el.getBoundingClientRect().top))

async function failAtTheFoot(page: Page) {
  await page.goto("/demo/items", { waitUntil: "networkidle" })
  await page.waitForTimeout(500)
  const main = page.locator("#main")
  await main.evaluate((el) => el.scrollTo({ top: el.scrollHeight }))
  await page.route(TURN, (route) => route.fulfill({ status: 503, json: {} }))
  const pager = await topOf(page, "[data-slot=pager]")
  await main
    .getByRole("button", { name: /^Next/ })
    .filter({ visible: true })
    .click()
  await expect(message(page)).toHaveCount(1)
  return { main, pager, strip: message(page) }
}

test("a failed page turn is told where the reader stands, and Retry keeps the place", async ({
  page,
}) => {
  const { pager, strip } = await failAtTheFoot(page)
  await expect(strip).toBeInViewport({ ratio: 1 })
  await expect.poll(() => topOf(page, "[data-slot=pager]")).toBe(pager)
  await page.unroute(TURN)
  await strip.getByRole("button", { name: "Retry" }).press("Enter")
  await expect(strip).toHaveCount(0)
  await expect.poll(() => topOf(page, "[data-slot=pager]")).toBe(pager)
})

test("in the middle of the list the rows stay where they are when Retry works", async ({
  page,
}) => {
  const { main, strip } = await failAtTheFoot(page)
  await main.evaluate((el) => el.scrollTo({ top: 200 }))
  await page.waitForTimeout(300)
  await expect(strip).toBeInViewport({ ratio: 1 })
  const row = ":is(tbody tr, ul[data-table-home] > li):nth-child(10)"
  const before = await topOf(page, row)
  await page.unroute(TURN)
  const box = (await strip
    .getByRole("button", { name: "Retry" })
    .boundingBox())!
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  await expect(strip).toHaveCount(0)
  await page.waitForTimeout(300)
  expect(await topOf(page, row)).toBe(before)
})

test("scrolled clear of the message, the page stays there when it goes", async ({
  page,
}) => {
  const { main, strip } = await failAtTheFoot(page)
  await main.evaluate((el) => el.scrollTo({ top: el.scrollHeight }))
  await page.waitForTimeout(300)
  const y = () => main.evaluate((el) => Math.round(el.scrollTop))
  const [before, pager] = [await y(), await topOf(page, "[data-slot=pager]")]
  const { height } = (await page
    .locator("#main [data-slot=pager]")
    .filter({ visible: true })
    .boundingBox())!
  expect(pager + height).toBeLessThan((await strip.boundingBox())!.y)
  await page.unroute(TURN)
  await strip.getByRole("button", { name: "Retry" }).press("Enter")
  await expect(strip).toHaveCount(0)
  await page.waitForTimeout(400)
  expect(await topOf(page, "[data-slot=pager]")).toBe(pager)
  expect(await y()).toBe(before)
  // The room goes once one scrolls out of it.
  await main.evaluate((el) => el.scrollTo({ top: 0 }))
  await expect(main).toHaveCSS("padding-bottom", "0px")
})

test("the keyboard reaches Retry without a scroll, and nothing with the focus is under the message", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "a keyboard")
  const { main, strip } = await failAtTheFoot(page)
  const y = () => main.evaluate((el) => Math.round(el.scrollTop))
  const before = await y()
  await main
    .locator("[data-table-home]")
    .filter({ visible: true })
    .evaluate((el) => {
      const stops = el
        .closest("#main")!
        .querySelectorAll<HTMLElement>("button, a[href]")
      Array.from(stops)
        .filter((stop) => stop.getClientRects().length)
        .at(-1)!
        .focus({ preventScroll: true })
    })
  await page.keyboard.press("Tab")
  await expect(strip.getByRole("button", { name: "Retry" })).toBeFocused()
  await main.evaluate((el, top) => el.scrollTo({ top }), before)
  await strip.getByRole("button", { name: "Retry" }).focus()
  expect(await y()).toBe(before)
  // Down through the rows from the top.
  await main.evaluate((el) => el.scrollTo({ top: 0 }))
  await main.locator("tbody a").first().focus()
  for (let press = 0; press < 22; press++) {
    await page.keyboard.press("Tab")
    await page.waitForTimeout(40)
    const over = await page.evaluate(() => {
      const at = document.activeElement!.getBoundingClientRect()
      const box = document
        .querySelector("[data-slot=error-float]")!
        .getBoundingClientRect()
      return (
        !document.activeElement!.closest("#shell-foot") &&
        at.bottom > box.top &&
        at.top < box.bottom &&
        at.right > box.left &&
        at.left < box.right
      )
    })
    expect(over).toBe(false)
  }
})

test("a field one types in is not covered by the message its search brings", async ({
  page,
}) => {
  await page.goto("/demo/items", { waitUntil: "networkidle" })
  const box = page
    .locator("#main")
    .getByPlaceholder(/^Search/)
    .filter({ visible: true })
  // So low a window that the box stands where the message comes.
  const { y, height } = (await box.boundingBox())!
  await page.setViewportSize({
    width: page.viewportSize()!.width,
    height: Math.round(y + height + 20),
  })
  await page.route(TURN, (route) => route.fulfill({ status: 503, json: {} }))
  await box.fill("audit")
  await expect(message(page)).toHaveCount(1)
  await expect
    .poll(async () => {
      const field = (await box.boundingBox())!
      return field.y + field.height - (await message(page).boundingBox())!.y
    })
    .toBeLessThanOrEqual(0)
  await expect(box).toBeFocused()
})

test("two values picked in a filter while the backend fails are both set", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "the filters are in a sheet")
  await page.goto("/demo/items", { waitUntil: "networkidle" })
  await page.route(TURN, (route) => route.fulfill({ status: 503, json: {} }))
  await page.locator("#demo-items-status").click()
  await page.waitForTimeout(300)
  const at = async (name: string) => {
    const option = page.getByRole("option", { name: new RegExp(`^${name}`) })
    const box = (await option.boundingBox())!
    return [box.x + box.width / 2, box.y + box.height / 2] as const
  }
  // Where they stand before the first press.
  const picks = [await at("Degraded"), await at("Paused")]
  await page.mouse.click(...picks[0])
  await expect(message(page)).toHaveCount(1)
  await page.waitForTimeout(300)
  await page.mouse.click(...picks[1])
  await expect
    .poll(() =>
      new URL(page.url()).searchParams.get("status")?.split(",").sort()
    )
    .toEqual(["degraded", "paused"])
})

test("in Select Mode a head that does not sort, and a Retry that works, keep the place", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "a table's head")
  await page.goto("/demo/executions?pageSize=50", { waitUntil: "networkidle" })
  const main = page.locator("#main")
  const y = () => main.evaluate((el) => Math.round(el.scrollTop))
  await main.locator("tbody tr").first().click({ button: "right" })
  await expect(page.locator("#shell-foot [data-slot=bulk-bar]")).toBeVisible()
  await main.locator("thead th", { hasText: "Region" }).click()
  await page.waitForTimeout(300)
  expect(await y()).toBe(0)
  const runs = "**/api/fleet/executions?*"
  await page.route(runs, (route) => route.fulfill({ status: 503, json: {} }))
  await main.locator("thead button").filter({ visible: true }).first().click()
  await expect(message(page)).toHaveCount(1)
  await main.evaluate((el) => el.scrollTo({ top: 400 }))
  await page.unroute(runs)
  await message(page).getByRole("button", { name: "Retry" }).press("Enter")
  await expect(message(page)).toHaveCount(0)
  await expect(main.locator("table[data-table-home]")).toBeFocused()
  await page.waitForTimeout(300)
  expect(await y()).toBe(400)
  // A row's own control still comes clear of the bar.
  await main.locator("tbody [role=checkbox]").last().focus()
  await expect
    .poll(async () => {
      const last = (await main.locator("tbody tr").last().boundingBox())!
      const bar = (await page.locator("[data-slot=bulk-bar]").boundingBox())!
      return last.y + last.height <= bar.y + 8
    })
    .toBe(true)
})

for (const width of [390, 820, 1440])
  test(`at ${width}px the message, the bulk bar and a toast stand apart, and the pager comes clear of them`, async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "sizes its own window")
    await page.setViewportSize({ width, height: 860 })
    await page.goto("/demo/items", { waitUntil: "networkidle" })
    const main = page.locator("#main")
    // The reads and the action fail: a message and a toast.
    await page.route("**/api/items**", (route) =>
      route.fulfill({ status: 503, json: {} })
    )
    await main
      .getByPlaceholder(/^Search/)
      .filter({ visible: true })
      .fill("a")
    await expect(message(page)).toHaveCount(1)
    if (width < 640) {
      await main
        .getByRole("button", { name: /^Select/ })
        .filter({ visible: true })
        .click()
      await main.getByRole("checkbox").filter({ visible: true }).first().click()
    } else await main.locator("tbody tr").first().click({ button: "right" })
    await page
      .locator("[data-slot=bulk-bar]")
      .getByRole("button", { name: "Pause" })
      .click()
    await expect(page.locator("[data-slot=toast]")).toHaveCount(1)
    await main.evaluate((el) => el.scrollTo({ top: el.scrollHeight }))
    await page.waitForTimeout(500)
    const boxes = await page.evaluate(() =>
      [
        "[data-slot=error-float]",
        "[data-slot=bulk-bar]",
        "[data-slot=toast]",
        "#main [data-slot=pager]",
      ].map((one) => {
        const { left, top, right, bottom } = Array.from(
          document.querySelectorAll(one)
        )
          .find((el) => el.getClientRects().length)!
          .getBoundingClientRect()
        return { one, left, top, right, bottom }
      })
    )
    // A toast may lie over the pager: it goes by itself.
    for (const [a, b] of [
      [0, 1],
      [0, 2],
      [1, 2],
      [0, 3],
      [1, 3],
    ].map((pair) => pair.map((at) => boxes[at])))
      expect(
        a.left < b.right &&
          b.left < a.right &&
          a.top < b.bottom &&
          b.top < a.bottom,
        `${a.one} over ${b.one}`
      ).toBe(false)
    expect(Math.round(boxes[1].top - boxes[0].bottom)).toBe(12)
  })

for (const [how, width, hasTouch] of [
  ["with a mouse", 1440, false],
  ["by touch", 820, true],
  ["on a phone", 390, true],
] as const)
  test(`${how} the strip's text and Retry share a middle, the icon stands at the first line`, async ({
    browser,
    isMobile,
  }) => {
    test.skip(isMobile, "sizes its own window")
    const context = await browser.newContext({
      viewport: { width, height: 860 },
      hasTouch,
      isMobile: hasTouch,
    })
    const page = await context.newPage()
    const { strip } = await failAtTheFoot(page)
    const at = await strip.evaluate((el) => {
      const middle = (one: Element) => {
        const { top, height } = one.getBoundingClientRect()
        return top + height / 2
      }
      const text = el.querySelector("p")!
      return {
        text: middle(text),
        retry: middle(el.querySelector("button")!),
        icon: middle(el.querySelector("svg")!),
        line: text.getBoundingClientRect().top + 10,
        lines: Math.round(text.getBoundingClientRect().height / 20),
      }
    })
    expect(at.lines > 1).toBe(width === 390)
    expect(Math.abs(at.text - at.retry)).toBeLessThanOrEqual(0.5)
    expect(Math.abs(at.icon - at.line)).toBeLessThanOrEqual(0.5)
    await context.close()
  })

test("Next pressed by key at the foot is not under the message it brings", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "a keyboard")
  await page.goto("/demo/items", { waitUntil: "networkidle" })
  const main = page.locator("#main")
  await main.evaluate((el) => el.scrollTo({ top: el.scrollHeight }))
  await page.route(TURN, (route) => route.fulfill({ status: 503, json: {} }))
  const next = main
    .getByRole("button", { name: /^Next/ })
    .filter({ visible: true })
  await page.keyboard.press("Tab")
  await next.focus()
  await page.keyboard.press("Enter")
  await expect(message(page)).toHaveCount(1)
  await expect(next).toBeFocused()
  await expect
    .poll(async () => {
      const [button, strip] = [
        await next.boundingBox(),
        await message(page).boundingBox(),
      ]
      return button!.y + button!.height < strip!.y
    })
    .toBe(true)
})

for (const path of ["/demo/items", "/demo/executions"])
  test(`in Select Mode, Next pressed by key at the foot is not under the message it brings: ${path}`, async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "a keyboard")
    await page.goto(path, { waitUntil: "networkidle" })
    const main = page.locator("#main")
    await main.locator("tbody tr").first().click({ button: "right" })
    await expect(page.locator("#shell-foot [data-slot=bulk-bar]")).toBeVisible()
    await page.route("**/api/**", (route) =>
      route.request().method() === "GET"
        ? route.fulfill({ status: 503, json: {} })
        : route.abort()
    )
    const next = main
      .getByRole("button", { name: /^Next/ })
      .filter({ visible: true })
    await page.keyboard.press("Tab")
    await next.focus()
    await page.keyboard.press("Enter")
    const strip = page.locator("[data-slot=error-float]")
    await expect(strip).toHaveCount(1)
    await page.waitForTimeout(800)
    await expect(next).toBeFocused()
    const button = (await next.boundingBox())!
    const box = (await strip.boundingBox())!
    // The part of the focused button that lies under the message.
    expect(Math.round(Math.max(0, button.y + button.height - box.y))).toBe(0)
  })
