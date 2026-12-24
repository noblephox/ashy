import { expect, test, type Locator, type Page } from "@playwright/test"

import { waitForHydration } from "./audit"

/**
 * When a row lights up (docs/KIT_MAP.md, "Tables"): while something inside it
 * is open, so the open menu or popup has a visible owner; and interactive
 * controls inside a hovered row step visibly above the hovered row in both
 * light and dark modes.
 */
test.skip(
  ({ isMobile }) => isMobile,
  "tables are cards on a phone; hover needs a pointer"
)

type Rgba = { r: number; g: number; b: number; a: number }

const rowBackground = (row: Locator) =>
  row.evaluate((el) => getComputedStyle(el).backgroundColor)

async function resolveCssColor(page: Page, color: string): Promise<Rgba> {
  return page.evaluate((value) => {
    const ctx = document.createElement("canvas").getContext("2d")!
    ctx.clearRect(0, 0, 1, 1)
    ctx.fillStyle = value
    ctx.fillRect(0, 0, 1, 1)
    const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data
    return { r, g, b, a: a / 255 }
  }, color)
}

function composite(fg: Rgba, bg: Rgba): Rgba {
  return {
    r: Math.round(fg.r * fg.a + bg.r * (1 - fg.a)),
    g: Math.round(fg.g * fg.a + bg.g * (1 - fg.a)),
    b: Math.round(fg.b * fg.a + bg.b * (1 - fg.a)),
    a: 1,
  }
}

const greyMean = (c: Rgba) => (c.r + c.g + c.b) / 3

async function setMode(page: Page, mode: "light" | "dark") {
  await page.evaluate((m) => {
    const html = document.documentElement
    html.classList.remove("light", "dark")
    html.classList.add(m)
    html.style.colorScheme = m
  }, mode)
  await page.waitForTimeout(100)
}

async function measureHoverContrast(page: Page, target: Locator, row: Locator) {
  await page.mouse.move(0, 0)
  await page.waitForTimeout(150)
  const cardRaw = await page.evaluate(() =>
    getComputedStyle(document.documentElement).getPropertyValue("--card").trim()
  )
  const card = await resolveCssColor(page, cardRaw)
  await target.scrollIntoViewIfNeeded()
  await target.hover()
  await page.waitForTimeout(200)
  const rowRaw = await row.evaluate(
    (el) => getComputedStyle(el).backgroundColor
  )
  const btnRaw = await target.evaluate(
    (el) => getComputedStyle(el).backgroundColor
  )
  const rowEff = composite(await resolveCssColor(page, rowRaw), card)
  const btnEff = composite(await resolveCssColor(page, btnRaw), rowEff)
  return {
    card,
    rowEff,
    btnEff,
    delta: greyMean(btnEff) - greyMean(rowEff),
  }
}

test("an open row menu lights its row", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto("/demo/rules", { waitUntil: "networkidle" })
  const menu = page.locator('tbody [data-slot="row-menu"]').first()
  await expect(menu).toBeVisible()
  const row = menu.locator("xpath=ancestor::tr[1]")
  await page.mouse.move(0, 0)
  const resting = await rowBackground(row)
  await menu.focus()
  await page.keyboard.press("Enter")
  await expect(
    page.locator('[data-slot="dropdown-menu-content"]')
  ).toBeVisible()
  await page.waitForTimeout(250)
  expect(await rowBackground(row)).not.toBe(resting)
})

