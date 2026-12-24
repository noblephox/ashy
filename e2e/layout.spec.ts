import AxeBuilder from "@axe-core/playwright"
import { expect, test, type Page } from "@playwright/test"

import { DEMO_ROUTES } from "./routes"

test.skip(
  ({ isMobile }) => isMobile,
  "Layout spec explicitly sweeps desktop, narrow, and mobile viewports"
)

const ROUTES = [
  ...DEMO_ROUTES,
  "/foundations/layout",
  "/foundations/themes",
  "/layouts",
  "/widgets",
  "/components/buttons",
  "/components/inputs",
  "/components/selects",
  "/components/lists",
  "/components/data-display",
  "/components/overlays",
  "/components/feedback",
  "/components/navigation",
]

// Covers official VIEWPORT_FLOORS (375 mobile, 1024 desktop, 1440 standard, 1920 ultrawide).
const VIEWPORTS = [
  { name: "ultrawide", width: 1920, height: 1080 },
  { name: "desktop", width: 1440, height: 900 },
  { name: "desktop-floor", width: 1024, height: 800 },
  { name: "mobile-floor", width: 375, height: 812 },
] as const

async function setColorMode(
  page: Page,
  mode: "light" | "dark",
  theme?: string,
  baseURL = test.info().project.use.baseURL
) {
  if (baseURL) {
    await page
      .context()
      .addCookies([{ name: "ashy_mode", value: mode, url: baseURL }])
  }
  if (theme && baseURL) {
    await page.context().addCookies([
      {
        name: "ashy_theme",
        value: theme,
        url: baseURL,
      },
    ])
  }
  await page.addInitScript(
    ({ t }) => {
      if (t) window.localStorage.setItem("ashy:theme", t)
    },
    { t: theme }
  )
}

async function assertLayoutIntegrity(page: Page, route: string) {
  const report = await page.evaluate(() => {
    const issues: string[] = []
    const vw = window.innerWidth

    // 1. Page-level horizontal overflow
    if (document.documentElement.scrollWidth > vw + 1) {
      issues.push(
        `Page overflow: scrollWidth=${document.documentElement.scrollWidth} > innerWidth=${vw}`
      )
    }

    const main = document.querySelector("#main")
    if (main && main.scrollWidth > main.clientWidth + 1) {
      issues.push(
        `Main overflow: scrollWidth=${main.scrollWidth} > clientWidth=${main.clientWidth}`
      )
    }

    // 2. Card / aside / surface right-edge clipping for visible text/badges/buttons
    const containers = document.querySelectorAll(
      '[data-slot="card"], .surface, .surface-divided, aside'
    )
    for (const container of containers) {
      const cStyle = getComputedStyle(container)
      if (cStyle.display === "none" || cStyle.visibility === "hidden") continue
      if (
        cStyle.overflowX === "auto" ||
        cStyle.overflowX === "scroll" ||
        container.closest('[data-slot="table-container"], .code-block')
      ) {
        continue
      }
      const cRect = container.getBoundingClientRect()
      if (cRect.width === 0 || cRect.height === 0) continue

      const children = container.querySelectorAll(
        'dd, dt, [data-slot="badge"], [data-slot="tag"], button, a, h1, h2, h3'
      )
      for (const child of children) {
        if (
          child.closest(
            '[data-slot="table-container"], .code-block, [data-slot="scroll-area-viewport"], [data-slot="resizable-panel-group"]'
          )
        ) {
          continue
        }
        const style = getComputedStyle(child)
        if (style.display === "none" || style.visibility === "hidden") continue
        const r = child.getBoundingClientRect()
        if (r.width === 0 || r.height === 0) continue
        if (r.right > cRect.right + 2) {
          issues.push(
            `Clipped child <${child.tagName.toLowerCase()}> "${(child.textContent ?? "").trim().slice(0, 32)}": right=${Math.round(r.right)} > container=${Math.round(cRect.right)}`
          )
        }
      }
    }

    // 3. Short atomic tokens (<Tag> and <StatusBadge>) must stay on a single line
    const tags = document.querySelectorAll(
      '[data-slot="tag"], [data-slot="badge"]'
    )
    for (const tag of tags) {
      const style = getComputedStyle(tag)
      if (style.display === "none" || style.visibility === "hidden") continue
      const r = tag.getBoundingClientRect()
      if (r.height > 34) {
        issues.push(
          `Wrapped tag/badge "${(tag.textContent ?? "").trim().slice(0, 32)}": height=${Math.round(r.height)}px`
        )
      }
    }

    return issues
  })

  expect(report, `${route}:\n${report.join("\n")}`).toEqual([])
}

for (const mode of ["light", "dark"] as const) {
  for (const vp of VIEWPORTS) {
    test(`${mode} ${vp.name} (${vp.width}×${vp.height}): zero overflow, clipping, or wrapped badges`, async ({
      page,
    }) => {
      test.setTimeout(180_000)
      await setColorMode(page, mode)
      await page.setViewportSize({ width: vp.width, height: vp.height })
      await page.emulateMedia({ reducedMotion: "reduce" })

      for (const route of ROUTES) {
        await page.goto(route)
        await page.waitForLoadState("networkidle")
        if (mode === "dark") {
          await expect(page.locator("html")).toHaveClass(/\bdark\b/)
        } else {
          await expect(page.locator("html")).not.toHaveClass(/\bdark\b/)
        }
        await assertLayoutIntegrity(page, `${mode} ${vp.name} ${route}`)
      }
    })
  }
}

for (const theme of ["periwinkle", "ash", "marigold"] as const) {
  for (const mode of ["light", "dark"] as const) {
    test(`${theme} ${mode}: axe-core contrast & a11y on key demo routes`, async ({
      page,
      baseURL,
    }) => {
      await setColorMode(page, mode, theme, baseURL)
      await page.setViewportSize({ width: 1440, height: 900 })
      await page.emulateMedia({ reducedMotion: "reduce" })

      for (const route of ["/demo", "/demo/items/item-010", "/demo/settings"]) {
        await page.goto(route)
        await page.waitForLoadState("networkidle")
        await expect(page.locator("html")).toHaveAttribute("data-theme", theme)
        const results = await new AxeBuilder({
          page: page as unknown as ConstructorParameters<
            typeof AxeBuilder
          >[0]["page"],
        }).analyze()
        const serious = results.violations.filter((v) =>
          ["serious", "critical"].includes(v.impact ?? "")
        )
        expect(
          serious,
          `${theme} ${mode} ${route}:\n${JSON.stringify(serious, null, 2)}`
        ).toEqual([])
      }
    })
  }
}

test("item detail keeps atomic ID unbroken and places status badge beside title (not under action buttons)", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto("/demo/items/item-010")
  await page.waitForLoadState("networkidle")

  const idCell = page.locator("aside dd", { hasText: "item-010" }).first()
  await expect(idCell).toBeVisible()
  const idBox = await idCell.boundingBox()
  expect(idBox).not.toBeNull()
  expect(idBox!.height).toBeLessThanOrEqual(28)

  // Verify status badge sits on the same row as <h1>, not stacked below action buttons.
  const h1 = page.locator("main h1").first()
  const badge = page.locator('main [data-slot="badge"]').first()
  const deleteBtn = page.getByRole("button", { name: "Delete" }).first()
  const [h1Box, badgeBox, btnBox] = await Promise.all([
    h1.boundingBox(),
    badge.boundingBox(),
    deleteBtn.boundingBox(),
  ])
  expect(h1Box).not.toBeNull()
  expect(badgeBox).not.toBeNull()
  expect(btnBox).not.toBeNull()
  // Badge vertically aligns with <h1> and stays left of the right-aligned action buttons.
  expect(Math.abs(badgeBox!.y - h1Box!.y)).toBeLessThanOrEqual(16)
  expect(badgeBox!.x + badgeBox!.width).toBeLessThan(btnBox!.x)
})

