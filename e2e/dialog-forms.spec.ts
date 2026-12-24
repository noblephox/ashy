import { expect, test, type Page } from "@playwright/test"

/** Opens the first check's override dialog. */
async function openCheck(page: Page) {
  await page.goto("/demo/policies/pol-base")
  await page.waitForLoadState("networkidle")
  await page
    .getByRole("button", { name: /^Override / })
    .first()
    // On the check's name: a tag further on takes the pointer (and hands it on).
    .click({ position: { x: 40, y: 20 } })
  const dialog = page.locator("[data-slot=dialog-content]")
  await expect(dialog).toBeVisible()
  await dialog.evaluate((el) =>
    Promise.all(el.getAnimations().map((a) => a.finished.catch(() => {})))
  )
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

test("a dialog opened from a row menu keeps the focus once the menu is gone", async ({
  page,
}) => {
  await page.goto("/demo/rules")
  await page.waitForLoadState("networkidle")
  const trigger = page.getByRole("button", { name: /^Actions for/ }).first()
  const dialog = page.locator("[role=dialog], [role=alertdialog]")
  for (const item of ["Edit rule", "Delete"]) {
    await trigger.click()
    // Pick once the menu is fully open: a faster click hides the fault.
    await expect(page.getByRole("menu")).toBeVisible()
    await page.waitForTimeout(300)
    await page.getByRole("menuitem", { name: item }).click()
    await expect(dialog).toBeVisible()
    // The menu hands its focus on when it has faded out, about 100ms later.
    await page.waitForTimeout(400)
    // In it, or on it: by touch a dialog starts on itself.
    await expect
      .poll(() => dialog.evaluate((el) => el.contains(document.activeElement)))
      .toBe(true)
    await page.keyboard.press("Escape")
    await expect(dialog).toHaveCount(0)
  }
  // Without a dialog the focus still goes back to the button.
  await trigger.click()
  await expect(page.getByRole("menu")).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(trigger).toBeFocused()
})

test("an error grows the dialog downward: its top edge stays while it is open", async ({
  page,
}) => {
  await page.route("**/*", (route) =>
    route.request().method() === "GET"
      ? route.continue()
      : route.fulfill({ status: 500, json: {} })
  )
  await page.goto("/demo/rules")
  await page.waitForLoadState("networkidle")
  await page.getByRole("button", { name: "New rule" }).click()
  const dialog = page.locator("[data-slot=dialog-content]")
  await expect(dialog).toBeVisible()
  await dialog.evaluate((el) =>
    Promise.all(el.getAnimations().map((a) => a.finished.catch(() => {})))
  )
  const rest = (await dialog.boundingBox())!
  // Opens centred.
  const gap = page.viewportSize()!.height - rest.y - rest.height
  expect(Math.abs(gap - rest.y)).toBeLessThanOrEqual(1)

  await dialog.locator("button[type=submit]").click()
  await expect(dialog.locator("[data-slot=field-error]")).toBeVisible()
  expect((await dialog.boundingBox())!.y).toBeCloseTo(rest.y, 0)

  await page.locator("#rule-name").fill("not-saved")
  await page.locator("#rule-name").press("Enter")
  await expect(dialog.locator("[data-slot=dialog-error]")).toBeVisible()
  const failed = (await dialog.boundingBox())!
  expect(failed.y).toBeCloseTo(rest.y, 0)
  expect(failed.height).toBeGreaterThan(rest.height)
})

test("⌘K does not stack a second modal over an open dirty dialog", async ({
  page,
}) => {
  await page.goto("/demo/rules")
  await page.waitForLoadState("networkidle")
  await page.getByRole("button", { name: "New rule" }).click()
  const name = page.locator("#rule-name")
  await name.fill("my-half-typed-rule")

  // Global ⌘K is suppressed while a modal dialog is open (M2-6).
  await page.keyboard.press("ControlOrMeta+k")
  const search = page.getByRole("combobox", {
    name: "Search pages and actions",
  })
  await expect(search).toHaveCount(0)
  await expect(page.locator("[data-slot=dialog-content]")).toHaveCount(1)
  await expect(name).toHaveValue("my-half-typed-rule")
  await expect(page).toHaveURL(/\/demo\/rules/)

  // Closing the dirty dialog still asks before discarding edits.
  await page.keyboard.press("Escape")
  const ask = page.getByRole("alertdialog")
  await expect(ask).toContainText("Leave without saving?")
  await expect(ask).toContainText("1 change is lost: Rule name.")
  await ask.getByRole("button", { name: "Keep editing" }).click()
  await expect(ask).toHaveCount(0)
  await expect(name).toHaveValue("my-half-typed-rule")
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
  // DialogHeader carries a bottom hairline and DialogBody content starts 16px under it.
  const headerEl = dialog.locator("[data-slot=dialog-header]")
  const header = (await headerEl.boundingBox())!
  const headerBorderBottom = await headerEl.evaluate((el) =>
    parseFloat(getComputedStyle(el).borderBottomWidth)
  )
  expect(headerBorderBottom).toBeGreaterThanOrEqual(1)
  const firstBodyChild = (await dialog
    .locator("[data-slot=dialog-body] > *")
    .first()
    .boundingBox())!
  expect(
    Math.abs(firstBodyChild.y - header.y - header.height - 16)
  ).toBeLessThanOrEqual(1)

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

test("edit rule dialog: 3-zone header/footer stay flush with 0px bottom void, metadata fits on 1 row, and DialogBody scrolls cleanly on short viewports", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "desktop viewport overflow and 3-column metadata check")
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto("/demo/rules?inspect=rule-004", { waitUntil: "networkidle" })
  const dialog = page.locator("[data-slot=dialog-content]")
  await expect(dialog).toBeVisible()
  await dialog.evaluate((el) =>
    Promise.all(el.getAnimations().map((a) => a.finished.catch(() => {})))
  )
  await expect(dialog).toHaveAttribute("data-layout", "3-zone")

  // Status / Matches (24h) / Owner sit on 1 single row.
  const metaTops = await dialog.locator("dl > div").evaluateAll((cells) =>
    cells.slice(0, 3).map((el) => Math.round(el.getBoundingClientRect().top))
  )
  expect(metaTops).toHaveLength(3)
  expect(Math.max(...metaTops) - Math.min(...metaTops)).toBeLessThanOrEqual(2)

  // 0px blank strip below DialogFooter at resting height.
  const flushGap = async () =>
    dialog.evaluate((el) => {
      const footer = el.querySelector("[data-slot=dialog-footer]")!
      return Math.abs(
        el.getBoundingClientRect().bottom -
          footer.getBoundingClientRect().bottom
      )
    })
  expect(await flushGap()).toBeLessThanOrEqual(1)

  // Short viewport (440px): DialogBody scrolls while header & footer stay pinned and flush.
  await page.setViewportSize({ width: 1280, height: 440 })
  const body = dialog.locator("[data-slot=dialog-body]")
  const headerBefore = (await dialog
    .locator("[data-slot=dialog-header]")
    .boundingBox())!
  const footerBefore = (await dialog
    .locator("[data-slot=dialog-footer]")
    .boundingBox())!
  const scrollInfo = await body.evaluate((el) => {
    const canScroll = el.scrollHeight > el.clientHeight
    el.scrollTop = el.scrollHeight
    return { canScroll, scrollTop: el.scrollTop }
  })
  expect(scrollInfo.canScroll).toBe(true)
  expect(scrollInfo.scrollTop).toBeGreaterThan(0)

  const headerAfter = (await dialog
    .locator("[data-slot=dialog-header]")
    .boundingBox())!
  const footerAfter = (await dialog
    .locator("[data-slot=dialog-footer]")
    .boundingBox())!
  expect(Math.abs(headerAfter.y - headerBefore.y)).toBeLessThanOrEqual(1)
  expect(Math.abs(footerAfter.y - footerBefore.y)).toBeLessThanOrEqual(1)
  expect(await flushGap()).toBeLessThanOrEqual(1)

  // DialogHeader has a visible bottom hairline and DialogBody is keyboard-focusable (tabIndex=0).
  const headerBorderBottom = await dialog
    .locator("[data-slot=dialog-header]")
    .evaluate((el) => parseFloat(getComputedStyle(el).borderBottomWidth))
  expect(headerBorderBottom).toBeGreaterThanOrEqual(1)
  await expect(body).toHaveAttribute("tabindex", "0")

  // Keyboard Tab reaches DialogBody and Enter submits the enclosing form.
  await body.focus()
  await expect(body).toBeFocused()
  const channel = page.locator("#rule-channel")
  const currentChannel = await channel.inputValue()
  await channel.fill(
    currentChannel === "#alerts-kb" ? "#alerts-ops" : "#alerts-kb"
  )
  await channel.press("Enter")
  await expect(dialog).toHaveCount(0)
})

test("mobile 375px edit rule dialog: zero overflow, no 2+1 orphan metadata row, and Mute separated via mr-auto", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto("/demo/rules?inspect=rule-004", { waitUntil: "networkidle" })
  const dialog = page.locator("[data-slot=dialog-content]")
  await expect(dialog).toBeVisible()
  await dialog.evaluate((el) =>
    Promise.all(el.getAnimations().map((a) => a.finished.catch(() => {})))
  )

  const overflow = await dialog.evaluate((el) => {
    const body = el.querySelector<HTMLElement>("[data-slot=dialog-body]")!
    return {
      dialog: el.scrollWidth - el.clientWidth,
      body: body.scrollWidth - body.clientWidth,
      doc: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    }
  })
  expect(overflow.dialog).toBeLessThanOrEqual(1)
  expect(overflow.body).toBeLessThanOrEqual(1)
  expect(overflow.doc).toBeLessThanOrEqual(1)

  // 3 metadata items must never form a 2+1 orphan layout on 375px phones.
  const metaRowCounts = await dialog
    .locator("dl > div")
    .evaluateAll((cells) => {
      const rows = new Map<number, number>()
      for (const el of cells.slice(0, 3)) {
        const y = Math.round(el.getBoundingClientRect().top / 4) * 4
        rows.set(y, (rows.get(y) ?? 0) + 1)
      }
      return [...rows.values()]
    })
  expect(metaRowCounts).not.toEqual([2, 1])

  // Mute/Enable button stays separated from Cancel on the left via mr-auto.
  const muteBtn = dialog
    .locator("[data-slot=dialog-footer]")
    .getByRole("button", { name: /^(Mute|Enable)$/ })
  const cancelBtn = dialog
    .locator("[data-slot=dialog-footer]")
    .getByRole("button", { name: "Cancel" })
  const [muteBox, cancelBox] = await Promise.all([
    muteBtn.boundingBox(),
    cancelBtn.boundingBox(),
  ])
  expect(muteBox).not.toBeNull()
  expect(cancelBox).not.toBeNull()
  if (Math.abs(muteBox!.y - cancelBox!.y) < 4) {
    expect(cancelBox!.x - (muteBox!.x + muteBox!.width)).toBeGreaterThanOrEqual(12)
  }
})

