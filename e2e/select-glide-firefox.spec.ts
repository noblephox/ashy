import { existsSync } from "node:fs"

import { chromium, expect, firefox, test } from "@playwright/test"

/*
 * Going in and out of Select Mode the rows glide: no single painted frame
 * takes them more than two thirds of the way. In Firefox the clock of the
 * glide runs from the frame before, so the time the page needed to get there is
 * taken from its 200ms.
 */
for (const engine of [chromium, firefox])
  test(`the rows glide into Select Mode and back, no leap: ${engine.name()}`, async ({
    baseURL,
    isMobile,
  }) => {
    test.skip(isMobile, "opens its own browser")
    test.skip(!existsSync(engine.executablePath()), "not installed here")
    const browser = await engine.launch()
    try {
      const page = await browser.newPage({
        baseURL,
        viewport: { width: 1440, height: 900 },
      })
      await page.goto("/demo/items", { waitUntil: "networkidle" })
      await page.waitForTimeout(500)
      const leaps: number[] = []
      for (const way of ["in", "out", "in", "out", "in", "out"]) {
        await page.evaluate(() => {
          const row = [...document.querySelectorAll("#main tbody tr")].filter(
            (el) => el.getClientRects().length
          )[3]
          const words = document.createTreeWalker(
            row.querySelector("[data-slot=name-line]")!,
            NodeFilter.SHOW_TEXT
          )
          const name = document.createRange()
          name.selectNodeContents(words.nextNode()!)
          const xs = [name.getBoundingClientRect().left]
          const frame = () => {
            // After the page's own layout work, before the paint.
            const seen = new ResizeObserver(() => {
              seen.disconnect()
              xs.push(name.getBoundingClientRect().left)
            })
            seen.observe(document.body)
            requestAnimationFrame(frame)
          }
          requestAnimationFrame(frame)
          Object.assign(window, { xs })
        })
        if (way === "in")
          await page.locator("#main tbody tr").nth(3).click({ button: "right" })
        else await page.keyboard.press("Escape")
        await page.waitForTimeout(900)
        const xs = await page.evaluate(
          () => (window as unknown as { xs: number[] }).xs
        )
        const whole = Math.abs(xs.at(-1)! - xs[0])
        expect(whole, `${way} after ${leaps}: ${xs}`).toBeGreaterThan(20)
        const steps = xs.slice(1).map((x, i) => Math.abs(x - xs[i]))
        leaps.push(Math.round((Math.max(...steps) / whole) * 100))
      }
      expect(
        leaps.filter((percent) => percent > 67),
        `the largest step of each way, in percent: ${leaps}`
      ).toEqual([])
    } finally {
      await browser.close()
    }
  })
