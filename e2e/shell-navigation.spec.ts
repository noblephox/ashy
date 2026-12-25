import { expect, test, type Page } from "@playwright/test"

import { waitForHydration } from "./audit"

/**
 * Getting around the shell. Browser Back and Forward return to the place a page was left at; any other
 * way to a page starts at its top (NavTrailRecorder). A dead link says what is
 * missing and stays in the shell.
 */
const LIST = "/demo/executions?pageSize=50"

const scrollTop = (page: Page) =>
  page.locator("#main").evaluate((main) => main.scrollTop)

async function scrollTo(page: Page, top: number) {
  await page.locator("#main").evaluate((main, y) => main.scrollTo(0, y), top)
  // The position is recorded on the next frame.
  await page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => setTimeout(done)))
  )
}

async function openList(page: Page, url = LIST) {
  await page.goto(url)
  // A phone has the rows twice, as cards and as a hidden table.
  await expect(
    page.locator("#main a[data-row-link]:visible").first()
  ).toBeVisible()
  await page.waitForLoadState("networkidle")
  await waitForHydration(page.locator("#main"))
}

/** Opens a row that is on screen, so the click itself scrolls nothing. */
async function openRow(page: Page) {
  // A list that was just asked for may still be on its way.
  await expect(
    page.locator("#main a[data-row-link]:visible").first()
  ).toBeVisible()
  const href = await page
    .locator("#main a[data-row-link]")
    .evaluateAll((links) =>
      links
        .find((link) => {
          const { top, bottom } = link.getBoundingClientRect()
          return top > 200 && bottom < innerHeight - 100
        })
        ?.getAttribute("href")
    )
  // On the name: the row's centre can be a control of its own ("2 checks").
  await page
    .locator(`#main a[href="${href}"]:visible`)
    .first()
    .click({ position: { x: 40, y: 12 } })
  await page.waitForURL(`**${href}`)
  await expect.poll(() => scrollTop(page)).toBe(0)
  return href
}

test("Back returns to the place in the list, Forward to the place in the page", async ({
  page,
}) => {
  await openList(page)
  await scrollTo(page, 600)
  const href = await openRow(page)
  await page.goBack()
  await expect.poll(() => scrollTop(page)).toBe(600)
  await expect(
    page.locator(`#main a[href="${href}"]:visible`).first()
  ).toBeFocused()
  await page.goForward()
  await page.waitForURL(`**${href}`)
  await expect.poll(() => scrollTop(page)).toBe(0)
  await page.goBack()
  await expect.poll(() => scrollTop(page)).toBe(600)
})

test("in-page BackButton restores list scroll position and row focus", async ({
  page,
}) => {
  await openList(page, "/demo/items?pageSize=50")
  await scrollTo(page, 600)
  const href = await openRow(page)
  await page.locator('a[aria-label="Back to Items"]').click()
  await page.waitForURL("**/demo/items**")
  await expect.poll(() => scrollTop(page)).toBe(600)
  await expect(
    page.locator(`#main a[href="${href}"]:visible`).first()
  ).toBeFocused()
})

test("a page opened from the menu right after Back starts at the top", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "the menu is a sheet")
  await openList(page)
  await scrollTo(page, 600)
  await page.locator('[data-slot=sidebar] a[href="/demo/groups"]').click()
  await page.waitForURL("**/demo/groups")
  await scrollTo(page, 120)
  await page.locator('[data-slot=sidebar] a[href="/demo/rules"]').click()
  await page.waitForURL("**/demo/rules")
  await page.goBack()
  await page.goBack()
  await expect.poll(() => scrollTop(page)).toBe(600)
  await page.locator('[data-slot=sidebar] a[href="/demo/groups"]').click()
  await page.waitForURL("**/demo/groups")
  await page.waitForTimeout(600)
  expect(await scrollTop(page)).toBe(0)
})

