import { expect, test, type Page } from "@playwright/test"

/** Nothing jumps (docs/DESIGN_GUIDELINES.md, "Motion Budget"). */

test("a phone row slides from where it rests and back to it", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/demo/items", { waitUntil: "networkidle" })
  const seen = await page.evaluate(async () => {
    const frame = () => new Promise(requestAnimationFrame)
    const rest = (ms: number) => new Promise((done) => setTimeout(done, ms))
    const row = () =>
      [...document.querySelectorAll<HTMLElement>("#main li")].find(
        (li) => li.offsetHeight > 40
      )!
    const x = () => {
      const texts = document.createTreeWalker(row(), NodeFilter.SHOW_TEXT)
      for (let n = texts.nextNode(); n; n = texts.nextNode()) {
        if (!n.textContent?.trim()) continue
        if (n.parentElement!.closest(".sr-only,[data-select-box]")) continue
        const range = document.createRange()
        range.selectNodeContents(n)
        return Math.round(range.getBoundingClientRect().x)
      }
    }
    // Presses the button and holds the slide at one moment.
    const press = async (label: string, at: number) => {
      ;[...document.querySelectorAll<HTMLElement>("#main button")]
        .find(
          (b) => b.getClientRects().length && b.textContent!.trim() === label
        )!
        .click()
      for (let i = 0; i < 300; i++) {
        await frame()
        const slide = row()
          .querySelector("[data-select-box]")
          ?.getAnimations()[0]
        if (!slide) continue
        slide.pause()
        slide.currentTime = at
        return slide
      }
      throw new Error(`${label}: nothing slides`)
    }
    const from = x()!
    const slideIn = await press("Select", 0)
    const start = x()! - from
    slideIn.finish()
    await rest(400)
    const slideOut = await press("Done", 149.99)
    const end = x()! - from
    slideOut.finish()
    await rest(400)
    return { start, end, after: x()! - from }
  })
  expect(seen).toEqual({ start: 0, end: 0, after: 0 })
})

test("nothing takes over the page while a toast is open", async ({ page }) => {
  // Nothing is deleted: the write is answered here.
  await page.route("**/*", (route) =>
    ["GET", "HEAD"].includes(route.request().method())
      ? route.fallback()
      : route.fulfill({ status: 200, json: {} })
  )
  // The browser's view transition draws pictures of the page over the page:
  // an open toast is blank in them (React starts one for any <ViewTransition>).
  await page.addInitScript(() => {
    const start = document.startViewTransition?.bind(document)
    const w = window as unknown as { transitions: number }
    w.transitions = 0
    if (start)
      document.startViewTransition = (update) => {
        w.transitions++
        return start(update)
      }
  })
  await page.goto("/demo/items/item-001", { waitUntil: "networkidle" })
  await page
    .locator("#main")
    .getByRole("button", { name: /^Delete/ })
    .click()
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: /^Delete/ })
    .click()
  await expect(page.locator("[data-slot=toast]")).toBeVisible()
  await page.waitForURL(/\/demo\/items(\?|$)/)
  await expect(page.locator("tbody tr").first()).toBeVisible()
  expect(
    await page.evaluate(
      () => (window as unknown as { transitions: number }).transitions
    )
  ).toBe(0)
})

test("the top bar and a slider stand where they stay, before any script loads", async ({
  page,
  browser,
  baseURL,
}) => {
  const places = (on: Page) =>
    on.evaluate(() => {
      const box = (selector: string) => {
        const el = document.querySelector<HTMLElement>(selector)!
        const { x, width } = el.getBoundingClientRect()
        return [
          Math.round(x),
          Math.round(width),
          getComputedStyle(el).visibility,
        ]
      }
      return {
        search: box("[data-slot=shell-actions] button"),
        filled: box("[data-slot=slider-range]"),
        thumb: box("[data-slot=slider-thumb]"),
      }
    })
  await page.goto("/demo/settings", { waitUntil: "networkidle" })
  const context = await browser.newContext({
    baseURL,
    viewport: page.viewportSize(),
  })
  const early = await context.newPage()
  await early.route(/\.js(\?|$)/, (route) => route.abort())
  await early.goto("/demo/settings", { waitUntil: "load" })
  await expect(early.locator("#main h1")).toBeVisible()
  expect(await places(early)).toEqual(await places(page))
  await context.close()
})

test("the navigation panel and its shade move as one", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/demo/items", { waitUntil: "networkidle" })
  const speeds = await page.evaluate(async () => {
    ;[...document.querySelectorAll<HTMLElement>("[data-slot=sidebar-trigger]")]
      .find((b) => b.getClientRects().length)!
      .click()
    const speed = (slot: string) => {
      const run = document
        .querySelector(`[data-slot=${slot}]`)
        ?.getAnimations()[0]
      return run?.effect
        ? [run.effect.getTiming().duration, run.effect.getTiming().easing]
        : null
    }
    for (let i = 0; i < 200; i++) {
      await new Promise(requestAnimationFrame)
      const both = [speed("sheet-content"), speed("sheet-overlay")]
      if (both.every(Boolean)) return both
    }
  })
  expect(speeds?.[0]).toBeTruthy()
  expect(speeds![0]).toEqual(speeds![1])
})

test("a tab shows its content at once", async ({ page }) => {
  await page.goto("/demo/system", { waitUntil: "networkidle" })
  const faint = await page.evaluate(async () => {
    const tab = document.querySelector<HTMLElement>(
      "[data-slot=tabs-trigger]:not([data-active])"
    )!
    tab.click()
    const seen: string[] = []
    for (let i = 0; i < 12; i++) {
      await new Promise(requestAnimationFrame)
      const panel = document.querySelector("[data-slot=tabs-content]")
      seen.push(panel ? getComputedStyle(panel).opacity : "none")
    }
    return seen.filter((opacity) => opacity !== "1")
  })
  expect(faint).toEqual([])
})
