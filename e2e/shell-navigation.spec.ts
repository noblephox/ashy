import { expect, test, type Page } from "@playwright/test"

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

async function waitForHydration(page: Page) {
  await expect
    .poll(() =>
      page
        .locator("#main")
        .evaluate((el) =>
          Object.keys(el).some(
            (k) => k.startsWith("__reactProps$") || k.startsWith("__reactFiber$")
          )
        )
    )
    .toBe(true)
}

async function openList(page: Page, url = LIST) {
  await page.goto(url)
  // A phone has the rows twice, as cards and as a hidden table.
  await expect(
    page.locator("#main a[data-row-link]:visible").first()
  ).toBeVisible()
  await page.waitForLoadState("networkidle")
  await waitForHydration(page)
}

/** Opens a row that is on screen, so the click itself scrolls nothing. */
async function openRow(page: Page) {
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
  await waitForHydration(page)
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

test("the policy tree fits a 360px phone", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto("/demo/policies")
  await expect(page.locator('[data-slot="tree-row"]').first()).toBeVisible()
  const over = await page
    .locator('[data-slot="main-scroll"]')
    .evaluate((main) => main.scrollWidth - main.clientWidth)
  expect(over).toBe(0)
})
