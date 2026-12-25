import { expect, test, type Page } from "@playwright/test"

import { DEMO_ROUTES } from "./routes"

/**
 * One wait, one set of placeholders: between the click and the page there is
 * one skeleton, which appears once, does not start again and turns into the
 * page once. Two owners of the wait (a `loading.tsx` on the group, a
 * `<Suspense>` in the page, a part with a placeholder of its own) show two.
 */

type Frame = {
  /** Shape of the placeholders in view, "" for none. */
  shape: string
  /** How plainly they show, and how plainly the page does. */
  skeleton: number
  page: number
}

/** Writes down every frame of what stands in the page's column. */
async function watch(page: Page) {
  await page.evaluate(() => {
    const frames: Frame[] = []
    Object.assign(window, { __frames: frames })
    const old = document.querySelector("[data-slot=page-body]")!.children[0]
    const shown = (el: Element) => {
      let opacity = 1
      for (let at: Element | null = el; at; at = at.parentElement) {
        const style = getComputedStyle(at)
        if (style.display === "none" || style.visibility === "hidden") return 0
        opacity *= Number(style.opacity)
      }
      return opacity
    }
    const frame = () => {
      requestAnimationFrame(frame)
      const body = document.querySelector("[data-slot=page-body]")
      if (!body || body.contains(old!)) return
      const bars = [
        ...document.querySelectorAll("#main [data-slot=skeleton]"),
      ].filter((bar) => {
        const box = bar.getBoundingClientRect()
        return (
          box.height > 0 &&
          box.top < innerHeight &&
          shown(bar.parentElement!) > 0.05
        )
      })
      const parts = [...body.children].filter(
        (el) =>
          !el.matches("[data-slot=page-skeleton], script, template, style") &&
          el.getClientRects().length > 0
      )
      frames.push({
        shape: bars
          .map((bar) => {
            const box = bar.getBoundingClientRect()
            return [box.x, box.y, box.width, box.height].map(Math.round).join()
          })
          .join(";"),
        skeleton: Math.max(0, ...bars.map((bar) => shown(bar.parentElement!))),
        page: Math.max(0, ...parts.map(shown)),
      })
    }
    requestAnimationFrame(frame)
  })
}

for (const route of DEMO_ROUTES) {
  test(`${route}: one skeleton, once`, async ({ page }) => {
    test.skip(test.info().project.name !== "desktop", "one width is enough")
    const start =
      route === "/demo/settings" ? "/demo/activity" : "/demo/settings"
    await page.goto(start, { waitUntil: "networkidle" })
    // The page's code comes late, so whatever waits for it shows that it does.
    await page.route(/\.js(\?|$)/, async (request) => {
      await new Promise((resolve) => setTimeout(resolve, 500))
      await request.continue().catch(() => {})
    })
    await watch(page)
    await page.evaluate((url) => {
      const { next } = window as unknown as {
        next: { router: { push: (url: string) => void } }
      }
      next.router.push(url)
    }, route)
    await page.waitForURL(`**${route}`)
    await page.waitForLoadState("networkidle")
    // The page has faded in, and stays: nothing comes after it.
    await page.waitForFunction(
      () =>
        (window as unknown as { __frames: Frame[] }).__frames.at(-1)?.page === 1
    )
    await page.waitForTimeout(600)
    const frames = await page.evaluate(
      () => (window as unknown as { __frames: Frame[] }).__frames
    )

    expect(frames.at(-1)!.page, "the page is there").toBe(1)
    expect(frames.at(-1)!.shape, "and no placeholder").toBe("")
    const shapes = frames
      .map((frame) => frame.shape)
      .filter((shape, i, all) => shape && shape !== all[i - 1])
    expect(shapes.length, `sets: ${shapes.join(" | ")}`).toBeLessThanOrEqual(1)
    // From the first bar on something always stands there, and the bars only
    // go once the page comes.
    const from = frames.findIndex((frame) => frame.shape)
    if (from < 0) return
    let most = 0
    for (const { skeleton, page: there } of frames.slice(from)) {
      expect(Math.max(skeleton, there), "a blank frame").toBeGreaterThan(0)
      if (there < 0.02) expect(skeleton).toBeGreaterThan(most - 0.05)
      most = Math.max(most, skeleton)
    }
  })

  test(`${route}: the server sends one skeleton`, async ({ request }) => {
    test.skip(test.info().project.name !== "desktop", "one width is enough")
    const html = await (await request.get(route)).text()
    const sent = html.match(/<div[^>]*data-slot="page-skeleton"[^>]*>/g) ?? []
    expect(sent.length).toBeLessThanOrEqual(1)
    // It waits as one that came with the page (app/kit.css).
    for (const skeleton of sent) expect(skeleton).toContain("data-served")
  })
}
