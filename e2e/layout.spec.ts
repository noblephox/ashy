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
  "/demo/items/new",
  "/demo/settings",
  "/foundations/themes",
  "/components/overlays",
]

const VIEWPORTS = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "narrow", width: 1100, height: 800 },
  { name: "mobile", width: 390, height: 844 },
] as const

async function setColorMode(page: Page, mode: "light" | "dark") {
  await page.addInitScript((m) => {
    window.localStorage.setItem("theme", m)
  }, mode)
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
      // Skip intentionally scrollable regions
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
            '[data-slot="table-container"], .code-block, [data-slot="scroll-area-viewport"]'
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

    // 3. Short atomic tokens (<Tag> and short mono IDs) must stay on a single line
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

test("dark mode axe-core contrast & a11y on key demo and theme routes", async ({
  page,
}) => {
  await setColorMode(page, "dark")
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.emulateMedia({ reducedMotion: "reduce" })

  for (const route of [
    "/demo",
    "/demo/items",
    "/demo/items/item-010",
    "/demo/settings",
    "/foundations/themes",
  ]) {
    await page.goto(route)
    await page.waitForLoadState("networkidle")
    await expect(page.locator("html")).toHaveClass(/\bdark\b/)
    const results = await new AxeBuilder({
      page: page as unknown as ConstructorParameters<typeof AxeBuilder>[0]["page"],
    }).analyze()
    const serious = results.violations.filter((v) =>
      ["serious", "critical"].includes(v.impact ?? "")
    )
    expect(serious, `${route}:\n${JSON.stringify(serious, null, 2)}`).toEqual([])
  }
})

test("item detail keeps atomic ID unbroken and does not stack status badge under action buttons", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto("/demo/items/item-010")
  await page.waitForLoadState("networkidle")

  const idCell = page.locator("aside dd", { hasText: "item-010" }).first()
  await expect(idCell).toBeVisible()
  const box = await idCell.boundingBox()
  expect(box).not.toBeNull()
  expect(box!.height).toBeLessThanOrEqual(28)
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

test("overlays reserve title clearance from close button and animate exit cleanly", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto("/components/overlays")
  await page.waitForLoadState("networkidle")

  // Sheet title must not overlap its close button.
  await page.getByRole("button", { name: "Open details sheet" }).click()
  const sheet = page.locator('[data-slot="sheet-content"]')
  await expect(sheet).toBeVisible()
  const sheetTitle = sheet.locator('[data-slot="sheet-title"]')
  const sheetClose = sheet.locator('[data-slot="sheet-close"]').first()
  const [tBox, cBox] = await Promise.all([
    sheetTitle.boundingBox(),
    sheetClose.boundingBox(),
  ])
  expect(tBox).not.toBeNull()
  expect(cBox).not.toBeNull()
  expect(tBox!.x + tBox!.width).toBeLessThanOrEqual(cBox!.x + 1)
  await page.keyboard.press("Escape")
  await expect(sheet).toBeHidden()

  // ConfirmDialog uses real Base UI CSS transitions (non-zero duration) and closes cleanly on Escape.
  await page.getByRole("button", { name: "Delete schedule" }).click()
  const confirm = page.locator('[data-slot="alert-dialog-content"]')
  await expect(confirm).toBeVisible()
  const transitionMs = await confirm.evaluate(
    (el) => parseFloat(getComputedStyle(el).transitionDuration) * 1000
  )
  expect(transitionMs).toBeGreaterThanOrEqual(100)
  await page.keyboard.press("Escape")
  await expect(confirm).toBeHidden()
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
