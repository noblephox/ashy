import AxeBuilder from "@axe-core/playwright"
import { expect, test, type Page } from "@playwright/test"

test.skip(
  ({ isMobile }) => isMobile,
  "Layout spec explicitly sweeps desktop, narrow, and mobile viewports"
)

const ROUTES = [
  "/demo",
  "/demo/items",
  "/demo/items/item-010",
  "/demo/items/item-010/edit",
  "/demo/items/new",
  "/demo/rules",
  "/demo/activity",
  "/demo/settings",
  "/foundations/themes",
  "/components/buttons",
  "/components/inputs",
  "/components/selects",
  "/components/lists",
  "/components/data-display",
  "/components/overlays",
  "/components/feedback",
  "/components/navigation",
]

const VIEWPORTS = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "narrow", width: 1100, height: 800 },
  { name: "mobile", width: 390, height: 844 },
] as const

async function setColorMode(
  page: Page,
  mode: "light" | "dark",
  theme?: string,
  baseURL?: string
) {
  if (theme && baseURL) {
    await page.context().addCookies([
      {
        name: "panel_theme",
        value: theme,
        url: baseURL,
      },
    ])
  }
  await page.addInitScript(
    ({ m, t }) => {
      window.localStorage.setItem("theme", m)
      if (t) window.localStorage.setItem("panel:theme", t)
    },
    { m: mode, t: theme }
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
    const tags = document.querySelectorAll('[data-slot="tag"], [data-slot="badge"]')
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

for (const theme of ["neutral", "amber", "rose"] as const) {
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
          page: page as unknown as ConstructorParameters<typeof AxeBuilder>[0]["page"],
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

  const retention = page.getByLabel("Audit retention")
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
  await page.getByRole("link", { name: "Cancel" }).click()

  const dialog = page.getByRole("alertdialog")
  await expect(dialog).toBeVisible()
  await expect(dialog).toContainText("Discard your changes?")
  await dialog.getByRole("button", { name: "Cancel" }).click()
  await expect(dialog).toBeHidden()
})

test("overlays reserve title clearance and transition real CSS translate/scale properties", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto("/components/overlays")
  await page.waitForLoadState("networkidle")

  // Sheet title must not overlap its close button and must transition `translate`.
  await page.getByRole("button", { name: "Open details sheet" }).click()
  const sheet = page.locator('[data-slot="sheet-content"]')
  await expect(sheet).toBeVisible()
  const sheetTransition = await sheet.evaluate((el) => ({
    prop: getComputedStyle(el).transitionProperty,
    dur: parseFloat(getComputedStyle(el).transitionDuration) * 1000,
  }))
  expect(sheetTransition.prop).toContain("translate")
  expect(sheetTransition.dur).toBeGreaterThanOrEqual(150)

  const sheetTitle = sheet.locator('[data-slot="sheet-title"]')
  const sheetClose = sheet.locator('[data-slot="sheet-close"]').first()
  const [tBox, cBox] = await Promise.all([
    sheetTitle.boundingBox(),
    sheetClose.boundingBox(),
  ])
  expect(tBox).not.toBeNull()
  expect(cBox).not.toBeNull()
  expect(tBox!.x + tBox!.width).toBeLessThanOrEqual(cBox!.x + 1)
  // SheetTitle and SheetClose share the same vertical center line.
  const tCenterY = tBox!.y + tBox!.height / 2
  const cCenterY = cBox!.y + cBox!.height / 2
  expect(Math.abs(tCenterY - cCenterY)).toBeLessThanOrEqual(1.5)
  await page.keyboard.press("Escape")
  await expect(sheet).toBeHidden()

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
      dTitleBox!.y + dTitleBox!.height / 2 - (dCloseBox!.y + dCloseBox!.height / 2)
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

  // 1. SidebarHeader height matches top <header> height (56px).
  await page.goto("/demo")
  await page.waitForLoadState("networkidle")
  const [sidebarHeaderBox, topHeaderBox] = await Promise.all([
    page.locator('[data-slot="sidebar-header"]').boundingBox(),
    page.locator("header").first().boundingBox(),
  ])
  expect(sidebarHeaderBox).not.toBeNull()
  expect(topHeaderBox).not.toBeNull()
  expect(Math.abs(sidebarHeaderBox!.height - topHeaderBox!.height)).toBeLessThanOrEqual(1)

  // 1b. Collapsed icon rail must not crop the 32px ProductMark tile or OperatorBadge avatar,
  // and neither icon may shift X/Y position or remount nav buttons during collapse/expand (ANIM-20).
  const expandedPositions = await page.evaluate(() => {
    const logo = document.querySelector<HTMLElement>('[data-slot="sidebar-header"] .size-8')
    const avatar = document.querySelector<HTMLElement>('[data-slot="sidebar-footer"] [data-slot="avatar"]')
    const navBtn = document.querySelector<HTMLElement>('[data-slot="sidebar-menu-button"]')
    if (navBtn) (window as unknown as Record<string, unknown>).__navBtnRef = navBtn
    return {
      logoX: logo?.getBoundingClientRect().x ?? 0,
      logoY: logo?.getBoundingClientRect().y ?? 0,
      avatarX: avatar?.getBoundingClientRect().x ?? 0,
      avatarY: avatar?.getBoundingClientRect().y ?? 0,
    }
  })
  await page.getByRole("button", { name: "Toggle Sidebar" }).click()
  await page.waitForTimeout(250)
  const railMetrics = await page.evaluate(() => {
    const logoChild = document.querySelector<HTMLElement>(
      '[data-slot="sidebar-header"] .size-8'
    )
    const logoParent = logoChild?.parentElement ?? null
    const avatarChild = document.querySelector<HTMLElement>(
      '[data-slot="sidebar-footer"] [data-slot="avatar"]'
    )
    const avatarParent = avatarChild?.parentElement ?? null
    const navBtn = document.querySelector<HTMLElement>('[data-slot="sidebar-menu-button"]')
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
      logoY: lc.y,
      avatarParentWidth: ap.width,
      avatarChildWidth: ac.width,
      avatarRightOverflow: ac.right - ap.right,
      avatarX: ac.x,
      avatarY: ac.y,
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
  expect(Math.abs(railMetrics!.logoX - expandedPositions.logoX)).toBeLessThanOrEqual(1)
  expect(Math.abs(railMetrics!.logoY - expandedPositions.logoY)).toBeLessThanOrEqual(1)
  expect(Math.abs(railMetrics!.avatarX - expandedPositions.avatarX)).toBeLessThanOrEqual(1)
  expect(Math.abs(railMetrics!.avatarY - expandedPositions.avatarY)).toBeLessThanOrEqual(1)
  expect(railMetrics!.navBtnPreserved).toBe(true)
  await page.getByRole("button", { name: "Toggle Sidebar" }).click()
  await page.waitForTimeout(250)

  // 2. Select Mode: Normal mode has zero checkboxes; entering Select Mode aligns
  // header and row checkboxes to <= 0.5px horizontally and keeps 0px horizontal table overflow.
  await page.goto("/demo/items")
  await page.waitForLoadState("networkidle")
  await expect(page.locator('thead [role="checkbox"]')).toHaveCount(0)
  const normalRowHeights = await page.evaluate(() =>
    Array.from(document.querySelectorAll("tbody tr")).map((r) =>
      Math.round(r.getBoundingClientRect().height)
    )
  )
  await page.getByRole("button", { name: "Select", exact: true }).click()
  const [headCb, rowCb] = await Promise.all([
    page.locator('thead [role="checkbox"]').first().boundingBox(),
    page.locator('tbody [role="checkbox"]').first().boundingBox(),
  ])
  expect(headCb).not.toBeNull()
  expect(rowCb).not.toBeNull()
  const headCenterX = headCb!.x + headCb!.width / 2
  const rowCenterX = rowCb!.x + rowCb!.width / 2
  expect(Math.abs(headCenterX - rowCenterX)).toBeLessThanOrEqual(0.5)
  const selectRowHeights = await page.evaluate(() =>
    Array.from(document.querySelectorAll("tbody tr")).map((r) =>
      Math.round(r.getBoundingClientRect().height)
    )
  )
  // Select Mode truncates wrapped cells so rows never grow taller when checkboxes appear.
  selectRowHeights.forEach((h, i) => {
    expect(h).toBeLessThanOrEqual(normalRowHeights[i] + 1)
  })
  // Clicking a row in Select Mode toggles selection and opens BulkBar; Done exits cleanly.
  await page.locator("tbody tr [data-row-link]").first().click()
  await expect(page.getByRole("region", { name: "Bulk actions" })).toBeVisible()
  await page.getByRole("button", { name: "Done", exact: true }).click()
  await expect(page.locator('thead [role="checkbox"]')).toHaveCount(0)

  // 3. FormBar inner right edge aligns with aside card right edge on /demo/settings.
  await page.goto("/demo/settings")
  await page.waitForLoadState("networkidle")
  const [asideCardBox, saveBtnBox] = await Promise.all([
    page.locator('aside [data-slot="card"]').first().boundingBox(),
    page.getByRole("button", { name: "Save settings" }).boundingBox(),
  ])
  expect(asideCardBox).not.toBeNull()
  expect(saveBtnBox).not.toBeNull()
  const asideRight = asideCardBox!.x + asideCardBox!.width
  const saveRight = saveBtnBox!.x + saveBtnBox!.width
  expect(Math.abs(saveRight - asideRight)).toBeLessThanOrEqual(1.5)

  // 3b. Two-line Switch rows on /demo/settings vertically center the Switch.
  const switchRow = page.locator('[data-slot="field"]', { hasText: "Daily summary digest" }).first()
  const switchControl = switchRow.locator('[data-slot="switch"]').first()
  const [rowBox, swBox] = await Promise.all([
    switchRow.boundingBox(),
    switchControl.boundingBox(),
  ])
  expect(rowBox).not.toBeNull()
  expect(swBox).not.toBeNull()
  expect(
    Math.abs(rowBox!.y + rowBox!.height / 2 - (swBox!.y + swBox!.height / 2))
  ).toBeLessThanOrEqual(1.5)

  // 4. FormBar Cancel and Create item buttons have equal heights on /demo/items/new,
  // and the Create form pairs with a visible sticky aside (no right-hand void).
  await page.goto("/demo/items/new")
  await page.waitForLoadState("networkidle")
  const [cancelBox, createBox, createAsideBox] = await Promise.all([
    page.getByRole("link", { name: "Cancel" }).boundingBox(),
    page.getByRole("button", { name: "Create item" }).boundingBox(),
    page.locator('aside [data-slot="card"]').first().boundingBox(),
  ])
  expect(cancelBox).not.toBeNull()
  expect(createBox).not.toBeNull()
  expect(createAsideBox).not.toBeNull()
  expect(Math.abs(cancelBox!.height - createBox!.height)).toBeLessThanOrEqual(0.5)
  expect(
    Math.abs(
      createBox!.x +
        createBox!.width -
        (createAsideBox!.x + createAsideBox!.width)
    )
  ).toBeLessThanOrEqual(1.5)

  // 4b. Edit form (/demo/items/item-010/edit) also pairs with sticky Record & changes
  // aside aligned to FormBar and displays clear description diffs (never "updated → edited").
  await page.goto("/demo/items/item-010/edit")
  await page.waitForLoadState("networkidle")
  const [editAsideBox, editSaveBox] = await Promise.all([
    page.locator('aside [data-slot="card"]').first().boundingBox(),
    page.getByRole("button", { name: "Save changes" }).boundingBox(),
  ])
  expect(editAsideBox).not.toBeNull()
  expect(editSaveBox).not.toBeNull()
  expect(
    Math.abs(
      editSaveBox!.x +
        editSaveBox!.width -
        (editAsideBox!.x + editAsideBox!.width)
    )
  ).toBeLessThanOrEqual(1.5)
  await page.getByLabel("Description").fill("Updated operational summary")
  const editAsideText = await page.locator("aside").first().innerText()
  expect(editAsideText).toContain("Updated operational summary")
  expect(editAsideText).not.toContain("updated → edited")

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

  const trigger = page.getByRole("button", { name: "Due" })
  await expect(trigger).toBeVisible()
  await trigger.scrollIntoViewIfNeeded()
  const initialTrigBox = await trigger.boundingBox()
  expect(initialTrigBox).not.toBeNull()
  // Content-sized w-auto trigger: fits "Nov 18, 2026" cleanly without reserved fixed dead space.
  expect(initialTrigBox!.width).toBeGreaterThanOrEqual(115)
  expect(initialTrigBox!.width).toBeLessThan(144)

  // Button has no pressed scale animation and activates on release (mouse up).
  await page.mouse.move(
    initialTrigBox!.x + initialTrigBox!.width / 2,
    initialTrigBox!.y + initialTrigBox!.height / 2
  )
  await page.mouse.down()
  const calendar = page.locator('[data-slot="calendar"]').first()
  await expect(calendar).toHaveCount(0)
  const scaleWhilePressed = await trigger.evaluate(
    (el) => getComputedStyle(el).scale
  )
  expect(scaleWhilePressed).toBe("none")
  await page.mouse.up()
  await expect(calendar).toBeVisible()
  const calBox = await calendar.boundingBox()
  expect(calBox).not.toBeNull()
  expect(Math.round(calBox!.width)).toBe(294)

  // Double-arrow header (`« ‹  November 2026  › »`) with zero native <select>.
  await expect(calendar.locator("select")).toHaveCount(0)
  const header = calendar.locator('[data-slot="calendar-header"]')
  await expect(header).toContainText("November 2026")
  await header.getByRole("button", { name: "Next year" }).click()
  await expect(header).toContainText("November 2027")
  await header.getByRole("button", { name: "Previous year" }).click()
  await expect(header).toContainText("November 2026")

  // Left sidemenu shows quick actions + Apply, Clear, Cancel buttons.
  const popover = page.locator('[data-slot="popover-content"]').first()
  for (const label of [
    "Yesterday",
    "Today",
    "Tomorrow",
    "7 days ago",
    "In 7 days",
    "In 30 days",
    "Apply",
    "Clear",
    "Cancel",
  ]) {
    await expect(
      popover.getByRole("button", { name: label, exact: true })
    ).toBeVisible()
  }

  // Staging "In 7 days" does not commit until Apply; Cancel discards, Apply saves.
  await popover.getByRole("button", { name: "In 7 days", exact: true }).click()
  await expect(trigger).toContainText("Nov 18, 2026")
  await popover.getByRole("button", { name: "Cancel", exact: true }).click()
  await expect(trigger).toContainText("Nov 18, 2026")

  await trigger.click()
  await popover.getByRole("button", { name: "In 7 days", exact: true }).click()
  await popover.getByRole("button", { name: "Apply", exact: true }).click()
  await expect(trigger).toContainText("Nov 25, 2026")
  const nextTrigBox = await trigger.boundingBox()
  expect(Math.abs(nextTrigBox!.width - initialTrigBox!.width)).toBeLessThanOrEqual(4)
})

test("Segmented indicator retains 150ms slide transition on value change", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto("/components/navigation")
  await page.waitForLoadState("networkidle")

  const seg = page.locator('[data-slot="segmented"]').first()
  const unselected = seg.locator('[role="radio"][aria-checked="false"]').first()
  await expect(unselected).toBeVisible()
  await unselected.click()

  // Wait > 2 frames so any spurious ResizeObserver callback would have fired.
  await page.waitForTimeout(40)
  const transition = await seg
    .locator('[data-slot="segmented-indicator"]')
    .evaluate((el) => {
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

  const surface = page.locator(".recharts-surface").first()
  await expect(surface).toBeVisible()
  const box = await surface.boundingBox()
  expect(box).not.toBeNull()

  await page.mouse.move(box!.x + box!.width * 0.5, box!.y + box!.height * 0.5)
  const tooltip = page.locator(".recharts-tooltip-wrapper").first()
  await expect(tooltip).toBeVisible()
  await expect(tooltip).not.toHaveText("")
})

test("Responsive tables keep 0px horizontal overflow and FilterBar stays single-row across viewports & sidebar toggles", async ({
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
      const filterRow = document.querySelector<HTMLElement>(
        '[data-slot="filter-row"]'
      )
      const firstCell = document.querySelector<HTMLElement>("tbody tr td")
      return {
        tableOverflow: container
          ? Math.max(0, container.scrollWidth - container.clientWidth)
          : 0,
        filterRowHeight: filterRow
          ? Math.round(filterRow.getBoundingClientRect().height)
          : 0,
        primaryCellWidth: firstCell
          ? Math.round(firstCell.getBoundingClientRect().width)
          : 0,
      }
    })
    expect(metrics.tableOverflow).toBeLessThanOrEqual(1)
    // Single-row FilterBar (label + h-8 control <= 68px; wrapped row would be >= 100px).
    expect(metrics.filterRowHeight).toBeLessThanOrEqual(68)
    // Primary Name column must never be crushed even at 1024px (lg) with expanded sidebar.
    expect(metrics.primaryCellWidth).toBeGreaterThanOrEqual(180)
  }

  // At 1024×800 in Select Mode, primary Name column remains readable (>= 180px) with 0px overflow.
  await page.setViewportSize({ width: 1024, height: 800 })
  await page.waitForTimeout(120)
  await page.getByRole("button", { name: "Select", exact: true }).click()
  const lgSelect = await page.evaluate(() => {
    const container = document.querySelector<HTMLElement>(
      '[data-slot="table-container"]'
    )
    const nameCell = document.querySelectorAll<HTMLElement>("tbody tr:first-child td")[1]
    return {
      tableOverflow: container
        ? Math.max(0, container.scrollWidth - container.clientWidth)
        : 0,
      nameWidth: nameCell ? Math.round(nameCell.getBoundingClientRect().width) : 0,
    }
  })
  expect(lgSelect.tableOverflow).toBeLessThanOrEqual(1)
  expect(lgSelect.nameWidth).toBeGreaterThanOrEqual(180)
  await page.getByRole("button", { name: "Done", exact: true }).click()

  // At 780×800 (md), OverflowRow collapses trailing filters into "More (+N)" popover.
  await page.setViewportSize({ width: 780, height: 800 })
  await page.waitForTimeout(150)
  const moreTrigger = page.locator('[data-slot="overflow-row-trigger"]').first()
  await expect(moreTrigger).toBeVisible()
  await moreTrigger.click()
  await expect(page.locator('[data-slot="overflow-row-popover"]')).toBeVisible()
  await page.keyboard.press("Escape")

  // Verify FilterBar row height stays stable during sidebar collapse/expand at 1200×800.
  await page.setViewportSize({ width: 1200, height: 800 })
  await page.waitForTimeout(120)
  const beforeH = await page
    .locator('[data-slot="filter-row"]')
    .evaluate((el) => Math.round(el.getBoundingClientRect().height))
  await page.getByRole("button", { name: "Toggle Sidebar" }).click()
  await page.waitForTimeout(250)
  const afterH = await page
    .locator('[data-slot="filter-row"]')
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
  const rangeCal = page.locator('[data-slot="unified-calendar"][data-mode="range"]').first()
  await expect(rangeCal).toBeVisible()
  // Single calendar widget (1 month header, not 2 side-by-side calendars).
  await expect(rangeCal.locator('[data-slot="calendar-header"]')).toHaveCount(1)

  // Preset stages draft; Apply commits and closes.
  await rangeCal.getByRole("button", { name: "Last 7d", exact: true }).click()
  await expect(rangeCal).toBeVisible()
  await rangeCal.getByRole("button", { name: "Apply", exact: true }).click()
  await expect(rangeCal).toHaveCount(0)
  await expect(trigger).toContainText("Nov 12 – 18, 2026")

  // Clear -> Apply inside the left sidemenu resets to placeholder.
  await trigger.click()
  await expect(rangeCal).toBeVisible()
  await rangeCal.getByRole("button", { name: "Clear", exact: true }).click()
  await rangeCal.getByRole("button", { name: "Apply", exact: true }).click()
  await expect(trigger).toContainText("Pick date range")
})

test("Above-table controls bar has equal p-3 insets, top-only joined-stepper page jump, and removable active filter chips", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto("/demo/items")
  await page.waitForLoadState("networkidle")

  // 1. Strictly top-only pagination, zero bottom pagers, equal left/top/bottom insets on attached controls cap.
  await expect(page.locator('[data-pager="top"]')).toHaveCount(1)
  await expect(page.locator('[data-pager="bottom"]')).toHaveCount(0)

  const insets = await page.evaluate(() => {
    const bar = document.querySelector<HTMLElement>(
      '[data-slot="table-toolbar"][data-attached="true"]'
    )
    const pager = bar?.querySelector<HTMLElement>('[data-pager="top"]')
    if (!bar || !pager) return null
    const b = bar.getBoundingClientRect()
    const p = pager.getBoundingClientRect()
    return {
      left: Math.round(p.left - b.left),
      top: Math.round(p.top - b.top),
      bottom: Math.round(b.bottom - p.bottom),
    }
  })
  expect(insets).not.toBeNull()
  expect(Math.abs(insets!.left - insets!.top)).toBeLessThanOrEqual(1)
  expect(Math.abs(insets!.bottom - insets!.top)).toBeLessThanOrEqual(2)

  // 2. Clicking middle joined-stepper button opens Go-to-page popover and navigates to page 2.
  const jumpBtn = page.locator("[data-pager-jump]")
  await expect(jumpBtn).toBeVisible()
  await jumpBtn.click()
  const pop = page.locator('[data-slot="pager-jump-popover"]')
  await expect(pop).toBeVisible()
  await pop.getByLabel("Page number").fill("2")
  await pop.getByRole("button", { name: "Go", exact: true }).click()
  await expect(page).toHaveURL(/page=2/)

  // 3. FilterToggle button adds active filter chip with individual × reset + auto-ghost Reset.
  await expect(page.locator('[data-slot="filter-reset"]')).toHaveCount(0)
  const toggleBtn = page.locator('[data-slot="filter-toggle"]')
  await toggleBtn.click()
  await expect(toggleBtn).toHaveAttribute("aria-pressed", "true")
  const chip = page.locator('[data-slot="active-filter-chip"]')
  await expect(chip).toHaveCount(1)
  await expect(page.locator('[data-slot="filter-reset"]')).toBeVisible()

  // Removing the individual chip clears the filter and hides auto-ghost Reset.
  await page.getByRole("button", { name: "Remove Health filter" }).click()
  await expect(chip).toHaveCount(0)
  await expect(page.locator('[data-slot="filter-reset"]')).toHaveCount(0)
})
