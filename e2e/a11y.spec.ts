import AxeBuilder from "@axe-core/playwright"
import { expect, test } from "@playwright/test"

import { ALL_ROUTES } from "./routes"

// Every route, plus two states a path alone does not reach.
const ROUTES = [
  ...ALL_ROUTES,
  "/demo/items?status=failed",
  "/demo/items/does-not-exist",
]

for (const route of ROUTES) {
  test(`${route}: no CSP violations, no serious axe violations`, async ({
    page,
  }) => {
    test.slow()
    await page.emulateMedia({ reducedMotion: "reduce" })
    const blocked: string[] = []
    page.on("console", (message) => {
      if (/Content Security Policy/.test(message.text()))
        blocked.push(message.text())
    })
    await page.goto(route)
    await page.waitForLoadState("networkidle")
    // Ensure React client hydration & layout effects (ResizableHandle, FadeScroll)
    // have flushed before running axe on slower CI runners.
    await page.waitForFunction(
      () => {
        const root =
          document.querySelector("#main") ?? document.querySelector("main")
        if (!root) return true
        return Object.keys(root).some(
          (key) =>
            key.startsWith("__reactFiber$") || key.startsWith("__reactProps$")
        )
      },
      null,
      { timeout: 10_000 }
    )
    await page.evaluate(
      () =>
        new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
        )
    )
    expect(blocked, blocked.join("\n")).toEqual([])
    const results = await new AxeBuilder({
      page: page as unknown as ConstructorParameters<
        typeof AxeBuilder
      >[0]["page"],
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
