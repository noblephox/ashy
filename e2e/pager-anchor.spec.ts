import { expect, test } from "@playwright/test"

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
