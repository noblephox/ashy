import { expect, test, type Page } from "@playwright/test"

/** Nothing jumps (docs/DESIGN_GUIDELINES.md, "Motion Budget"). */

/** A list that answers a press, and has been laid out once since. */
async function openList(page: Page, route: string) {
  await page.goto(route, { waitUntil: "networkidle" })
  await page.waitForFunction(() => {
    const button = [...document.querySelectorAll("#main button")].find(
      (b) => b.getClientRects().length && b.textContent!.trim() === "Select"
    )
    return !!button && Object.keys(button).some((k) => k.startsWith("__react"))
  })
  await page.evaluate(
    () =>
      new Promise((done) =>
        requestAnimationFrame(() =>
          requestAnimationFrame(() => setTimeout(done, 100))
        )
      )
  )
}

for (const [route, width] of [
  ["/demo/items", 390],
  ["/demo/rules", 390],
  ["/demo/rules", 820],
  ["/demo/items", 1440],
  // Its checkbox takes the room from a column in the middle.
  ["/demo/executions", 1440],
] as const)
  test(`${route} at ${width}px: rows glide into Select Mode and back, the checkbox with them`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 })
    // Held from its first frame: a slow one would eat the way.
    await page.addInitScript(() => {
      const animate = Element.prototype.animate
      Element.prototype.animate = function (...args) {
        const one = animate.apply(this, args)
        one.pause()
        return one
      }
    })
    await openList(page, route)
    const seen = await page.evaluate(async () => {
      const frame = () => new Promise(requestAnimationFrame)
      const table = [
        ...document.querySelectorAll<HTMLElement>("#main [data-table-home]"),
      ].find((el) => el.getClientRects().length)!
      // Every text of the head and the first rows: where it is drawn.
      const texts = () => {
        const at = new Map<Node, number>()
        for (const row of [...table.querySelectorAll("tr, li")].slice(0, 8)) {
          const walk = document.createTreeWalker(row, NodeFilter.SHOW_TEXT)
          for (let n = walk.nextNode(); n; n = walk.nextNode()) {
            if (!n.textContent?.trim()) continue
            // "+1 more" goes behind another tag when its cell gets less room.
            const skip = ".sr-only,[data-row-link],[data-overflow-more]"
            if (n.parentElement!.closest(skip)) continue
            const range = document.createRange()
            range.selectNodeContents(n)
            const { x, y, width } = range.getBoundingClientRect()
            // A tag without room is on a second line, out of sight.
            const line = row.getBoundingClientRect()
            if (width && y < line.y + line.height * 0.75) at.set(n, x)
          }
        }
        return at
      }
      const box = () => table.querySelector("[data-row-select]")
      const press = async (label: string) => {
        const rest = texts()
        ;[...document.querySelectorAll<HTMLElement>("#main button")]
          .find(
            (b) => b.getClientRects().length && b.textContent!.trim() === label
          )!
          .click()
        let moving: Animation[] = []
        for (let i = 0; i < 300 && !moving.length; i++) {
          await frame()
          moving = box()?.closest("td > *, li > *")?.getAnimations() ?? []
        }
        if (!moving.length) throw new Error(`${label}: nothing moves`)
        moving = table.getAnimations({ subtree: true })
        // Every frame of the way, in one go: no timer comes in between.
        const names: number[][] = []
        const gaps = new Set<number>()
        const frames: Map<Node, number>[] = []
        for (let at = 0; at <= 200; at += 10) {
          for (const one of moving) {
            one.pause()
            one.currentTime = Math.min(at, 199.99)
          }
          const now = texts()
          frames.push(now)
          const name = [...now].find(([n]) =>
            n.parentElement!.closest("td, li")
          )!
          names.push([name[1]])
          gaps.add(Math.round(name[1] - box()!.getBoundingClientRect().x))
        }
        for (const one of moving) one.play()
        await new Promise((done) => setTimeout(done, 500))
        const end = texts()
        const wrong: string[] = []
        for (const [node, last] of end) {
          const way = frames.map((f) => f.get(node))
          if (way.some((x) => x === undefined)) continue
          const xs = [...(way as number[]), last]
          const say = (what: string) =>
            wrong.push(`${node.textContent}: ${what} ${xs.map(Math.round)}`)
          const from = rest.get(node)
          if (from !== undefined && Math.abs(from - xs[0]) > 0.6) say("starts")
          if (Math.abs(last - xs[xs.length - 2]) > 0.6) say("ends")
          const steps = xs.slice(1).map((x, k) => x - xs[k])
          if (steps.some((d) => d > 0.1) && steps.some((d) => d < -0.1))
            say("turns")
          if (steps.some((d) => Math.abs(d) > 8)) say("jumps")
        }
        return {
          wrong,
          gaps: gaps.size,
          moved: Math.round(names[names.length - 1][0] - names[0][0]),
          left: table
            .getAnimations({ subtree: true })
            .filter((a) => moving.includes(a)).length,
        }
      }
      return { enter: await press("Select"), leave: await press("Done") }
    })
    const way = width < 640 ? 28 : 32
    const smooth = { wrong: [], gaps: 1, left: 0 }
    expect(seen).toEqual({
      enter: { ...smooth, moved: way },
      leave: { ...smooth, moved: -way },
    })
  })

