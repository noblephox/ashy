import { expect, test, webkit } from "@playwright/test"

/** Reads the list again as a poll does: no press, no focus. The message's own
 *  Retry handler is kept from a first failure. */
test("a poll that fails and one that works leave the rows where they are read, in Safari", async ({
  baseURL,
  isMobile,
}) => {
  test.skip(isMobile, "opens its own browser")
  const browser = await webkit.launch()
  const page = await browser.newPage({
    baseURL,
    viewport: { width: 1440, height: 800 },
  })
  let down = true
  await page.route("**/api/fleet/executions?*", (route) =>
    down ? route.fulfill({ status: 503, json: {} }) : route.continue()
  )
  await page.goto("/demo/executions?pageSize=50", { waitUntil: "networkidle" })
  const main = page.locator("#main")
  const alert = page.locator("#shell-foot").getByRole("alert")
  await main.locator("thead button").filter({ visible: true }).first().click()
  await expect(alert).toHaveCount(1)
  await alert.evaluate((el) => {
    type Fiber = { return: Fiber | null; memoizedProps?: { onRetry?: unknown } }
    const key = Object.keys(el).find((k) => k.startsWith("__reactFiber"))!
    let at = (el as unknown as Record<string, Fiber>)[key] as Fiber | null
    while (at && !at.memoizedProps?.onRetry) at = at.return
    Object.assign(window, { poll: at!.memoizedProps!.onRetry })
  })
  const poll = () =>
    page.evaluate(() => {
      const { poll } = window as unknown as { poll: () => void }
      poll()
    })
  down = false
  await poll()
  await expect(alert).toHaveCount(0)
  await page.evaluate(() => (document.activeElement as HTMLElement).blur())
  await page.mouse.move(800, 400)
  await page.mouse.wheel(0, 500)
  await page.waitForTimeout(1000)
  const row = main.locator("tbody tr").nth(15)
  const top = () =>
    row.evaluate((el) => Math.round(el.getBoundingClientRect().top))
  const before = await top()
  down = true
  await poll()
  await page.waitForTimeout(700)
  await expect(alert).toHaveCount(1)
  const failed = await top()
  down = false
  await poll()
  await page.waitForTimeout(700)
  expect([failed - before, (await top()) - before]).toEqual([0, 0])
  await browser.close()
})