test("NumberField on /demo/settings allows keyboard clearing without snapping to 0 and respects min=7", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto("/demo/settings")
  await page.waitForLoadState("networkidle")

  const retention = page.getByRole("textbox", { name: "Audit retention" })
  await retention.click()
  await retention.press("ControlOrMeta+a")
  await retention.press("Backspace")
  await expect(retention).toHaveValue("")

  await retention.fill("7")
  await retention.blur()
  await expect(retention).toHaveValue("7")
})

test("leave guard opens LeaveGuardDialog on dirty form navigation", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto("/demo/items/new")
  await page.waitForLoadState("networkidle")

  await page.getByLabel("Name").fill("test-guard-item")
  await page.getByRole("button", { name: "Cancel" }).click()

  const dialog = page.getByRole("alertdialog")
  await expect(dialog).toBeVisible()
  await expect(dialog).toContainText("Leave without saving?")
  await dialog.getByRole("button", { name: "Keep editing" }).click()
  await expect(dialog).toBeHidden()
})

test("overlays reserve title clearance and transition real CSS translate/scale properties", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto("/components/overlays")
  await page.waitForLoadState("networkidle")

  // The one Sheet left is the phone sidebar: it slides (`translate`).
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole("button", { name: "Toggle Sidebar" }).first().click()
  const sheet = page.locator(
    '[data-slot="sheet-content"][data-sidebar="sidebar"][data-mobile="true"]'
  )
  await expect(sheet).toBeVisible()
  const sheetTransition = await sheet.evaluate((el) => ({
    prop: getComputedStyle(el).transitionProperty,
    dur: parseFloat(getComputedStyle(el).transitionDuration) * 1000,
  }))
  expect(sheetTransition.prop).toContain("translate")
  expect(sheetTransition.dur).toBeGreaterThanOrEqual(150)
  await page.keyboard.press("Escape")
  await expect(sheet).toBeHidden()
  await page.setViewportSize({ width: 1440, height: 900 })

  // Real Dialog with visible close button: title never overlaps close button and aligns vertically.
  await page.getByRole("button", { name: "Open dialog" }).click()
  const dialog = page.locator('[data-slot="dialog-content"]')
  await expect(dialog).toBeVisible()
  const dialogTitle = dialog.locator('[data-slot="dialog-title"]')
  const dialogClose = dialog.locator('[data-slot="dialog-close"]').first()
  await expect(dialogClose).toBeVisible()
  const [dTitleBox, dCloseBox] = await Promise.all([
    dialogTitle.boundingBox(),
    dialogClose.boundingBox(),
  ])
  expect(dTitleBox).not.toBeNull()
  expect(dCloseBox).not.toBeNull()
  expect(dTitleBox!.x + dTitleBox!.width).toBeLessThanOrEqual(dCloseBox!.x + 1)
  expect(
    Math.abs(
      dTitleBox!.y +
        dTitleBox!.height / 2 -
        (dCloseBox!.y + dCloseBox!.height / 2)
    )
  ).toBeLessThanOrEqual(2)
  await page.keyboard.press("Escape")
  await expect(dialog).toBeHidden()

  // ConfirmDialog must transition `scale` and `opacity` (not dropped `transform`).
  await page.getByRole("button", { name: "Delete schedule" }).click()
  const confirm = page.locator('[data-slot="alert-dialog-content"]')
  await expect(confirm).toBeVisible()
  const confirmTransition = await confirm.evaluate((el) => ({
    prop: getComputedStyle(el).transitionProperty,
    dur: parseFloat(getComputedStyle(el).transitionDuration) * 1000,
  }))
  expect(confirmTransition.prop).toContain("scale")
  expect(confirmTransition.prop).toContain("opacity")
  expect(confirmTransition.dur).toBeGreaterThanOrEqual(100)
  await page.keyboard.press("Escape")
  await expect(confirm).toBeHidden()

  // Alert action button must never intersect alert title/description on /components/feedback.
  await page.goto("/components/feedback")
  await page.waitForLoadState("networkidle")
  const alertOverlap = await page.evaluate(() => {
    const alerts = document.querySelectorAll('[data-slot="alert"]')
    for (const alert of alerts) {
      const action = alert.querySelector('[data-slot="alert-action"]')
      const desc = alert.querySelector('[data-slot="alert-description"]')
      if (!action || !desc) continue
      const a = action.getBoundingClientRect()
      const d = desc.getBoundingClientRect()
      if (a.width === 0 || d.width === 0) continue
      const overlapX = a.left < d.right && d.left < a.right
      const overlapY = a.top < d.bottom && d.top < a.bottom
      if (overlapX && overlapY) return true
    }
    return false
  })
  expect(alertOverlap).toBe(false)
})

