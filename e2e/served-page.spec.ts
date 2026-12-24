import { expect, test, type Browser, type Page } from "@playwright/test"

/**
 * The page the server sent stays, with what was typed into it, when the shell
 * comes alive before the page's own scripts (docs/KIT_MAP.md, "Shell and
 * navigation"). The phone layout, the fold of the sidebar, a press on its
 * button and a dark device all change the shell in that moment.
 */
test.skip(({ isMobile }) => isMobile, "sets its own widths")

const SCRIPT = /\/_next\/static\/.*\.js(\?|$)/
const SHELL_BUTTON = "[data-slot=sidebar-trigger]"

/** The scripts of `route` that another page of the same shell does without. */
async function ownScripts(browser: Browser, route: string) {
  const context = await browser.newContext()
  const scripts = async (url: string) => {
    const page = await context.newPage()
    const seen = new Set<string>()
    page.on("request", (request) => {
      if (SCRIPT.test(request.url())) seen.add(request.url())
    })
    await page.goto(url, { waitUntil: "networkidle" })
    await page.close()
    return seen
  }
  const other = await scripts("/demo/schedules")
  const own = [...(await scripts(route))].filter((url) => !other.has(url))
  await context.close()
  expect(own.length, "scripts only this page has").toBeGreaterThan(0)
  return new Set(own)
}

const live = (page: Page, selector: string) =>
  page.waitForFunction((css) => {
    const el = Array.from(document.querySelectorAll(css)).find(
      (item) => item.getClientRects().length > 0
    )
    return !!el && Object.keys(el).some((key) => key.startsWith("__reactProps"))
  }, selector)

/** The first one of Settings takes a number. */
const FIELD = "#main form input[type=text]"
const TYPED = "45"
const CASES = [
  { name: "a phone", width: 390, route: "/demo/settings", part: FIELD },
  { name: "a phone, no form", width: 390, route: "/demo", part: "#main h1" },
  { name: "a tablet", width: 820, route: "/demo/settings", part: FIELD },
  {
    name: "a press on the sidebar button",
    width: 1440,
    route: "/demo/settings",
    part: FIELD,
    press: true,
  },
  {
    name: "a first visit on a dark device",
    width: 1440,
    route: "/demo/settings",
    part: FIELD,
    dark: true,
  },
]

for (const { name, width, route, part, press, dark } of CASES) {
  test(`the served page stays when its scripts are late: ${name}`, async ({
    browser,
  }) => {
    test.slow()
    const own = await ownScripts(browser, route)
    const context = await browser.newContext({
      viewport: { width, height: 900 },
      colorScheme: dark ? "dark" : "light",
    })
    const page = await context.newPage()
    const errors: string[] = []
    page.on("console", (message) => {
      if (/hydrat|Minified React error/i.test(message.text()))
        errors.push(message.text())
    })

    const gate = () => {
      let open = () => {}
      const opened = new Promise<void>((resolve) => (open = resolve))
      return { open, opened }
    }
    const shell = gate()
    const rest = gate()
    await page.route(SCRIPT, async (request) => {
      await (own.has(request.request().url()) ? rest : shell).opened
      await request.continue()
    })
    await page.goto(route, { waitUntil: "commit" })

    const served = page.locator(part).filter({ visible: true }).first()
    await served.waitFor()
    if (part === FIELD) await served.fill(TYPED)
    const element = await served.elementHandle()

    shell.open()
    await live(page, SHELL_BUTTON)
    if (press) await page.locator(SHELL_BUTTON).click()
    if (dark) await expect(page.locator("html")).toHaveClass(/\bdark\b/)
    // Long enough for React to give the page up, if it is going to.
    await page.waitForTimeout(500)
    await expect(page.locator("#main [data-slot=page-skeleton]")).toHaveCount(0)

    rest.open()
    await live(page, part)
    expect(await element!.evaluate((el) => el.isConnected)).toBe(true)
    if (part === FIELD) await expect(served).toHaveValue(TYPED)
    expect(errors).toEqual([])
    await context.close()
  })
}

const PRESSES = [
  { role: "switch", route: "/demo/settings", id: "digest-enabled" },
  { role: "checkbox", route: "/components/inputs", id: "ex-notify" },
  { role: "radio", route: "/components/inputs", id: "delivery-muted" },
]

for (const { role, route, id } of PRESSES) {
  test(`a press on the label before the scripts are in counts: ${role}`, async ({
    page,
  }) => {
    test.slow()
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.route("**/*", (request) =>
      request.request().method() === "GET"
        ? request.fallback()
        : request.abort()
    )
    let open = () => {}
    const opened = new Promise<void>((resolve) => (open = resolve))
    await page.route(SCRIPT, async (request) => {
      await opened
      await request.continue()
    })
    await page.goto(route, { waitUntil: "commit" })
    const label = page.locator(`label[for=${id}]`)
    await label.waitFor()
    const control = page.locator(`[role=${role}]:has(+ #${id})`)
    const served = (await control.getAttribute("aria-checked")) === "true"
    await label.click()

    open()
    await expect(control).toHaveAttribute("aria-checked", String(!served))
    await expect(page.locator(`#${id}`)).toBeChecked({ checked: !served })
    if (role === "switch")
      await expect(page.locator("#shell-foot")).toContainText("1 change")
    if (role === "radio") return
    await label.click()
    await expect(control).toHaveAttribute("aria-checked", String(served))
  })
}

test("a switch the browser turned again on the way back is no press", async ({
  page,
}) => {
  const control = page.locator("[role=switch]:has(+ #digest-enabled)")
  await page.goto("/demo/settings", { waitUntil: "networkidle" })
  const served = await control.getAttribute("aria-checked")
  await control.click()
  await expect(control).not.toHaveAttribute("aria-checked", served!)
  page.on("dialog", (dialog) => dialog.accept())
  await page.goto("/components/inputs", { waitUntil: "networkidle" })
  await page.goBack({ waitUntil: "networkidle" })
  await expect(control).toHaveAttribute("aria-checked", served!)
  await expect(page.locator("#shell-foot")).toContainText("No changes yet")
  await control.click()
  await expect(control).not.toHaveAttribute("aria-checked", served!)
})
