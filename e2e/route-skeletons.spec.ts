import { expect, test, type Page } from "@playwright/test"

import { waitForHydration } from "./audit"
import { DEMO_ROUTES } from "./routes"

/**
 * "A skeleton has the shape of its page": on a slow network every demo
 * route's own loading.tsx stands in for it (never another section's), and
 * its top-level blocks (title, figures, cards, table, pager) are where the
 * page puts them, within 8px, so nothing jumps when the data arrives.
 */

// Letters as wide as on a Mac, as the loading rows were measured: Linux hints
// them, up to 1px wider each.
test.use({
  launchOptions: { args: ["--disable-lcd-text", "--font-render-hinting=none"] },
})

type Block = { y: number; h: number }
type Shape = { variant: string | null; total: number; blocks: Block[] }

const TOLERANCE = 8

/**
 * Where the sample of `routes.ts` is the rarer kind of its page. The loading
 * page is drawn as most are: on a phone the name and badges of 49 of 54 runs
 * with a fired check take two lines (run-0240 is short), and most policies have
 * a name of one line.
 */
const USUAL: Partial<Record<(typeof DEMO_ROUTES)[number], string>> = {
  "/demo/executions/US-EAST/run-0240": "/demo/executions/US-EAST/run-0210",
  "/demo/policies/pol-eu-payments": "/demo/policies/pol-eu-core",
}
const SAMPLES = DEMO_ROUTES.map((route) => USUAL[route] ?? route)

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

/** The page's data waits, once its skeleton shows, until `__release()`. */
async function holdData(page: Page, path: string, own: string) {
  await page.evaluate(
    ({ path, own }) => {
      const w = window as unknown as { __release?: () => void }
      const released = new Promise<void>((resolve) => (w.__release = resolve))
      const real = window.fetch
      window.fetch = async (...args) => {
        const res = await real(...args)
        if (new URL(res.url, location.href).pathname !== path || !res.body)
          return res
        const lines = (await res.text()).split(/(?<=\n)/)
        const encoder = new TextEncoder()
        const body = new ReadableStream({
          async start(stream) {
            for (const line of lines) {
              stream.enqueue(encoder.encode(line))
              // Time to draw what came: on a busy machine a fixed pause lets
              // the whole page through before its loading page is there.
              for (let i = 0; i < 20 && !document.querySelector(own); i++)
                await new Promise((resolve) => setTimeout(resolve, 25))
              if (document.querySelector(own)) await released
            }
            stream.close()
          },
        })
        const out = new Response(body, {
          status: res.status,
          headers: res.headers,
        })
        Object.defineProperty(out, "url", { value: res.url })
        return out
      }
    },
    { path, own }
  )
}