test("structural alignment invariants: checkboxes, FormBar gutter, SidebarHeader height, FormBar buttons", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })

  // 1. SidebarHeader gives generous edge breathing (16px horizontal, >= 56px tall)
  // while the top <header> stays 50px.
  await page.goto("/demo")
  await page.waitForLoadState("networkidle")
  const [sidebarHeaderBox, topHeaderBox] = await Promise.all([
    page.locator('[data-slot="sidebar-header"]').boundingBox(),
    page.locator("header").first().boundingBox(),
  ])
  expect(sidebarHeaderBox).not.toBeNull()
  expect(topHeaderBox).not.toBeNull()
  expect(sidebarHeaderBox!.height).toBeGreaterThanOrEqual(56)

  // 1b. Expanded ProductMark & OperatorBadge sit 16px from the left edge; in the
  // collapsed 48px icon rail they glide to 8px centered without cropping or remounting nav buttons.
  const expandedPositions = await page.evaluate(() => {
    const logo = document.querySelector<HTMLElement>(
      '[data-slot="sidebar-header"] .size-8'
    )
    const avatar = document.querySelector<HTMLElement>(
      '[data-slot="sidebar-footer"] [data-slot="avatar"]'
    )
    const navBtn = document.querySelector<HTMLElement>(
      '[data-slot="sidebar-menu-button"]'
    )
    if (navBtn)
      (window as unknown as Record<string, unknown>).__navBtnRef = navBtn
    return {
      logoX: logo?.getBoundingClientRect().x ?? 0,
      avatarX: avatar?.getBoundingClientRect().x ?? 0,
    }
  })
  expect(expandedPositions.logoX).toBeGreaterThanOrEqual(15)
  expect(expandedPositions.avatarX).toBeGreaterThanOrEqual(15)
  await page.getByRole("button", { name: "Toggle Sidebar" }).click()
  await expect(page.locator('[data-slot="sidebar"]').first()).toHaveAttribute(
    "data-state",
    "collapsed"
  )
  await expect(page.locator('[data-sidebar-transitioning="true"]')).toHaveCount(
    0
  )
  await expect
    .poll(() =>
      page
        .locator('[data-slot="sidebar-header"] .size-8')
        .first()
        .evaluate((el) => el.getBoundingClientRect().x)
    )
    .toBeLessThanOrEqual(9.5)
  const railMetrics = await page.evaluate(() => {
    const logoChild = document.querySelector<HTMLElement>(
      '[data-slot="sidebar-header"] .size-8'
    )
    const logoParent = logoChild?.parentElement ?? null
    const avatarChild = document.querySelector<HTMLElement>(
      '[data-slot="sidebar-footer"] [data-slot="avatar"]'
    )
    const avatarParent = avatarChild?.parentElement ?? null
    const navBtn = document.querySelector<HTMLElement>(
      '[data-slot="sidebar-menu-button"]'
    )
    if (!logoChild || !logoParent || !avatarChild || !avatarParent) return null
    const lc = logoChild.getBoundingClientRect()
    const lp = logoParent.getBoundingClientRect()
    const ac = avatarChild.getBoundingClientRect()
    const ap = avatarParent.getBoundingClientRect()
    return {
      logoParentWidth: lp.width,
      logoChildWidth: lc.width,
      logoRightOverflow: lc.right - lp.right,
      logoX: lc.x,
      avatarParentWidth: ap.width,
      avatarChildWidth: ac.width,
      avatarRightOverflow: ac.right - ap.right,
      avatarX: ac.x,
      navBtnPreserved:
        navBtn !== null &&
        navBtn === (window as unknown as Record<string, unknown>).__navBtnRef,
    }
  })
  expect(railMetrics).not.toBeNull()
  expect(railMetrics!.logoParentWidth).toBeGreaterThanOrEqual(31.9)
  expect(railMetrics!.logoChildWidth).toBeGreaterThanOrEqual(31.9)
  expect(railMetrics!.logoRightOverflow).toBeLessThanOrEqual(0.1)
  expect(railMetrics!.avatarParentWidth).toBeGreaterThanOrEqual(31.9)
  expect(railMetrics!.avatarChildWidth).toBeGreaterThanOrEqual(31.9)
  expect(railMetrics!.avatarRightOverflow).toBeLessThanOrEqual(0.1)
  expect(railMetrics!.logoX).toBeGreaterThanOrEqual(7)
  expect(railMetrics!.logoX).toBeLessThanOrEqual(9.5)
  expect(railMetrics!.avatarX).toBeGreaterThanOrEqual(7)
  expect(railMetrics!.avatarX).toBeLessThanOrEqual(9.5)
  expect(railMetrics!.navBtnPreserved).toBe(true)
  await page.getByRole("button", { name: "Toggle Sidebar" }).click()
  await page.waitForTimeout(250)

  // 2. Select Mode: no checkboxes until "Select"; then each row has a box
  // (the head has none: the bar's chip selects a page), rows don't grow, and
  // the BulkBar floats over the page foot without moving anything above the
  // table.
  await page.goto("/demo/items")
  await page.waitForLoadState("networkidle")
  await expect(page.locator('tbody [role="checkbox"]')).toHaveCount(0)
  const normalRowHeights = await page.evaluate(() =>
    Array.from(document.querySelectorAll("tbody tr")).map((r) =>
      Math.round(r.getBoundingClientRect().height)
    )
  )
  const stripBox = await page.locator('[data-slot="table-strip"]').boundingBox()
  const tableTop = (await page.locator("thead").boundingBox())!.y
  // Right-clicking any row enters Select Mode and selects that row directly.
  await page.locator("tbody tr").first().click({ button: "right" })
  await expect(page.locator('thead [role="checkbox"]')).toHaveCount(0)
  await expect(page.locator('tbody [role="checkbox"]').first()).toBeVisible()
  const selectRowHeights = await page.evaluate(() =>
    Array.from(document.querySelectorAll("tbody tr")).map((r) =>
      Math.round(r.getBoundingClientRect().height)
    )
  )
  // Select Mode truncates wrapped cells so rows never grow taller when checkboxes appear.
  selectRowHeights.forEach((h, i) => {
    expect(h).toBeLessThanOrEqual(normalRowHeights[i] + 1)
  })
  // The bar is anchored to the shell's foot from the moment Select Mode starts...
  const bulkBar = page.getByRole("region", { name: "Bulk actions" })
  await expect(bulkBar).toBeVisible()
  expect(
    await bulkBar.evaluate((el) => Boolean(el.closest("#shell-foot")))
  ).toBe(true)
  await expect(bulkBar).toContainText("1 item selected")
  // ...and clicking another row ticks it and increments the count.
  await page.locator("tbody tr [data-row-link]").nth(1).click()
  await expect(bulkBar).toContainText("2 items selected")
  // Filters and table head have not moved or resized.
  const stripAfter = await page
    .locator('[data-slot="table-strip"]')
    .boundingBox()
  expect(stripAfter).toEqual(stripBox)
  expect(
    Math.abs((await page.locator("thead").boundingBox())!.y - tableTop)
  ).toBeLessThanOrEqual(1)
  await page.getByRole("button", { name: "Done", exact: true }).click()
  await expect(page.locator('tbody [role="checkbox"]')).toHaveCount(0)
  await expect(bulkBar).toHaveCount(0)

  // 3. FormBar inner right edge aligns with the form's right edge on /demo/settings.
  await page.goto("/demo/settings")
  await page.waitForLoadState("networkidle")
  const [settingsBox, saveBtnBox] = await Promise.all([
    page.locator('[data-slot="form-grid"]').boundingBox(),
    page.getByRole("button", { name: "Save settings" }).boundingBox(),
  ])
  expect(settingsBox).not.toBeNull()
  expect(saveBtnBox).not.toBeNull()
  const formRight = settingsBox!.x + settingsBox!.width
  const saveRight = saveBtnBox!.x + saveBtnBox!.width
  expect(Math.abs(saveRight - formRight)).toBeLessThanOrEqual(1.5)

  // 3b. Switch rows on /demo/settings top-align the Switch to the label (items-start, not vertically centered across 2 lines).
  const switchRow = page
    .locator('[data-slot="field"]', { hasText: "Daily summary digest" })
    .first()
  const switchLabel = switchRow.locator('[data-slot="field-label"]').first()
  const switchControl = switchRow.locator('[data-slot="switch"]').first()
  const [rowBox, labelBox, swBox] = await Promise.all([
    switchRow.boundingBox(),
    switchLabel.boundingBox(),
    switchControl.boundingBox(),
  ])
  expect(rowBox).not.toBeNull()
  expect(labelBox).not.toBeNull()
  expect(swBox).not.toBeNull()
  expect(Math.abs(swBox!.y - labelBox!.y)).toBeLessThanOrEqual(4)
  expect(swBox!.y + swBox!.height / 2).toBeLessThan(
    rowBox!.y + rowBox!.height / 2
  )

  // 4. FormBar Cancel and Create item buttons have equal heights on /demo/items/new,
  // and the Create form fills the page (no right-hand void).
  await page.goto("/demo/items/new")
  await page.waitForLoadState("networkidle")
  const [cancelBox, createBox, createFormBox] = await Promise.all([
    page.getByRole("button", { name: "Cancel" }).boundingBox(),
    page.getByRole("button", { name: "Create item" }).boundingBox(),
    page.locator('[data-slot="form-grid"]').boundingBox(),
  ])
  expect(cancelBox).not.toBeNull()
  expect(createBox).not.toBeNull()
  expect(createFormBox).not.toBeNull()
  expect(Math.abs(cancelBox!.height - createBox!.height)).toBeLessThanOrEqual(
    0.5
  )
  expect(
    Math.abs(
      createBox!.x +
        createBox!.width -
        (createFormBox!.x + createFormBox!.width)
    )
  ).toBeLessThanOrEqual(1.5)

  // 4b. An edited field on /demo/items/item-010/edit says what it was.
  await page.goto("/demo/items/item-010/edit")
  await page.waitForLoadState("networkidle")
  await page.getByLabel("Description").fill("Updated operational summary")
  await expect(
    page.locator('[data-name="description"] [data-slot="field-was"]')
  ).toContainText(/^Was Managed/)

  // 5. Warm route navigation does not blink PageFrame with opacity-0 animation,
  // and animate-skeleton-in enforces the 150ms CSS reveal delay (both fill-mode).
  const loadingMotion = await page.evaluate(() => {
    const frame = document.querySelector<HTMLElement>("#main > div")
    const frameAnim = frame ? getComputedStyle(frame).animationName : null
    const probe = document.createElement("div")
    probe.className = "animate-skeleton-in"
    document.body.appendChild(probe)
    const cs = getComputedStyle(probe)
    const result = {
      frameAnim,
      skeletonAnim: cs.animationName,
      skeletonDelayMs: parseFloat(cs.animationDelay) * 1000,
      skeletonFill: cs.animationFillMode,
    }
    probe.remove()
    return result
  })
  expect(loadingMotion.frameAnim).toBe("none")
  expect(loadingMotion.skeletonAnim).toBe("skeleton-reveal")
  expect(loadingMotion.skeletonDelayMs).toBe(150)
  expect(loadingMotion.skeletonFill).toBe("both")

  // Under prefers-reduced-motion: reduce, skeleton reveal preserves its 150ms
  // delay while collapsing duration to instant snap (<= 1ms).
  await page.emulateMedia({ reducedMotion: "reduce" })
  const reducedMotion = await page.evaluate(() => {
    const probe = document.createElement("div")
    probe.className = "animate-skeleton-in"
    document.body.appendChild(probe)
    const cs = getComputedStyle(probe)
    const result = {
      skeletonAnim: cs.animationName,
      skeletonDelayMs: parseFloat(cs.animationDelay) * 1000,
      skeletonDurationMs: parseFloat(cs.animationDuration) * 1000,
    }
    probe.remove()
    return result
  })
  await page.emulateMedia({ reducedMotion: "no-preference" })
  expect(reducedMotion.skeletonAnim).toBe("skeleton-reveal")
  expect(reducedMotion.skeletonDelayMs).toBe(150)
  expect(reducedMotion.skeletonDurationMs).toBeLessThanOrEqual(1)
})