test("Back keeps the filters and the place", async ({ page }) => {
  await openList(page)
  // Retried: on a busy machine the box can be filled before React owns it.
  await expect(async () => {
    await page.getByLabel("Search executions").fill("")
    await page.getByLabel("Search executions").fill("core")
    await expect(page).toHaveURL(/q=core/, { timeout: 2000 })
  }).toPass()
  await page.waitForLoadState("networkidle")
  await scrollTo(page, 120)
  await openRow(page)
  await page.goBack()
  await page.waitForURL(/q=core/)
  await expect.poll(() => scrollTop(page)).toBe(120)
})

test("Back waits for a list that loads slowly", async ({ page }) => {
  await openList(page)
  await scrollTo(page, 600)
  await openRow(page)
  // A reload empties the router's cache: Back has to fetch the list again.
  await page.reload({ waitUntil: "networkidle" })
  await waitForHydration(page.locator("#main"))
  await page.route(
    (url) => url.searchParams.has("_rsc"),
    async (route) => {
      await new Promise((done) => setTimeout(done, 1500))
      await route.continue()
    }
  )
  await page.goBack()
  await expect.poll(() => scrollTop(page), { timeout: 10_000 }).toBe(600)
})

/**
 * Goes `back` and returns every place the list was painted at on the way: one
 * place, or it was drawn somewhere else first and then moved.
 */
async function paintedOnReturn(page: Page, back: () => Promise<unknown>) {
  await page.evaluate(() => {
    const seen: number[] = []
    Object.assign(window, { seen })
    const { port1, port2 } = new MessageChannel()
    // A message sent from a frame arrives right after its paint.
    port1.onmessage = () => {
      const main = document.getElementById("main")!
      const list = [...main.querySelectorAll("a[data-row-link]")].some(
        (link) => link.getClientRects().length
      )
      const top = Math.round(main.scrollTop)
      if (list && seen.at(-1) !== top) seen.push(top)
    }
    const frame = () => {
      port2.postMessage(0)
      requestAnimationFrame(frame)
    }
    // Not the page that is left: it may have rows of its own.
    addEventListener("popstate", () => (seen.length = 0), { once: true })
    requestAnimationFrame(frame)
  })
  await back()
  await page.waitForTimeout(800)
  return page.evaluate(() => (window as unknown as { seen: number[] }).seen)
}

const toFoot = async (page: Page) => {
  await scrollTo(page, 100_000)
  return scrollTop(page)
}

/** Turns the page and waits for its rows. */
async function nextPage(page: Page, meanwhile = async () => {}) {
  const first = page.locator("#main a[data-row-link]:visible").first()
  const before = await first.getAttribute("href")
  await page.locator("[data-pager] button[aria-label*=ext]:visible").click()
  await expect(page).toHaveURL(/page=2/)
  await meanwhile()
  await expect(first).not.toHaveAttribute("href", before!)
}

const fromMenu = (page: Page, href: string) =>
  page.locator(`[data-slot=sidebar] a[href="${href}"]`).click()

test("the next page of a list is left and found again at its place", async ({
  page,
}) => {
  await openList(page, "/demo/items")
  await toFoot(page)
  await nextPage(page)
  // The pager stayed under the pointer: nothing was scrolled since.
  const place = await scrollTop(page)
  expect(place).toBeGreaterThan(0)
  const href = await openRow(page)
  expect(await paintedOnReturn(page, () => page.goBack())).toEqual([place])
  await expect(page).toHaveURL(/page=2/)
  await expect(
    page.locator(`#main a[href="${href}"]:visible`).first()
  ).toBeFocused()
  await openRow(page)
  await page.locator('a[aria-label="Back to Items"]').click()
  await expect(page).toHaveURL(/page=2/)
  await expect.poll(() => scrollTop(page)).toBe(place)
})