test("Select Mode turned round half way goes on from where it is; without motion it is there at once", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await openList(page, "/demo/items")
  const run = () =>
    page.evaluate(async () => {
      const frame = () => new Promise(requestAnimationFrame)
      const name = document.querySelector("tbody [data-slot=name-line] > span")!
      const x = () => name.getBoundingClientRect().x
      const press = (label: string) =>
        [...document.querySelectorAll<HTMLElement>("#main button")]
          .find(
            (b) => b.getClientRects().length && b.textContent!.trim() === label
          )!
          .click()
      const rest = x()
      press("Select")
      // Held half way, then turned round there.
      for (
        let i = 0;
        i < 20 &&
        !name
          .closest("table")!
          .querySelector("[data-select-hit]")
          ?.getAnimations().length;
        i++
      )
        await frame()
      const moving = name.closest("table")!.getAnimations({ subtree: true })
      for (const one of moving) {
        one.pause()
        one.currentTime = 40
      }
      const half = x() - rest
      press("Done")
      await frame()
      await frame()
      const turned = x() - rest
      await new Promise((done) => setTimeout(done, 500))
      return {
        moving: moving.length > 0,
        half,
        turned,
        end: x() - rest,
        boxes: document.querySelectorAll("[data-row-select]").length,
      }
    })
  const seen = await run()
  expect(seen.half).toBeGreaterThan(4)
  expect(seen.half).toBeLessThan(28)
  expect(seen.turned).toBeLessThanOrEqual(seen.half)
  expect(seen).toMatchObject({ moving: true, end: 0, boxes: 0 })

  await page.emulateMedia({ reducedMotion: "reduce" })
  expect(await run()).toMatchObject({
    moving: false,
    half: 32,
    turned: 0,
    boxes: 0,
  })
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
  await expect(
    page.getByRole("heading", { level: 1, name: "Items" })
  ).toBeVisible()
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

test("the sidebar's foot is as high while it loads", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "a phone's sidebar is a sheet")
  await page.goto("/demo/items", { waitUntil: "networkidle" })
  const heights = await page.evaluate(async () => {
    const html = await (await fetch(location.pathname)).text()
    const sent = new DOMParser()
      .parseFromString(html, "text/html")
      .querySelector("[data-slot=sidebar-footer]")!
    const live = document.querySelector<HTMLElement>(
      "[data-slot=sidebar-footer]"
    )!
    const now = live.getBoundingClientRect().height
    const first = document.importNode(sent, true)
    live.after(first)
    live.style.display = "none"
    return [first.getBoundingClientRect().height, now]
  })
  expect(heights[0]).toBe(heights[1])
})