test("Calendar popover has content-sized trigger, double-arrow header, and left-rail quick actions", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto("/components/selects")
  await page.waitForLoadState("networkidle")
  await page.evaluate(() => document.fonts.ready)

  const trigger = page.getByRole("button", { name: "Due" })
  await expect(trigger).toBeVisible()
  await expect
    .poll(() =>
      trigger.evaluate((el) =>
        Object.keys(el).some(
          (k) => k.startsWith("__reactProps$") || k.startsWith("__reactFiber$")
        )
      )
    )
    .toBe(true)
  await trigger.hover()
  const initialTrigBox = await trigger.boundingBox()
  expect(initialTrigBox).not.toBeNull()
  // Content-sized w-auto trigger: fits "Nov 18, 2026" + inline clear button cleanly without reserved fixed dead space.
  expect(initialTrigBox!.width).toBeGreaterThanOrEqual(115)
  expect(initialTrigBox!.width).toBeLessThan(172)

  // Button has no pressed scale animation and activates on release (mouse up).
  await page.mouse.down()
  const calendar = page.locator('[data-slot="calendar"]').first()
  await expect(calendar).toHaveCount(0)
  const scaleWhilePressed = await trigger.evaluate(
    (el) => getComputedStyle(el).scale
  )
  expect(scaleWhilePressed).toBe("none")
  await page.mouse.up()
  await expect(calendar).toBeVisible()
  await expect
    .poll(async () => Math.round((await calendar.boundingBox())?.width ?? 0))
    .toBe(294)

  // Double-arrow header (`« ‹  November 2026  › »`) with zero native <select>.
  await expect(calendar.locator("select")).toHaveCount(0)
  const header = calendar.locator('[data-slot="calendar-header"]')
  await expect(header).toContainText("November 2026")
  await header.getByRole("button", { name: "Next year" }).click()
  await expect(header).toContainText("November 2027")
  await header.getByRole("button", { name: "Previous year" }).click()
  await expect(header).toContainText("November 2026")

  // Left sidemenu shows quick actions + Apply only (no Clear / Cancel buttons).
  const popover = page.locator('[data-slot="popover-content"]').first()
  for (const label of [
    "Yesterday",
    "Today",
    "Tomorrow",
    "7 days ago",
    "In 7 days",
    "In 30 days",
    "Apply",
  ]) {
    await expect(
      popover.getByRole("button", { name: label, exact: true })
    ).toBeVisible()
  }
  await expect(
    popover.getByRole("button", { name: "Clear", exact: true })
  ).toHaveCount(0)
  await expect(
    popover.getByRole("button", { name: "Cancel", exact: true })
  ).toHaveCount(0)

  // Selecting a calendar day stages until Apply (Escape discards); quick presets commit in 1 click.
  await calendar.locator('button[data-day="2026-11-20"]').click()
  await expect(trigger).toContainText("18 Nov 2026")
  await page.keyboard.press("Escape")
  await expect(trigger).toContainText("18 Nov 2026")

  await trigger.click()
  await popover.getByRole("button", { name: "In 7 days", exact: true }).click()
  await expect(trigger).toContainText("25 Nov 2026")
  const nextTrigBox = await trigger.boundingBox()
  expect(
    Math.abs(nextTrigBox!.width - initialTrigBox!.width)
  ).toBeLessThanOrEqual(4)
})

test("Segmented indicator retains 150ms slide transition on value change", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto("/components/navigation")
  await page.waitForLoadState("networkidle")

  const seg = page.locator('[data-slot="segmented"]').first()
  const indicator = seg.locator('[data-slot="segmented-indicator"]')
  await expect(indicator).toBeVisible()
  const unselected = seg.locator('[role="radio"][aria-checked="false"]').first()
  await expect(unselected).toBeVisible()
  await unselected.click()

  // Wait > 2 frames so any spurious ResizeObserver callback would have fired.
  await page.waitForTimeout(40)
  await expect
    .poll(() =>
      indicator.evaluate((el) => getComputedStyle(el).transitionProperty)
    )
    .toContain("transform")
  const transition = await indicator.evaluate((el) => {
    const cs = getComputedStyle(el)
    return {
      prop: cs.transitionProperty,
      dur: parseFloat(cs.transitionDuration) * 1000,
    }
  })
  expect(transition.prop).toContain("transform")
  expect(transition.dur).toBeGreaterThanOrEqual(100)
})

