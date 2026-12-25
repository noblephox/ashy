import { expect, test } from "@playwright/test"

import { waitForHydration } from "./audit"

/**
 * What the frame reads itself may fail: the panel stays, and the bell says so
 * (`orNull`, lib/server-api.ts). The demo's store never fails, so the test
 * takes the list out of the server's answer, as a failed read leaves it.
 */
test("notifications that cannot be read take nothing else away", async ({
  page,
}) => {
  let down = true
  let taken = 0
  await page.route("**/api/notifications*", (route) =>
    down ? route.fulfill({ status: 503, body: "" }) : route.continue()
  )
  await page.route(/\/demo\/rules(\?|$)/, async (route) => {
    const answer = await route.fetch()
    const body = (await answer.text()).replace(
      /"initial":\[\{[^\]]*?"read":[^\]]*\]/,
      () => (taken++, '"initial":null')
    )
    await route.fulfill({ response: answer, body })
  })
  await page.goto("/patterns/states")
  await waitForHydration(page.locator("#main"))
  await page.evaluate(() =>
    (
      window as unknown as { next: { router: { push(to: string): void } } }
    ).next.router.push("/demo/rules")
  )
  await expect(page.locator("#main h1")).toHaveText("Rules")
  expect(taken).toBeGreaterThan(0)

  await page
    .getByRole("button", { name: "Notifications: could not be loaded" })
    .click()
  const alert = page.getByRole("alert").filter({ hasText: "notifications" })
  await expect(alert).toContainText("Could not load notifications: ")

  down = false
  await alert.getByRole("button", { name: "Retry" }).press("Enter")
  await expect(alert).toHaveCount(0)
  await expect(
    page.getByRole("button", { name: /^Notifications: \d+ unread/ })
  ).toBeVisible()
  // The keyboard goes on inside the panel of the bell.
  expect(
    await page.evaluate(() =>
      Boolean(document.activeElement?.closest("[data-slot=popover-content]"))
    )
  ).toBe(true)
})