test("activity inspect modal: syncs ?inspect= URL, shows timestamp/ID, tight fit-content KeyValueGrid, JSON CodeBlock, and footer Close", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "desktop KeyValueGrid label-to-value gap check")
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto("/demo/activity", { waitUntil: "networkidle" })

  await page.locator("tbody tr").first().locator("td").first().click()
  const dialog = page.locator("[data-slot=dialog-content]")
  await expect(dialog).toBeVisible()
  await expect(page).toHaveURL(/[?&]inspect=/)

  // Description includes timestamp (<time>) and event ID.
  const desc = dialog.locator("[data-slot=dialog-description]")
  await expect(desc.locator("time")).toBeVisible()
  await expect(desc).toContainText(/act-|evt-/i)

  // KeyValueGrid label-to-value proximity (fit-content track hugs longest label + 16px gap, no 140px+ chasm).
  const minGap = await dialog.locator("dl").evaluate((dl) => {
    const dts = Array.from(dl.querySelectorAll("dt"))
    const dds = Array.from(dl.querySelectorAll("dd"))
    let tightest = Infinity
    for (let i = 0; i < Math.min(dts.length, dds.length); i++) {
      const dtRect = dts[i].getBoundingClientRect()
      const ddRect = dds[i].getBoundingClientRect()
      if (Math.abs(dtRect.top - ddRect.top) < 12) {
        tightest = Math.min(tightest, ddRect.left - dtRect.right)
      }
    }
    return tightest
  })
  expect(minGap).toBeGreaterThanOrEqual(12)
  expect(minGap).toBeLessThanOrEqual(24)

  // Compact JSON CodeBlock, the cross and no footer: it only shows something.
  await expect(dialog.locator("[data-slot=code-block]")).toBeVisible()
  await expect(dialog.locator("[data-slot=dialog-footer]")).toHaveCount(0)
  await dialog.getByRole("button", { name: "Close" }).click()
  await expect(dialog).toHaveCount(0)
  await expect(page).not.toHaveURL(/[?&]inspect=/)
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
  test.skip(
    ({ browserName }) => browserName === "firefox",
    "Playwright's Firefox hangs with isMobile"
  )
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

