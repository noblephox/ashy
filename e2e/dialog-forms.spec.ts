import { expect, test, type Page } from "@playwright/test"

/** Opens the first check's override sheet. */
async function openCheck(page: Page) {
  await page.goto("/demo/policies/pol-base")
  await page.waitForLoadState("networkidle")
  await page
    .getByRole("button", { name: /^Actions for/ })
    .first()
    .click()
  await page.getByRole("menuitem", { name: "Override threshold" }).click()
  const sheet = page.locator("[data-slot=sheet-content]")
  await expect(sheet).toBeVisible()
  return sheet
}

test("a half-filled dialog asks before it closes, whichever way it is closed", async ({
  page,
}) => {
  await page.goto("/demo/rules")
  await page.waitForLoadState("networkidle")
  const dialog = page.locator("[data-slot=dialog-content]")
  const ask = page.getByRole("alertdialog")
  const open = () => page.getByRole("button", { name: "New rule" }).click()

  // Untouched: closes at once.
  await open()
  await expect(dialog).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(dialog).toHaveCount(0)

  await open()
  const name = page.locator("#rule-name")
  await name.fill("half-written")
  for (const close of [
    () => page.keyboard.press("Escape"),
    () => page.mouse.click(8, 450),
    () => dialog.getByRole("button", { name: "Close" }).click(),
    () => dialog.getByRole("button", { name: "Cancel" }).click(),
  ]) {
    await close()
    await expect(ask).toContainText("Leave without saving?")
    await expect(ask).toContainText("1 change is lost: Rule name.")
    // Escape answers the question, not the dialog under it.
    await page.keyboard.press("Escape")
    await expect(ask).toHaveCount(0)
    await expect(name).toHaveValue("half-written")
  }

  await page.keyboard.press("Escape")
  await ask.getByRole("button", { name: "Discard changes" }).click()
  await expect(dialog).toHaveCount(0)
  await open()
  await expect(name).toHaveValue("")
  await expect(ask).toHaveCount(0)
})

test("the check sheet: only the wrong field is marked; closing with edits asks", async ({
  page,
}) => {
  const sheet = await openCheck(page)
  // 16px under the heading.
  const header = (await sheet
    .locator("[data-slot=sheet-description]")
    .boundingBox())!
  const form = (await sheet.locator("form").boundingBox())!
  expect(Math.round(form.y - header.y - header.height)).toBe(16)

  const warning = page.locator("#entry-warn-threshold")
  await warning.fill("")
  await sheet.getByRole("button", { name: "Save override" }).click()
  await expect(sheet.getByRole("alert")).toHaveText([
    "Enter a warning threshold.",
  ])
  await expect(
    sheet.locator("[data-slot=field][data-invalid=true]")
  ).toHaveCount(1)
  await expect(warning).toBeFocused()
  await page.keyboard.press("Escape")
  await expect(page.getByRole("alertdialog")).toContainText("Warning threshold")
})

test("Tab leaves the code editor and reaches Save, changing nothing", async ({
  page,
}) => {
  await page.goto("/demo/items/item-001/edit")
  const code = page.locator(".cm-content")
  await code.focus()
  const before = await code.innerText()
  await page.keyboard.press("Tab")
  await expect(code).not.toBeFocused()
  expect(await code.innerText()).toBe(before)

  // Indenting is Mod-]; the edit turns Save on.
  await code.focus()
  await page.keyboard.press("ControlOrMeta+]")
  expect(await code.innerText()).not.toBe(before)
  const save = page.getByRole("button", { name: "Save changes" })
  await expect(save).toBeEnabled()
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press("Tab")
    if (await save.evaluate((el) => el === document.activeElement)) break
  }
  await expect(save).toBeFocused()
})

test.describe("touch", () => {
  test.use({ hasTouch: true, isMobile: true })
  for (const width of [390, 820])
    test(`form fields are 40px tall with 16px text at ${width}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 })
      for (const route of ["/demo/items/new", "/demo/settings"]) {
        await page.goto(route)
        await page.waitForLoadState("networkidle")
        const odd = await page
          .locator(
            "form [data-slot=field] :is([data-slot=input], [data-slot=select-trigger], [data-slot=input-group], [data-slot=number-field-group], [data-slot=date-field])"
          )
          .evaluateAll((els) =>
            els
              .map((el) => ({
                id: el.id || el.getAttribute("data-slot"),
                height: (el as HTMLElement).offsetHeight,
                font: getComputedStyle(el).fontSize,
              }))
              .filter((f) => f.height !== 40 || f.font !== "16px")
          )
        expect(odd, route).toEqual([])
      }
    })
})