for (const width of [1440, 390])
  test(`a click leaves no fill on a row, open or not (${width}px)`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto("/demo/stream", { waitUntil: "networkidle" })
    const open = page.locator(
      ':is(tbody tr, ul[data-table-home] > li)[data-active="true"]'
    )
    const other = page
      .locator(":is(tbody tr, ul[data-table-home] > li):not([data-active])")
      .first()
    // On a phone the event opens in a dialog: a row is open only under it.
    const dialog = page.getByRole("dialog")
    if (width === 390) {
      await expect(open).toHaveCount(0)
      await waitForHydration(page.locator("#main"))
      await other.locator("[data-row-link]").first().click()
      await expect(dialog).toBeVisible()
    }
    await expect(open).toHaveCount(1)
    await expect(open.locator('[aria-current="true"]')).toHaveCount(1)
    await page.mouse.move(0, 0)
    const resting = await rowBackground(other)
    const fill = await rowBackground(open)
    expect(fill).toBe(resting)
    const bars = await open.evaluate((row) =>
      [row, ...row.children].map((el) => getComputedStyle(el).boxShadow)
    )
    expect(new Set(bars)).toEqual(new Set(["none"]))
    // The same after a click on another row, once the pointer has left. (Only
    // the keyboard marks the row it is on.)
    if (width === 390) {
      await page.getByRole("button", { name: "Close" }).click()
      await expect(dialog).toBeHidden()
      await expect(open).toHaveCount(0)
    } else {
      await other.locator("[data-row-link]").first().click()
      await expect(open).toHaveCount(1)
    }
    await page.mouse.move(0, 0)
    await page.waitForTimeout(250)
    expect(await rowBackground(width === 390 ? other : open)).toBe(resting)
  })

// A finger leaves :hover on what it tapped: the pointer's fills are not for it.
// Playwright's tap() sets no :hover, hover() in a touch context does.
for (const width of [1080, 390])
  test(`a tapped row does not stay lit, one with an open menu does (${width}px)`, async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: { width, height: 810 },
      hasTouch: true,
      isMobile: true,
      reducedMotion: "reduce",
    })
    const page = await context.newPage()
    const rows = page.locator(
      "main :is(tbody tr, ul[data-table-home] > li):visible"
    )
    const fills = () =>
      rows.evaluateAll((all) => [
        ...new Set(all.map((row) => getComputedStyle(row).backgroundColor)),
      ])

    await page.goto("/demo/stream", { waitUntil: "networkidle" })
    expect(await page.evaluate(() => matchMedia("(hover: none)").matches)).toBe(
      true
    )
    const resting = await fills()
    expect(resting).toHaveLength(1)
    const tapped = rows.nth(2)
    await tapped.hover()
    expect(await tapped.evaluate((row) => row.matches(":hover"))).toBe(true)
    expect(await fills()).toEqual(resting)
    await tapped.locator("[data-row-link]").first().click()
    await expect(tapped).toHaveAttribute("data-active", "true")
    await expect.poll(fills).toEqual(resting)

    await page.goto("/demo/rules", { waitUntil: "networkidle" })
    const row = rows.nth(1)
    const menu = row.locator('[data-slot="row-menu"]')
    const quiet = await rowBackground(menu)
    await menu.click()
    await expect(
      page.locator('[data-slot="dropdown-menu-content"]')
    ).toBeVisible()
    await expect.poll(() => rowBackground(row)).not.toBe(resting[0])
    expect(await rowBackground(menu)).not.toBe(quiet)
    await context.close()
  })

