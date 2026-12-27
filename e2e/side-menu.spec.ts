import {
  chromium,
  expect,
  firefox,
  test,
  webkit,
  type Page,
} from "@playwright/test"

/*
 * The side menu (components/ui/sidebar.tsx, app/kit.css "The side menu's bar",
 * lib/open-on-press.ts): an item goes from pointed at to open in one step, and
 * a mouse opens its page as the button goes down.
 */
test.skip(({ isMobile }) => isMobile, "the sidebar is a sheet on a phone")

const item = (page: Page, name: string) =>
  page.locator(`[data-slot=sidebar-inner] a[href="/demo/${name}"]`)

/** The next page is asked for, and comes this much later. */
async function answersAfter(page: Page, ms: number) {
  await page.route(/_rsc=/, async (route) => {
    await new Promise((done) => setTimeout(done, ms))
    await route.continue().catch(() => {})
  })
}

const LOOK = ["bar", "barInk", "fill", "icon", "ring"] as const
type Frame = { at: number; items: Record<string, number[]> }

/** Every frame of two items: the bar's height and ink, the fill, the icon. */
const watch = (page: Page) =>
  page.evaluate(() => {
    const canvas = document.createElement("canvas").getContext("2d", {
      willReadFrequently: true,
    })!
    const light = (colour: string) => {
      canvas.fillStyle = "#000"
      canvas.fillRect(0, 0, 1, 1)
      canvas.fillStyle = colour
      canvas.fillRect(0, 0, 1, 1)
      return canvas.getImageData(0, 0, 1, 1).data[1]
    }
    const frames: Frame[] = []
    Object.assign(window, { frames })
    const read = () => {
      const items: Frame["items"] = {}
      for (const name of ["items", "rules"]) {
        const link = document.querySelector(
          `[data-slot=sidebar-inner] a[href="/demo/${name}"]`
        )!
        const own = getComputedStyle(link)
        const bar = getComputedStyle(link, "::before")
        items[name] = [
          bar.scale === "none" ? 1 : Number(bar.scale.split(" ").at(-1)),
          light(bar.backgroundColor),
          light(own.backgroundColor),
          light(getComputedStyle(link.querySelector("svg")!).color),
          own.boxShadow.includes("2px") ? 1 : 0,
        ]
      }
      frames.push({ at: performance.now(), items })
      requestAnimationFrame(read)
    }
    read()
  })

const seen = (page: Page) =>
  page.evaluate(() => (window as unknown as { frames: Frame[] }).frames)

/** What went both ways, or was still moving `limit` ms after it began. */
function unsteady(frames: Frame[], limit: number) {
  const faults: string[] = []
  let first = Infinity
  let last = 0
  for (const name of ["items", "rules"])
    LOOK.forEach((part, i) => {
      // A canvas rounds, and Ash's icon passes the text's own grey: 3 of 255.
      const least = part === "bar" ? 0.001 : 3
      const path = frames.map((frame) => frame.items[name][i])
      const way = Math.sign(path.at(-1)! - path[0])
      let far = path[0]
      frames.forEach(({ at }, k) => {
        if (
          (path[k] - far) * (way || 1) < -least ||
          (!way && Math.abs(path[k] - far) > least)
        )
          faults.push(`${name}: ${part} turns back`)
        if ((path[k] - far) * way > 0) far = path[k]
        if (k && Math.abs(path[k] - path[k - 1]) > least) {
          first = Math.min(first, frames[k - 1].at)
          last = Math.max(last, at)
        }
      })
    })
  if (last - first > limit) faults.push(`moves for ${last - first}ms`)
  return [...new Set(faults)]
}

