import { expect, test, type Page } from "@playwright/test"

/**
 * Touch targets (docs/KIT_MAP.md, "Buttons"): on a coarse pointer every
 * pressable control is at least 40px each way where a finger lands, and no
 * two hit areas overlap. A control under 40px keeps its look and gets an
 * invisible 40px `touch-hit` area (app/kit.css): Button, sidebar items, sort
 * heads, the back link, the row menu, copy, tabs and segments, entity
 * chips, disclosure rows, breadcrumb links, a field's clear and "Show
 * options", a switch and a slider thumb (own ::after). Buttons side by side in a
 * field's addon (SecretField's show and copy) stand 16px apart on touch, so
 * their areas meet without overlapping. Rows stacked in a list (options,
 * menu items) grow to 40px instead. A control drawn over another (a field's
 * clear over its trigger) may overlap the one it sits on.
 */
test.skip(({ isMobile }) => !isMobile, "touch layout")

/** The controls the kit draws: Buttons and the kit's own pressables. */
const CONTROLS = [
  ":is(button, a)[data-variant]",
  "[data-sidebar=menu-button]",
  "[data-sidebar=menu-sub-button]",
  "th button",
  "header > a",
  "[role=option]",
  "[role^=menuitem]",
  "[role=tab]",
  "a[data-slot=entity-chip]",
  "[data-slot=collapsible-trigger]",
  "[data-slot=breadcrumb] a",
  "[data-slot=clear-button]",
  "[data-slot=filter-clear]",
  "[data-slot=combobox-trigger]",
  "[data-slot=combobox-clear]",
  "[data-slot=switch]",
  "[data-slot=tree-row] > button",
  "[data-overflow-more=label]",
  "[data-slot=toggle]",
  "[data-slot=toggle-group-item]",
  '[data-slot=popover-content][aria-label=Appearance] [role=radio]',
  "[data-slot=example] summary",
  "[data-slot=number-field-decrement]",
  "[data-slot=number-field-increment]",
  "[data-slot=slider-thumb]",
].join(",")

type Hit = { name: string; small: string | null; overlaps: string[] }

/**
 * Each visible control's hit box: its own box, grown by a centred `::after`
 * (touch-hit), checked by hit-testing its four edges (a clipped area fails).
 */