for (const mode of ["light", "dark"] as const) {
  test(`table row controls keep a visible hover box above the hovered row (${mode})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    const dir = mode === "light" ? -1 : 1

    // 1. RowMenu in a row that opens on click + SortHead + TooltipTrigger-wrapped ghost button (CopyButton shape)
    await page.goto("/demo/rules", { waitUntil: "networkidle" })
    await setMode(page, mode)

    const plainMenu = page.locator('tbody [data-slot="row-menu"]').first()
    await expect(plainMenu).toBeVisible()
    const plainRow = plainMenu.locator("xpath=ancestor::tr[1]")
    const plainRes = await measureHoverContrast(page, plainMenu, plainRow)
    expect(plainRes.delta * dir).toBeGreaterThanOrEqual(7)

    // SortHead button on header row
    const sortBtn = page.locator("thead th button").first()
    const headRow = sortBtn.locator("xpath=ancestor::tr[1]")
    const sortRes = await measureHoverContrast(page, sortBtn, headRow)
    expect(sortRes.delta * dir).toBeGreaterThanOrEqual(7)

    // Trigger-wrapped ghost icon button (CopyButton renders data-slot="tooltip-trigger" + data-variant="ghost")
    const copyRes = await page.evaluate(() => {
      const cell = document.querySelector<HTMLElement>(
        'tbody [data-slot="table-cell"]'
      )!
      const btn = document.createElement("button")
      btn.type = "button"
      btn.dataset.slot = "tooltip-trigger"
      btn.dataset.variant = "ghost"
      btn.dataset.testCopyProbe = "1"
      btn.style.width = "28px"
      btn.style.height = "28px"
      cell.appendChild(btn)
      return true
    })
    expect(copyRes).toBe(true)
    const copyProbe = page.locator('[data-test-copy-probe="1"]')
    const copyHover = await measureHoverContrast(page, copyProbe, plainRow)
    expect(copyHover.delta * dir).toBeGreaterThanOrEqual(7)
    expect(copyHover.btnEff).toEqual(plainRes.btnEff)
    await page.evaluate(() =>
      document.querySelector('[data-test-copy-probe="1"]')?.remove()
    )

    // 1b. Phone row (ul[data-table-home] > li): open RowMenu keeps --color-press contrast (T1-16)
    await page.setViewportSize({ width: 390, height: 844 })
    const phoneMenu = page
      .locator('ul[data-table-home] > li [data-slot="row-menu"]')
      .first()
    await expect(phoneMenu).toBeVisible()
    const phoneRow = phoneMenu.locator("xpath=ancestor::li[1]")
    await phoneMenu.click()
    await expect(
      page.locator('[data-slot="dropdown-menu-content"]')
    ).toBeVisible()
    await page.waitForTimeout(200)
    const cardRaw = await page.evaluate(() =>
      getComputedStyle(document.documentElement)
        .getPropertyValue("--card")
        .trim()
    )
    const card = await resolveCssColor(page, cardRaw)
    const phoneRowEff = composite(
      await resolveCssColor(
        page,
        await phoneRow.evaluate((el) => getComputedStyle(el).backgroundColor)
      ),
      card
    )
    const phoneBtnEff = composite(
      await resolveCssColor(
        page,
        await phoneMenu.evaluate((el) => getComputedStyle(el).backgroundColor)
      ),
      phoneRowEff
    )
    const phoneDelta = greyMean(phoneBtnEff) - greyMean(phoneRowEff)
    expect(phoneDelta * dir).toBeGreaterThanOrEqual(7)
    expect(phoneBtnEff).toEqual(plainRes.btnEff)
    await page.keyboard.press("Escape")
    await page.setViewportSize({ width: 1440, height: 900 })

    // 2. .row-host table: RowMenu matches plain-row hover fill identically
    await page.goto("/demo/rules", { waitUntil: "networkidle" })
    await setMode(page, mode)
    const hostMenu = page.locator('tbody [data-slot="row-menu"]').first()
    await expect(hostMenu).toBeVisible()
    const hostRow = hostMenu.locator("xpath=ancestor::tr[1]")
    expect(
      await hostRow.evaluate((el) => el.classList.contains("row-host"))
    ).toBe(true)
    const hostRes = await measureHoverContrast(page, hostMenu, hostRow)
    expect(hostRes.delta * dir).toBeGreaterThanOrEqual(7)
    expect(hostRes.btnEff).toEqual(plainRes.btnEff)

    // 3. OverflowList "+N more" button inside a hovered table row
    await page.goto("/demo/executions", { waitUntil: "networkidle" })
    await setMode(page, mode)
    const overflowBtn = page
      .locator(
        'tbody [data-slot="overflow-list"] li:not([data-fold-more]) [data-overflow-more="button"]:visible'
      )
      .first()
    await expect(overflowBtn).toBeVisible()
    const overflowRow = overflowBtn.locator("xpath=ancestor::tr[1]")
    const overflowRes = await measureHoverContrast(
      page,
      overflowBtn,
      overflowRow
    )
    expect(overflowRes.delta * dir).toBeGreaterThanOrEqual(7)

    // 4. TreeList expand chevron inside a hovered tree row
    await page.goto("/demo/policies", { waitUntil: "networkidle" })
    await setMode(page, mode)
    const chevron = page.locator('[data-slot="tree-row"] button').first()
    await expect(chevron).toBeVisible()
    const treeRow = chevron.locator(
      'xpath=ancestor::*[@data-slot="tree-row"][1]'
    )
    const chevronRes = await measureHoverContrast(page, chevron, treeRow)
    expect(chevronRes.delta * dir).toBeGreaterThanOrEqual(7)
  })
}