for (const engine of [chromium, webkit, firefox])
  test(`the pressed item becomes the open one in one step: ${engine.name()}`, async ({
    baseURL,
  }) => {
    test.slow()
    const browser = await engine.launch()
    try {
      for (const folded of [false, true]) {
        for (const by of ["mouse", "key", "touch"]) {
          // A context with touch has no hover, for its mouse neither.
          const context = await browser.newContext({
            baseURL,
            hasTouch: by === "touch",
            viewport: { width: 1440, height: 900 },
          })
          await context.addCookies([
            { name: "sidebar_state", value: String(!folded), url: baseURL! },
          ])
          const page = await context.newPage()
          await page.goto("/demo/items", { waitUntil: "networkidle" })
          await answersAfter(page, 400)
          const rules = item(page, "rules")
          if (by === "mouse") await rules.hover()
          if (by === "key") {
            await page.keyboard.press("Tab")
            await rules.focus()
          }
          const fill = (name: string) =>
            item(page, name).evaluate(
              (link) => getComputedStyle(link).backgroundColor
            )
          // Pointed at, it has the open page's fill.
          if (by === "mouse")
            await expect
              .poll(async () => (await fill("rules")) === (await fill("items")))
              .toBe(true)

          await watch(page)
          if (by === "mouse") {
            await page.mouse.down()
            await page.mouse.up()
          } else if (by === "key") await page.keyboard.press("Enter")
          else await rules.tap()
          await page.waitForURL("**/demo/rules")
          await expect(rules).toHaveAttribute("aria-current", "page")
          // The page is here: whatever it might set off has had its frames.
          await page.waitForTimeout(300)
          const frames = await seen(page)
          await page.unrouteAll({ behavior: "ignoreErrors" })

          const [was, is] = [frames[0].items, frames.at(-1)!.items]
          expect([was.items[0], is.items[0]]).toEqual([1, 0.55])
          expect([was.rules[0], is.rules[0]]).toEqual([0.55, 1])
          expect(is.rules.slice(1, 4)).toEqual(was.items.slice(1, 4))
          // The focus leaves the pressed link for the page's title.
          for (const { items } of by === "key" ? frames : []) items.rules[4] = 0
          // 150ms, and what a busy machine adds to it.
          expect(
            unsteady(frames, 400),
            `${by}${folded ? ", folded" : ""}`
          ).toEqual([])
          // The fill was there and stays: only the bar and the icon change.
          if (by === "mouse")
            expect(new Set(frames.map((f) => f.items.rules[2])).size).toBe(1)
          await context.close()
        }
      }
    } finally {
      await browser.close()
    }
  })

for (const folded of [false, true])
  test(`bar, fill and icon change in one frame, however soon it is pressed${folded ? ", folded" : ""}`, async ({
    page,
    context,
    baseURL,
  }) => {
    await context.addCookies([
      { name: "sidebar_state", value: String(!folded), url: baseURL! },
    ])
    await page.goto("/demo/items", { waitUntil: "networkidle" })
    const box = (await item(page, "rules").boundingBox())!
    await page.mouse.move(900, 500)
    await watch(page)
    await page.mouse.move(box.x + 12, box.y + box.height / 2)
    await page.mouse.down()
    await page.mouse.up()
    await page.waitForURL("**/demo/rules")
    await page.waitForTimeout(300)
    const looks = (name: string, frames: Frame[]) => [
      ...new Set(frames.map(({ items }) => items[name].slice(0, 4).join())),
    ]
    const frames = await seen(page)
    // Open, then not.
    expect(looks("items", frames)).toHaveLength(2)
    // At rest, pointed at if a frame fell in between, open. Nothing half way.
    expect(looks("rules", frames).length).toBeLessThanOrEqual(3)
    expect(looks("rules", frames).at(-1)).toBe(looks("items", frames)[0])
  })

test("nothing is added to the page for the press", async ({ page }) => {
  await page.goto("/demo/items", { waitUntil: "networkidle" })
  await answersAfter(page, 100)
  await item(page, "rules").hover()
  const sign = await page.evaluate(() => {
    const seen: string[] = []
    Object.assign(window, { sign: seen })
    new MutationObserver((changes) => {
      for (const { addedNodes } of changes)
        for (const node of addedNodes)
          if (
            node instanceof Element &&
            node.matches("[data-slot=page-opening]")
          )
            seen.push(node.getAttribute("data-phase") ?? "")
    }).observe(document.body, { childList: true, subtree: true })
    return seen
  })
  expect(sign).toEqual([])
  await page.mouse.down()
  await page.mouse.up()
  await page.waitForURL("**/demo/rules")
  // On a slow machine the line may be due; it never comes before it is seen.
  expect(
    await page.evaluate(() => (window as unknown as { sign: string[] }).sign)
  ).not.toContain("delayed")
})

test("the open page's bar stands on whole pixels", async ({ page }) => {
  await page.goto("/demo/items", { waitUntil: "networkidle" })
  const [top, height] = await item(page, "items").evaluate((link) => {
    const bar = getComputedStyle(link, "::before")
    return [parseFloat(bar.marginTop), parseFloat(bar.height)]
  })
  expect([top, height]).toEqual([6, 20])
})

