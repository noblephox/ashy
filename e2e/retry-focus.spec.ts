import { expect, test } from "@playwright/test"

import { waitForHydration } from "./audit"

/**
 * Retry by keyboard on a page the server could not render (error.tsx): it is
 * drawn anew each time. The demo's store never fails, so the test puts a
 * failed render in place of the page in the server's answer.
 */
test("Retry on a page that could not load keeps the keyboard's place", async ({
  page,
}) => {
  let down = true
  await page.route(/\/demo\/items(\?|$)/, async (route) => {
    if (!down || route.request().headers()["next-router-prefetch"])
      return route.continue()
    const answer = await route.fetch()
    const body = (await answer.text()).replace(
      /^(\w+):\["\$","\$L\w+",null,\{"initial":\{.*$/m,
      // The development build of React wants the last four too.
      '$1:E{"digest":"1","name":"Error","message":"down","stack":[],"env":"Server"}'
    )
    await route.fulfill({ response: answer, body })
  })
  await page.goto("/demo/settings")
  await waitForHydration(page.locator("#main"))
  await page.evaluate(() =>
    (
      window as unknown as { next: { router: { push(to: string): void } } }
    ).next.router.push("/demo/items")
  )
  const error = page.locator("#main [data-slot=error-state]")
  const retry = error.getByRole("button", { name: "Retry" })
  await retry.focus()
  // Twice: the second press needs the keyboard where the first one left it.
  for (let press = 0; press < 2; press++) {
    const old = await error.elementHandle()
    await page.keyboard.press("Enter")
    await expect.poll(() => old!.evaluate((el) => el.isConnected)).toBe(false)
    await expect(retry).toBeFocused()
  }

  down = false
  await page.keyboard.press("Enter")
  await expect(error).toHaveCount(0)
  await expect(page.locator("#main h1")).toHaveText("Items")
  await expect(
    page.locator("#main h1:focus, #main [data-table-home]:focus")
  ).toHaveCount(1)
})
