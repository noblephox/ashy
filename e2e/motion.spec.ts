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
  await page.goto("/demo/items?status=active", { waitUntil: "networkidle" })
  const seen = await page.evaluate(async () => {
    const wait = (ms: number) => new Promise((done) => setTimeout(done, ms))
    const read = new Set<string>()
    let watching = false
    const note = (el: Element) => {
      const owner = el.closest("[data-slot=filter-bar], [data-slot=table]")
      if (watching && owner) read.add(owner.getAttribute("data-slot")!)
    }
    const rect = Element.prototype.getBoundingClientRect
    Element.prototype.getBoundingClientRect = function () {
      note(this)
      return rect.call(this)
    }
    // Until the next frame: a measurement there makes the browser lay out the
    // page for it alone.
    const during = async (act: () => void) => {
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