test("new rows over a focused one leave the page where it is", async ({
  page,
}) => {
  await openList(page, "/demo/items")
  const place = await toFoot(page)
  await page.route("**/api/items?*", async (route) => {
    await new Promise((done) => setTimeout(done, 1000))
    await route.continue()
  })
  await nextPage(page, async () => {
    // Back into the rows while the next ones are on their way.
    await page
      .locator("#main a[data-row-link]:visible")
      .nth(15)
      .evaluate((row: HTMLElement) => row.focus({ preventScroll: true }))
    await page.keyboard.press("Shift")
  })
  await page.waitForTimeout(200)
  expect(await scrollTop(page)).toBe(place)
})

test("two visits to one list keep two places", async ({ page, isMobile }) => {
  test.skip(isMobile, "the menu is a sheet")
  await openList(page, "/demo/items")
  const place = await toFoot(page)
  await openRow(page)
  await fromMenu(page, "/demo/items")
  await page.waitForURL("**/demo/items")
  // On a busy machine Playwright scrolls a row before it clicks it: the place is
  // where the list stood when it was pressed.
  await page.evaluate(() =>
    addEventListener(
      "pointerdown",
      () => {
        const main = document.getElementById("main")!
        Object.assign(window, { leftAt: Math.round(main.scrollTop) })
      },
      { capture: true, once: true }
    )
  )
  await openRow(page)
  const leftAt = await page.evaluate(
    () => (window as unknown as { leftAt: number }).leftAt
  )
  expect(leftAt).not.toBe(place)
  expect(await paintedOnReturn(page, () => page.goBack())).toEqual([leftAt])
  await page.goBack()
  await page.waitForURL("**/demo/items/*")
  expect(await paintedOnReturn(page, () => page.goBack())).toEqual([place])
})

test("a list that got shorter ends at its foot", async ({ page }) => {
  await openList(page)
  await toFoot(page)
  await openRow(page)
  // Rows as a table, and as cards on a phone.
  await page.addStyleTag({
    content:
      "#main :is(tbody tr, li:has(a[data-row-link])):nth-child(n + 41) { display: none }",
  })
  const painted = await paintedOnReturn(page, () => page.goBack())
  const foot = await page
    .locator("#main")
    .evaluate((main) => main.scrollHeight - main.clientHeight)
  expect(painted).toEqual([foot])
})

test("the back link keeps the filters and the place over a reload", async ({
  page,
}) => {
  await openList(page)
  await scrollTo(page, 600)
  await openRow(page)
  await page.reload({ waitUntil: "networkidle" })
  await waitForHydration(page.locator("#main"))
  await page.locator('a[aria-label="Back to Executions"]').click()
  await expect(page).toHaveURL(/pageSize=50/)
  await expect.poll(() => scrollTop(page)).toBe(600)
})

test("Back and Forward over a link to a section, and into the docs", async ({
  page,
}) => {
  await page.goto("/components/tables", { waitUntil: "networkidle" })
  await waitForHydration(page.locator("#main"))
  await page.locator('#main a[href="#list-table"]:visible').first().click()
  await expect.poll(() => scrollTop(page)).toBeGreaterThan(500)
  await scrollTo(page, 700)
  await page.goBack()
  await expect.poll(() => scrollTop(page)).toBe(0)
  await page.goForward()
  await expect.poll(() => scrollTop(page)).toBe(700)
  // The demo has a shell of its own, and Back mounts this one again.
  await page
    .locator('#main a[href^="/demo/items/"]:visible')
    .first()
    .evaluate((link: HTMLElement) => link.click())
  await page.waitForURL("**/demo/items/*")
  await page.goBack()
  await page.waitForURL("**/components/tables**")
  await expect.poll(() => scrollTop(page)).toBe(700)
})

