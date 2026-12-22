import { expect, test } from "@playwright/test"

import { settle } from "./audit"
import { DEMO_ROUTES, DOCS_ROUTES } from "./routes"

const TYPOGRAPHY_ROUTE_SET = new Set<string>([
  "/foundations/typography",
  "/components/badges",
  "/components/inputs",
  "/components/tables",
  "/demo",
  "/demo/items",
  "/demo/items/item-001",
  "/demo/items/item-001/edit",
  "/demo/rules",
  "/demo/executions/US-EAST/run-0240",
  "/demo/groups",
  "/demo/settings",
])

const KEY_ROUTES = [...DOCS_ROUTES, ...DEMO_ROUTES].filter((route) =>
  TYPOGRAPHY_ROUTE_SET.has(route)
)

const MODES = ["light", "dark"] as const

for (const mode of MODES) {
  test.describe(`typography invariants (${mode} mode)`, () => {
    for (const route of KEY_ROUTES) {
      test(`${route} [${mode}]: fonts, scale hierarchy, tabular-nums, zero uppercase, >= 12px floor, dark weight & section symmetry`, async ({
        page,
        context,
        baseURL,
      }) => {
        await page.emulateMedia({ reducedMotion: "reduce" })
        const origin = baseURL ?? "http://localhost:3000"
        await context.addCookies([
          { name: "ashy_mode", value: mode, url: origin },
        ])
        await page.goto(route, { waitUntil: "networkidle" })
        await settle(page)

        const report = await page.evaluate(async (expectedMode) => {
          await document.fonts.ready

          const loadedFonts = Array.from(document.fonts)
            .filter((f) => f.status === "loaded")
            .map((f) => f.family.replace(/^['"]|['"]$/g, ""))

          const htmlIsDark = document.documentElement.classList.contains("dark")
          const bodyStyle = getComputedStyle(document.body)
          const bodyWeight = Number.parseFloat(bodyStyle.fontWeight)

          const main = document.querySelector("main") ?? document.body

          // Heading hierarchy: h1 >= h2 >= 14px body UI size.
          const visibleHeadings = (tag: "h1" | "h2") =>
            Array.from(main.querySelectorAll<HTMLElement>(tag))
              .filter(
                (el) =>
                  el.checkVisibility() &&
                  !el.closest(".sr-only,[aria-hidden='true'],[data-audit-skip]")
              )
              .map((el) => Number.parseFloat(getComputedStyle(el).fontSize))

          const h1Sizes = visibleHeadings("h1")
          const h2Sizes = visibleHeadings("h2")

          // Walk visible text nodes for uppercase and < 12px floor violations.
          const uppercaseViolations: string[] = []
          const subFloorViolations: string[] = []
          const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT)
          for (let node = walker.nextNode(); node; node = walker.nextNode()) {
            const text = node.textContent?.trim()
            if (!text) continue
            const el = node.parentElement
            if (!el || !el.checkVisibility()) continue
            if (
              el.closest(
                ".sr-only,[aria-hidden='true'],[data-audit-skip],svg,script,style"
              )
            ) {
              continue
            }
            // Kickers (label over a figure or value) are the one place for 11px capitals.
            if (
              el.closest(
                '.kicker, [data-slot="stat-grid-list"] > div > [data-slot="cut-text"]:first-child, [data-slot="facts-list"] > div > :first-child'
              ) &&
              Number.parseFloat(getComputedStyle(el).fontSize) >= 10.9
            )
              continue
            const style = getComputedStyle(el)
            if (style.textTransform === "uppercase") {
              uppercaseViolations.push(
                `${el.tagName.toLowerCase()} "${text.slice(0, 32)}"`
              )
            }
            const fontSize = Number.parseFloat(style.fontSize)
            if (Number.isFinite(fontSize) && fontSize < 11.9) {
              subFloorViolations.push(
                `${el.tagName.toLowerCase()} ${fontSize.toFixed(1)}px "${text.slice(0, 32)}"`
              )
            }
          }

          // Tabular-nums on numeric KPI figures, right-aligned table cells, and badges.
          const tabularViolations: string[] = []
          const checkTabular = (el: HTMLElement, label: string) => {
            if (!el.checkVisibility() || el.closest("[aria-hidden='true']"))
              return
            const text = (el.textContent ?? "").trim()
            if (!/\d/.test(text)) return
            // Skip slugs like item-018 / tier-1 which intentionally avoid tabular-nums.
            if (/[\p{L}]-[\p{L}\d_]|[\p{L}\d_]-[\p{L}]/u.test(text)) return
            const fvn = getComputedStyle(el).fontVariantNumeric
            if (!fvn.includes("tabular-nums")) {
              tabularViolations.push(`${label} "${text.slice(0, 24)}" (${fvn})`)
            }
          }

          for (const cell of Array.from(
            main.querySelectorAll<HTMLElement>(
              "tbody td.text-right, tbody td.text-end"
            )
          )) {
            checkTabular(cell, "td.text-right")
          }
          for (const badge of Array.from(
            main.querySelectorAll<HTMLElement>('[data-slot="badge"]')
          )) {
            checkTabular(badge, "badge")
          }
          for (const kpi of Array.from(
            main.querySelectorAll<HTMLElement>('[data-widget="kpi-card"] p')
          )) {
            checkTabular(kpi, "kpi-caption")
          }

          // Framed Section optical symmetry:
          // - note-only (no actions): paddingInlineEnd === paddingInlineStart
          // - with bordered actions: paddingInlineEnd === 0
          const sectionViolations: string[] = []
          for (const section of Array.from(
            main.querySelectorAll<HTMLElement>('[data-slot="section"]')
          )) {
            if (!section.checkVisibility()) continue
            const header = section.querySelector<HTMLElement>(
              ':scope > [data-slot="section-header"]'
            )
            if (!header || !header.checkVisibility()) continue
            const hs = getComputedStyle(header)
            const ps = Number.parseFloat(hs.paddingInlineStart) || 0
            const pe = Number.parseFloat(hs.paddingInlineEnd) || 0
            const hasNote = header.hasAttribute("data-has-note")
            const hasActions = header.hasAttribute("data-has-actions")
            if (ps >= 11.5 && hasNote && !hasActions) {
              if (Math.abs(pe - ps) > 0.5) {
                sectionViolations.push(
                  `framed note-only Section "${header.textContent?.trim().slice(0, 32)}": ps=${ps}px pe=${pe}px`
                )
              }
            }
            if (ps >= 11.5 && hasActions) {
              if (pe > 0.5) {
                sectionViolations.push(
                  `framed actions Section "${header.textContent?.trim().slice(0, 32)}": expected flush pe=0px, got ${pe}px`
                )
              }
            }
          }

          // Descender clearance in single-line truncated / clamped table cells.
          const descenderViolations: string[] = []
          for (const el of Array.from(
            main.querySelectorAll<HTMLElement>(
              '[data-slot="table-row"]:not([data-multiline]) [data-slot="table-cell"] .truncate, [data-slot="table-row"]:not([data-multiline]) [data-cell-wrap="clamp-2"]'
            )
          )) {
            if (!el.checkVisibility() || el.closest("[aria-hidden='true']"))
              continue
            const style = getComputedStyle(el)
            if (style.overflowY === "visible") continue
            const fontSize = Number.parseFloat(style.fontSize) || 14
            const rect = el.getBoundingClientRect()
            if (rect.height > 0 && rect.height + 0.5 < fontSize) {
              descenderViolations.push(
                `${el.tagName.toLowerCase()} h=${rect.height.toFixed(1)}px < fontSize=${fontSize}px "${el.textContent?.trim().slice(0, 24)}"`
              )
            }
          }

          const hasMonoElements = Boolean(
            main.querySelector(".font-mono, code, pre")
          )

          return {
            expectedMode,
            htmlIsDark,
            loadedFonts: Array.from(new Set(loadedFonts)),
            hasMonoElements,
            bodyWeight,
            h1Sizes,
            h2Sizes,
            uppercaseViolations: Array.from(new Set(uppercaseViolations)),
            subFloorViolations: Array.from(new Set(subFloorViolations)),
            tabularViolations: Array.from(new Set(tabularViolations)),
            sectionViolations,
            descenderViolations,
          }
        }, mode)

        expect(report.htmlIsDark).toBe(mode === "dark")

        // Active web fonts loaded via document.fonts.
        expect(
          report.loadedFonts.some((f) => /inter/i.test(f)),
          `Expected Inter font loaded, got: ${report.loadedFonts.join(", ")}`
        ).toBe(true)
        if (report.hasMonoElements) {
          expect(
            report.loadedFonts.some((f) => /jetbrains/i.test(f)),
            `Expected JetBrains Mono font loaded on mono route ${route}, got: ${report.loadedFonts.join(", ")}`
          ).toBe(true)
        }

        // Dark-mode weight compensation (>= 450 on body in Dark, 400 in Light).
        if (mode === "dark") {
          expect(report.bodyWeight).toBeGreaterThanOrEqual(450)
        } else {
          expect(report.bodyWeight).toBe(400)
        }

        // Heading hierarchy: h1 >= h2 >= 14px UI body.
        if (report.h1Sizes.length > 0 && report.h2Sizes.length > 0) {
          const minH1 = Math.min(...report.h1Sizes)
          const maxH2 = Math.max(...report.h2Sizes)
          expect(minH1).toBeGreaterThanOrEqual(maxH2)
          expect(maxH2).toBeGreaterThanOrEqual(14)
        }

        expect(report.uppercaseViolations).toEqual([])
        expect(report.subFloorViolations).toEqual([])
        expect(report.tabularViolations).toEqual([])
        expect(report.sectionViolations).toEqual([])
        expect(report.descenderViolations).toEqual([])
      })
    }
  })
}
