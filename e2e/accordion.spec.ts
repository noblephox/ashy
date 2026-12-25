import { chromium, expect, firefox, test, webkit } from "@playwright/test"

/*
 * The fired checks of an execution: one is always open, all of a header lights
 * up, and switching takes the card straight to its new height. It must never
 * be shorter or taller on the way than at both ends.
 */
test.skip(({ isMobile }) => isMobile, "the engines are launched here")

for (const engine of [chromium, webkit, firefox])
  test(`the fired checks switch without a jump, one always open: ${engine.name()}`, async ({
    baseURL,
  }) => {
    const browser = await engine.launch()
    try {
      const page = await browser.newPage({
        baseURL,
        viewport: { width: 1440, height: 900 },
      })
      await page.goto("/demo/executions/EU-WEST/run-0239", {
        waitUntil: "networkidle",
      })
      const headers = page.locator("[data-slot=accordion-trigger]")
      await expect(headers).toHaveCount(2)
      const heights = async (act: () => Promise<void>) => {
        await page.evaluate(() => {
          const list = document.querySelector("[data-slot=accordion]")!
          const seen: number[] = []
          const read = () => {
            seen.push(list.getBoundingClientRect().height)
            requestAnimationFrame(read)
          }
          read()
          Object.assign(window, { seen })
        })
        await act()
        const seen = () =>
          page.evaluate(() => (window as unknown as { seen: number[] }).seen)
        // Longer than the glide of 200ms.
        await page.waitForTimeout(500)
        return seen()
      }
      // Another, the open one (the last: on to the first), the first, back.
      for (const [press, opens] of [
        [1, 1],
        [1, 0],
        [0, 1],
        [0, 0],
      ]) {
        const seen = await heights(() => headers.nth(press).click())
        await expect(headers.nth(opens)).toHaveAttribute(
          "aria-expanded",
          "true"
        )
        await expect(headers.nth(1 - opens)).toHaveAttribute(
          "aria-expanded",
          "false"
        )
        const ends = [seen[0], seen.at(-1)!]
        expect(Math.min(...seen)).toBeGreaterThan(Math.min(...ends) - 0.6)
        expect(Math.max(...seen)).toBeLessThan(Math.max(...ends) + 0.6)
      }

      const fill = () =>
        headers.nth(1).evaluate((el) => getComputedStyle(el).backgroundColor)
      await page.mouse.move(0, 0)
      const rest = await fill()
      await headers.nth(1).hover()
      await expect.poll(fill).not.toBe(rest)
    } finally {
      await browser.close()
    }
  })
