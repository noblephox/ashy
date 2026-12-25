import { expect, test } from "@playwright/test"

/**
 * "New rule" in the palette, pressed on Rules itself: its dialog opens by the
 * page's address while the palette is still closing. Closed, the keyboard is
 * where it was or on the page's title, never on nothing.
 */
test("a dialog the palette opened on its own page gives the focus back to that page", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "a keyboard")
  test.slow()
  const after: (string | null)[] = []
  for (let round = 0; round < 5; round++) {
    await page.goto("/demo/rules", { waitUntil: "networkidle" })
    await page.waitForTimeout(500)
    await page
      .locator("#main button[aria-label^='Edit ']")
      .filter({ visible: true })
      .nth(4)
      .focus()
    await page.keyboard.press("ControlOrMeta+k")
    await page.waitForTimeout(500)
    await page.keyboard.type("new rule", { delay: 20 })
    await page.waitForTimeout(900)
    await page.keyboard.press("Enter")
    const name = page.locator("#rule-name")
    await expect(name).toBeFocused()
    await page.waitForTimeout(500)
    await page.keyboard.press("Escape")
    await expect(name).toHaveCount(0)
    await page.waitForTimeout(400)
    after.push(
      await page.evaluate(() =>
        document.activeElement === document.body ? "nothing" : "the page"
      )
    )
  }
  expect(after).toEqual(Array(5).fill("the page"))
})