for (const route of SAMPLES) {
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

    // When the whole response lands at once React renders the page with no
    // fallback: nothing to compare then.
    const own = '[data-slot="page-skeleton"]'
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
    const final = await shapeOf(page, '[data-slot="page-body"]')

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

/**
 * The tops of a page's parts (its header, bars, cards, tables, headings), of
 * the page itself or of the loading page the server sends before it, put in the
 * page's place.
 */
const topsOf = (page: Page, which: "page" | "loading") =>
  page.evaluate(async (which) => {
    const parts =
      ".surface, .surface-divided, [data-slot=card], [data-slot=filter-bar], [data-slot=skeleton-filters], [data-slot=section] h2, [data-slot=form-skeleton-card], [data-slot=skeleton-header], [data-slot=skeleton].rounded-xl, [data-slot=page-body] > header"
    const body = document.querySelector<HTMLElement>("[data-slot=page-body]")!
    const tops = () => {
      const start = body.getBoundingClientRect().top
      return [...body.querySelectorAll(parts)]
        .filter((el) => {
          const outer = el.parentElement!.closest(parts)
          return (
            el.getClientRects().length > 0 && !(outer && body.contains(outer))
          )
        })
        .map((el) => Math.round(el.getBoundingClientRect().top - start))
    }
    if (which === "page") return tops()
    const html = await (await fetch(location.href)).text()
    const sent = new DOMParser().parseFromString(html, "text/html")
    const own = [
      ...sent.querySelectorAll(
        '[data-slot="page-body"] > [data-slot="page-skeleton"]'
      ),
    ].at(-1)
    if (!own) return null
    const loading = document.importNode(own, true)
    const blocks = [...body.children] as HTMLElement[]
    blocks.forEach((block) => (block.style.display = "none"))
    body.append(loading)
    await new Promise((resolve) => setTimeout(resolve, 100))
    const out = tops()
    loading.remove()
    blocks.forEach((block) => (block.style.display = ""))
    return out
  }, which)

/** Pages that have a layout of their own between a desktop and a phone: two
 *  columns that fold, cards two by two, a filter row that wraps. */
const TABLET =
  /^\/demo(\/items|\/activity|\/schedules|\/stream)?$|\/(item-001|run-|grp-[^/]*|str-)[^/]*$/

for (const route of SAMPLES) {
  test(`${route}: nothing moves when the page arrives`, async ({ page }) => {
    test.skip(test.info().project.name !== "desktop", "sets its own widths")
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(route, { waitUntil: "networkidle" })
    for (const width of TABLET.test(route) ? [1440, 820, 390] : [1440, 390]) {
      await page.setViewportSize({ width, height: 900 })
      // The table becomes a list, and the filters a button, a moment later.
      await page.waitForTimeout(300)
      const real = await topsOf(page, "page")
      const loading = await topsOf(page, "loading")
      const tops = `${width}px: loading ${loading}, page ${real}`
      expect(loading, "the server sends a loading page").not.toBeNull()
      expect(loading!.length, tops).toBe(real!.length)
      const moved = loading!.map((y, i) => Math.abs(y - real![i]!))
      expect(Math.max(...moved), tops).toBeLessThanOrEqual(2)
    }
  })
}

// How many of its rows take a second line depends on the width. What other tests
// did stands on top of Activity: its rows count from the first one the demo
// starts with, against as many loading rows.
for (const { route, first } of [
  {
    route: "/demo/activity",
    first: "Updated runtime policy on price-normalizer (concurrency 13)",
  },
  { route: "/demo/system", first: "" },
  { route: "/demo/stream", first: "" },
])
  test(`${route}: the loading rows are as high as the real ones, at every width`, async ({
    page,
  }) => {
    test.skip(test.info().project.name !== "desktop", "sets its own widths")
    for (const width of [700, 820, 900, 1024, 1280, 1440, 1680, 1728]) {
      await page.setViewportSize({ width, height: 900 })
      await page.goto(route, { waitUntil: "networkidle" })
      await waitForHydration(page.locator("#main tbody"))
      const { real, loading } = await page.evaluate(async (first) => {
        const sizeOf = (rows: Element[]) => ({
          rows: rows.length,
          width: rows[0]!.getBoundingClientRect().width,
          height: rows.reduce(
            (sum, row) => sum + row.getBoundingClientRect().height,
            0
          ),
        })
        const rows = [...document.querySelectorAll("#main tbody tr")]
        const from = rows.findIndex((row) => row.textContent!.includes(first))
        const real = sizeOf(rows.slice(from))
        const html = await (await fetch(location.href)).text()
        const sent = new DOMParser().parseFromString(html, "text/html")
        const own = [
          ...sent.querySelectorAll(
            '[data-slot="page-body"] > [data-slot="page-skeleton"]'
          ),
        ].at(-1)!
        const copy = document.importNode(own, true)
        document.querySelector("[data-slot=page-body]")!.replaceWith(copy)
        // The head, then the rows, then those of a phone.
        const bars = [
          ...copy.querySelectorAll(
            '[data-slot=skeleton-table] > :not(:first-child, [data-slot="skeleton-phone-row"])'
          ),
        ]
        return { real, loading: sizeOf(bars.slice(0, bars.length - from)) }
      }, first)
      expect(real.rows, `${width}px: rows`).toBeGreaterThan(10)
      expect(loading.rows, `${width}px: rows`).toBe(real.rows)
      expect(loading.width, `${width}px: width`).toBe(real.width)
      expect(
        Math.abs(loading.height - real.height),
        `${width}px: loading ${loading.height}, page ${real.height}`
      ).toBeLessThanOrEqual(TOLERANCE)
    }
  })

/** By touch a day of the calendar is 40px high, with a mouse 32. */
for (const route of ["/demo/reports/groups/grp-eu-payments", "/demo/stream"])
  test(`${route}: nothing moves by touch either`, async ({ browser }) => {
    test.skip(test.info().project.name !== "desktop", "sets its own widths")
    const context = await browser.newContext({ hasTouch: true, isMobile: true })
    const page = await context.newPage()
    for (const width of [390, 820, 1024]) {
      await page.setViewportSize({ width, height: 900 })
      await page.goto(route, { waitUntil: "networkidle" })
      const real = await topsOf(page, "page")
      const loading = await topsOf(page, "loading")
      expect(loading, `${width}px`).not.toBeNull()
      expect(loading!.length).toBe(real!.length)
      const moved = loading!.map((y, i) => Math.abs(y - real![i]!))
      expect(
        Math.max(...moved),
        `${width}px: loading ${loading}, page ${real}`
      ).toBeLessThanOrEqual(2)
    }
    await context.close()
  })

test("/demo on a tablet: each loading chart card is as tall as the real one", async ({
  page,
}) => {
  test.skip(test.info().project.name !== "desktop", "sets its own width")
  await page.setViewportSize({ width: 820, height: 1000 })
  await page.goto("/demo/settings", { waitUntil: "networkidle" })
  const own = '[data-slot="page-skeleton"]'
  await holdData(page, "/demo", own)
  const heights = (root: string) =>
    page
      .locator(`${root} [data-widget="chart-card"]`)
      .evaluateAll((cards) =>
        cards.map((card) => Math.round(card.getBoundingClientRect().height))
      )
  await page.evaluate(() =>
    (
      window as unknown as { next: { router: { push: (u: string) => void } } }
    ).next.router.push("/demo")
  )
  await page.locator(own).waitFor({ state: "attached" })
  const loading = await heights(own)
  await page.evaluate(() =>
    (window as unknown as { __release: () => void }).__release()
  )
  await expect(page.locator('[data-slot="page-skeleton"]')).toHaveCount(0)
  await expect(
    page
      .locator('[data-slot="page-body"] .recharts-cartesian-axis-tick-value')
      .first()
  ).toBeVisible()
  const real = await heights('[data-slot="page-body"]')
  expect(loading.length).toBe(2)
  loading.forEach((height, index) =>
    expect(
      Math.abs(height - real[index]!),
      `card ${index}: ${height} loading, ${real[index]} real`
    ).toBeLessThanOrEqual(TOLERANCE)
  )
})

for (const width of [1440, 390]) {
  test(`the held copy of a loading page stands where the loading page stood (${width}px)`, async ({
    page,
  }) => {
    test.skip(test.info().project.name !== "desktop", "sets its own width")
    await page.setViewportSize({ width, height: 900 })
    await page.goto("/demo/settings", { waitUntil: "networkidle" })
    const own = '[data-slot="page-skeleton"]'
    await holdData(page, "/demo/policies", own)
    await page.evaluate(() =>
      (
        window as unknown as {
          next: { router: { push: (u: string) => void } }
        }
      ).next.router.push("/demo/policies")
    )
    await page.locator(own).waitFor({ state: "attached" })
    // Shown for a moment, or PageFrame holds no copy.
    await page.waitForTimeout(300)
    const { live, copy } = await page.evaluate(async (own) => {
      const tops = (root: Element) =>
        [...root.children].map((child) => child.getBoundingClientRect().top)
      const live = tops(document.querySelector(own)!)
      ;(window as unknown as { __release: () => void }).__release()
      const until = performance.now() + 10_000
      while (performance.now() < until) {
        await new Promise(requestAnimationFrame)
        const held = document.querySelector('[data-slot="page-ghost"] > *')
        if (held) return { live, copy: tops(held) }
      }
      return { live, copy: null }
    }, own)
    expect(live.length).toBeGreaterThan(1)
    expect(copy).toEqual(live)
  })
}

test("form skeleton ghost hides inline form-bar-skeleton and syncs #shell-foot FormBar", async ({
  page,
}) => {
  test.skip(test.info().project.name !== "desktop", "desktop widths only")
  let throttle = false
  await page.route("**/*", async (route) => {
    if (throttle && route.request().headers()["rsc"] === "1") {
      await new Promise((r) => setTimeout(r, 260))
    }
    await route.continue()
  })

  await page.goto("/demo/groups", { waitUntil: "networkidle" })
  throttle = true

  // Read styles inside the same frame where [data-route-phase="holding"] is
  // active so IPC latency cannot cross the short hold window into "exiting".
  const holdSnapshotPromise = page.waitForFunction(
    () => {
      if (!document.querySelector('[data-route-phase="holding"]')) return null
      const inlineBarSkel = document.querySelector(
        '[data-slot="page-ghost"] [data-slot="form-bar-skeleton"]'
      )
      const body = document.querySelector('[data-slot="page-body"]')
      const formBar = document.querySelector(
        '#shell-foot > [data-slot="form-bar"]'
      )
      if (!formBar) return null
      const inner = formBar.firstElementChild
      return {
        inlineDisplay: inlineBarSkel
          ? getComputedStyle(inlineBarSkel).display
          : null,
        inlineHeight: inlineBarSkel
          ? Math.round(inlineBarSkel.getBoundingClientRect().height)
          : 0,
        bodyOpacity: body ? getComputedStyle(body).opacity : null,
        formBarPointerEvents: getComputedStyle(formBar).pointerEvents,
        formBarInnerOpacity: inner ? getComputedStyle(inner).opacity : null,
        shellFootHeight: Math.round(
          document.getElementById("shell-foot")?.getBoundingClientRect()
            .height ?? 0
        ),
      }
    },
    null,
    { timeout: 10_000, polling: "raf" }
  )
  await page.locator('a[href="/demo/groups/new"]').first().click()
  const duringHold = await holdSnapshotPromise.then((h) => h.jsonValue())

  expect(duringHold).not.toBeNull()
  expect(duringHold!.inlineDisplay).toBe("none")
  expect(duringHold!.inlineHeight).toBe(0)
  expect(duringHold!.bodyOpacity).toBe("0")
  expect(duringHold!.formBarPointerEvents).toBe("none")
  expect(duringHold!.formBarInnerOpacity).toBe("0")
  expect(duringHold!.shellFootHeight).toBe(56)

  await page.waitForFunction(
    () => !document.querySelector("[data-route-phase]"),
    null,
    { timeout: 10_000, polling: "raf" }
  )

  await expect
    .poll(() =>
      page.evaluate(() => {
        const body = document.querySelector('[data-slot="page-body"]')
        const formBar = document.querySelector(
          '#shell-foot > [data-slot="form-bar"]'
        )
        const inner = formBar?.firstElementChild
        return {
          bodyOpacity: body ? getComputedStyle(body).opacity : null,
          formBarPointerEvents: formBar
            ? getComputedStyle(formBar).pointerEvents
            : null,
          formBarInnerOpacity: inner ? getComputedStyle(inner).opacity : null,
        }
      })
    )
    .toEqual({
      bodyOpacity: "1",
      formBarPointerEvents: "auto",
      formBarInnerOpacity: "1",
    })
})

test("the page that was left stays until the next one or its skeleton shows", async ({
  page,
}) => {
  test.skip(test.info().project.name !== "desktop", "one width is enough")
  // Fast: the page itself follows. Slow: its skeleton comes first.
  for (const wait of [60, 700]) {
    await page.goto("/demo", { waitUntil: "networkidle" })
    await page.route(/_rsc=/, async (route) => {
      await new Promise((done) => setTimeout(done, wait))
      await route.continue().catch(() => {})
    })
    const frames = await page.evaluate(async () => {
      const main = document.querySelector("#main")!
      main.scrollTo({ top: 120 })
      const title = main.querySelector("h1")!
      const at = title.getBoundingClientRect().top
      const lines = () =>
        main.querySelectorAll("[data-slot=page-ghost] .recharts-surface path")
          .length
      const drawn = main.querySelectorAll(".recharts-surface path").length
      const seen: { ink: number; moved: number; lost: number }[] = []
      const { next } = window as unknown as {
        next: { router: { push: (url: string) => void } }
      }
      next.router.push("/demo/rules")
      const start = performance.now()
      while (performance.now() - start < 1500) {
        await new Promise(requestAnimationFrame)
        const plain = (el: Element) => {
          let opacity = 1
          for (let up: Element | null = el; up; up = up.parentElement)
            opacity *= Number(getComputedStyle(up).opacity)
          return opacity
        }
        const parts = main.querySelectorAll(
          "[data-slot=page-body] > *, [data-slot=page-ghost] > *"
        )
        const held = title.closest("[data-slot=page-ghost]")
        seen.push({
          ink: [...parts].reduce((sum, part) => sum + plain(part), 0),
          moved: held ? Math.abs(title.getBoundingClientRect().top - at) : 0,
          lost: held ? drawn - lines() : 0,
        })
      }
      return seen
    })
    await page.unrouteAll({ behavior: "ignoreErrors" })
    expect(Math.min(...frames.map((f) => f.ink)), "blank").toBeGreaterThan(0.5)
    expect(Math.max(...frames.map((f) => f.moved)), "moved").toBeLessThan(1)
    expect(Math.max(...frames.map((f) => f.lost)), "charts gone").toBe(0)
    await expect(page.locator("#main h1")).toHaveText("Rules")
    await expect(page.locator("[data-slot=page-ghost] > *")).toHaveCount(0)
    await expect(page.locator("#main h1")).toBeFocused()
  }
})