test("the folded sidebar's foot stands where it stays, before any script loads", async ({
  page,
  isMobile,
  baseURL,
}) => {
  test.skip(isMobile, "a phone's sidebar is a sheet")
  const foot = () =>
    page.evaluate(() =>
      ["", " [data-slot=avatar]"].map((part) => {
        const el = document.querySelector(`[data-slot=sidebar-footer]${part}`)!
        const { x, y, width, height } = el.getBoundingClientRect()
        return [x, y, width, height].map(Math.round)
      })
    )
  // Folded by its width, then by hand.
  for (const [width, byHand] of [
    [820, false],
    [1100, false],
    [820, true],
    [1440, true],
  ] as const) {
    await page.setViewportSize({ width, height: 900 })
    await page.context().clearCookies()
    if (byHand)
      await page
        .context()
        .addCookies([{ name: "sidebar_state", value: "false", url: baseURL }])
    await page.route(/\.js(\?|$)/, (route) => route.abort())
    await page.goto("/demo/items", { waitUntil: "load" })
    const early = await foot()
    await page.unroute(/\.js(\?|$)/)
    await page.goto("/demo/items", { waitUntil: "networkidle" })
    await expect(
      page.locator("[data-slot=sidebar-footer] button")
    ).toBeVisible()
    expect(early, `${width}${byHand ? ", by hand" : ""}`).toEqual(await foot())
  }
})

test("every loading bar starts to pulse at the same time", async ({ page }) => {
  await page.goto("/demo/items")
  const delays = await page.evaluate(() => {
    const box = document.createElement("div")
    box.className = "animate-skeleton-in"
    for (const slot of ["skeleton", "skeleton-filter-pill"]) {
      const bar = document.createElement("div")
      bar.className = "animate-pulse"
      bar.dataset.slot = slot
      box.append(bar)
    }
    document.body.append(box)
    return [...box.children].map((bar) => getComputedStyle(bar).animationDelay)
  })
  expect(delays).toEqual(["0.3s", "0.3s"])
})

test("the bulk bar turns round where it is", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto("/demo/items", { waitUntil: "networkidle" })
  // Holds the exit halfway, turns it back, and looks where it goes on from.
  const turn = (slot: string, leave: string, back: string) =>
    page.evaluate(
      async ([slot, leave, back]) => {
        const frame = () => new Promise(requestAnimationFrame)
        const press = (label: string) =>
          [...document.querySelectorAll<HTMLElement>("button")]
            .find(
              (b) =>
                b.getClientRects().length && b.textContent!.trim() === label
            )!
            .click()
        const el = () => document.querySelector(`[data-slot=${slot}]`)
        const fades = () =>
          (el()?.getAnimations() ?? []).filter((a) =>
            (a.effect as KeyframeEffect)
              .getKeyframes()
              .some((k) => "opacity" in k)
          )
        press(leave)
        for (let i = 0; i < 200 && !fades().length; i++) await frame()
        const [exit] = fades()
        if (!exit) return "no exit"
        exit.pause()
        exit.currentTime = 30
        const half = Number(getComputedStyle(el()!).opacity)
        press(back)
        for (let i = 0; i < 200 && fades()[0] === exit; i++) await frame()
        const enter = fades()[0]
        if (!enter) return "no entrance"
        enter.pause()
        enter.currentTime = 0
        return Math.abs(Number(getComputedStyle(el()!).opacity) - half) < 0.05
      },
      [slot, leave, back]
    )
  await page.locator("tbody tr").first().click({ button: "right" })
  await expect(page.locator("[data-slot=bulk-bar]")).toBeVisible()
  await page.waitForTimeout(400)
  expect(await turn("bulk-bar", "Done", "Select")).toBe(true)
})

test("Show all opens its list as other disclosures do", async ({ page }) => {
  await page.goto("/components/lists", { waitUntil: "networkidle" })
  const seen = await page.evaluate(async () => {
    const button = [...document.querySelectorAll<HTMLElement>("button")].find(
      (b) => /^Show all/.test(b.textContent!.trim())
    )!
    const list = document.getElementById(button.getAttribute("aria-controls")!)!
    const height = () => Math.round(list.getBoundingClientRect().height)
    const rows = () => list.children.length
    const press = async () => {
      const from = height()
      button.click()
      let run: Animation | undefined
      for (let i = 0; i < 30 && !run; i++) {
        await new Promise(requestAnimationFrame)
        run = list.getAnimations()[0]
      }
      if (!run) return [from, "at once"]
      run.pause()
      run.currentTime = 0
      const start = height()
      const during = rows()
      run.finish()
      await new Promise((done) => setTimeout(done, 100))
      return [from - start, during, height(), rows()]
    }
    const folded = [height(), rows()]
    const open = await press()
    const close = await press()
    return { folded, open, close }
  })
  const [height, few] = seen.folded
  expect(seen.open.slice(0, 1)).toEqual([0])
  const all = seen.open[3]
  expect(all).toBeGreaterThan(few)
  // The rows that go stay until the list has closed over them.
  expect(seen.close).toEqual([0, all, height, few])
})

