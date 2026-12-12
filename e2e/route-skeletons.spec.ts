import { expect, test, type Page } from "@playwright/test"

import { DEMO_ROUTES } from "./routes"

/**
 * "A skeleton has the shape of its page": on a slow network every demo
 * route's own loading.tsx stands in for it (never another section's), and
 * its top-level blocks (title, figures, cards, table, pager) are where the
 * page puts them, within 8px, so nothing jumps when the data arrives.
 */

type Block = { y: number; h: number }
type Shape = { variant: string | null; total: number; blocks: Block[] }

const TOLERANCE = 8

async function shapeOf(page: Page, selector: string): Promise<Shape | null> {
  return page.evaluate((selector) => {
    const root = document.querySelector<HTMLElement>(selector)
    if (!root) return null
    const blocks = [...root.children]
      .map((child) => child.getBoundingClientRect())
      .filter((rect) => rect.height > 0)
      .map((rect) => ({ y: Math.round(rect.y), h: Math.round(rect.height) }))
    return {
      variant: root.getAttribute("data-variant"),
      total: Math.round(root.getBoundingClientRect().height),
      blocks,
    }
  }, selector)
}

for (const route of DEMO_ROUTES) {
  test(`${route}: the skeleton has the page's shape`, async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== "chromium", "network throttling needs CDP")
    // Card heights are measured at the desktop project's width.
    test.skip(test.info().project.name !== "desktop", "desktop widths only")
    test.slow()
    const start =
      route === "/demo/settings" ? "/demo/activity" : "/demo/settings"
    await page.goto(start, { waitUntil: "networkidle" })
    const cdp = await page.context().newCDPSession(page)
    await cdp.send("Network.enable")
    await cdp.send("Network.emulateNetworkConditions", {
      offline: false,
      latency: 300,
      downloadThroughput: 60_000,
      uploadThroughput: 60_000,
    })
    await page.evaluate((url) => {
      const w = window as unknown as {
        next: { router: { push: (u: string) => void } }
        __sawOverview?: boolean
      }
      // Watch every frame for the Overview's skeleton (its KPI labels).
      const watch = () => {
        const shown = document.querySelector('[data-slot="page-skeleton"]')
        if (shown?.textContent?.includes("Total items")) w.__sawOverview = true
        if (
          document.querySelector('[data-slot="page-skeleton"]') ||
          !w.__sawOverview
        )
          requestAnimationFrame(watch)
      }
      requestAnimationFrame(watch)
      w.next.router.push(url)
    }, route)

    // The route's own skeleton, not the group's neutral title-only one. When
    // the whole response lands at once React renders the page with no
    // fallback (only the neutral one showed): nothing to compare then.
    const own = '[data-slot="page-skeleton"]:not([data-variant="title"])'
    const first = await page
      .waitForFunction(
        ({ own, route }) =>
          document.querySelector(own)
            ? "skeleton"
            : location.pathname === route &&
                !document.querySelector('[data-slot="page-skeleton"]')
              ? "page"
              : false,
        { own, route },
        { timeout: 90_000, polling: "raf" }
      )
      .then((handle) => handle.jsonValue())
    const skeleton = first === "skeleton" ? await shapeOf(page, own) : null

    await cdp.send("Network.emulateNetworkConditions", {
      offline: false,
      latency: 0,
      downloadThroughput: -1,
      uploadThroughput: -1,
    })
    await page.waitForFunction(
      () =>
        !document.querySelector(
          '[data-slot="page-skeleton"], [data-slot="page-ghost"] > *'
        ),
      null,
      { timeout: 60_000 }
    )
    await page.waitForTimeout(600)
    const final = await shapeOf(page, '[data-slot="page-body"] > *')

    expect(final).not.toBeNull()
    const f = final!
    // The Overview's KPI cards stand in only for the Overview.
    if (route !== "/demo") {
      expect(
        await page.evaluate(
          () => (window as { __sawOverview?: boolean }).__sawOverview ?? false
        ),
        "no other section's skeleton"
      ).toBe(false)
    }
    if (!skeleton) return
    const s = skeleton
    expect(
      s.blocks.length,
      `blocks: skeleton ${JSON.stringify(s.blocks)} vs page ${JSON.stringify(f.blocks)}`
    ).toBe(f.blocks.length)
    s.blocks.forEach((block, index) => {
      const want = f.blocks[index]!
      expect
        .soft(
          Math.abs(block.y - want.y),
          `block ${index} top: skeleton ${block.y}, page ${want.y}`
        )
        .toBeLessThanOrEqual(TOLERANCE)
      expect
        .soft(
          Math.abs(block.h - want.h),
          `block ${index} height: skeleton ${block.h}, page ${want.h}`
        )
        .toBeLessThanOrEqual(TOLERANCE)
    })
  })
}
