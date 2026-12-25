import { chromium, expect, firefox, test, webkit } from "@playwright/test"

/*
 * While the sidebar folds and unfolds, the brand, every nav icon and the
 * account picture keep their height on the screen and their size in every
 * frame, and what has to travel sideways goes one way.
 */
test.skip(({ isMobile }) => isMobile, "the sidebar is a sheet on a phone")

for (const engine of [chromium, webkit, firefox])
  test(`nothing in the sidebar moves up or down while it folds: ${engine.name()}`, async ({
    baseURL,
  }) => {
    const browser = await engine.launch()
    try {
      for (const width of [1440, 820]) {
        const page = await browser.newPage({
          baseURL,
          viewport: { width, height: 900 },
        })
        await page.goto("/demo/items", { waitUntil: "networkidle" })
        await expect(
          page.locator("[data-slot=sidebar-footer] button")
        ).toBeVisible()
        for (const by of ["button", "key", "button", "key"]) {
          await page.evaluate(() => {
            const parts = [
              ...document.querySelectorAll(
                "[data-slot=sidebar-footer] [data-slot=avatar], [data-slot=sidebar-header] .size-8, [data-slot=sidebar-menu-button] > svg:first-child"
              ),
            ]
            const frames: number[][][] = []
            const read = () => {
              frames.push(
                parts.map((part) => {
                  const box = part.getBoundingClientRect()
                  return [box.x, box.y, box.width, box.height]
                })
              )
              requestAnimationFrame(read)
            }
            read()
            Object.assign(window, { frames })
          })
          const seen = () =>
            page.evaluate(
              () => (window as unknown as { frames: number[][][] }).frames
            )
          if (by === "button")
            await page.locator("[data-slot=sidebar-trigger]").click()
          else await page.keyboard.press("Control+b")
          // Recorded until the account picture has come to the other side and stays.
          await expect
            .poll(async () => {
              const xs = (await seen()).map((frame) => frame[0][0])
              return (
                Math.abs(xs.at(-1)! - xs[0]) === 8 &&
                xs.slice(-10).every((x) => x === xs.at(-1))
              )
            })
            .toBe(true)
          const frames = await seen()
          const first = frames[0]
          const last = frames.at(-1)!
          expect(first.length).toBeGreaterThan(8)
          const moved = first.flatMap((from, i) => {
            const path = frames.map((frame) => frame[i])
            const still = path.every((box) =>
              [1, 2, 3].every((side) => Math.abs(box[side] - from[side]) < 0.1)
            )
            const way = Math.sign(last[i][0] - from[0])
            const straight = path.every(
              ([x], at) => at === 0 || (x - path[at - 1][0]) * way > -0.1
            )
            return still && straight ? [] : [`part ${i} at ${width} by ${by}`]
          })
          expect(moved).toEqual([])
        }
        await page.close()
      }
    } finally {
      await browser.close()
    }
  })
