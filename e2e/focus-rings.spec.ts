import { expect, test, type Page } from "@playwright/test"

import { ALL_ROUTES } from "./routes"

/**
 * docs/COLOR.md R7: a focus ring stands 3:1 off its ground, whoever draws it:
 * the focused element, a part inside it or a frame around it. One element of
 * each look and ground is focused, on every route, in both modes.
 */
test.skip(({ isMobile }) => isMobile, "the desktop page has every control")

/** Focuses every kind of control not seen yet; returns the pale ones. */
const paleRings = (page: Page, mode: string, seen: string[]) =>
  page.evaluate(([mode, before]) => {
    const root = document.documentElement
    root.dataset.mode = mode
    root.classList.remove("light", "dark")
    root.classList.add(mode)
    const seen = new Set(before)
    const ctx = document
      .createElement("canvas")
      .getContext("2d", { willReadFrequently: true })!
    const paint = (fills: string[]) => {
      ctx.fillStyle = "#fff"
      ctx.fillRect(0, 0, 1, 1)
      for (const fill of fills) {
        ctx.fillStyle = fill
        ctx.fillRect(0, 0, 1, 1)
      }
      return [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3)
    }
    const light = (rgb: number[]) => {
      const [r, g, b] = rgb.map((v) => {
        const x = v / 255
        return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4
      })
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    const fillsTo = (from: Element | null) => {
      const fills: string[] = []
      for (let e = from; e; e = e.parentElement)
        fills.unshift(getComputedStyle(e).backgroundColor)
      return fills
    }
    const contrast = (line: string, ground: string[]) => {
      const [hi, lo] = [light(paint([...ground, line])), light(paint(ground))]
        .sort((a, b) => b - a)
      return (hi + 0.05) / (lo + 0.05)
    }
    // The lines an element draws: outline, solid shadows, border.
    const lines = (el: Element, pseudo?: string) => {
      const s = getComputedStyle(el, pseudo)
      const out: { key: string; color: string; inset: boolean }[] = []
      if (pseudo && s.content === "none") return out
      if (s.outlineStyle !== "none" && parseFloat(s.outlineWidth) >= 1)
        out.push({
          key: `outline ${s.outlineColor}`,
          color: s.outlineColor,
          inset: parseFloat(s.outlineOffset) < 0,
        })
      for (const m of s.boxShadow.matchAll(
        /([a-z]+\([^)]*\)) 0px 0px 0px ([\d.]+)px( inset)?/g
      ))
        if (parseFloat(m[2]) >= 2)
          out.push({ key: m[0], color: m[1], inset: Boolean(m[3]) })
      if (parseFloat(s.borderTopWidth) >= 1 && s.borderTopStyle !== "none")
        out.push({
          key: `border ${s.borderTopColor}`,
          color: s.borderTopColor,
          inset: false,
        })
      return out
    }
    const style = document.createElement("style")
    style.textContent = "*,*::before,*::after{transition:none!important}"
    document.head.append(style)

    const pale: string[] = []
    const all = document.querySelectorAll<HTMLElement>(
      "a[href],button,input,textarea,select,summary,[tabindex],[contenteditable=true]"
    )
    for (const el of all) {
      if (!el.getClientRects().length || el.closest("[inert]")) continue
      const parents: Element[] = []
      for (let e = el.parentElement; e && parents.length < 6; e = e.parentElement)
        parents.push(e)
      const look = [
        el.dataset.slot ?? el.tagName,
        el.className,
        el.getAttribute("aria-pressed"),
        el.getAttribute("aria-checked"),
        paint(fillsTo(el.parentElement)).join(),
      ].join("|")
      if (seen.has(look)) continue
      seen.add(look)
      ;(document.activeElement as HTMLElement | null)?.blur()
      const near = [el, ...parents, ...[...el.querySelectorAll("*")].slice(0, 12)]
      const parts = near.flatMap((e): [Element, string?][] => [
        [e],
        [e, "::before"],
        [e, "::after"],
      ])
      const rest = parts.map((p) => new Set(lines(...p).map((l) => l.key)))
      el.focus({ preventScroll: true })
      if (document.activeElement !== el || !el.matches(":focus-visible")) continue
      let best = 0
      parts.forEach(([e, pseudo], i) => {
        for (const line of lines(e, pseudo))
          if (!rest[i].has(line.key))
            best = Math.max(
              best,
              contrast(line.color, fillsTo(line.inset ? e : e.parentElement))
            )
      })
      // Nothing drawn is right where only a script puts the focus (a heading).
      if (best < 3 && (best > 0 || el.tabIndex >= 0))
        pale.push(
          `${el.dataset.slot ?? el.tagName.toLowerCase()} "${(el.getAttribute("aria-label") ?? el.textContent ?? "").trim().slice(0, 40)}" ${best.toFixed(2)} .${String(el.className).slice(0, 60)}`
        )
    }
    style.remove()
    return { pale, seen: [...seen] }
  }, [mode, seen] as const)

test("every focus ring stands 3:1 off its ground, in Light and Dark", async ({
  context,
}) => {
  test.setTimeout(180_000)
  const routes = [...ALL_ROUTES]
  const found = new Set<string>()
  let seen: string[] = []
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      const page = await context.newPage()
      for (let route = routes.shift(); route; route = routes.shift()) {
        await page.goto(route, { waitUntil: "networkidle" })
        // The keyboard was used: a focus from a script is now a visible one.
        await page.keyboard.press("Tab")
        for (const mode of ["light", "dark"]) {
          const result = await paleRings(page, mode, seen)
          seen = [...new Set([...seen, ...result.seen])]
          for (const line of result.pale) found.add(`${mode} ${route}: ${line}`)
        }
      }
    })
  )
  expect(seen.length).toBeGreaterThan(100)
  expect([...found]).toEqual([])
})