test("a confirm that fails in a low window shows the reason and goes to it", async ({
  page,
}) => {
  await page.setViewportSize({ width: 720, height: 450 })
  await page.route("**/api/**", (route) =>
    route.request().method() === "GET"
      ? route.continue()
      : route.fulfill({ status: 500, body: "{}" })
  )
  await page.goto("/demo/settings", { waitUntil: "networkidle" })
  const changes = page
    .locator("#main")
    .locator("[role=switch]:visible, button[aria-label^=Increase]:visible")
  for (const control of await changes.all()) await control.click()
  await page.getByRole("button", { name: /^Save/ }).last().click()
  const question = page.getByRole("alertdialog")
  const save = question.getByRole("button", { name: /^Save/ })
  const reason = question.locator("[data-slot=dialog-error]")
  // The second time the words are the same.
  for (const press of ["first", "again"]) {
    await save.click()
    if (press === "again") await expect(reason).toHaveCount(0)
    await expect(reason).toBeFocused()
    await expect(reason).toBeInViewport({ ratio: 0.99 })
  }
  await page.keyboard.press("Tab")
  await expect(question.getByRole("button", { name: "Cancel" })).toBeFocused()
})

test("a form dialog starts in its first field, on touch on the dialog itself", async ({
  page,
  isMobile,
}) => {
  await page.goto("/demo/rules", { waitUntil: "networkidle" })
  const dialog = page.getByRole("dialog")
  const name = page.locator("#rule-name")
  await page.locator("[data-slot=row-menu]:visible").first().click()
  await page.getByRole("menuitem", { name: "Edit rule" }).click()
  await expect(dialog).toBeVisible()
  // Past the menu's own closing, which must not take the focus back.
  await page.waitForTimeout(400)
  await expect(isMobile ? dialog : name).toBeFocused()
  if (isMobile) return
  // Behind the text, none of it selected.
  const text = await name.inputValue()
  await page.keyboard.type("x")
  await expect(name).toHaveValue(`${text}x`)
})

test("a dialog has one way out: the cross, or a footer with Cancel", async ({
  page,
}) => {
  const dialog = page.locator("[data-slot=dialog-content]")
  // With an action: Cancel, no cross.
  await openCheck(page)
  await expect(dialog.getByRole("button", { name: "Cancel" })).toBeVisible()
  await expect(dialog.getByRole("button", { name: "Close" })).toHaveCount(0)
  await page.keyboard.press("Escape")
  await expect(dialog).toHaveCount(0)

  // Read-only: the cross, no footer, and the focus back where it was.
  const opener = page.getByRole("button", { name: "Preview JSON" })
  await opener.click()
  await expect(dialog.locator("[data-slot=dialog-footer]")).toHaveCount(0)
  await dialog.getByRole("button", { name: "Close" }).click()
  await expect(dialog).toHaveCount(0)
  await expect(opener).toBeFocused()
})
