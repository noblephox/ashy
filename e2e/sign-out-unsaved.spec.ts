import { expect, test } from "@playwright/test"

/**
 * Signing out takes the page away from code. With changes in a form it says
 * what is lost first, as every other way out of the form does, and one can
 * still stay.
 */
test("signing out of a form with changes says that they are lost", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "the account menu is in the sheet there")
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto("/demo/items/item-001/edit", { waitUntil: "networkidle" })
  const name = page.locator('input[name="name"]').first()
  await name.fill("typed-and-not-saved")
  await page.getByRole("button", { name: /^Account menu/ }).click()
  await page.getByRole("menuitem", { name: "Sign out" }).click()
  const question = page.getByRole("alertdialog")
  const lost = question.filter({ hasText: /change.*lost|without saving/i })
  await page.waitForTimeout(400)
  // Said in the sign-out question, or in one of its own after it.
  if (!(await lost.count()))
    await question.getByRole("button", { name: "Sign out" }).click()
  await expect(lost).toBeVisible({ timeout: 4000 })
  await expect(name).toHaveValue("typed-and-not-saved")
})