test("TimeSeries chart tooltip renders on pointer hover", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto("/demo")
  await page.waitForLoadState("networkidle")

  // The throughput chart, not the KPI cards' trend lines above it (those are
  // decorative and have no tooltip).
  const card = page
    .locator('[data-widget="chart-card"]')
    .filter({ hasText: "Request throughput" })
  const surface = card.locator(".recharts-surface").first()
  await expect(surface).toBeVisible()
  await surface.scrollIntoViewIfNeeded()
  const box = await surface.boundingBox()
  expect(box).not.toBeNull()

  await page.mouse.move(box!.x + box!.width * 0.5, box!.y + box!.height * 0.5)
  const tooltip = card.locator(".recharts-tooltip-wrapper").first()
  await expect(tooltip).toBeVisible()
  await expect(tooltip).not.toHaveText("")
})

test("Responsive tables keep 0px horizontal overflow and the table's own controls row stays one 32px line across viewports & sidebar toggles", async ({
  page,
}) => {
  await page.goto("/demo/items")
  await page.waitForLoadState("networkidle")

  for (const vp of [
    { width: 1440, height: 900 },
    { width: 1200, height: 800 },
    { width: 1024, height: 800 },
    { width: 900, height: 800 },
  ]) {
    await page.setViewportSize(vp)
    await page.waitForTimeout(120)

    const metrics = await page.evaluate(() => {
      const container = document.querySelector<HTMLElement>(
        '[data-slot="table-container"]'
      )
      const footRow = document.querySelector<HTMLElement>(
        '[data-slot="table-foot"]'
      )
      const firstCell = document.querySelector<HTMLElement>("tbody tr td")
      return {
        tableOverflow: container
          ? Math.max(0, container.scrollWidth - container.clientWidth)
          : 0,
        footRowHeight: footRow
          ? Math.round(footRow.getBoundingClientRect().height)
          : 0,
        primaryCellWidth: firstCell
          ? Math.round(firstCell.getBoundingClientRect().width)
          : 0,
      }
    })
    expect(metrics.tableOverflow).toBeLessThanOrEqual(1)
    // The bottom pagination row is a single 32px line; filters above the table
    // wrap onto as many rows as they need.
    expect(metrics.footRowHeight).toBeLessThanOrEqual(34)
    // Primary Name column must never be crushed even at 1024px (lg) with expanded sidebar.
    expect(metrics.primaryCellWidth).toBeGreaterThanOrEqual(180)
  }

  // Every filter is always on screen: at 1024×800 every pill stays visible
  // across 1+ compact wrapping rows.
  await page.setViewportSize({ width: 1024, height: 800 })
  await page.waitForTimeout(150)
  for (const pill of await page
    .locator('[data-slot="filter-field"], [data-slot="filter-toggle"]')
    .all()) {
    await expect(pill).toBeVisible()
  }
  expect(
    await page
      .locator('[data-slot="filter-bar"]')
      .evaluate((el) => Math.round(el.getBoundingClientRect().height))
  ).toBeGreaterThanOrEqual(32)

  // The bottom footer height stays stable during sidebar collapse/expand at 1200×800.
  await page.setViewportSize({ width: 1200, height: 800 })
  await page.waitForTimeout(120)
  const beforeH = await page
    .locator('[data-slot="table-foot"]')
    .evaluate((el) => Math.round(el.getBoundingClientRect().height))
  await page.getByRole("button", { name: "Toggle Sidebar" }).click()
  await page.waitForTimeout(250)
  const afterH = await page
    .locator('[data-slot="table-foot"]')
    .evaluate((el) => Math.round(el.getBoundingClientRect().height))
  expect(Math.abs(afterH - beforeH)).toBeLessThanOrEqual(2)
  await page.getByRole("button", { name: "Toggle Sidebar" }).click()
  await page.waitForTimeout(250)
})

test("DateRangeField renders unified single-month calendar with left-rail presets and Apply/Clear/Cancel", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto("/components/selects")
  await page.waitForLoadState("networkidle")

  const trigger = page.getByRole("button", { name: "Window" })
  await expect(trigger).toBeVisible()
  await trigger.scrollIntoViewIfNeeded()

  await trigger.click()
  const rangeCal = page
    .locator('[data-slot="unified-calendar"][data-mode="range"]')
    .first()
  await expect(rangeCal).toBeVisible()
  // Single calendar widget (1 month header, not 2 side-by-side calendars).
  await expect(rangeCal.locator('[data-slot="calendar-header"]')).toHaveCount(1)

  // A ready-made range applies and closes at once (no Clear/Cancel buttons in rail).
  await expect(
    rangeCal.getByRole("button", { name: "Clear", exact: true })
  ).toHaveCount(0)
  await expect(
    rangeCal.getByRole("button", { name: "Cancel", exact: true })
  ).toHaveCount(0)
  await rangeCal.getByRole("button", { name: "Last 7d", exact: true }).click()
  await expect(rangeCal).toHaveCount(0)
  await expect(trigger).toContainText("12–18 Nov 2026")
})

async function openTableChrome(page: Page, query = "") {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await page.setViewportSize({ width: 1920, height: 800 })
  await page.goto(`/demo/items${query}`)
  await page.waitForLoadState("networkidle")
}