test("Back from another site paints the list where it was left", async ({
  page,
}) => {
  await openList(page)
  await scrollTo(page, 600)
  await page.waitForTimeout(300)
  await page.goto("/healthz")
  // Every place the list has been seen at, from its first frame.
  await page.addInitScript(() => {
    const seen: number[] = []
    Object.assign(window, { seen })
    const { port1, port2 } = new MessageChannel()
    port1.onmessage = () => {
      const main = document.getElementById("main")
      const top = Math.round(main?.scrollTop ?? 0)
      if (main?.querySelector("a[data-row-link]") && seen.at(-1) !== top)
        seen.push(top)
    }
    const frame = () => {
      port2.postMessage(0)
      requestAnimationFrame(frame)
    }
    frame()
  })
  await page.goBack()
  await waitForHydration(page.locator("#main"))
  await page.waitForTimeout(500)
  const seen = await page.evaluate(
    () => (window as unknown as { seen: number[] }).seen
  )
  expect(seen).toEqual([600])
})

test("a link to the open list without its filters starts at the very top", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "the menu is a sheet")
  await openList(page)
  await scrollTo(page, 600)
  await fromMenu(page, "/demo/executions")
  await expect(page).not.toHaveURL(/pageSize/)
  await expect.poll(() => scrollTop(page)).toBe(0)
})

for (const [path, title, back] of [
  ["/demo/groups/nope", "Alert group not found", "/demo/groups"],
  ["/demo/policies/nope", "Policy not found", "/demo/policies"],
  ["/demo/reports/streams/nope", "Report not found", "/demo/reports"],
  ["/demo/executions/US-EAST/nope", "Execution not found", "/demo/executions"],
  ["/demo/nope/nope", "Page not found", "/demo"],
] as const) {
  test(`${path} says what is missing, inside the shell`, async ({ page }) => {
    await page.goto(path)
    await expect(page.getByRole("heading", { name: title })).toBeVisible()
    await expect(page.locator("#main a").first()).toHaveAttribute("href", back)
    await expect(page.locator('[data-slot="sidebar-trigger"]')).toBeVisible()
    await expect(page.locator('[data-slot="breadcrumb-page"]')).toHaveText(
      "Not found"
    )
  })
}

/** What the next key would act on. */
const focused = (page: Page) =>
  page.evaluate(() => {
    const el = document.activeElement
    return el instanceof HTMLElement ? `${el.tagName} ${el.innerText}` : ""
  })

for (const way of ["palette", "chip"] as const)
  test(`a dialog a link opened (${way}) leaves the focus on the page's title, not on a control`, async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "the palette by its shortcut")
    const list = way === "palette" ? "/demo/executions" : "/demo/activity"
    const title = way === "palette" ? "H1 Executions" : "H1 Activity"
    const dialog = page.locator("[data-slot=dialog-content]")
    const open = async () => {
      await page.goto(list, { waitUntil: "networkidle" })
      await waitForHydration(page.locator("#main"))
      if (way === "palette") {
        await page.keyboard.press("ControlOrMeta+k")
        await page
          .getByRole("combobox", { name: "Search pages and actions" })
          .fill("p95-latency")
        await page
          .locator('[cmdk-item][data-value^="search:workspace-rules:"]')
          .first()
          .waitFor()
        await page.keyboard.press("Enter")
      } else
        await page
          .locator('#main a[href*="rules?inspect"]')
          .filter({ visible: true })
          .first()
          .click()
      await page.waitForURL(/inspect=/)
      // The palette is a dialog, too, and on a slow machine still closing.
      await expect(
        page.getByRole("dialog", { name: "Command palette" })
      ).toHaveCount(0)
      await expect(dialog).toBeVisible()
      await expect
        .poll(() => dialog.evaluate((el) => el.matches(":focus-within")))
        .toBe(true)
    }

    await open()
    await page.goBack()
    await page.waitForURL(`**${list}`)
    await expect(dialog).toHaveCount(0)
    await expect.poll(() => focused(page)).toBe(title)
    await page.keyboard.press("j")
    // A search writes itself into the address a moment later.
    await page.waitForTimeout(600)
    expect(page.url()).not.toContain("?")
    expect(await focused(page)).toBe(title)

    await open()
    await page.keyboard.press("Escape")
    await expect(dialog).toHaveCount(0)
    await expect.poll(() => focused(page)).toBe("H1 Rules")
  })