test("three presses in a row light each item once, the last one stays", async ({
  page,
}) => {
  await page.goto("/demo/items", { waitUntil: "networkidle" })
  await answersAfter(page, 600)
  await page.evaluate(() => {
    const open: string[] = []
    Object.assign(window, { open_: open })
    const read = () => {
      const now = [
        ...document.querySelectorAll(
          "[data-slot=sidebar-inner] a[data-active]"
        ),
      ]
        .map((link) => link.getAttribute("href"))
        .join()
      if (open.at(-1) !== now) open.push(now)
      requestAnimationFrame(read)
    }
    read()
  })
  for (const name of ["groups", "rules", "policies"])
    await item(page, name).click()
  await page.waitForURL("**/demo/policies")
  await expect(item(page, "policies")).toHaveAttribute("aria-current", "page")
  const order = await page.evaluate(
    () => (window as unknown as { open_: string[] }).open_
  )
  const all = ["items", "groups", "rules", "policies"].map((n) => `/demo/${n}`)
  // A frame may be missed between two presses, never one be lit again.
  expect(order).toEqual(all.filter((href) => order.includes(href)))
  expect(order.at(-1)).toBe("/demo/policies")
})

test("a mouse opens the page as it goes down; letting go does nothing", async ({
  page,
}) => {
  await page.goto("/demo/items", { waitUntil: "networkidle" })
  const before = await page.evaluate(() => history.length)
  await item(page, "rules").hover()
  await page.mouse.down()
  await page.waitForURL("**/demo/rules")
  await expect(page.locator("#main h1")).toHaveText("Rules")
  // Let go over another item: it is not pressed by that.
  await item(page, "groups").hover()
  await page.mouse.up()
  await expect(page).toHaveURL(/\/demo\/rules$/)
  expect(await page.evaluate(() => history.length)).toBe(before + 1)
  // The next click is a click again, by key and by mouse.
  await item(page, "groups").focus()
  await page.keyboard.press("Enter")
  await page.waitForURL("**/demo/groups")
  await page.goBack()
  await page.waitForURL("**/demo/rules")
  await page.goBack()
  await page.waitForURL("**/demo/items")
})

test("other buttons, modifier keys and a scrolling finger open nothing on press", async ({
  page,
  context,
}) => {
  await page.goto("/demo/items", { waitUntil: "networkidle" })
  const rules = item(page, "rules")
  await rules.evaluate((link) =>
    link.addEventListener("click", () => (document.title = "clicked"))
  )
  await rules.hover()
  for (const button of ["middle", "right"] as const) {
    await page.mouse.down({ button })
    expect(await page.title()).not.toBe("clicked")
    await page.mouse.up({ button })
  }
  for (const key of ["Shift", "Alt", "Control", "Meta"]) {
    await page.keyboard.down(key)
    await page.mouse.down()
    expect(await page.title(), key).not.toBe("clicked")
    // Let go elsewhere, so that no new tab or download starts.
    await page.mouse.move(900, 500)
    await page.mouse.up()
    await page.keyboard.up(key)
    await rules.hover()
  }
  const box = (await rules.boundingBox())!
  const cdp = await context.newCDPSession(page)
  const finger = (type: "touchStart" | "touchMove" | "touchEnd", y = 0) =>
    cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: type === "touchEnd" ? [] : [{ x: box.x + 40, y: box.y + y }],
    })
  await finger("touchStart", 10)
  for (const y of [0, -20, -40, -60]) await finger("touchMove", y)
  await finger("touchEnd")
  expect(await page.title()).not.toBe("clicked")
  await expect(page).toHaveURL(/\/demo\/items$/)
})

test("a leave dialog that opens on the press is not answered by letting go", async ({
  page,
}) => {
  await page.goto("/demo/items/new", { waitUntil: "networkidle" })
  const ask = page.getByRole("alertdialog")
  const rules = item(page, "rules")
  await page.getByLabel("Name").fill("kept")
  for (const over of ["the item", "Keep editing", /^(Leave|Discard)/]) {
    await rules.hover()
    await page.mouse.down()
    await expect(ask).toBeVisible()
    if (over !== "the item") {
      const box = (await ask.getByRole("button", { name: over }).boundingBox())!
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    }
    await page.mouse.up()
    // Two frames, in which a click would have closed it.
    await page.evaluate(
      () =>
        new Promise((done) =>
          requestAnimationFrame(() => requestAnimationFrame(done))
        )
    )
    await expect(ask).toBeVisible()
    await expect(ask).not.toHaveAttribute("data-closed")
    await expect(item(page, "items")).toHaveAttribute("data-active")
    await expect(rules).not.toHaveAttribute("data-active")
    await ask.getByRole("button", { name: "Keep editing" }).click()
    await expect(ask).toBeHidden()
    await expect(page.getByLabel("Name")).toHaveValue("kept")
  }
  await rules.click()
  await ask.getByRole("button", { name: /^(Leave|Discard)/ }).click()
  await page.waitForURL("**/demo/rules")
  await expect(rules).toHaveAttribute("data-active")
})
