import { expect, test } from "@playwright/test"

import { waitForHydration } from "./audit"

/**
 * The pager keeps its place under the pointer when a page or page size
 * changes, and goes on adjusting for a moment while the new rows settle
 * (docs/KIT_MAP.md, "Tables"). It must give way the moment anything else
 * scrolls the page: it never pulls the page back.
 */
test.skip(({ isMobile }) => isMobile, "desktop table")

test("after a page-size change, a scroll to the top is not undone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto("/demo/items", { waitUntil: "networkidle" })
  const trigger = page.locator('[data-slot="page-size-select"]')
  await page.locator("#main").evaluate((el) => el.scrollTo(0, el.scrollHeight))
  await trigger.click()
  await page.getByRole("option", { name: "50 / page" }).click()
  await expect(page.locator("[data-pager]")).toContainText("1–48 of 48")
  await page.locator("#main").evaluate((el) => el.scrollTo(0, el.scrollHeight))
  await trigger.click()

  // Watch for the new rows; the moment they land, scroll to the top and
  // then let the table change size once more, as a late-settling row would.
  const settled = page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        const main = document.getElementById("main")!
        const surface = document.querySelector<HTMLElement>(
          '[data-slot="list-table"] .surface'
        )!
        const check = () => {
          if (document.querySelectorAll("tbody tr").length > 20) {
            requestAnimationFrame(check)
            return
          }
          main.scrollTo({ top: 0 })
          surface.style.paddingBottom = "3px"
          setTimeout(() => {
            surface.style.paddingBottom = ""
            setTimeout(() => resolve(main.scrollTop), 120)
          }, 60)
        }
        requestAnimationFrame(check)
      })
  )
  await page.getByRole("option", { name: "20 / page" }).click()
  expect(await settled).toBe(0)
})

// Also run in WebKit: it lays a list out while its rows are being swapped, when
// the page is short, and threw it to its top (components/kit/nav-trail.tsx).
test("turning the page or sorting leaves the page where it is", async ({
  page,
}) => {
  await page.goto("/demo/items?pageSize=10", { waitUntil: "networkidle" })
  await waitForHydration(page.locator("#main"))
  await page.setViewportSize({ width: 1440, height: 500 })
  const main = page.locator("#main")
  const top = () => main.evaluate((el) => el.scrollTop)
  const first = page.locator("tbody a[data-row-link]").first()
  const swap = async (press: () => Promise<void>) => {
    const row = await first.getAttribute("href")
    const before = await top()
    expect(before).toBeGreaterThan(0)
    await press()
    await expect(first).not.toHaveAttribute("href", row!)
    await page.waitForTimeout(200)
    expect(await top()).toBe(before)
  }
  await main.evaluate((el) => el.scrollTo(0, 60))
  await page.waitForTimeout(200)
  await swap(() => page.locator("thead th button").first().click())
  await main.evaluate((el) => el.scrollTo(0, el.scrollHeight))
  await page.waitForTimeout(200)
  await swap(() =>
    page.locator("[data-pager] button[aria-label*=ext]:visible").click()
  )
})
