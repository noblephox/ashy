import { expect, test, type Page } from "@playwright/test"

/**
 * A page turn fails at the foot of a list: the message is where the reader is,
 * nothing scrolls, and when Retry works the strip goes the same way.
 */
const TURN = "**/api/items?*"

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
  await expect(main.getByRole("alert")).toHaveCount(1)
  return { main, pager, strip: main.getByRole("alert") }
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
  const box = (await strip.getByRole("button", { name: "Retry" }).boundingBox())!
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  await expect(strip).toHaveCount(0)
  await page.waitForTimeout(300)
  expect(await topOf(page, row)).toBe(before)
})

test("the keyboard reaches Retry without a scroll, and no row hides under the strip", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "a keyboard")
  const { main, strip } = await failAtTheFoot(page)
  const y = () => main.evaluate((el) => Math.round(el.scrollTop))
  const before = await y()
  await strip.getByRole("button", { name: "Retry" }).focus()
  expect(await y()).toBe(before)
  // Up through the rows from the pager.
  await main
    .getByRole("button", { name: /^Next/ })
    .filter({ visible: true })
    .focus()
  const foot = (await strip.boundingBox())!
  for (let press = 0; press < 22; press++) {
    await page.keyboard.press("Shift+Tab")
    const top = await page.evaluate(() => {
      const el = document.activeElement!
      return el.closest("tbody")
        ? el.closest("tr")!.getBoundingClientRect().top
        : null
    })
    if (top !== null) expect(top).toBeGreaterThan(foot.y + foot.height - 2)
  }
})

test("a search that fails right under the top bar keeps its box in view, and so when the strip goes", async ({
  page,
}) => {
  await page.goto("/demo/items", { waitUntil: "networkidle" })
  await page.waitForTimeout(500)
  const main = page.locator("#main")
  const box = main.getByPlaceholder(/^Search/).filter({ visible: true })
  await main.evaluate((el) => {
    const field = [...el.querySelectorAll("input")].find(
      (input) =>
        input.placeholder.startsWith("Search") && input.getClientRects().length
    )!
    const edge = el.getBoundingClientRect().top
    el.scrollTop += field.getBoundingClientRect().top - edge - 24
    field.focus({ preventScroll: true })
  })
  await page.route(TURN, (route) => route.fulfill({ status: 503, json: {} }))
  // Every painted place of the box once the strip is there.
  await page.evaluate(() => {
    const field = document.activeElement!
    const seen = ((window as unknown as { seen: number[] }).seen = [])
    const { port1, port2 } = new MessageChannel()
    const next = () => requestAnimationFrame(() => port2.postMessage(0))
    port1.onmessage = () => {
      if (document.querySelector("#main [role=alert]"))
        (seen as number[]).push(Math.round(field.getBoundingClientRect().top))
      next()
    }
    next()
  })
  await page.keyboard.type("audit")
  const strip = main.getByRole("alert")
  await expect(strip).toBeInViewport({ ratio: 1 })
  await page.waitForTimeout(500)
  const places = await page.evaluate(() => [
    ...new Set((window as unknown as { seen: number[] }).seen),
  ])
  expect(places).toHaveLength(1)
  const over = (await strip.boundingBox())!
  expect(places[0]).toBeGreaterThanOrEqual(over.y + over.height)
  await expect(box).toBeFocused()
  // Typing on brings the answer: the strip goes, the box is still in view.
  await page.unroute(TURN)
  await page.keyboard.type("-")
  await expect(strip).toHaveCount(0)
  await expect(box).toBeInViewport({ ratio: 1 })
  await expect(box).toBeFocused()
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
