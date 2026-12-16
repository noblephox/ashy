import { expect, test, type Page } from "@playwright/test"

/**
 * Hover always moves a neutral fill the same way (docs/COLOR.md, R19): in
 * Dark a hovered thing gets lighter (or stays). In Light it gets darker (or
 * stays). In Dual too, except on the page, its deepest surface, where it gets
 * lighter; a white control on it still gets darker. At every contrast level. A className hover that
 * loses to a component's own hover on CSS order is the usual cause of a
 * control that goes the wrong way (the bulk-bar chip did, three times).
 *
 * Every visible pressable on a few dense screens is measured at rest and
 * hovered: the colour actually painted at its centre, composited from the
 * page down through every ancestor's fill. Chromatic fills (primary, status,
 * accents) are out of scope: their hover may darken by design.
 */
test.skip(({ isMobile }) => isMobile, "hover is a pointer state")

const LOOKS = [
  ["light", "soft"],
  ["light", "balanced"],
  ["light", "crisp"],
  ["dual", "soft"],
  ["dual", "balanced"],
  ["dual", "crisp"],
  ["dark", "soft"],
  ["dark", "balanced"],
  ["dark", "crisp"],
] as const
const PROBE =
  'button, [role="button"], [role="option"], [role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"], [role="checkbox"], [role="radio"], [data-slot="field-label"]:has([data-slot="field"]), input[type="file"], a[data-slot="button"], tbody tr'
/** Lightness noise allowed (OKLab L): rounding in the compositor. */
const SLACK = 0.004


/** Tags every pressable on screen and returns their names. */
async function tag(page: Page, scope = "body") {
  return page.evaluate(
    ([selector, root]) => {
      const out: { id: number; name: string }[] = []
      const start = Number(document.body.dataset.probeNext ?? 0)
      let id = start
      for (const el of document.querySelector(root)!.querySelectorAll<HTMLElement>(selector)) {
        if (el.dataset.probe) continue
        const r = el.getBoundingClientRect()
        if (r.width < 8 || r.height < 8) continue
        if (el.matches(':disabled, [aria-disabled="true"], [role="switch"], [data-variant="default"], [data-variant="destructive"]')) continue
        el.dataset.probe = String(id)
        out.push({
          id,
          name: `${el.dataset.slot ?? el.tagName.toLowerCase()} "${(el.getAttribute("aria-label") ?? el.textContent ?? "").trim().slice(0, 40)}"`,
        })
        id++
      }
      document.body.dataset.probeNext = String(id)
      return out
    },
    [PROBE, scope] as const
  )
}

/** The painted colour at each probe's centre, in every look. */
async function read(page: Page, ids: number[]) {
  return page.evaluate(
    ([ids, looks]) => {
      const canvas = document.createElement("canvas")
      canvas.width = canvas.height = 1
      const ctx = canvas.getContext("2d", { willReadFrequently: true })!
      const lab = (r: number, g: number, b: number) => {
        const f = (v: number) => {
          v /= 255
          return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
        }
        const [R, G, B] = [f(r), f(g), f(b)]
        const l = Math.cbrt(0.4122214708 * R + 0.5363288655 * G + 0.0514459929 * B)
        const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B)
        const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B)
        const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720958 * s
        const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
        const Bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
        return { l: L, c: Math.hypot(A, Bb) }
      }
      const paint = (el: HTMLElement) => {
        const chain: string[] = []
        for (let n: HTMLElement | null = el; n; n = n.parentElement)
          chain.unshift(getComputedStyle(n).backgroundColor)
        ctx.clearRect(0, 0, 1, 1)
        ctx.fillStyle = "#808080"
        ctx.fillRect(0, 0, 1, 1)
        for (const fill of chain) {
          ctx.fillStyle = "rgba(0,0,0,0)"
          ctx.fillStyle = fill
          ctx.fillRect(0, 0, 1, 1)
        }
        const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data
        // Dual's page is the one light surface whose fills go up.
        const onPage =
          getComputedStyle(el).getPropertyValue("--surface") ===
          getComputedStyle(document.documentElement).getPropertyValue("--surface")
        return { ...lab(r, g, b), onPage }
      }
      const html = document.documentElement
      const out: Record<number, Record<string, { l: number; c: number; onPage: boolean }>> = {}
      for (const [mode, level] of looks) {
        html.classList.remove("light", "dark")
        html.classList.add(mode === "dark" ? "dark" : "light")
        html.dataset.mode = mode
        html.dataset.contrast = level
        for (const id of ids) {
          const el = document.querySelector<HTMLElement>(`[data-probe="${id}"]`)
          if (!el) continue
          ;(out[id] ??= {})[`${mode}/${level}`] = paint(el)
        }
      }
      return out
    },
    [ids, LOOKS] as const
  )
}

