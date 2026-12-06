import AxeBuilder from "@axe-core/playwright"
import { expect, test } from "@playwright/test"

const DOCS = [
  "/",
  "/start",
  "/foundations/color",
  "/foundations/themes",
  "/foundations/typography",
  "/foundations/layout",
  "/foundations/motion",
  "/foundations/icons",
  "/components/buttons",
  "/components/badges",
  "/components/inputs",
  "/components/selects",
  "/components/navigation",
  "/components/overlays",
  "/components/feedback",
  "/components/data-display",
  "/components/lists",
  "/components/tables",
  "/components/charts",
  "/patterns/list-page",
  "/patterns/detail-page",
  "/patterns/create-edit",
  "/patterns/settings",
  "/patterns/dashboard",
  "/patterns/states",
  "/patterns/data",
  "/patterns/scale",
  "/patterns/copy",
  "/patterns/access",
  "/layouts",
]

const DEMO = [
  "/demo",
  "/demo/items",
  "/demo/items?status=failed",
  "/demo/items/new",
  "/demo/items/item-001",
  "/demo/items/item-001/edit",
  "/demo/items/does-not-exist",
  "/demo/rules",
  "/demo/activity",
  "/demo/settings",
]

for (const route of [...DOCS, ...DEMO]) {
  test(`${route}: no CSP violations, no serious axe violations`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" })
    const blocked: string[] = []
    page.on("console", (message) => {
      if (/Content Security Policy/.test(message.text()))
        blocked.push(message.text())
    })
    await page.goto(route)
    await page.waitForLoadState("networkidle")
    expect(blocked, blocked.join("\n")).toEqual([])
    const results = await new AxeBuilder({
      page: page as unknown as ConstructorParameters<typeof AxeBuilder>[0]["page"],
    }).analyze()
    const serious = results.violations.filter((v) =>
      ["serious", "critical"].includes(v.impact ?? "")
    )
    expect(serious, JSON.stringify(serious, null, 2)).toEqual([])
  })
}

test("a #hash link keeps the top bar on screen", async ({ page }) => {
  await page.goto("/foundations/themes#matrix")
  const bar = page.locator("header").first()
  await expect(bar).toBeInViewport()
  const box = await bar.boundingBox()
  expect(box?.y).toBe(0)
})
