import { expect, test, type Locator, type Page } from "@playwright/test"

/**
 * A fill must show on what it really sits on (docs/COLOR.md R21), not only on
 * a card. The palette rules check the numbers; this checks that the surface a
 * component stands on is the one its fill was laid from.
 */
test.skip(({ isMobile }) => isMobile, "hover needs a pointer")

const LOOKS = ["light", "dark"].flatMap((mode) =>
  ["crisp", "soft"].map((level) => [mode, level] as const)
)

async function wear(page: Page, mode: string, level: string) {
  await page.context().addCookies(
    Object.entries({
      ashy_mode: mode,
      ashy_contrast: level,
      ashy_gray: "moss",
    }).map(([name, value]) => ({ name, value, url: test.info().project.use.baseURL! }))
  )
}

/** WCAG contrast between an element's fill and what is behind it. */
const standsOff = (target: Locator) =>
  target.evaluate((el) => {
    const ctx = document.createElement("canvas").getContext("2d", {
      willReadFrequently: true,
    })!
    const painted = (from: Element | null) => {
      const fills: string[] = []
      for (let e = from; e; e = e.parentElement)
        fills.push(getComputedStyle(e).backgroundColor)
      ctx.fillStyle = "#fff"
      ctx.fillRect(0, 0, 1, 1)
      for (const fill of fills.reverse()) {
        ctx.fillStyle = fill
        ctx.fillRect(0, 0, 1, 1)
      }
      const [r, g, b] = [...ctx.getImageData(0, 0, 1, 1).data].map((v) => {
        const x = v / 255
        return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4
      })
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    const [hi, lo] = [painted(el), painted(el.parentElement)].sort((a, b) => b - a)
    return (hi + 0.05) / (lo + 0.05)
  })

for (const [mode, level] of LOOKS)
  test(`fills show on the page and in popups (${mode}, ${level})`, async ({
    page,
  }) => {
    await wear(page, mode, level)
    await page.goto("/demo/items", { waitUntil: "networkidle" })

    const pill = page.getByRole("button", { name: /^Category/ }).first()
    await pill.hover()
    await page.waitForTimeout(250)
    // The frame holds the fill; the button inside it is bare.
    const frame = pill.locator("..")
    // Lit is a step on its own white, so compare it with a resting neighbour.
    const fill = (el: Locator) => el.evaluate((x) => getComputedStyle(x).backgroundColor)
    const beside = page.getByRole("button", { name: /^Owner/ }).first().locator("..")
    expect(await fill(frame), "a hovered filter and a resting one").not.toBe(await fill(beside))
    expect(await standsOff(frame), "a hovered filter on the page").toBeGreaterThan(1.03)

    await page.getByRole("button", { name: /^Notifications/ }).click()
    const row = page.locator("li.row-host[data-id]").first()
    await row.hover()
    await page.waitForTimeout(250)
    // The row is its own bg-popover at rest: compare it with a neighbour's fill.
    expect(await standsOff(row), "a hovered notification").toBeGreaterThan(1.04)

    await page.goto("/demo/groups/new", { waitUntil: "networkidle" })
    const save = page.getByRole("button", { name: "Create group" })
    expect(await standsOff(save), "a disabled button has no fill").toBeLessThan(1.001)
  })

test("a loading table stands on the same fill as a loaded one", async ({ page }) => {
  await wear(page, "dark", "balanced")
  await page.goto("/patterns/states", { waitUntil: "networkidle" })
  const painted = await page.evaluate(() => {
    const probe = document.createElement("i")
    document.body.append(probe)
    probe.style.backgroundColor = "var(--table)"
    const table = getComputedStyle(probe).backgroundColor
    const loading = [...document.querySelectorAll(".surface")].filter((el) =>
      el.querySelector(':scope > [data-slot="skeleton-phone-row"]')
    )
    const out = loading.map((el) => {
      el.append(probe)
      probe.style.backgroundColor = "var(--surface)"
      return [getComputedStyle(el).backgroundColor, getComputedStyle(probe).backgroundColor]
    })
    probe.remove()
    return { table, out }
  })
  expect(painted.out.length).toBeGreaterThan(0)
  for (const fills of painted.out) expect(fills).toEqual([painted.table, painted.table])
})

test("focusing an invalid field changes how it looks", async ({ page }) => {
  await page.goto("/components/inputs", { waitUntil: "networkidle" })
  const field = page.locator('#main [data-slot="input"]').first()
  await field.evaluate((el) => el.setAttribute("aria-invalid", "true"))
  const look = () =>
    field.evaluate((el) => getComputedStyle(el).boxShadow)
  const resting = await look()
  await field.focus()
  await page.waitForTimeout(250)
  expect(await look()).not.toBe(resting)
})

/** One place, then the same place nested another way: the fills must match. */
const look = (mode: string) =>
  `class="${mode === "dark" ? "dark" : "light"}" data-mode="${mode}" data-theme="ash" data-gray="moss" data-contrast="balanced"`
const X = "<i data-x></i>"
const SAME_PLACE: [name: string, a: string, b: string][] = [
  ["a part of a control, on the page and on a card", `<div class="bg-control">${X}</div>`, `<div class="bg-card"><div class="bg-control"><b>${X}</b></div></div>`],
  ["a part of a chip, on the page and on a card", `<div class="bg-chip">${X}</div>`, `<div class="bg-card"><div class="bg-chip"><b>${X}</b></div></div>`],
  ["a part laid over a field", `<div class="bg-control">${X}</div>`, `<div><div class="bg-control"></div><i data-x class="on-control"></i></div>`],
  ["a Light preview in a quiet block", `<div ${look("light")}>${X}</div>`, `<div class="bg-muted"><div ${look("light")}>${X}</div></div>`],
  ["a Dark preview in a card", `<div ${look("dark")}>${X}</div>`, `<div class="bg-card"><div ${look("dark")}>${X}</div></div>`],
  ["a Light preview's night sidebar", `<div ${look("light")}><div data-sidebar-surface>${X}</div></div>`, `<div ${look("dark")}><div class="bg-card"><div ${look("light")}><div data-sidebar-surface>${X}</div></div></div></div>`],
]
for (const mode of ["light", "dark"])
  test(`fills are laid where they stand, however nested (${mode})`, async ({ page }) => {
    await wear(page, mode, "balanced")
    await page.goto("/demo/items", { waitUntil: "networkidle" })
    const fills = (html: string) =>
      page.evaluate((html) => {
        const host = document.createElement("div")
        host.innerHTML = html
        document.body.append(host)
        const style = getComputedStyle(host.querySelector("[data-x]")!)
        const out = [
          "--surface",
          "--state-hover",
          "--label",
          "--muted",
          "--control",
          "--chip",
          "--control-hover",
          "--control-readonly",
          "--overlay-band",
          "--pill-bg",
          "--segment-pill",
          "--track",
        ].map((name) => `${name} ${style.getPropertyValue(name)}`)
        host.remove()
        return out
      }, html)
    for (const [name, a, b] of SAME_PLACE) expect(await fills(b), name).toEqual(await fills(a))
    // A quiet block in a quiet block, and a status box in one, stand on it (depth-2 FILL_SURFACES).
    const [outer] = await fills(`<div class="bg-card"><div class="bg-muted">${X}</div></div>`)
    const [inner] = await fills(`<div class="bg-card"><div class="bg-muted"><div class="bg-muted">${X}</div></div></div>`)
    expect(inner, "a quiet block in a quiet block").not.toBe(outer)
    const [statusDepth1] = await fills(`<div class="bg-card"><div class="bg-danger-bg">${X}</div></div>`)
    const [statusDepth2] = await fills(`<div class="bg-card"><div class="bg-muted"><div class="bg-danger-bg">${X}</div></div></div>`)
    expect(statusDepth2, "depth-2 status box inside quiet block").not.toBe(statusDepth1)
    // Dark nested .surface inside .bg-popover restores --card-edge to --border.
    if (mode === "dark") {
      const cardEdge = await page.evaluate(() => {
        const host = document.createElement("div")
        host.innerHTML = `<div class="bg-popover"><div class="surface" data-nested></div></div>`
        document.body.append(host)
        const el = host.querySelector("[data-nested]")!
        const edge = getComputedStyle(el).getPropertyValue("--card-edge").trim()
        const border = getComputedStyle(el).getPropertyValue("--border").trim()
        host.remove()
        return { edge, border }
      })
      expect(cardEdge.edge, "Dark nested .surface restores --card-edge").toBe(cardEdge.border)
    }
  })

/**
 * The same on real screens: whatever can be pressed takes a highlight that goes
 * the right way from what is really painted behind it. A part laid over a field
 * (a search's cross) is the field's sibling, so its neighbours count too.
 */
const SCREENS = [
  "/demo/items?status=active&q=a",
  "/demo/executions",
  "/demo/settings",
  "/components/buttons",
  "/components/inputs",
  "/components/selects",
  "/components/feedback",
  "/components/data-display",
]
for (const mode of ["light", "dark"])
  test(`every highlight steps off what is behind it (${mode})`, async ({ page }) => {
    test.setTimeout(180_000)
    await wear(page, mode, "balanced")
    for (const url of SCREENS) {
      await page.goto(url, { waitUntil: "networkidle" })
      const { seen, wrong } = await page.evaluate((mode) => {
        const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!
        const light = (fills: string[]) => {
          ctx.fillStyle = "#fff"
          ctx.fillRect(0, 0, 1, 1)
          for (const fill of fills) {
            ctx.fillStyle = fill
            ctx.fillRect(0, 0, 1, 1)
          }
          const [r, g, b] = [...ctx.getImageData(0, 0, 1, 1).data].map((v) => {
            const x = v / 255
            return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4
          })
          return 0.2126 * r + 0.7152 * g + 0.0722 * b
        }
        const fillOf = (el: Element) => getComputedStyle(el).backgroundColor
        const behind = (el: Element) => {
          const fills: string[] = []
          for (let e = el.parentElement; e; e = e.parentElement) fills.unshift(fillOf(e))
          if (getComputedStyle(el).position !== "absolute") return fills
          const box = el.getBoundingClientRect()
          const [x, y] = [box.x + box.width / 2, box.y + box.height / 2]
          for (const sibling of el.parentElement!.children) {
            if (sibling === el) break
            const r = sibling.getBoundingClientRect()
            if (x > r.left && x < r.right && y > r.top && y < r.bottom) fills.push(fillOf(sibling))
          }
          return fills
        }
        const wrong: string[] = []
        let seen = 0
        for (const el of document.querySelectorAll<HTMLElement>("#main button, #main a")) {
          const box = el.getBoundingClientRect()
          if (box.width < 4 || box.height < 4) continue
          // Only for a screen reader: never seen lit.
          if (el.closest(".sr-only") && getComputedStyle(el).clipPath !== "none") continue
          const under = behind(el)
          // What it would be lit with, laid where it stands.
          const lit = getComputedStyle(el).getPropertyValue("--state-hover")
          ctx.fillStyle = "#010203"
          ctx.fillStyle = lit
          if (ctx.fillStyle === "#010203") wrong.push(`unreadable ${lit}`)
          const [from, to] = [light(under), light([...under, lit])]
          const up = mode === "dark"
          const step = (Math.max(from, to) + 0.05) / (Math.min(from, to) + 0.05)
          seen++
          if (to > from !== up || step < 1.05)
            wrong.push(`${el.getAttribute("aria-label") ?? el.textContent?.trim().slice(0, 30)}: ${to > from ? "up" : "down"} ${step.toFixed(3)}`)
        }
        return { seen, wrong: [...new Set(wrong)] }
      }, mode)
      expect(seen, `${url} has things to press`).toBeGreaterThan(5)
      expect(wrong, url).toEqual([])
    }
  })

test("a highlight in a status box is one more wash of its own colour, and neutral children reset --input", async ({ page }) => {
  await page.goto("/components/feedback", { waitUntil: "networkidle" })
  for (const status of ["danger", "warn", "ok", "info"]) {
    const result = await page.evaluate((status) => {
      const host = document.createElement("div")
      host.innerHTML = `<div class="bg-card"><div class="bg-${status}-bg"><i data-direct></i><i data-on-ctrl class="on-control"></i><div class="bg-card"><i data-neutral></i></div></div></div>`
      document.body.append(host)
      const direct = getComputedStyle(host.querySelector("[data-direct]")!)
      const onCtrl = getComputedStyle(host.querySelector("[data-on-ctrl]")!)
      const neutral = getComputedStyle(host.querySelector("[data-neutral]")!)
      const out = {
        wash: direct.getPropertyValue("--wash").trim(),
        onCtrlWash: onCtrl.getPropertyValue("--wash").trim(),
        ink: direct.getPropertyValue(`--${status}-ink`).trim(),
        boxInput: direct.getPropertyValue("--input").trim(),
        neutralInput: neutral.getPropertyValue("--input").trim(),
        surfaceInput: neutral.getPropertyValue("--surface-input").trim(),
      }
      host.remove()
      return out
    }, status)
    expect(result.wash, `${status} direct`).toBe(result.ink)
    expect(result.onCtrlWash, `${status} .on-control`).toBe(result.ink)
    expect(result.neutralInput, `${status} neutral child resets --input`).toBe(result.surfaceInput)
  }
})