async function prepare(page: Page, route: string) {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.emulateMedia({ reducedMotion: "reduce" })
  await page.goto(route, { waitUntil: "networkidle" })
  // Instant states: no fill transitions while measuring.
  await page.addStyleTag({
    content: "*, *::before, *::after { transition: none !important; animation: none !important; }",
  })
  await page.evaluate(() => {
    document.documentElement.dataset.gray = "graphite"
    document.documentElement.dataset.theme = "ash"
  })
}

async function sweep(
  page: Page,
  probes: { id: number; name: string }[],
  { keepOpen = false } = {}
) {
  await page.mouse.move(-10, -10)
  const rest = await read(page, probes.map((p) => p.id))
  const wrong: string[] = []
  for (const probe of probes) {
    const el = page.locator(`[data-probe="${probe.id}"]`)
    if (!(await el.isVisible())) continue
    try {
      if (!keepOpen) await el.scrollIntoViewIfNeeded({ timeout: 1000 })
      await el.hover({ force: true, timeout: 1000 })
    } catch {
      continue // clipped inside a non-scrolling box: nothing to point at
    }
    const hovered = (await read(page, [probe.id]))[probe.id]
    await page.mouse.move(-10, -10)
    if (!hovered || !rest[probe.id]) continue
    for (const [mode, level] of LOOKS) {
      const look = `${mode}/${level}`
      const a = rest[probe.id][look]
      const b = hovered[look]
      // Chromatic fills (primary, status, accent tints) may darken by design.
      if (a.c > 0.04 || b.c > 0.04) continue
      const delta = b.l - a.l
      const up = mode === "dark" || (mode === "dual" && a.onPage && a.l < 0.985)
      if (up ? delta < -SLACK : delta > SLACK)
        wrong.push(`${look} ${probe.name}: ${a.l.toFixed(3)} → ${b.l.toFixed(3)}`)
    }
  }
  return wrong
}

test("hovered neutral fills move the right way on dense screens", async ({ page }) => {
  test.setTimeout(300_000)
  const wrong: string[] = []

  // Items: filter pills, toolbar, rows, the bulk bar with its selection chip.
  await prepare(page, "/demo/items")
  await page.locator("tbody tr").first().click({ button: "right" })
  await page.locator("tbody tr").nth(1).click({ button: "right" })
  await expect(page.locator('[data-slot="bulk-select"]')).toBeVisible()
  wrong.push(...(await sweep(page, await tag(page))))

  // A set filter pill while its popup is open: hover must not undo "open".
  await page.getByRole("button", { name: "Status" }).first().click()
  await page.getByRole("listbox").first().getByRole("option").first().click()
  const [pill] = await tag(page, '[data-slot="filter-field"]')
  if (pill) wrong.push(...(await sweep(page, [pill], { keepOpen: true })))
  await page.keyboard.press("Escape")

  // An open option list (highlight vs selected inside a popover).
  await page.getByRole("button", { name: "Status" }).first().click()
  const listbox = page.getByRole("listbox").first()
  await expect(listbox).toBeVisible()
  await listbox.getByRole("option").first().click()
  wrong.push(...(await sweep(page, await tag(page, '[role="listbox"]'))))
  await page.keyboard.press("Escape")

  // Overview: cards, ghost buttons on cards and in the top bar, sidebar.
  await prepare(page, "/demo")
  wrong.push(...(await sweep(page, await tag(page))))

  // Buttons docs: every Button variant, and pressed toggles (outline group
  // and the ghost Pin toggle), whose hover must not undo the pressed step.
  await prepare(page, "/components/buttons")
  wrong.push(...(await sweep(page, await tag(page))))

  // Inputs docs: checkboxes, radios, choice cards, the file input.
  await prepare(page, "/components/inputs")
  wrong.push(...(await sweep(page, await tag(page))))

  // Widgets: tree rows (with and without a link), chips, lists.
  await prepare(page, "/widgets")
  wrong.push(...(await sweep(page, await tag(page))))

  // Settings: inputs, selects, toggles, segmented controls.
  await prepare(page, "/demo/settings")
  wrong.push(...(await sweep(page, await tag(page))))

  expect(wrong, `went the wrong way on hover:\n${wrong.join("\n")}`).toEqual([])
})
