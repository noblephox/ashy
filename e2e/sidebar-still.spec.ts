import { chromium, expect, firefox, test, webkit } from "@playwright/test"

/*
 * While the sidebar folds and unfolds, the brand and the account picture keep
 * their height on the screen in every frame. The nav's groups close up as their
 * headings go, so an icon travels up or down, one way only. Nothing changes its
 * size, and what has to travel sideways goes one way, too.
 */
test.skip(({ isMobile }) => isMobile, "the sidebar is a sheet on a phone")

for (const engine of [chromium, webkit, firefox])
  test(`the sidebar folds without a jump, its brand and account picture stay put: ${engine.name()}`, async ({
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
            ].sort((a, b) => +a.matches("svg") - +b.matches("svg"))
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
          // Recorded until the account picture is on the other side, every
          // heading above the last icon has given up its line (or taken it
          // back), and all of it rests.
          await expect
            .poll(async () => {
              const seenFrames = await seen()
              const from = seenFrames[0]
              const now = seenFrames.at(-1)!
              const rest = JSON.stringify(now)
              return (
                Math.abs(now[0][0] - from[0][0]) === 8 &&
                Math.abs(now.at(-1)![1] - from.at(-1)![1]) > 64 &&
                seenFrames
                  .slice(-10)
                  .every((frame) => JSON.stringify(frame) === rest)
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
              (i < 2 ? [1, 2, 3] : [2, 3]).every(
                (side) => Math.abs(box[side] - from[side]) < 0.1
              )
            )
            const straight = [0, 1].every((axis) => {
              const way = Math.sign(last[i][axis] - from[axis])
              return path.every(
                (box, at) =>
                  at === 0 || (box[axis] - path[at - 1][axis]) * way > -0.1
              )
            })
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