test("Select Mode measures nothing it does not need, and restyles only what slides", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "the table")
  await page.setViewportSize({ width: 1440, height: 900 })
  await openList(page, "/demo/items?status=active")
  const seen = await page.evaluate(async () => {
    const wait = (ms: number) => new Promise((done) => setTimeout(done, ms))
    const read = new Set<string>()
    let watching = false
    const state = () => {
      const { selectMode, selectLeaving } = document.querySelector<HTMLElement>(
        "#main [data-slot=table]"
      )!.dataset
      return `${selectMode} ${selectLeaving}`
    }
    let before = state()
    const note = (el: Element) => {
      const owner = el.closest("[data-slot=filter-bar], [data-slot=table]")
      // Before the table has changed, its places are known: reading is free.
      if (watching && owner && state() !== before)
        read.add(owner.getAttribute("data-slot")!)
    }
    const rect = Element.prototype.getBoundingClientRect
    Element.prototype.getBoundingClientRect = function () {
      note(this)
      return rect.call(this)
    }
    // Until the next frame: a measurement there makes the browser lay out the
    // page for it alone.
    const during = async (act: () => void) => {
      before = state()
      watching = true
      act()
      await Promise.resolve()
      watching = false
      await wait(500)
      return [...read]
    }
    const inherited = () => {
      const cell = getComputedStyle(
        document.querySelector("tbody td:last-child")!
      )
      return ["--select-col", "--bulk-bar-clearance"].map((name) =>
        cell.getPropertyValue(name)
      )
    }
    const enter = await during(() =>
      document
        .querySelector("tbody tr")!
        .dispatchEvent(
          new MouseEvent("contextmenu", { bubbles: true, cancelable: true })
        )
    )
    const cells = inherited()
    const room = parseFloat(
      getComputedStyle(document.getElementById("main")!).paddingBottom
    )
    const leave = await during(() =>
      [...document.querySelectorAll<HTMLElement>("button")]
        .find((b) => b.textContent!.trim() === "Done")!
        .click()
    )
    return {
      enter,
      leave,
      cells,
      room,
    }
  })
  expect(seen.enter).toEqual([])
  expect(seen.leave).toEqual([])
  expect(seen.cells).toEqual(["0px", "0px"])
  // The page still makes room for the bar.
  expect(seen.room).toBeGreaterThanOrEqual(72)
})

test("the glide into and out of Select Mode waits for its first painted frame", async ({
  page,
}) => {
  // Firefox takes the time that frame needs out of the glide's own, and the
  // rows leapt. So every part of it is held at the start and let go a frame later.
  await page.addInitScript(() => {
    const seen: { held: boolean; animation: Animation }[] = []
    Object.assign(window, { seen })
    const animate = Element.prototype.animate
    Element.prototype.animate = function (...args) {
      const animation = animate.apply(this, args)
      const one = { held: false, animation }
      if (this.closest("[data-table-home]")) seen.push(one)
      queueMicrotask(() => (one.held = animation.playState === "paused"))
      return animation
    }
  })
  await openList(page, "/demo/items")
  const glide = () =>
    page.evaluate(async () => {
      const { seen } = window as unknown as {
        seen: { held: boolean; animation: Animation }[]
      }
      await Promise.all(seen.map((one) => one.animation.finished))
      const all = seen.splice(0)
      return { parts: all.length > 0, held: all.every((one) => one.held) }
    })
  await page
    .locator("#main button")
    .filter({ hasText: /^Select$/, visible: true })
    .evaluate((button: HTMLElement) => button.click())
  await expect(page.locator("#shell-foot [data-slot=bulk-bar]")).toBeVisible()
  expect(await glide()).toEqual({ parts: true, held: true })
  await page.keyboard.press("Escape")
  await expect(page.locator("#shell-foot [data-slot=bulk-bar]")).toHaveCount(0)
  expect(await glide()).toEqual({ parts: true, held: true })
})