test("the policy tree fits a 360px phone", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto("/demo/policies")
  await expect(page.locator('[data-slot="tree-row"]').first()).toBeVisible()
  const over = await page
    .locator('[data-slot="main-scroll"]')
    .evaluate((main) => main.scrollWidth - main.clientWidth)
  expect(over).toBe(0)
})

test("a long sidebar shows the current item, and moves only when it is outside", async ({
  page,
  isMobile,
}) => {
  test.slow()
  const place = () =>
    page.locator('[data-slot="sidebar-content"]:visible').evaluate((list) => {
      const box = list.getBoundingClientRect()
      const at = list
        .querySelector('[aria-current="page"]')!
        .getBoundingClientRect()
      return {
        top: list.scrollTop,
        inView: at.top >= box.top && at.bottom <= box.bottom,
      }
    })
  if (!isMobile) await page.setViewportSize({ width: 1440, height: 900 })
  // Without the app's scripts: the server's HTML as first painted.
  const scripts = /\/_next\/static\/.*\.js(\?.*)?$/
  if (!isMobile) {
    await page.route(scripts, (route) => route.abort())
    await page.goto("/patterns/access")
    expect((await place()).inView).toBe(true)
    await page.unroute(scripts)
  }
  await page.goto("/patterns/access")
  await waitForHydration(page.locator("#main"))
  if (isMobile)
    await page.getByRole("button", { name: "Toggle sidebar" }).click()
  const start = await place()
  expect(start.inView).toBe(true)
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
  expect(await scrollTop(page)).toBe(0)
  if (isMobile) return

  // A reader who scrolls before the scripts are in is not thrown back.
  let letScriptsIn = () => {}
  const scrolled = new Promise<void>((resolve) => (letScriptsIn = resolve))
  await page.route(scripts, async (route) => {
    await scrolled
    // The page may be gone by then.
    await route.continue().catch(() => {})
  })
  await page.goto("/patterns/access", { waitUntil: "commit" })
  const list = page.locator('[data-slot="sidebar-content"]')
  await list.waitFor()
  await expect.poll(async () => (await place()).top).toBe(start.top)
  await list.evaluate((el) => (el.scrollTop = 100))
  letScriptsIn()
  await waitForHydration(page.locator("#main"))
  await page.waitForLoadState("load")
  expect((await place()).top).toBe(100)
  await page.unrouteAll({ behavior: "wait" })
  await list.evaluate((el, top) => (el.scrollTop = top), start.top)

  // The item above is in view too: a click on it moves nothing.
  const links = page.getByRole("navigation", { name: "Main navigation" })
  const above = links.getByRole("link")
  const index = await above.evaluateAll((all) =>
    all.findIndex((a) => a.getAttribute("aria-current") === "page")
  )
  const href = await above.nth(index - 1).getAttribute("href")
  await above.nth(index - 1).click()
  await page.waitForURL(`**${href}`)
  await expect(links.locator('[aria-current="page"]')).toHaveAttribute(
    "href",
    href!
  )
  expect((await place()).top).toBe(start.top)
})

test("a menu's row is as far from the line above it as from the menu's edge", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "the sidebar is closed on a phone")
  await page.goto("/demo", { waitUntil: "networkidle" })
  await page.locator('[data-slot="sidebar-footer"] button').last().click()
  const row = page.getByRole("menuitem", { name: /sign out/i })
  await expect(row).toBeVisible()
  await page.waitForTimeout(250)
  const [above, below] = await row.evaluate((el) => {
    const box = el.getBoundingClientRect()
    const line = el.previousElementSibling!.getBoundingClientRect()
    const menu = el.closest('[data-slot="dropdown-menu-content"]')!
    const edge = menu.getBoundingClientRect().bottom - menu.clientTop
    return [box.top - line.bottom, edge - box.bottom]
  })
  expect(Math.abs(above - below)).toBeLessThan(0.1)
})