async function hitAreas(page: Page, within = "body") {
  return page.evaluate(
    ([selector, scope]) => {
      const items: {
        el: Element
        name: string
        box: { l: number; t: number; r: number; b: number }
        own: { l: number; t: number; r: number; b: number }
      }[] = []
      for (const el of document
        .querySelector(scope)
        ?.querySelectorAll(selector) ?? []) {
        if (el.closest("[aria-hidden=true],[inert],.sr-only")) continue
        // Chromium hides closed <details> contents via content-visibility: hidden,
        // leaving non-zero bounding rects for non-interactive descendants.
        const closedDetails = el.closest("details:not([open])")
        if (
          closedDetails &&
          !closedDetails.querySelector(":scope > summary")?.contains(el)
        )
          continue
        const r = el.getBoundingClientRect()
        if (r.width < 2 || r.height < 2) continue
        const scrollClip = el
          .closest(
            '[data-slot="dialog-body"], [data-slot="alert-dialog-body"], [data-slot="main-scroll"]'
          )
          ?.getBoundingClientRect()
        const clipTop = scrollClip ? scrollClip.top : 0
        const clipBottom = scrollClip ? scrollClip.bottom : innerHeight
        if (r.bottom <= clipTop || r.top >= clipBottom) continue
        // Cut by the edge of the view (under a form's bar): one scrolls it in.
        const cut = Math.max(clipTop - r.top, r.bottom - clipBottom)
        if (cut > r.height / 4) continue
        const style = getComputedStyle(el)
        if (style.visibility === "hidden" || style.pointerEvents === "none")
          continue
        const own = { l: r.left, t: r.top, r: r.right, b: r.bottom }
        const box = { ...own }
        const after = getComputedStyle(el, "::after")
        if (after.content !== "none" && after.position === "absolute") {
          // Placed by insets (Switch): its own box, from the padding edge.
          if (after.translate === "none") {
            const l =
              r.left +
              parseFloat(style.borderLeftWidth) +
              parseFloat(after.left)
            const t =
              r.top + parseFloat(style.borderTopWidth) + parseFloat(after.top)
            box.l = Math.min(box.l, l)
            box.t = Math.min(box.t, t)
            box.r = Math.max(box.r, l + parseFloat(after.width))
            box.b = Math.max(box.b, t + parseFloat(after.height))
          }
          const cx = (r.left + r.right) / 2
          const cy = (r.top + r.bottom) / 2
          const w = parseFloat(after.width) / 2
          const h = parseFloat(after.height) / 2
          if (after.translate !== "none") {
            box.l = Math.min(box.l, cx - w)
            box.r = Math.max(box.r, cx + w)
            box.t = Math.min(box.t, cy - h)
            box.b = Math.max(box.b, cy + h)
          }
        }
        // A hit area cut by the screen edge or a clipping parent is smaller.
        const cx = (box.l + box.r) / 2
        const cy = (box.t + box.b) / 2
        const lands = (x: number, y: number) => {
          if (x < 0 || y < clipTop || x > innerWidth || y > clipBottom)
            return true
          const at = document.elementFromPoint(x, y)
          return Boolean(at && el.contains(at))
        }
        const reach = {
          t: lands(cx, box.t + 1) ? box.t : r.top,
          b: lands(cx, box.b - 1) ? box.b : r.bottom,
          l: lands(box.l + 1, cy) ? box.l : r.left,
          r: lands(box.r - 1, cy) ? box.r : r.right,
        }
        Object.assign(box, reach)
        const label = (el.getAttribute("aria-label") ?? el.textContent ?? "")
          .trim()
          .slice(0, 30)
        items.push({
          el,
          name: `${el.tagName.toLowerCase()} "${label}"`,
          box,
          own,
        })
      }
      return items.map((it, i) => {
        const w = it.box.r - it.box.l
        const h = it.box.b - it.box.t
        const overlaps: string[] = []
        for (let j = i + 1; j < items.length; j++) {
          const other = items[j]
          if (it.el.contains(other.el) || other.el.contains(it.el)) continue
          // Drawn over the other (a clear over its field): that one's part.
          const inside = (a: typeof it.own, b: typeof it.own) =>
            a.l >= b.l && a.r <= b.r && a.t >= b.t && a.b <= b.b
          if (inside(it.own, other.own) || inside(other.own, it.own)) continue
          const x =
            Math.min(it.box.r, other.box.r) - Math.max(it.box.l, other.box.l)
          const y =
            Math.min(it.box.b, other.box.b) - Math.max(it.box.t, other.box.t)
          // ButtonGroup collapses adjacent 1px borders via -ml-px / -mt-px.
          const sharedGroup =
            it.el.closest('[data-slot="button-group"]') !== null &&
            it.el.closest('[data-slot="button-group"]') ===
              other.el.closest('[data-slot="button-group"]')
          const seam = sharedGroup ? 1.5 : 0.5
          if (x > seam && y > seam) overlaps.push(other.name)
        }
        return {
          name: it.name,
          small:
            w < 39.5 || h < 39.5 ? `${Math.round(w)}x${Math.round(h)}` : null,
          overlaps,
        } satisfies Hit
      })
    },
    [CONTROLS, within] as const
  )
}

function expectTouchable(hits: Hit[]) {
  const small = hits.filter((hit) => hit.small)
  expect(
    small.map((hit) => `${hit.name}: ${hit.small}`),
    "controls under a 40px hit area"
  ).toEqual([])
  const overlapping = hits.filter((hit) => hit.overlaps.length)
  expect(
    overlapping.map((hit) => `${hit.name} / ${hit.overlaps.join(", ")}`),
    "overlapping hit areas"
  ).toEqual([])
}