test("Table chrome: filters-only top strip, tight bottom pager, paging keeps the scroll position", async ({
  page,
}) => {
  await openTableChrome(page)

  // 1. Clean top surface (filters only), tight bottom pager under the table card.
  await expect(page.locator("[data-pager]")).toHaveCount(1)
  const bands = await page.evaluate(() => {
    const strip = document.querySelector<HTMLElement>(
      '[data-slot="table-strip"]'
    )
    const filterBar = strip?.querySelector<HTMLElement>(
      '[data-slot="filter-bar"]'
    )
    const surface = document.querySelector<HTMLElement>(
      '[data-slot="list-table"] .surface'
    )
    const head = surface?.querySelector<HTMLElement>("thead")
    const foot = document.querySelector<HTMLElement>('[data-slot="table-foot"]')
    const pager = foot?.querySelector<HTMLElement>('[data-pager="bottom"]')
    const pageSize = foot?.querySelector<HTMLElement>(
      '[data-slot="page-size-select"]'
    )
    if (
      !strip ||
      !filterBar ||
      !surface ||
      !head ||
      !foot ||
      !pager ||
      !pageSize
    )
      return null
    const f = foot.getBoundingClientRect()
    const s = surface.getBoundingClientRect()
    const p = pager.getBoundingClientRect()
    const ps = pageSize.getBoundingClientRect()
    const pills = Array.from(
      filterBar.querySelectorAll<HTMLElement>('[data-slot="filter-field"]')
    )
    const prevBtn = pager.querySelector<HTMLElement>("[data-pager-prev]")
    const jumpEl = pager.querySelector<HTMLElement>("[data-pager-jump]")
    const nextBtn = pager.querySelector<HTMLElement>("[data-pager-next]")
    return {
      stripInSurface: surface.contains(strip),
      footInSurface: surface.contains(foot),
      topHasSelect: Boolean(
        strip.querySelector('[data-slot="select-mode-toggle"]')
      ),
      topHasColumns: Boolean(
        strip.querySelector('[data-slot="columns-trigger"]')
      ),
      topHasPager: Boolean(strip.querySelector('[data-slot="pager"]')),
      headOffset: Math.round(head.getBoundingClientRect().top - s.top),
      filterPillGap:
        pills.length >= 2
          ? Math.round(
              pills[1].getBoundingClientRect().left -
                pills[0].getBoundingClientRect().right
            )
          : 8,
      filterGap: Math.round(s.top - filterBar.getBoundingClientRect().bottom),
      footGap: Math.round(f.top - s.bottom),
      prevToRangeGap:
        prevBtn && jumpEl
          ? Math.round(
              jumpEl.getBoundingClientRect().left -
                prevBtn.getBoundingClientRect().right
            )
          : -1,
      rangeToNextGap:
        jumpEl && nextBtn
          ? Math.round(
              nextBtn.getBoundingClientRect().left -
                jumpEl.getBoundingClientRect().right
            )
          : -1,
      footHeight: Math.round(f.height),
      pagerCenterDelta: Math.round(
        Math.abs((p.left + p.right) / 2 - (f.left + f.right) / 2)
      ),
      pageSizeRight: Math.round(f.right - ps.right),
      pageSizeHeight: Math.round(ps.height),
      rowToEdge: Math.round(s.right - f.right),
      labelsAbove: document.querySelectorAll(
        '[data-slot="filter-bar"] label:not(.sr-only):not([data-slot="filter-toggle"])'
      ).length,
    }
  })
  expect(bands).not.toBeNull()
  expect(bands!.stripInSurface).toBe(false)
  expect(bands!.footInSurface).toBe(false)
  expect(bands!.topHasSelect).toBe(false)
  expect(bands!.topHasColumns).toBe(false)
  expect(bands!.topHasPager).toBe(false)
  expect(bands!.headOffset).toBeLessThanOrEqual(2)
  // Filter-pill gap, filter-to-table gap, and table-to-nav gap all match (8px);
  // 3-zone bottom bar: left meta, centered `< [range] >` (4px gaps), right rows-per-page pill.
  expect(bands!.filterPillGap).toBe(8)
  expect(bands!.filterGap).toBe(bands!.filterPillGap)
  expect(bands!.footGap).toBe(bands!.filterPillGap)
  expect(bands!.prevToRangeGap).toBe(4)
  expect(bands!.rangeToNextGap).toBe(4)
  expect(bands!.footHeight).toBeLessThanOrEqual(34)
  expect(bands!.pagerCenterDelta).toBeLessThanOrEqual(2)
  expect(bands!.pageSizeRight).toBe(0)
  expect(bands!.pageSizeHeight).toBe(32)
  expect(Math.abs(bands!.rowToEdge)).toBeLessThanOrEqual(1)
  expect(bands!.labelsAbove).toBe(0)

  // 2. Clicking Next / Prev keeps scroll position (no jump to top), and clicking
  //    the range opens Go-to-page popover to jump cleanly.
  await page.evaluate(() => {
    const main = document.getElementById("main")
    if (main) main.scrollTop = main.scrollHeight
  })
  const scrollBeforeNext = await page.evaluate(
    () => document.getElementById("main")?.scrollTop ?? 0
  )
  expect(scrollBeforeNext).toBeGreaterThan(0)
  await page.locator("[data-pager-next]").click()
  await expect(page).toHaveURL(/page=2/)
  await page.waitForLoadState("networkidle")
  const scrollAfterNext = await page.evaluate(
    () => document.getElementById("main")?.scrollTop ?? 0
  )
  expect(scrollAfterNext).toBeGreaterThan(0)
  await expect(page.locator("[data-pager-jump]")).toContainText("21–40 of 48")

  const jumpBtn = page.locator("[data-pager-jump]")
  await expect(jumpBtn).toBeVisible()
  await jumpBtn.click()
  const pop = page.locator('[data-slot="pager-jump-popover"]')
  await expect(pop).toBeVisible()
  await pop.getByLabel("Go to page").fill("3")
  await pop.getByRole("button", { name: "Go", exact: true }).click()
  await expect(page).toHaveURL(/page=3/)
  await page.waitForLoadState("networkidle")
  await expect(page.locator("[data-pager-jump]")).toContainText("41–48 of 48")
})

test("Table chrome: rows per page persists without the URL and returns to page 1", async ({
  page,
}) => {
  await openTableChrome(page, "?page=3")
  await expect(page.locator("[data-pager-jump]")).toContainText("41–48 of 48")

  // 2b. Rows-per-page selector persists via SSR cookie (keeps URL clean) & resets to page 1.
  const pageSizeTrigger = page.locator('[data-slot="page-size-select"]')
  await expect(pageSizeTrigger).toContainText("20 / page")
  await pageSizeTrigger.click()
  await page.getByRole("option", { name: "50 / page" }).click()
  await expect(page).not.toHaveURL(/pageSize=/)
  await page.waitForLoadState("networkidle")
  await expect(page.locator("[data-pager]")).toContainText("1–48 of 48")
  // Restore default 20 / page for subsequent checks.
  await pageSizeTrigger.click()
  await page.getByRole("option", { name: "20 / page" }).click()
  await page.waitForLoadState("networkidle")
  await expect(page.locator("[data-pager-jump]")).toContainText("1–20 of 48")
})

test("Table chrome: header right-click Columns, row right-click Select footer", async ({
  page,
}) => {
  await openTableChrome(page)

  // 3. Right-click table header -> Columns-only context menu matching filter font size.
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        document.getElementById("main")?.scrollTo({ top: 0 })
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
      })
  )
  await page
    .locator('[data-slot="list-table"] thead th')
    .first()
    .click({ button: "right" })
  const colsMenu = page.locator(
    '[data-slot="dropdown-menu-content"][data-columns-menu]'
  )
  await expect(colsMenu).toBeVisible()
  await expect(colsMenu).toContainText("Show columns")
  const menuItemFont = await colsMenu
    .locator('[role="checkbox"]')
    .first()
    .evaluate((el) => getComputedStyle(el).fontSize)
  const filterFont = await page
    .locator('[data-slot="filter-toggle"]')
    .first()
    .evaluate((el) => getComputedStyle(el).fontSize)
  expect(menuItemFont).toBe(filterFont)
  await page.keyboard.press("Escape")
  await expect(colsMenu).toHaveCount(0)

  // 4. Right-click any row -> directly selects row and opens the floating BulkBar
  // (selection chip, then the actions, then Done).
  await page
    .locator('[data-slot="list-table"] tbody tr')
    .first()
    .click({ button: "right" })
  const bulkBar = page.locator('#shell-foot [data-slot="bulk-bar"]')
  await expect(bulkBar).toBeVisible()
  await expect(bulkBar).toContainText("1 item selected")
  const footerZones = await bulkBar.evaluate((bar) => {
    const label = bar
      .querySelector('[data-slot="bulk-select"]')!
      .getBoundingClientRect()
    const pause = Array.from(bar.querySelectorAll("button"))
      .find((b) => b.textContent?.includes("Pause"))!
      .getBoundingClientRect()
    const done = Array.from(bar.querySelectorAll("button"))
      .find((b) => b.textContent?.trim() === "Done")!
      .getBoundingClientRect()
    return {
      labelLeft: label.left,
      pauseLeft: pause.left,
      doneLeft: done.left,
    }
  })
  expect(footerZones.labelLeft).toBeLessThan(footerZones.pauseLeft)
  expect(footerZones.pauseLeft).toBeLessThan(footerZones.doneLeft)
  await bulkBar.getByRole("button", { name: "Done", exact: true }).click()
  await expect(bulkBar).toHaveCount(0)
})

