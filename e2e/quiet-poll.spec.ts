import { expect, test } from "@playwright/test"

import { waitForHydration } from "./audit"

/** The clock's own refresh shows in Freshness, though nobody asked
 *  (`polling`, hooks/use-poll.ts). The example polls every 15 s. */
test("Freshness spins for a poll nobody asked for", async ({ page }) => {
  await page.clock.install()
  await page.goto("/components/feedback")
  await waitForHydration(page.locator("#main"))
  const refresh = page.getByRole("button", { name: "Refresh now" }).first()
  // The first load, and its last turn, are over.
  await page.clock.runFor(3_000)
  await expect(refresh).not.toHaveAttribute("aria-busy")
  // The answer takes 400ms and shows from 150ms on.
  let spun = false
  for (let i = 0; i < 160 && !spun; i++) {
    await page.clock.runFor(100)
    spun = (await refresh.getAttribute("aria-busy")) === "true"
  }
  expect(spun).toBe(true)
})
