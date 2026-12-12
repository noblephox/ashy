import { expect, test, type Page } from "@playwright/test"

/** Opens the first check's override dialog. */
async function openCheck(page: Page) {
  await page.goto("/demo/policies/pol-base")
  await page.waitForLoadState("networkidle")
  await page
    .getByRole("button", { name: /^Actions for/ })
    .first()
    .click()
  await page.getByRole("menuitem", { name: "Override threshold" }).click()
  const dialog = page.locator("[data-slot=dialog-content]")
  await expect(dialog).toBeVisible()
  return dialog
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

test("a dirty dialog asks before ⌘K navigates to another route", async ({
  page,
}) => {
  await page.goto("/demo/rules")
  await page.waitForLoadState("networkidle")
  await page.getByRole("button", { name: "New rule" }).click()
  const name = page.locator("#rule-name")
  await name.fill("my-half-typed-rule")

  await page.keyboard.press("ControlOrMeta+k")
  const search = page.getByRole("combobox", {
    name: "Search pages and actions",
  })
  await expect(search).toBeVisible()
  await search.fill("Activity")
  await page.getByRole("option", { name: /^Activity$/ }).first().click()

  const ask = page.getByRole("alertdialog")
  await expect(ask).toContainText("Leave without saving?")
  await expect(ask).toContainText("1 change is lost: Rule name.")
  await expect(page).toHaveURL(/\/demo\/rules/)

  await ask.getByRole("button", { name: "Keep editing" }).click()
  await expect(ask).toHaveCount(0)
  await expect(name).toHaveValue("my-half-typed-rule")

  await page.keyboard.press("ControlOrMeta+k")
  await expect(search).toBeVisible()
  await search.fill("Activity")
  await page.getByRole("option", { name: /^Activity$/ }).first().click()
  await expect(ask).toBeVisible()
  await ask.getByRole("button", { name: "Discard changes" }).click()
  await expect(page).toHaveURL(/\/demo\/activity/)
})

test("a dirty dialog asks before Browser Back leaves", async ({
  page,
  isMobile,
}) => {
  // 1. URL-backed inspect dialog opened via ⌘K
  await page.goto("/demo/rules")
  await page.waitForLoadState("networkidle")
  await page.keyboard.press("ControlOrMeta+k")
  const search = page.getByRole("combobox", {
    name: "Search pages and actions",
  })
  await expect(search).toBeVisible()
  await search.fill("failed-batch-pager")
  const match = page
    .locator('[cmdk-item][data-value^="search:workspace-rules:rule-"]')
    .first()
  await expect(match).toBeVisible()
  await match.click()
  await expect(page).toHaveURL(/[?&]inspect=rule-002/)

  const name = page.locator("#rule-name")
  await expect(name).toBeVisible()
  await name.fill("unsaved-edit-back-test")

  await page.goBack()
  const ask = page.getByRole("alertdialog")
  await expect(ask).toContainText("Leave without saving?")
  await expect(ask).toContainText("1 change is lost: Rule name.")
  await expect(page).toHaveURL(/[?&]inspect=rule-002/)

  await ask.getByRole("button", { name: "Keep editing" }).click()
  await expect(ask).toHaveCount(0)
  await expect(name).toHaveValue("unsaved-edit-back-test")

  await page.goBack()
  await expect(ask).toBeVisible()
  await ask.getByRole("button", { name: "Discard changes" }).click()
  await expect(page).not.toHaveURL(/inspect=/)
  await expect(page.locator("[data-slot=dialog-content]")).toHaveCount(0)

  // 2. New rule dialog after sidebar navigation from /demo/activity
  await page.goto("/demo/activity")
  await page.waitForLoadState("networkidle")
  if (isMobile) {
    await page.getByRole("button", { name: "Toggle Sidebar" }).click()
  }
  await page.getByRole("link", { name: "Rules" }).click()
  await expect(page).toHaveURL(/\/demo\/rules/)
  await page.getByRole("button", { name: "New rule" }).click()
  await expect(name).toBeVisible()
  await name.fill("half-typed-new-rule")

  await page.goBack()
  await expect(ask).toContainText("Leave without saving?")
  await expect(page).toHaveURL(/\/demo\/rules/)
  await ask.getByRole("button", { name: "Keep editing" }).click()
  await expect(name).toHaveValue("half-typed-new-rule")

  await page.goBack()
  await expect(ask).toBeVisible()
  await ask.getByRole("button", { name: "Discard changes" }).click()
  await expect(page).toHaveURL(/\/demo\/activity/)
})

test("the check dialog: only the wrong field is marked; closing with edits asks", async ({
  page,
}) => {
  const dialog = await openCheck(page)
  // A centred dialog, not a side panel.
  const box = (await dialog.boundingBox())!
  const viewport = page.viewportSize()!
  expect(
    Math.abs(box.x + box.width / 2 - viewport.width / 2)
  ).toBeLessThanOrEqual(1)
  // The form starts 16px under the heading.
  const header = (await dialog
    .locator("[data-slot=dialog-header]")
    .boundingBox())!
  const form = (await dialog.locator("form > *").first().boundingBox())!
  expect(Math.round(form.y - header.y - header.height)).toBe(16)

  const warning = page.locator("#entry-warn-threshold")
  await warning.fill("")
  await dialog.getByRole("button", { name: "Save override" }).click()
  await expect(dialog.getByRole("alert")).toHaveText([
    "Enter a warning threshold",
  ])
  await expect(
    dialog.locator("[data-slot=field][data-invalid=true]")
  ).toHaveCount(1)
  await expect(warning).toBeFocused()
  // A screen reader hears why with the field (Field ties its error).
  await expect(warning).toHaveAccessibleDescription(/Enter a warning threshold/)
  await page.keyboard.press("Escape")
  await expect(page.getByRole("alertdialog")).toContainText("Warning threshold")
})

test("the rule dialog: each refused field is described by its error", async ({
  page,
}) => {
  await page.goto("/demo/rules")
  await page.waitForLoadState("networkidle")
  await page.getByRole("button", { name: "New rule" }).click()
  const dialog = page.locator("[data-slot=dialog-content]")
  await expect(dialog).toBeVisible()
  const name = page.locator("#rule-name")
  await expect(name).not.toHaveAttribute("aria-describedby", /./)
  await dialog.getByRole("button", { name: /^(Create|Save)/ }).click()
  await expect(name).toBeFocused()
  const message = await dialog
    .locator("[data-slot=field]:has(#rule-name) [data-slot=field-error]")
    .innerText()
  await expect(name).toHaveAccessibleDescription(message.trim())
  // Edited: the error goes, and so does the reference.
  await name.fill("p99-guard")
  await expect(name).not.toHaveAttribute("aria-describedby", /./)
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
