import { expect, test, type Page } from "@playwright/test"

/**
 * Hover always moves a neutral fill the same way (docs/COLOR.md, R19): in
 * Dark (and inside Light's dark night sidebar) a hovered thing gets lighter
 * (or stays). In Light on the page and on cards it gets darker (or stays).
 * At every contrast level. A className hover that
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
  ["dark", "soft"],
  ["dark", "balanced"],
  ["dark", "crisp"],
] as const
const PROBE =
  'button, [role="button"], [role="option"], [role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"], [role="checkbox"], [role="radio"], [data-slot="field-label"]:has([data-slot="field"]), [data-slot="filter-toggle"], input[type="file"], a[data-slot="button"], a[data-slot="entity-chip"], a[data-slot="item"], a[data-slot="sidebar-menu-button"], [data-slot="filter-field"], tbody tr, .row-host'
/** Lightness noise allowed (OKLab L): rounding in the compositor. */
const SLACK = 0.004


/** Tags every pressable on screen and returns their names. */
async function tag(page: Page, scope = "body") {
  return page.evaluate(
    ([selector, root]) => {
      const out: { id: number; name: string; expectsFillMove: boolean }[] = []
      const start = Number(document.body.dataset.probeNext ?? 0)
      let id = start
      const seenHeatClass = new Set<string>()
      for (const el of document.querySelector(root)!.querySelectorAll<HTMLElement>(selector)) {
        if (el.dataset.probe) continue
        // A 7x24 heatmap repeats 150+ cells across 4 tone classes: probe one
        // cell per distinct className so every heat tone & state is covered.
        if (el.dataset.heat !== undefined) {
          if (seenHeatClass.has(el.className)) continue
          seenHeatClass.add(el.className)
        }
        const r = el.getBoundingClientRect()
        if (r.width < 8 || r.height < 8) continue
        if (
          el.matches(
            ':disabled, [aria-disabled="true"], [role="switch"], [data-variant="default"], [data-variant="destructive"], [role="checkbox"][aria-checked="true"], [role="checkbox"][data-checked], [role="radio"][aria-checked="true"], [role="radio"][data-checked]'
          )
        )
          continue
        el.dataset.probe = String(id)
        const expectsFillMove =
          !el.matches(
            ':focus, [data-highlighted], [aria-expanded="true"], [aria-pressed="true"], [data-active], [aria-current="page"], [data-state="open"], [data-popup-open], [role="tab"], [role="checkbox"], [role="radio"], [data-variant="link"], input[type="file"]'
          ) &&
          el.matches(
            'button[data-variant="outline"], button[data-variant="secondary"], button[data-variant="ghost"], button[data-variant="label"], [role="menuitem"], [role="option"], a[data-slot="entity-chip"], a[data-slot="item"], a[data-slot="sidebar-menu-button"], [data-slot="link-card"] > .row-host'
          )
        out.push({
          id,
          expectsFillMove,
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

/** Sets the active look once and reads the painted colour at every probe's centre. */
async function readLook(
  page: Page,
  ids: number[],
  mode: (typeof LOOKS)[number][0],
  level: (typeof LOOKS)[number][1]
) {
  return page.evaluate(
    ([ids, mode, level]) => {
      const html = document.documentElement
      html.classList.remove("light", "dark")
      html.classList.add(mode === "dark" ? "dark" : "light")
      html.dataset.mode = mode
      html.dataset.contrast = level
      const w = window as unknown as {
        __probeCtx?: CanvasRenderingContext2D
      }
      if (!w.__probeCtx) {
        const canvas = document.createElement("canvas")
        canvas.width = canvas.height = 1
        w.__probeCtx = canvas.getContext("2d", { willReadFrequently: true })!
      }
      const ctx = w.__probeCtx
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
        // Light's night sidebar is a dark surface whose fills go up.
        const inSidebar = Boolean(
          el.closest('[data-slot="sidebar-inner"], [data-sidebar-surface]')
        )
        return { ...lab(r, g, b), inSidebar }
      }
      const out: Record<number, { l: number; c: number; inSidebar: boolean }> = {}
      for (const id of ids) {
        const el = document.querySelector<HTMLElement>(`[data-probe="${id}"]`)
        if (!el) continue
        out[id] = paint(el)
      }
      return out
    },
    [ids, mode, level] as const
  )
}

/** Reads one hovered probe in the currently active look (zero DOM theme mutations). */
async function readHovered(page: Page, id: number) {
  return page.evaluate((probeId) => {
    const el = document.querySelector<HTMLElement>(`[data-probe="${probeId}"]`)
    if (!el || !el.matches(":hover")) return null
    const w = window as unknown as {
      __probeCtx?: CanvasRenderingContext2D
    }
    if (!w.__probeCtx) {
      const canvas = document.createElement("canvas")
      canvas.width = canvas.height = 1
      w.__probeCtx = canvas.getContext("2d", { willReadFrequently: true })!
    }
    const ctx = w.__probeCtx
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
    const inSidebar = Boolean(
      el.closest('[data-slot="sidebar-inner"], [data-sidebar-surface]')
    )
    return { l: L, c: Math.hypot(A, Bb), inSidebar }
  }, id)
}

async function prepare(
  page: Page,
  route: string,
  gray = "graphite",
  theme = "ash"
) {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.emulateMedia({ reducedMotion: "reduce" })
  await page.goto(route, { waitUntil: "networkidle" })
  // Instant states: no fill transitions while measuring.
  await page.addStyleTag({
    content: "*, *::before, *::after { transition: none !important; animation: none !important; }",
  })
  await page.evaluate(
    ([g, t]) => {
      document.documentElement.dataset.gray = g
      document.documentElement.dataset.theme = t
    },
    [gray, theme] as const
  )
}

async function sweep(
  page: Page,
  probes: { id: number; name: string; expectsFillMove: boolean }[],
  { keepOpen = false } = {}
) {
  if (probes.length === 0) return []
  const wrong: string[] = []
  const ids = probes.map((p) => p.id)

  // Switch look in the outer loop (6 full-DOM recalcs per screen instead of
  // 6 per probe) and drive pointer hover directly by element coordinates.
  for (const [mode, level] of LOOKS) {
    const look = `${mode}/${level}`
    await page.mouse.move(-10, -10)
    // A list keeps the last row lit when the pointer leaves (Enter picks it):
    // that is not how the row rests.
    await page.evaluate(() => {
      for (const row of document.querySelectorAll("[data-lit]"))
        row.removeAttribute("data-lit")
    })
    const rest = await readLook(page, ids, mode, level)
    for (const probe of probes) {
      const a = rest[probe.id]
      if (!a) continue
      const pos = await page.evaluate(
        ([probeId, noScroll]) => {
          const el = document.querySelector<HTMLElement>(`[data-probe="${probeId}"]`)
          if (!el) return null
          const cs = getComputedStyle(el)
          if (cs.visibility === "hidden" || cs.display === "none" || cs.pointerEvents === "none")
            return null
          if (!noScroll) el.scrollIntoView({ block: "center", inline: "nearest" })
          const r = el.getBoundingClientRect()
          if (r.width < 8 || r.height < 8) return null
          const x = r.left + r.width / 2
          const y = r.top + r.height / 2
          if (x < 0 || y < 0 || x >= window.innerWidth || y >= window.innerHeight)
            return null
          return { x, y }
        },
        [probe.id, keepOpen] as const
      )
      if (!pos) continue
      await page.mouse.move(pos.x, pos.y)
      const b = await readHovered(page, probe.id)
      if (!b) continue
      // Chromatic fills (primary, status, accent tints) may darken by design.
      // Night sidebar tinted neutrals stay <= 0.045 chroma (R20) and are never skipped.
      const chromaLimit = a.inSidebar ? 0.06 : 0.045
      if (a.c > chromaLimit || b.c > chromaLimit) continue
      const delta = b.l - a.l
      const up = mode === "dark" || a.inSidebar
      if (up ? delta < -SLACK : delta > SLACK)
        wrong.push(`${look} ${probe.name}: ${a.l.toFixed(3)} → ${b.l.toFixed(3)}`)
      else if (probe.expectsFillMove && Math.abs(delta) < 0.001)
        wrong.push(`${look} ${probe.name}: no-op hover (${a.l.toFixed(3)} → ${b.l.toFixed(3)})`)
    }
  }
  await page.mouse.move(-10, -10)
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

  // Schedules & Feedback: heatmap cells, alerts, toasts, code blocks, tinted base + chromatic accent.
  await prepare(page, "/demo/schedules", "dusk", "periwinkle")
  wrong.push(...(await sweep(page, await tag(page))))

  await prepare(page, "/components/feedback", "dusk", "periwinkle")
  wrong.push(...(await sweep(page, await tag(page))))

  // Groups: standalone LinkCard hover must clear a visible fill delta on Light gray page.
  await prepare(page, "/demo/groups")
  wrong.push(...(await sweep(page, await tag(page))))

  expect(wrong, `went the wrong way on hover:\n${wrong.join("\n")}`).toEqual([])
})

/*
 * A control fades its colour once, and what is in it inherits. A word or an
 * icon with a fade of its own over an inherited colour starts again at every
 * step of the control's fade and arrives frames behind it: it blinks while the
 * pointer comes in slowly (VISION.md, "Hover is one clean step").
 */
test("what is in a control fades with it, never by itself", async ({ page }) => {
  test.setTimeout(180_000)
  for (const route of ["/demo/items", "/components/inputs", "/components/selects", "/components/navigation"]) {
    await page.goto(route)
    await page.waitForLoadState("networkidle")
    const late = await page.evaluate(() => {
      const fades = (el: Element) => {
        const { transitionProperty, transitionDuration } = getComputedStyle(el)
        const at = transitionProperty.split(", ").findIndex((x) => x === "color" || x === "all")
        const times = transitionDuration.split(", ")
        return at >= 0 && parseFloat(times[at % times.length]) > 0
      }
      const controls = '[data-slot="filter-field"], button, a, [role="button"], [role="option"], [role^="menuitem"]'
      const pairs = [...document.querySelectorAll<HTMLElement>(controls)].filter(fades).flatMap((control) =>
        [...control.querySelectorAll("*")]
          .filter((el) => fades(el) && !el.matches('[data-slot="filter-clear"], [data-slot="filter-clear"] *'))
          .map((el) => ({ control, el }))
      )
      const still = document.createElement("style")
      still.textContent = "* { transition: none !important }"
      document.head.append(still)
      const found = pairs.filter(({ control, el }) => {
        control.style.setProperty("color", "rgb(1, 2, 3)", "important")
        const inherits = getComputedStyle(el).color === "rgb(1, 2, 3)"
        control.style.removeProperty("color")
        return inherits
      })
      still.remove()
      return [...new Set(found.map(({ control, el }) => `${control.dataset.slot ?? control.tagName} > ${el.getAttribute("class")}`))]
    })
    expect(late, route).toEqual([])
  }
})

test("floating popups render edges stronger than --border and standalone LinkCard clears visible hover delta", async ({
  page,
}) => {
  await prepare(page, "/demo/groups")
  const cardHost = page.locator('[data-slot="link-card"] > .row-host').first()
  await expect(cardHost).toBeVisible()
  await cardHost.scrollIntoViewIfNeeded()
  const readLuminanceDelta = async () => {
    const restBg = await cardHost.evaluate((el) => getComputedStyle(el).backgroundColor)
    await cardHost.hover({ force: true })
    const hoverBg = await cardHost.evaluate((el) => getComputedStyle(el).backgroundColor)
    await page.mouse.move(-10, -10)
    return { restBg, hoverBg }
  }
  const { restBg, hoverBg } = await readLuminanceDelta()
  expect(hoverBg).not.toBe(restBg)

  // Open a FilterField menu on /demo/items and verify its rendered border uses --popup-line in both Light and Dark.
  await prepare(page, "/demo/items")
  for (const mode of ["light", "dark"] as const) {
    await page.evaluate((m) => {
      document.documentElement.classList.remove("light", "dark")
      document.documentElement.classList.add(m)
      document.documentElement.dataset.mode = m
    }, mode)
    await page.getByRole("button", { name: "Status" }).first().click()
    const popup = page
      .locator(
        '[data-slot="select-content"], [data-slot="popover-content"], [data-slot="combobox-content"]'
      )
      .first()
    await expect(popup).toBeVisible()
    const edgeCheck = await popup.evaluate((el) => {
      const cs = getComputedStyle(el)
      return {
        borderWidth: cs.borderTopWidth,
        borderColor: cs.borderTopColor,
        popupLine: cs.getPropertyValue("--popup-line").trim(),
        shadow: cs.boxShadow,
      }
    })
    expect(edgeCheck.borderWidth, mode).toBe("1px")
    expect(edgeCheck.popupLine, mode).toBeTruthy()
    expect(edgeCheck.borderColor, mode).not.toBe("rgba(0, 0, 0, 0)")
    expect(edgeCheck.shadow, mode).not.toBe("none")
    await page.keyboard.press("Escape")
  }
})

// VISION.md: "A hover fill has even room around what it holds, left and right alike, icon included."
test("the hover fill of a column head has the same room at both ends", async ({ page }) => {
  await page.goto("/demo/items")
  await expect(page.locator("thead button").first()).toBeVisible()
  for (const width of [1440, 1100, 1024]) {
    await page.setViewportSize({ width, height: 900 })
    const uneven = () =>
      page.locator("thead th:visible button").evaluateAll((heads) =>
        heads.flatMap((head) => {
          const box = head.getBoundingClientRect()
          const cell = head.closest("th")!.getBoundingClientRect()
          const parts = [...head.children].map((el) => el.getBoundingClientRect())
          const start = Math.min(...parts.map((r) => r.left)) - box.left
          const end = box.right - Math.max(...parts.map((r) => r.right))
          // Up to 6px in the next cell's padding, where its own button begins.
          const row = head.closest("thead")!.getBoundingClientRect()
          const fits =
            box.left >= Math.max(cell.left - 6.1, row.left) && box.right <= Math.min(cell.right + 6.1, row.right)
          return fits && start >= 4 && Math.abs(start - end) < 0.6
            ? []
            : [`${head.textContent}: ${start.toFixed(1)} / ${end.toFixed(1)}`]
        })
      )
    await expect.poll(uneven).toEqual([])
  }
})

// VISION.md: "Hover does not touch the lines."
test("the lines above and below a row look the same lit and at rest", async ({ page }) => {
  for (const [route, row] of [
    ["/demo/items", '[data-slot="table-body"] > tr:nth-child(3)'],
    ["/demo/policies", '[data-slot="tree-row"]'],
  ] as const) {
    await page.goto(route)
    const target = page.locator(row).nth(route === "/demo/policies" ? 2 : 0)
    await expect(target).toBeVisible()
    /** Every line of the row, laid on the fills under it. */
    const lines = () =>
      target.evaluate((el) => {
        const ctx = new OffscreenCanvas(1, 1).getContext("2d", { willReadFrequently: true })!
        const painted: string[] = []
        for (const part of [el, ...el.querySelectorAll("*")]) {
          const style = getComputedStyle(part)
          for (const [width, colour] of [
            [style.borderTopWidth, style.borderTopColor],
            [style.borderBottomWidth, style.borderBottomColor],
          ]) {
            // A line across the row: nothing on the other sides.
            if (width !== "1px" || style.borderLeftWidth !== "0px") continue
            const fills: string[] = []
            for (let up: Element | null = part; up; up = up.parentElement) fills.unshift(getComputedStyle(up).backgroundColor)
            for (const fill of [...fills, colour]) {
              ctx.fillStyle = fill
              ctx.fillRect(0, 0, 1, 1)
            }
            painted.push([...ctx.getImageData(0, 0, 1, 1).data].join(" "))
          }
        }
        return [...new Set(painted)]
      })
    const fill = () => target.evaluate((el) => getComputedStyle(el).backgroundColor)
    const [rest, restFill] = [await lines(), await fill()]
    await target.hover()
    await expect.poll(fill, route).not.toBe(restFill)
    await page.waitForTimeout(250)
    expect(rest.length, route).toBeGreaterThan(0)
    expect(await lines(), route).toEqual(rest)
    await page.mouse.move(0, 0)
  }
})

// VISION.md: "A badge keeps its look on every ground ... it never turns into a dark hole."
test("a badge is as much lighter than a lit row as than a resting one", async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: "ashy_mode", value: "dark", url: baseURL! }])
  await page.goto("/demo/executions")
  const row = page.locator('[data-slot="table-body"] > tr').first()
  await expect(row.locator('[data-slot="badge"], [data-slot="tag"]').first()).toBeVisible()
  /** How much lighter each badge is than its row. */
  const lifts = () =>
    row.evaluate((tr) => {
      const ctx = new OffscreenCanvas(1, 1).getContext("2d", { willReadFrequently: true })!
      const painted = (el: Element) => {
        const fills: string[] = []
        for (let up: Element | null = el; up; up = up.parentElement) fills.unshift(getComputedStyle(up).backgroundColor)
        for (const fill of fills) {
          ctx.fillStyle = fill
          ctx.fillRect(0, 0, 1, 1)
        }
        return ctx.getImageData(0, 0, 1, 1).data[1]
      }
      return [...tr.querySelectorAll('[data-slot="badge"], [data-slot="tag"]:not(.border-transparent)')]
        .filter((el) => el.getClientRects().length)
        .map((el) => painted(el) - painted(tr))
    })
  const rest = await lifts()
  expect(rest.length).toBeGreaterThan(1)
  const steady = async () => (await lifts()).map((lift, i) => lift > 0 && Math.abs(lift - rest[i]) <= 5)
  await row.hover()
  await page.waitForTimeout(250)
  expect(await steady()).toEqual(rest.map(() => true))
  await row.evaluate((tr) => tr.setAttribute("data-active", "true"))
  await page.waitForTimeout(250)
  expect(await steady()).toEqual(rest.map(() => true))
})