test("Table chrome: a filter set shows on its pill, with Reset beside the filters", async ({
  page,
}) => {
  await openTableChrome(page)

  // 5. Filter pills are as wide as their word, dropdown menus that fit their options with
  //    left checks, auto-search (>6 options), and equal × insets.
  await page.evaluate(() =>
    document.getElementById("main")?.scrollTo({ top: 0 })
  )
  await expect(page.locator('[data-slot="filter-reset"]')).toHaveCount(0)
  const togglePill = page.locator('[data-slot="filter-toggle"]')
  const toggleBox = togglePill.getByRole("checkbox")
  await togglePill.click()
  await expect(toggleBox).toHaveAttribute("aria-checked", "true")
  await expect(togglePill).toHaveAttribute("data-active", "true")
  await expect(page).toHaveURL(/attention=1/)
  await expect(page.locator('[data-slot="active-filter-chip"]')).toHaveCount(0)
  // One filter set is enough for Reset.
  await expect(page.locator('[data-slot="filter-reset"]')).toBeVisible()

  // Category dropdown (4 options -> no search, a menu as wide as its longest option,
  // no Clear footer inside widget).
  await page.locator("#demo-items-category").click()
  const catList = page.locator('[data-slot="select-content"][data-open]')
  await expect(catList).toBeVisible()
  await page.waitForTimeout(180)
  // Fits its options (e2e/filter-popups.spec.ts has the exact rule): well under the old fixed 208px.
  expect(
    await catList.evaluate((el) => Math.round((el as HTMLElement).offsetWidth))
  ).toBeLessThan(208)
  await expect(catList.getByRole("button", { name: /Clear/ })).toHaveCount(0)

  await page.getByRole("option", { name: /Billing/ }).click()
  await expect(page).toHaveURL(/category=billing/)
  const categoryPill = page.locator(
    '[data-slot="filter-field"]:has(#demo-items-category)'
  )
  await expect(categoryPill).toHaveAttribute("data-active", "true")
  const clearInsets = await categoryPill.evaluate((pill) => {
    const btn = pill.querySelector<HTMLElement>('[data-slot="filter-clear"]')!
    const p = pill.getBoundingClientRect()
    const b = btn.getBoundingClientRect()
    return {
      top: Math.round(b.top - p.top),
      bottom: Math.round(p.bottom - b.bottom),
      right: Math.round(p.right - b.right),
    }
  })
  expect(clearInsets.right).toBe(clearInsets.top)
  expect(clearInsets.right).toBe(clearInsets.bottom)

  // A filter's list stays open for more picks; the ticked box is at the left,
  // the count at the right.
  const billing = await catList
    .locator('[role="option"][aria-selected="true"]')
    .evaluate((opt) => ({
      box: opt
        .querySelector('[data-slot="option-checkbox"]')!
        .getBoundingClientRect().right,
      label: opt.querySelector(".truncate")!.getBoundingClientRect(),
      count: opt.querySelector(".tabular-nums")!.getBoundingClientRect().left,
    }))
  expect(billing.box).toBeLessThan(billing.label.left)
  expect(billing.count).toBeGreaterThan(billing.label.left)
  await page.keyboard.press("Escape")

  await expect(page.locator("#demo-items-category")).toContainText("Billing")
  await expect(page.locator("#demo-items-category")).toHaveAccessibleName(
    "Category: Billing"
  )
  // Filters set: Reset shows, pinned to the strip's right end (e2e/filter-reset.spec.ts).
  await expect(page.locator('[data-slot="filter-reset"]')).toBeVisible()
})

test("Table chrome: filter lists fit their options, and a pill's own × clears only that filter", async ({
  page,
}) => {
  await openTableChrome(page, "?attention=1&category=billing")
  const categoryPill = page.locator(
    '[data-slot="filter-field"]:has(#demo-items-category)'
  )
  await expect(categoryPill).toHaveAttribute("data-active", "true")

  // Status dropdown (multi-select -> fitted menu with left checkboxes, no Select all / Clear footer).
  await page.locator("#demo-items-status").click()
  const statusList = page.locator('[data-slot="select-content"][data-open]')
  await expect(statusList).toBeVisible()
  await expect(statusList.locator('[data-slot="option-checkbox"]')).toHaveCount(
    4
  )
  await expect(
    statusList.getByRole("button", { name: "Select all" })
  ).toHaveCount(0)
  await expect(
    statusList.getByRole("button", { name: "Clear status" })
  ).toHaveCount(0)
  await page.keyboard.press("Escape")

  // Owner dropdown (12 owners -> triggers auto-search + always-visible DOM scrollbar thumb, no Clear footer).
  await page.locator("#demo-items-owner").click()
  const ownerList = page.locator('[data-slot="select-content"][data-open]')
  await expect(ownerList).toBeVisible()
  await expect(
    ownerList.getByRole("searchbox", { name: "Search owner" })
  ).toBeVisible()
  await expect(ownerList.locator('[role="option"]')).toHaveCount(12)
  const ownerThumb = ownerList.locator('[data-slot="scroll-area-thumb"]')
  await expect(ownerThumb).toBeVisible()
  const ownerThumbBox = await ownerThumb.boundingBox()
  expect(ownerThumbBox).not.toBeNull()
  expect(ownerThumbBox!.height).toBeGreaterThan(20)
  await expect(ownerList.getByRole("button", { name: /Clear/ })).toHaveCount(0)
  await page.keyboard.press("Escape")

  // Updated date-range filter grows to fit "Nov 29 – Dec 05, 2026" without truncation
  // and formats single-digit days with leading zero ("05").
  await page.locator("#demo-items-updated").click()
  const updatedCal = page.locator('[data-slot="unified-calendar"]')
  await expect(updatedCal).toBeVisible()
  await updatedCal.getByRole("button", { name: "Last 7d", exact: true }).click()
  await expect(updatedCal).toHaveCount(0)
  await expect(page.locator("#demo-items-updated")).toContainText(
    "29 Nov – 05 Dec 2026"
  )
  const dateTruncated = await page
    .locator("#demo-items-updated .truncate")
    .evaluate((el) => el.scrollWidth > el.clientWidth + 1)
  expect(dateTruncated).toBe(false)
  await page.getByRole("button", { name: "Clear Updated filter" }).click()

  // The pill's own × clears that filter and hands focus back to the pill;
  // Reset stays while another filter ("Needs attention") is still set.
  await page.getByRole("button", { name: "Clear Category filter" }).click()
  await expect(page).not.toHaveURL(/category=/)
  await expect(categoryPill).not.toHaveAttribute("data-active", "true")
  await expect(page.locator("#demo-items-category")).toBeFocused()
  await expect(page.locator('[data-slot="filter-reset"]')).toBeVisible()
})

