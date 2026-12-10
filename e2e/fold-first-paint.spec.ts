import { expect, test } from "@playwright/test"

/**
 * A folded chip list is folded in the first paint (docs/KIT_MAP.md, "Lists"):
 * the server sends every chip, and the fold is applied before anything is
 * painted, not when the page's scripts arrive. With the scripts held back,
 * no list changes what it shows between its first painted frame and the
 * settled page.
 */
test.skip(({ isMobile }) => isMobile, "table cells are a desktop layout")

for (const route of ["/demo/executions", "/demo/policies"]) {
  test(`${route}: folded lists do not change after their first paint`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    // Hold the app's scripts back so the server's HTML is on screen for a while.
    await page.route(/\/_next\/static\/.*\.js(\?.*)?$/, async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 600))
      await route.continue()
    })
    await page.addInitScript(() => {
      const seen = new Map<number, string[]>()
      ;(window as unknown as { __folds: typeof seen }).__folds = seen
      const sample = () => {
        document
          .querySelectorAll<HTMLElement>('[data-slot="overflow-list"]')
          .forEach((list, index) => {
            const box = list.getBoundingClientRect()
            if (!box.width) return
            const shown = Array.from(list.children)
              .filter((item) => {
                const rect = item.getBoundingClientRect()
                return (
                  rect.width > 0 &&
                  rect.top < box.bottom - 1 &&
                  rect.left < box.right - 1
                )
              })
              .map((item) => (item.textContent ?? "").trim())
              .join(" · ")
            const history = seen.get(index) ?? []
            if (history[history.length - 1] !== shown) history.push(shown)
            seen.set(index, history)
          })
      }
      // Sample what each frame paints: a ResizeObserver callback runs after
      // every requestAnimationFrame callback of the frame and before its
      // paint, so nudging a probe's size each frame samples at the right time.
      let nudge: HTMLElement | null = null
      const start = performance.now()
      const frame = () => {
        if (!nudge && document.body) {
          nudge = document.createElement("div")
          nudge.style.cssText =
            "position:fixed;top:0;left:0;height:0;width:1px;pointer-events:none"
          document.body.appendChild(nudge)
          new ResizeObserver(sample).observe(nudge)
        }
        if (nudge)
          nudge.style.width = nudge.style.width === "1px" ? "2px" : "1px"
        if (performance.now() - start < 4000) requestAnimationFrame(frame)
      }
      requestAnimationFrame(frame)
    })
    await page.goto(route, { waitUntil: "networkidle" })
    await page.waitForTimeout(1200)

    const histories = await page.evaluate(() =>
      Array.from(
        (
          window as unknown as { __folds: Map<number, string[]> }
        ).__folds.values()
      )
    )
    expect(histories.length).toBeGreaterThan(5)
    const folded = histories.filter((history) =>
      /more$|\d+ \w+$/.test(history[history.length - 1])
    )
    expect(folded.length, "lists that end up folded").toBeGreaterThan(0)
    const blinked = histories.filter((history) => history.length > 1)
    expect(
      blinked.map((history) => history.join("  ->  ")),
      "lists that changed after their first paint"
    ).toEqual([])
  })
}