for (const route of [
  "/demo/items",
  "/demo/items/item-001",
  "/demo/rules",
  "/demo/executions",
  "/demo/policies",
  "/demo/reports/groups/grp-eu-payments",
  "/demo/schedules",
  "/demo/system",
  "/demo/settings",
  "/demo/items/item-001/edit",
  "/demo/executions/EU-WEST/run-0239",
]) {
  test(`${route}: every control has a 40px hit area, none overlap`, async ({
    page,
  }) => {
    await page.goto(route, { waitUntil: "networkidle" })
    expectTouchable(await hitAreas(page))
  })
}

test("menus and the sidebar sheet: rows and items are 40px", async ({
  page,
}) => {
  await page.goto("/demo/rules", { waitUntil: "networkidle" })
  await page.locator('[data-slot="row-menu"]').first().click()
  await expect(page.getByRole("menu")).toBeVisible()
  await page.waitForTimeout(300)
  expectTouchable(await hitAreas(page, "[role=menu]"))
  await page.keyboard.press("Escape")

  await page.getByRole("button", { name: "Toggle Sidebar" }).click()
  await expect(
    page.locator('[data-sidebar="menu-button"]').first()
  ).toBeVisible()
  await page.waitForTimeout(300)
  expectTouchable(await hitAreas(page))
})

test("a touch tablet: table heads, the sidebar rail, breadcrumb links", async ({
  page,
}) => {
  await page.setViewportSize({ width: 768, height: 1024 })
  await page.goto("/demo/items", { waitUntil: "networkidle" })
  expectTouchable(await hitAreas(page))
  await page.goto("/demo/items/item-001", { waitUntil: "networkidle" })
  await expect(page.locator("[data-slot=breadcrumb] a").first()).toBeVisible()
  expectTouchable(await hitAreas(page))
})

test("a field's clear, Show options and a secret's show and copy", async ({
  page,
}) => {
  // Tall enough that every field is on screen (only those are hit-tested).
  await page.setViewportSize({ width: 412, height: 2400 })
  await page.goto("/demo/items/item-001/edit", { waitUntil: "networkidle" })
  const hits = await hitAreas(page, "main")
  for (const name of [/Show options/, /Show .*(token|secret|key)/i, /Copy /])
    expect(
      hits.some((hit) => name.test(hit.name)),
      `a control named ${name} is checked`
    ).toBe(true)
  expectTouchable(hits)
  // The buttons themselves stay 24px, as far from the field's side as its top.
  const secret = await page
    .locator("[data-slot=input-group]:has(button[aria-label^='Copy '])")
    .evaluate((field) => {
      const box = field.getBoundingClientRect()
      const buttons = [...field.querySelectorAll("button")].map((button) =>
        button.getBoundingClientRect()
      )
      const copy = buttons.at(-1)!
      return {
        sizes: buttons.map((b) => [b.width, b.height]),
        side: box.right - copy.right,
        top: copy.top - box.top,
      }
    })
  expect(secret.sizes).toEqual([
    [24, 24],
    [24, 24],
  ])
  expect(secret.side).toBeCloseTo(secret.top, 0)
})

test("tree fold chevrons, label-kind overflow controls, and toggles have 40px hit areas", async ({
  page,
}) => {
  await page.goto("/components/lists", { waitUntil: "networkidle" })
  await page.locator("#overflow-list").scrollIntoViewIfNeeded()
  const overflowMore = page
    .locator(
      '#overflow-list [data-slot="overflow-list"] li:not([data-fold-more]) button[data-overflow-more="label"]'
    )
    .first()
  await expect(overflowMore).toBeVisible()
  await expect(overflowMore).toHaveAttribute("aria-label", /Show all \d+ labels/)
  await overflowMore.scrollIntoViewIfNeeded()
  const overflowHits = await hitAreas(
    page,
    '#overflow-list [data-slot="overflow-list"]'
  )
  expect(overflowHits.some((hit) => /Show all \d+ labels/.test(hit.name))).toBe(
    true
  )
  expectTouchable(overflowHits)

  await page.goto("/components/buttons", { waitUntil: "networkidle" })
  const toggleSection = page.locator("#toggle-group")
  await toggleSection.scrollIntoViewIfNeeded()
  const toggleHits = await hitAreas(
    page,
    '#toggle-group [data-slot="example"] > div:first-child'
  )
  expect(toggleHits.length).toBeGreaterThanOrEqual(4)
  expectTouchable(toggleHits)
})

