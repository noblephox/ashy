import { expect, test } from "@playwright/test"

/**
 * A page can be scrolled and its links open as soon as they are alive. Left
 * that early, it still returns to its place: the scroll memory may not come
 * alive later than the links.
 */
test("Back returns to the place when the page was left right after it loaded", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "sizes its own window")
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto("/components/tables", { waitUntil: "commit" })
  const links = `#main a[href^="/components/"]`
  await page.waitForFunction((links) => {
    const link = document.querySelector(links)
    return !!link && Object.keys(link).some((k) => k.startsWith("__reactProps"))
  }, links)
  const place = await page.evaluate(async (links) => {
    const main = document.getElementById("main")!
    main.scrollTo(0, 200)
    await new Promise((done) => setTimeout(done, 60))
    const link = [...document.querySelectorAll<HTMLAnchorElement>(links)].find(
      (a) =>
        a.getClientRects().length > 0 &&
        !a.target &&
        new URL(a.href).pathname !== location.pathname
    )!
    link.click()
    return main.scrollTop
  }, links)
  expect(place).toBe(200)
  await page.waitForURL((url) => url.pathname !== "/components/tables")
  await page.waitForTimeout(1500)
  await page.goBack()
  await page.waitForURL("**/components/tables")
  await expect
    .poll(() => page.locator("#main").evaluate((el) => el.scrollTop))
    .toBe(place)
})