test("Above-table controls hold together on every desktop width, set or unset", async ({
  page,
}) => {
  test.slow()
  const routes = [
    "/demo/items",
    "/demo/items?status=degraded&category=billing&owner=Priya%20Nair&attention=1",
    "/demo/activity?from=2026-12-01&to=2026-12-05",
    "/demo/rules",
  ]
  for (const route of routes) {
    await page.setViewportSize({ width: 1440, height: 800 })
    await page.goto(route, { waitUntil: "networkidle" })
    for (const width of [768, 900, 1024, 1280, 1440, 1920]) {
      await page.setViewportSize({ width, height: 800 })
      await page.waitForTimeout(150)
      const row = await page.evaluate(() => {
        const strip = document.querySelector<HTMLElement>(
          '[data-slot="table-strip"]'
        )!
        const foot = document.querySelector<HTMLElement>(
          '[data-slot="table-foot"]'
        )
        const s = strip.getBoundingClientRect()
        const controls = Array.from(
          strip.querySelectorAll<HTMLElement>(
            '[data-slot="search-input"],[data-slot="filter-field"],[data-slot="filter-toggle"],[data-slot="filter-reset"],[data-slot="segmented"]'
          )
        )
        const boxes = controls.map((el) => el.getBoundingClientRect())
        const search = strip.querySelector<HTMLElement>(
          '[data-slot="search-input"]'
        )!
        return {
          // Nothing hidden, nothing cut by the edge, nothing overlapping.
          hidden: controls.filter((el) => el.getClientRects().length === 0)
            .length,
          strays: boxes.filter(
            (b) => b.right > s.right + 1 || b.left < s.left - 1
          ).length,
          overlaps: boxes.filter((a, i) =>
            boxes.some(
              (b, j) =>
                j > i &&
                a.left < b.right - 1 &&
                b.left < a.right - 1 &&
                a.top < b.bottom - 1 &&
                b.top < a.bottom - 1
            )
          ).length,
          footHeight: foot
            ? Math.round(foot.getBoundingClientRect().height)
            : 0,
          searchWidth: Math.round(search.getBoundingClientRect().width),
          pageOverflow:
            document.documentElement.scrollWidth -
            document.documentElement.clientWidth,
        }
      })
      const where = `${route} @ ${width}px`
      expect(row.hidden, where).toBe(0)
      expect(row.strays, where).toBe(0)
      expect(row.overlaps, where).toBe(0)
      expect(row.footHeight, where).toBeLessThanOrEqual(34)
      // The search holds one width per screen size: it never grows or shrinks with the row.
      expect(row.searchWidth, where).toBe(width < 1024 ? 240 : 312)
      expect(row.pageOverflow, where).toBeLessThanOrEqual(0)
    }
  }
})

test("CardStack and KpiCardGrid keep 12px desktop and 8px phone card-block gaps on /demo", async ({
  page,
}) => {
  for (const [width, height, expected] of [
    [1440, 900, 12],
    [375, 812, 8],
  ] as const) {
    await page.setViewportSize({ width, height })
    await page.goto("/demo", { waitUntil: "networkidle" })
    const gaps = await page.evaluate(() => {
      const kpis = Array.from(
        document.querySelectorAll<HTMLElement>(
          '[data-slot="kpi-card-grid"] [data-widget="kpi-card"]'
        )
      ).map((el) => el.getBoundingClientRect())
      const stack = document.querySelector<HTMLElement>(
        '[data-slot="card-stack"]'
      )!
      const stackKids = Array.from(stack.children).map((el) =>
        el.getBoundingClientRect()
      )
      return {
        kpiColGap: Math.round(kpis[1].left - kpis[0].right),
        kpiRowGap:
          kpis.length >= 3 && Math.round(kpis[2].top) > Math.round(kpis[0].top)
            ? Math.round(kpis[2].top - kpis[0].bottom)
            : null,
        stackGap: Math.round(stackKids[1].top - stackKids[0].bottom),
      }
    })
    expect(gaps.kpiColGap, `${width}px KpiCardGrid column gap`).toBeCloseTo(
      expected,
      0
    )
    if (gaps.kpiRowGap !== null) {
      expect(gaps.kpiRowGap, `${width}px KpiCardGrid row gap`).toBeCloseTo(
        expected,
        0
      )
    }
    expect(gaps.stackGap, `${width}px CardStack gap`).toBeCloseTo(expected, 0)
  }
})

test("entry-card CardGrid on /demo/groups keeps the filters' 8px gap and preserves auto-fill proportions when filtered", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto("/demo/groups", { waitUntil: "networkidle" })
  const unfiltered = await page
    .locator('[data-slot="card-grid"]')
    .evaluate((el) => {
      const boxes = Array.from(el.children).map((c) =>
        c.getBoundingClientRect()
      )
      const gridBox = el.getBoundingClientRect()
      return {
        colGap: Math.round(boxes[1].left - boxes[0].right),
        rowGap:
          boxes.length >= 4 ? Math.round(boxes[3].top - boxes[0].bottom) : null,
        cardWidth: Math.round(boxes[0].width),
        gridWidth: Math.round(gridBox.width),
      }
    })
  expect(unfiltered.colGap).toBe(8)
  if (unfiltered.rowGap !== null) expect(unfiltered.rowGap).toBe(8)

  await page.goto("/demo/groups?q=EU%20Tier-1%20Payments", {
    waitUntil: "networkidle",
  })
  const filtered = await page
    .locator('[data-slot="card-grid"]')
    .evaluate((el) => {
      const boxes = Array.from(el.children).map((c) =>
        c.getBoundingClientRect()
      )
      return {
        count: boxes.length,
        cardWidth: boxes[0] ? Math.round(boxes[0].width) : 0,
        gridWidth: Math.round(el.getBoundingClientRect().width),
      }
    })
  expect(filtered.count).toBeGreaterThanOrEqual(1)
  expect(filtered.count).toBeLessThanOrEqual(2)
  expect(
    Math.abs(filtered.cardWidth - unfiltered.cardWidth)
  ).toBeLessThanOrEqual(2)
  expect(filtered.cardWidth).toBeLessThan(filtered.gridWidth * 0.5)
})

test("PAGE_CONTAINER caps at 96rem and centers cleanly at 1920px ultrawide", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1920, height: 1080 })
  await page.goto("/demo", { waitUntil: "networkidle" })
  const metrics = await page.evaluate(() => {
    const pageEl = document.querySelector<HTMLElement>('[data-slot="page"]')!
    const bodyEl = document.querySelector<HTMLElement>(
      '[data-slot="page-body"]'
    )!
    const container = document.getElementById("main")!.parentElement!
    const p = pageEl.getBoundingClientRect()
    const b = bodyEl.getBoundingClientRect()
    const c = container.getBoundingClientRect()
    return {
      width: Math.round(p.width),
      leftMargin: Math.round(b.left - c.left),
      rightMargin: Math.round(c.right - b.right),
    }
  })
  expect(metrics.width).toBeLessThanOrEqual(1537)
  expect(
    Math.abs(metrics.leftMargin - metrics.rightMargin)
  ).toBeLessThanOrEqual(2)
})

test("TabsList never renders inside PageHeader across demo routes", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  for (const route of [
    "/demo/schedules",
    "/demo/system",
    "/demo/items/item-001",
    "/demo/reports",
  ]) {
    await page.goto(route, { waitUntil: "networkidle" })
    await expect(
      page.locator('header [data-slot="tabs-list"]'),
      `${route}: TabsList must not sit inside PageHeader`
    ).toHaveCount(0)
  }
})