test("ThemeSwitcher popover radios and swatches have 40px hit areas", async ({
  page,
}) => {
  await page.goto("/demo", { waitUntil: "networkidle" })
  await page.getByRole("button", { name: /^Appearance/ }).click()
  await expect(
    page.locator('[data-slot="popover-content"][aria-label="Appearance"]')
  ).toBeVisible()
  await page.waitForTimeout(250)
  const themeHits = await hitAreas(
    page,
    '[data-slot="popover-content"][aria-label="Appearance"]'
  )
  // 2 modes, 3 contrast levels, 8 bases, 14 accents.
  expect(themeHits).toHaveLength(27)
  expectTouchable(themeHits)
})

test("docs Code copy buttons and Example summaries have unclipped 40px hit areas", async ({
  page,
}) => {
  await page.goto("/start", { waitUntil: "networkidle" })
  const copyBtn = page.locator('button[aria-label="Copy code"]').first()
  await copyBtn.scrollIntoViewIfNeeded()
  const startHits = await hitAreas(page, "article")
  expect(startHits.some((hit) => /Copy code/.test(hit.name))).toBe(true)
  expectTouchable(startHits)

  await page.goto("/components/buttons", { waitUntil: "networkidle" })
  const summary = page.locator('[data-slot="example"] summary').first()
  await summary.scrollIntoViewIfNeeded()
  const summaryHits = await hitAreas(page, '#variants [data-slot="example"]')
  expect(summaryHits.some((hit) => hit.name.startsWith("summary "))).toBe(true)
  expectTouchable(summaryHits)

  // Opening the disclosure exposes a scrollable Code block (mask-image fade);
  // its Copy code button must still keep an unclipped 40px hit area.
  await summary.click()
  const exampleCopy = page
    .locator('#variants [data-slot="example"] button[aria-label="Copy code"]')
    .first()
  await exampleCopy.scrollIntoViewIfNeeded()
  const openExampleHits = await hitAreas(
    page,
    '#variants [data-slot="example"] details'
  )
  expect(openExampleHits.some((hit) => /Copy code/.test(hit.name))).toBe(true)
  expectTouchable(openExampleHits)
})

test("NumberField stepper buttons have unclipped 40px hit areas", async ({
  page,
}) => {
  await page.goto("/components/inputs", { waitUntil: "networkidle" })
  const section = page.locator("#number-field")
  await section.scrollIntoViewIfNeeded()
  const hits = await hitAreas(
    page,
    '#number-field [data-slot="example"] > div:first-child'
  )
  expect(hits.some((hit) => /"Decrease"/.test(hit.name))).toBe(true)
  expect(hits.some((hit) => /"Increase"/.test(hit.name))).toBe(true)
  expectTouchable(hits)
})

test("open Edit rule Dialog on phone keeps 40px non-overlapping touch targets (P5-15)", async ({
  page,
}) => {
  await page.goto("/demo/rules?inspect=rule-004", { waitUntil: "networkidle" })
  const dialog = page.locator('[data-slot="dialog-content"]')
  await expect(dialog).toBeVisible()
  await dialog.evaluate((el) =>
    Promise.all(el.getAnimations().map((a) => a.finished.catch(() => {})))
  )
  const hits = await hitAreas(page, '[data-slot="dialog-content"]')
  expect(hits.length).toBeGreaterThanOrEqual(4)
  expectTouchable(hits)
})
