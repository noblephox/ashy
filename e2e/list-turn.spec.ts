import { expect, test, type Page } from "@playwright/test"

import { waitForHydration } from "./audit"

/**
 * A phone turned sideways, or a window dragged over 640px: a list changes
 * between phone rows and a table, and the row at the top of the page stays
 * there (lib/list-turn.ts). Watched in every painted frame. Also in WebKit.
 */
test.skip(({ isMobile }) => isMobile, "sets its own sizes")

const TALL = { width: 390, height: 844 }
const WIDE = { width: 844, height: 390 }

type Seen = { row: number; top: number | null; y: number; foot: boolean }
type Watched = Window & { seen: () => Seen; rowsPainted: number[] }

/** In the page: the first row in view (its number), its place, and the page's. */
function watch() {
  const page = window as unknown as Watched
  page.rowsPainted = []
  page.seen = () => {
    const main = document.getElementById("main")!
    const edge = main.getBoundingClientRect().top
    const rows = Array.from(
      main.querySelectorAll(
        '[data-slot="list-table"] :is(tbody, ul[data-table-home]) > *'
      )
    ).filter((row) => row.getClientRects().length > 0)
    const row = rows.findIndex(
      (el) => el.getBoundingClientRect().bottom > edge + 1.5
    )
    return {
      row,
      top: rows[row] ? rows[row].getBoundingClientRect().top - edge : null,
      y: main.scrollTop,
      foot: main.scrollTop >= main.scrollHeight - main.clientHeight - 1,
    }
  }
  // A message sent from a frame is read once that frame is painted; when the
  // page has another size by then, it is not that frame any more.
  const { port1, port2 } = new MessageChannel()
  const next = () => requestAnimationFrame(() => port2.postMessage(innerWidth))
  port1.onmessage = ({ data }) => {
    if (data === innerWidth) page.rowsPainted.push(page.seen().row)
    next()
  }
  next()
}

const seen = (page: Page) =>
  page.evaluate(() => (window as unknown as Watched).seen())

/** Turns the page and gives the first rows of all frames painted meanwhile. */
async function turn(page: Page, size: typeof TALL) {
  const painted = () =>
    page.evaluate(() => (window as unknown as Watched).rowsPainted.length)
  await page.evaluate(() => {
    ;(window as unknown as Watched).rowsPainted.length = 0
  })
  await page.setViewportSize(size)
  await page.waitForFunction((width) => innerWidth === width, size.width)
  await page.waitForTimeout(400)
  const until = (await painted()) + 5
  await expect.poll(painted).toBeGreaterThan(until)
  return page.evaluate(() => [
    ...new Set((window as unknown as Watched).rowsPainted),
  ])
}

async function open(page: Page, size: typeof TALL) {
  await page.setViewportSize(size)
  await page.goto("/demo/items", { waitUntil: "networkidle" })
  await waitForHydration(page.locator("#main"))
  await page.evaluate(watch)
}

const scrollTo = async (page: Page, top: number) => {
  await page.locator("#main").evaluate((el, y) => el.scrollTo(0, y), top)
  await page.waitForTimeout(200)
}

test("a turned phone: the first row in view stays the first row in view", async ({
  page,
}) => {
  await open(page, TALL)
  await scrollTo(page, 500)
  // Cut in its middle, so its number is no matter of a pixel.
  const cut = await seen(page)
  await scrollTo(page, cut.y + cut.top! + 30)
  const before = await seen(page)
  expect(before.row).toBe(cut.row)
  expect(before.foot).toBe(false)
  expect(await turn(page, WIDE)).toEqual([before.row])
  expect(await turn(page, TALL)).toEqual([before.row])
  const after = await seen(page)
  expect(Math.abs(after.top! - before.top!)).toBeLessThanOrEqual(2)

  // Too short for that row the other way: turned back, it is there again.
  await turn(page, WIDE)
  await scrollTo(page, 700)
  const low = await seen(page)
  expect(low.foot).toBe(false)
  await turn(page, TALL)
  expect((await seen(page)).foot).toBe(true)
  await turn(page, WIDE)
  expect((await seen(page)).row).toBe(low.row)
})

test("a turned phone: the first row in view, the top and the foot, stay", async ({
  page,
}) => {
  await open(page, TALL)
  await turn(page, WIDE)
  expect((await seen(page)).y).toBe(0)
  await turn(page, TALL)
  expect((await seen(page)).y).toBe(0)
  await scrollTo(page, 99_999)
  await turn(page, WIDE)
  expect((await seen(page)).foot).toBe(true)
  await turn(page, TALL)
  expect((await seen(page)).foot).toBe(true)
})

// The place is looked up once a scroll has rested: before that, what is in view
// at the new size counts.
test("a turned phone: also in the middle of a scroll, never back at the top", async ({
  page,
}) => {
  await open(page, TALL)
  await scrollTo(page, 60)
  await page.locator("#main").evaluate(
    (el) =>
      new Promise<void>((there) => {
        const step = () => {
          el.scrollTo(0, Math.min(480, el.scrollTop + 60))
          if (el.scrollTop < 480) requestAnimationFrame(step)
          else there()
        }
        step()
      })
  )
  const before = await seen(page)
  await turn(page, WIDE)
  const after = await seen(page)
  expect(Math.abs(after.row - before.row)).toBeLessThanOrEqual(3)
  expect(after.y).toBeGreaterThan(100)
})
