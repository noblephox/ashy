import { expect, test, type Locator, type Page } from "@playwright/test"

/**
 * Comprehensive Table Layout, Wrapping & Stability Matrix (TODO-TABLES.md + REVIEW-TABLES.md).
 *
 * Covers ListTable, DataTable, and VirtualTable across:
 * 1. Viewport matrix (375px mobile -> 2560px ultrawide) + sidebar toggles
 * 2. VirtualTable responsive spacers, empty state, and Columns hiding
 * 3. Deterministic container-width column budget (599/600/601, 839/840/841,
 *    1079/1080/1081, stock 1346x900 Select Mode repro, and infeasible fallback)
 * 4. Deep virtual scrolling (bottom jumps, End key, sticky headers, arrow-key
 *    window crossings, and rowHref variant) in Chromium and WebKit
 * 5. Loading, skeleton, empty, and refreshing stability at responsive breakpoints
 * 6. Clipping, descenders, long sortable headers, and 1.5px multiline alignment
 * 7. Mobile & desktop Select Mode focus restoration, real contained AppShell
 *    (/demo/items), MainAside sm/md/lg x Tabs, pagination, sorting, & context menu
 */

type TableAudit = {
  label: string
  overflowPx: number
  overflowFallback: boolean
  headerCount: number
  colIds: string[]
  rightEdgeGapPx: number
  headerCollisions: string[]
  headerContentOverflows: string[]
  wrappedHeaders: string[]
  crushedCols: string[]
  bodyAlignmentIssues: string[]
  clippedText: string[]
  misalignedBoxes: string[]
}

async function auditTables(
  page: Page,
  selector = 'table[data-slot="table"]'
): Promise<TableAudit[]> {
  return page.evaluate((sel) => {
    const results: TableAudit[] = []
    const tables = Array.from(document.querySelectorAll<HTMLTableElement>(sel))

    for (const table of tables) {
      const tableRect = table.getBoundingClientRect()
      if (tableRect.width === 0 || tableRect.height === 0) continue
      const label = table.getAttribute("aria-label") ?? "unnamed-table"
      const overflowFallback = table.dataset.overflowFallback === "true"
      const scrollHost = table.closest<HTMLElement>(
        '[data-slot="table-container"], [data-slot="virtual-table-scroll"]'
      )
      const overflowPx = scrollHost
        ? Math.max(
            0,
            Math.round(scrollHost.scrollWidth - scrollHost.clientWidth)
          )
        : 0

      const headerCollisions: string[] = []
      const headerContentOverflows: string[] = []
      const wrappedHeaders: string[] = []
      const crushedCols: string[] = []
      const bodyAlignmentIssues: string[] = []
      const clippedText: string[] = []
      const misalignedBoxes: string[] = []

      const allThs = Array.from(
        table.querySelectorAll<HTMLTableCellElement>("thead tr:last-child th")
      )
      const visibleThs = allThs.filter((th) => {
        const cs = getComputedStyle(th)
        return cs.display !== "none"
      })
      const colIds = visibleThs.map(
        (th) => th.dataset.colId ?? th.dataset.cell ?? ""
      )

      const rootFontPx =
        parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
      const maxHeadH = 2.25 * rootFontPx + 3

      for (let i = 0; i < visibleThs.length; i++) {
        const th = visibleThs[i]
        const r = th.getBoundingClientRect()
        const cellType = th.getAttribute("data-cell")
        const colId = th.dataset.colId ?? ""
        const text = (th.textContent ?? "").trim()

        if (r.width === 0 || r.height === 0) {
          crushedCols.push(`${text || colId || `#${i}`}: collapsed 0px`)
          continue
        }
        // Single-line h-9 (2.25rem) header must never wrap onto two lines.
        if (r.height > maxHeadH) {
          wrappedHeaders.push(`${text || `#${i}`}: h=${Math.round(r.height)}`)
        }
        // Adjacent headers must never overlap horizontally.
        if (i + 1 < visibleThs.length) {
          const next = visibleThs[i + 1].getBoundingClientRect()
          if (r.right > next.left + 0.5) {
            headerCollisions.push(
              `${text || `#${i}`}(${r.right.toFixed(1)}) > next(${next.left.toFixed(1)})`
            )
          }
        }
        // Sort button label & icon must stay within th bounds.
        const btn = th.querySelector<HTMLElement>("button")
        if (btn) {
          const br = btn.getBoundingClientRect()
          if (br.left < r.left - 1 || br.right > r.right + 1) {
            headerContentOverflows.push(
              `${text}: btn[${br.left.toFixed(1)}..${br.right.toFixed(1)}] outside th[${r.left.toFixed(1)}..${r.right.toFixed(1)}]`
            )
          }
          const icon = btn.querySelector<SVGElement>("svg")
          if (icon) {
            const ir = icon.getBoundingClientRect()
            if (ir.right > r.right + 1 || ir.width < 8) {
              headerContentOverflows.push(
                `${text}: sort icon clipped (${ir.width.toFixed(1)}px)`
              )
            }
          }
        }
        // Minimum readable floor: select/menu >= 36px, primary >= 140px, others >= 68px.
        const isPrimary = text === "Service" || colId === "name"
        const isMenuOrSelect =
          cellType === "select" || colId === "actions" || text === ""
        const minW = isMenuOrSelect ? 36 : isPrimary ? 140 : 68
        if (r.width < minW - 0.5) {
          crushedCols.push(
            `${text || `#${i}`}: w=${Math.round(r.width)} < ${minW}`
          )
        }
      }

      // Final visible header must reach the table's right content edge within 1px
      // (catches phantom columns from mismatched colSpan).
      const lastTh = visibleThs[visibleThs.length - 1]
      const rightEdgeGapPx = lastTh
        ? Math.max(0, Math.round(tableRect.right - lastTh.getBoundingClientRect().right))
        : 0

      // Inspect up to 15 mounted body rows for column alignment, clipping, and vertical centering.
      const bodyRows = Array.from(
        table.querySelectorAll<HTMLTableRowElement>(
          "tbody tr:not([aria-hidden])"
        )
      ).slice(0, 15)

      for (const [ri, row] of bodyRows.entries()) {
        // Skip full-row empty/skeleton rows when checking per-column geometry.
        if (row.cells.length === 1 && row.cells[0].colSpan > 1) continue
        const visibleTds = Array.from(row.cells).filter(
          (td) => getComputedStyle(td).display !== "none"
        )
        if (visibleTds.length === 0) continue

        if (visibleThs.length > 0 && visibleTds.length !== visibleThs.length) {
          bodyAlignmentIssues.push(
            `row ${ri}: ${visibleTds.length} tds != ${visibleThs.length} ths`
          )
        }

        const firstTd = visibleTds[0]
        const firstRect = firstTd.getBoundingClientRect()
        const borderB =
          parseFloat(getComputedStyle(firstTd).borderBottomWidth) || 0
        const rowMidY = firstRect.top + (firstRect.height - borderB) / 2
        const isAlignTop = row.hasAttribute("data-multiline")

        for (let ci = 0; ci < visibleTds.length; ci++) {
          const td = visibleTds[ci]
          const tdRect = td.getBoundingClientRect()

          // Match each td horizontally to its corresponding th (within 1.5px).
          if (visibleThs[ci]) {
            const thRect = visibleThs[ci].getBoundingClientRect()
            if (
              Math.abs(tdRect.left - thRect.left) > 1.5 ||
              Math.abs(tdRect.width - thRect.width) > 1.5
            ) {
              bodyAlignmentIssues.push(
                `row ${ri} col ${ci}: td[${tdRect.left.toFixed(1)},${tdRect.width.toFixed(1)}] != th[${thRect.left.toFixed(1)},${thRect.width.toFixed(1)}]`
              )
            }
          }
          // Adjacent body cells must not overlap.
          if (ci + 1 < visibleTds.length) {
            const nextRect = visibleTds[ci + 1].getBoundingClientRect()
            if (tdRect.right > nextRect.left + 0.5) {
              bodyAlignmentIssues.push(
                `row ${ri} col ${ci}: overlaps next cell`
              )
            }
          }

          // Check truncated/clamped wrappers for safe vertical descender clearance.
          for (const wrap of Array.from(
            td.querySelectorAll<HTMLElement>("[data-cell-wrap], .truncate")
          )) {
            const wr = wrap.getBoundingClientRect()
            if (wr.width === 0 || wr.height === 0) continue
            const cs = getComputedStyle(wrap)
            const fontSize = parseFloat(cs.fontSize) || 14
            if (wr.height < fontSize * 1.15) {
              clippedText.push(
                `row ${ri} "${(wrap.textContent ?? "").trim().slice(0, 20)}": h=${wr.height.toFixed(1)} < ${(fontSize * 1.15).toFixed(1)}`
              )
            }
          }

          // Enforce exact 1.5px optical centering across ALL row heights
          // (including 56px multiline rows) for compound boxes, EntityChip, and plain text.
          if (!isAlignTop) {
            for (const box of Array.from(
              td.querySelectorAll<HTMLElement>(
                "[data-slot=badge],[data-slot=tag],[data-slot=entity-chip],[data-slot=row-menu],[data-slot=meter-stack],[role=checkbox]"
              )
            )) {
              if (
                box.closest('[aria-hidden="true"], [aria-hidden=""], [inert]') ||
                getComputedStyle(box).visibility === "hidden"
              )
                continue
              const br = box.getBoundingClientRect()
              if (br.width === 0 || br.height === 0) continue
              const offset = Math.abs((br.top + br.bottom) / 2 - rowMidY)
              if (offset > 1.5) {
                misalignedBoxes.push(
                  `row ${ri} (h=${Math.round(firstRect.height)}) ${box.dataset.slot ?? box.getAttribute("role")}: dy=${offset.toFixed(2)}px`
                )
              }
            }
            if (td.dataset.cell === "text") {
              const walk = document.createTreeWalker(td, NodeFilter.SHOW_TEXT)
              const ctx = document.createElement("canvas").getContext("2d")
              for (let n = walk.nextNode(); n && ctx; n = walk.nextNode()) {
                const el = n.parentElement
                if (
                  !el ||
                  !n.textContent?.trim() ||
                  el.closest(".sr-only,[aria-hidden=true]")
                )
                  continue
                const range = document.createRange()
                range.selectNodeContents(n)
                const rects = range.getClientRects()
                if (rects.length !== 1) continue
                const rect = rects[0]
                const cs = getComputedStyle(el)
                ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`
                const m = ctx.measureText("H")
                const content = m.fontBoundingBoxAscent + m.fontBoundingBoxDescent
                const baseline =
                  rect.top + (rect.height - content) / 2 + m.fontBoundingBoxAscent
                const offset = Math.abs(
                  baseline - m.actualBoundingBoxAscent / 2 - rowMidY
                )
                if (offset > 1.5) {
                  misalignedBoxes.push(
                    `row ${ri} (h=${Math.round(firstRect.height)}) text("${n.textContent.trim().slice(0, 12)}"): dy=${offset.toFixed(2)}px`
                  )
                }
              }
            }
          }
        }
      }

      results.push({
        label,
        overflowPx,
        overflowFallback,
        headerCount: visibleThs.length,
        colIds,
        rightEdgeGapPx,
        headerCollisions,
        headerContentOverflows,
        wrappedHeaders,
        crushedCols,
        bodyAlignmentIssues,
        clippedText,
        misalignedBoxes,
      })
    }
    return results
  }, selector)
}

function expectCleanAudits(
  audits: TableAudit[],
  context: string,
  options?: { allowFallbackOverflow?: boolean }
) {
  expect(
    audits.length,
    `${context}: expected at least 1 visible table`
  ).toBeGreaterThan(0)
  for (const a of audits) {
    if (!(options?.allowFallbackOverflow && a.overflowFallback)) {
      expect(
        a.overflowPx,
        `${context} [${a.label}] horizontal overflow`
      ).toBeLessThanOrEqual(1)
    }
    expect(
      a.rightEdgeGapPx,
      `${context} [${a.label}] trailing empty gap (phantom columns)`
    ).toBeLessThanOrEqual(1)
    expect(
      a.headerCollisions,
      `${context} [${a.label}] header collisions`
    ).toEqual([])
    expect(
      a.headerContentOverflows,
      `${context} [${a.label}] header content overflows`
    ).toEqual([])
    expect(
      a.wrappedHeaders,
      `${context} [${a.label}] wrapped headers`
    ).toEqual([])
    expect(
      a.crushedCols,
      `${context} [${a.label}] crushed columns`
    ).toEqual([])
    expect(
      a.bodyAlignmentIssues,
      `${context} [${a.label}] body alignment`
    ).toEqual([])
    expect(a.clippedText, `${context} [${a.label}] clipped text`).toEqual([])
    expect(
      a.misalignedBoxes,
      `${context} [${a.label}] vertical alignment (<=1.5px)`
    ).toEqual([])
  }
}

async function setLabWidth(page: Page, width: number) {
  const input = page.locator('[data-slot="lab-width-input"]')
  await input.fill(String(width))
  await page.waitForTimeout(80)
}

async function waitForVirtualStability(
  scroller: Locator,
  predicate: (snap: {
    scrollTop: number
    firstIdx: number
    lastIdx: number
    mountedCount: number
  }) => boolean
) {
  await expect
    .poll(
      async () => {
        const snap = await scroller.evaluate(async (el) => {
          // Sample across 3 consecutive animation frames to ensure WebKit does
          // not snap scrollTop back after the virtual window commits.
          let prev = el.scrollTop
          for (let i = 0; i < 3; i++) {
            await new Promise((r) => requestAnimationFrame(r))
            prev = el.scrollTop
          }
          const rows = Array.from(
            el.querySelectorAll<HTMLTableRowElement>(
              "tbody tr[aria-rowindex]"
            )
          )
          return {
            scrollTop: Math.round(prev),
            firstIdx: Number(rows[0]?.getAttribute("aria-rowindex") ?? 0),
            lastIdx: Number(
              rows[rows.length - 1]?.getAttribute("aria-rowindex") ?? 0
            ),
            mountedCount: rows.length,
          }
        })
        return predicate(snap)
      },
      { timeout: 5000, intervals: [50, 100, 150] }
    )
    .toBe(true)
}

test.describe("TODO-TABLES matrix & REVIEW-TABLES regressions", () => {
  test("1. desktop, tablet & ultrawide viewports + sidebar toggle pass all hard invariants", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "desktop/tablet matrix")

    await page.goto("/components/tables/matrix")
    await page.waitForLoadState("networkidle")

    const viewports = [
      { width: 768, height: 1024, name: "768x1024 tablet" },
      { width: 900, height: 800, name: "900x800 narrow" },
      { width: 1024, height: 800, name: "1024x800 lg" },
      { width: 1200, height: 800, name: "1200x800 narrow desktop" },
      { width: 1440, height: 900, name: "1440x900 desktop" },
      { width: 1920, height: 1080, name: "1920x1080 wide" },
      { width: 2560, height: 1440, name: "2560x1440 ultrawide" },
      { width: 3440, height: 1440, name: "3440x1440 super-ultrawide" },
    ]

    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height })
      await page.waitForTimeout(260)
      expectCleanAudits(await auditTables(page), vp.name)
    }

    await page.setViewportSize({ width: 1440, height: 900 })
    await page.waitForTimeout(100)
    await page.getByRole("button", { name: "Toggle Sidebar" }).click()
    await page.waitForTimeout(260)
    expectCleanAudits(await auditTables(page), "1440x900 collapsed sidebar")
    await page.getByRole("button", { name: "Toggle Sidebar" }).click()
    await page.waitForTimeout(260)
    expectCleanAudits(await auditTables(page), "1440x900 re-expanded sidebar")
  })

  test("2. VirtualTable spacers, column hiding & empty state never create phantom columns", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "desktop/webkit responsive VirtualTable check")

    await page.goto("/components/tables/matrix")
    await page.waitForLoadState("networkidle")

    // Check 375x812 and 390x844 directly on the main VirtualTable (P1 #1 repro).
    for (const vp of [
      { width: 375, height: 812 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(vp)
      await page.waitForTimeout(120)
      const [vAudit] = await auditTables(
        page,
        '[aria-label="Virtualized stress services"]'
      )
      expectCleanAudits([vAudit], `VirtualTable at ${vp.width}x${vp.height}`)
      expect(vAudit.colIds).toEqual(["name", "status"])
    }

    // Deterministic container-width boundary checks in Lab VirtualTable.
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.waitForTimeout(100)
    const lab = page.locator("#matrix-budget-lab")
    await lab.scrollIntoViewIfNeeded()
    await lab.getByRole("radio", { name: "Virtual Budget" }).click()
    await page.waitForTimeout(80)

    const cases: { width: number; expectedCols: string[] }[] = [
      { width: 599, expectedCols: ["name", "status"] },
      { width: 600, expectedCols: ["name", "status", "slug", "rps"] },
      { width: 601, expectedCols: ["name", "status", "slug", "rps"] },
      { width: 839, expectedCols: ["name", "status", "slug", "rps"] },
      { width: 840, expectedCols: ["name", "status", "slug", "rps", "updatedAt"] },
      { width: 841, expectedCols: ["name", "status", "slug", "rps", "updatedAt"] },
    ]

    const labVSelector = '#matrix-budget-lab table[aria-label="Lab budget VirtualTable"]'
    const labScroller = lab.locator('[data-slot="virtual-table-scroll"]')

    for (const c of cases) {
      await setLabWidth(page, c.width)
      // Check at top, middle, and bottom scroll positions.
      for (const pos of ["top", "mid", "bottom"] as const) {
        await labScroller.evaluate((el, p) => {
          el.scrollTop =
            p === "top"
              ? 0
              : p === "mid"
                ? Math.floor(el.scrollHeight / 2)
                : el.scrollHeight
        }, pos)
        await page.waitForTimeout(80)
        const [audit] = await auditTables(page, labVSelector)
        expectCleanAudits([audit], `Lab VirtualTable ${c.width}px (${pos})`)
        expect(audit.colIds).toEqual(c.expectedCols)
      }
    }

    // Reset to 840px, hide a column via header right-click Columns menu, and verify exact span & alignment.
    await setLabWidth(page, 840)
    await labScroller.evaluate((el) => {
      el.scrollTop = 0
    })
    await lab.locator("thead th").first().click({ button: "right" })
    await page
      .locator('[data-slot="columns-context-menu"]')
      .getByRole("checkbox", { name: "Req/s" })
      .click()
    await page.keyboard.press("Escape")
    await page.waitForTimeout(80)
    const [afterHide] = await auditTables(page, labVSelector)
    expectCleanAudits([afterHide], "Lab VirtualTable after hiding Req/s")
    expect(afterHide.colIds).toEqual(["name", "status", "slug", "updatedAt"])

    // Empty VirtualTable state must span exact visible columns with zero phantom gap.
    await lab.getByRole("button", { name: "Make empty" }).click()
    await page.waitForTimeout(80)
    const [emptyAudit] = await auditTables(page, labVSelector)
    expectCleanAudits([emptyAudit], "Lab VirtualTable empty state")
    expect(emptyAudit.colIds).toEqual(["name", "status", "slug", "updatedAt"])
  })

  test("3. Column budget enforces 140px floor across breakpoints, Select Mode (1346x900 repro), and infeasible fallback", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "desktop column budget matrix")

    await page.goto("/components/tables/matrix")
    await page.waitForLoadState("networkidle")

    // Stock repro from REVIEW-TABLES.md P1 #2: 1346x900 with sidebar expanded (1080px content).
    await page.setViewportSize({ width: 1346, height: 900 })
    await page.waitForTimeout(120)
    const fullTable = page.locator("#matrix-full-list-table")
    expectCleanAudits(
      await auditTables(page, '#matrix-full-list-table table[data-slot="table"]'),
      "1346x900 Normal"
    )
    await fullTable.locator("tbody tr").first().click({ button: "right" })
    await page.waitForTimeout(80)
    expectCleanAudits(
      await auditTables(page, '#matrix-full-list-table table[data-slot="table"]'),
      "1346x900 Select Mode"
    )
    await page.getByRole("button", { name: "Done", exact: true }).click()
    await page.waitForTimeout(80)
    expectCleanAudits(
      await auditTables(page, '#matrix-full-list-table table[data-slot="table"]'),
      "1346x900 Restored"
    )

    // Deterministic exact container-width boundaries (599..1081px) in normal, selected, restored.
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.waitForTimeout(100)
    const lab = page.locator("#matrix-budget-lab")
    await lab.scrollIntoViewIfNeeded()
    await lab.getByRole("radio", { name: "List Budget" }).click()
    const labSel = '#lab-budget-list-table table[data-slot="table"]'

    for (const width of [599, 600, 601, 839, 840, 841, 1079, 1080, 1081]) {
      await setLabWidth(page, width)
      const [normalAudit] = await auditTables(page, labSel)
      expectCleanAudits([normalAudit], `Lab List ${width}px normal`)

      await lab.locator("tbody tr").first().click({ button: "right" })
      await page.waitForTimeout(60)
      const [selectAudit] = await auditTables(page, labSel)
      expectCleanAudits([selectAudit], `Lab List ${width}px Select Mode`)
      expect(selectAudit.colIds[0]).toBe("select")

      // At 1080px, Select Mode must shed rightmost priority-4 column ("tags") so Service stays >= 140px.
      if (width === 1080) {
        expect(selectAudit.colIds).not.toContain("tags")
      }

      await page.getByRole("button", { name: "Done", exact: true }).click()
      await page.waitForTimeout(60)
      const [restoredAudit] = await auditTables(page, labSel)
      expectCleanAudits([restoredAudit], `Lab List ${width}px restored`)
      expect(restoredAudit.colIds).toEqual(normalAudit.colIds)
    }

    // Infeasible oversubscribed priority-1 layout falls back cleanly to horizontal scroll
    // without crushing Service below 140px.
    await lab.getByRole("radio", { name: "Infeasible" }).click()
    await setLabWidth(page, 360)
    const [infeasibleAudit] = await auditTables(
      page,
      '#lab-infeasible-table table[data-slot="table"]'
    )
    expect(infeasibleAudit.overflowFallback).toBe(true)
    expect(infeasibleAudit.overflowPx).toBeGreaterThan(100)
    expectCleanAudits([infeasibleAudit], "Lab infeasible 360px", {
      allowFallbackOverflow: true,
    })
  })

  test("4. VirtualTable deep scrolling, End key, sticky headers, arrow-key crossing & rowHref work in Chromium & WebKit", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "desktop/webkit VirtualTable deep scroll")

    await page.setViewportSize({ width: 1440, height: 844 })
    await page.goto("/components/tables/matrix")
    await page.waitForLoadState("networkidle")

    const virtualCard = page.locator("#matrix-card-virtual")
    const scroller = virtualCard
      .locator('[data-slot="virtual-table-scroll"]')
      .first()
    await scroller.scrollIntoViewIfNeeded()

    // 4a. Direct jump to bottom from start (P1 #3 WebKit repro).
    await scroller.evaluate((el) => {
      el.scrollTop = el.scrollHeight
    })
    await waitForVirtualStability(
      scroller,
      (s) => s.lastIdx === 1201 && s.scrollTop > 50_000 && s.mountedCount <= 45
    )

    // Verify sticky header alignment at the bottom of 1,200 rows.
    const bottomAlignment = await scroller.evaluate((el) => {
      const sr = el.getBoundingClientRect()
      const thead = el.querySelector<HTMLElement>("thead")!
      const ths = Array.from(el.querySelectorAll("thead tr:first-child th"))
      const row = el.querySelector<HTMLTableRowElement>(
        'tbody tr[aria-rowindex="1201"]'
      )!
      const tds = Array.from(row.cells)
      return {
        stickyDelta: Math.abs(thead.getBoundingClientRect().top - sr.top),
        maxColDelta: Math.max(
          ...ths.map((th, i) => {
            const hr = th.getBoundingClientRect()
            const dr = tds[i].getBoundingClientRect()
            return Math.max(
              Math.abs(hr.left - dr.left),
              Math.abs(hr.width - dr.width)
            )
          })
        ),
      }
    })
    expect(bottomAlignment.stickyDelta).toBeLessThanOrEqual(2)
    expect(bottomAlignment.maxColDelta).toBeLessThanOrEqual(1)

    // Activate last row (#1200) via pointer click and keyboard Enter (distinct activation counts).
    const lastRowAction = scroller.locator(
      'tbody tr[aria-rowindex="1201"] [data-row-link]'
    )
    const openedBadge = page.locator('[data-slot="matrix-last-opened"]')
    await lastRowAction.click()
    await expect(openedBadge).toContainText("virtual:v-1200 #")
    const afterClickText = await openedBadge.innerText()
    await lastRowAction.focus()
    await page.keyboard.press("Enter")
    await expect(openedBadge).not.toHaveText(afterClickText)
    await expect(openedBadge).toContainText("virtual:v-1200 #")

    // 4b. Jump back to top, then mid-table (3000px), then jump to bottom again.
    await scroller.evaluate((el) => {
      el.scrollTop = 0
    })
    await waitForVirtualStability(scroller, (s) => s.firstIdx === 2 && s.scrollTop === 0)

    await scroller.evaluate((el) => {
      el.scrollTop = 3000
    })
    await waitForVirtualStability(
      scroller,
      (s) => s.firstIdx > 40 && s.scrollTop >= 2990 && s.scrollTop <= 3010
    )

    await scroller.evaluate((el) => {
      el.scrollTop = el.scrollHeight
    })
    await waitForVirtualStability(
      scroller,
      (s) => s.lastIdx === 1201 && s.scrollTop > 50_000
    )

    // 4c. From top, focus scroller and press End key -> reaches row 1201 in both engines.
    await scroller.evaluate((el) => {
      el.scrollTop = 0
    })
    await waitForVirtualStability(scroller, (s) => s.firstIdx === 2 && s.scrollTop === 0)
    await scroller.focus()
    await page.keyboard.press("End")
    await waitForVirtualStability(
      scroller,
      (s) => s.lastIdx === 1201 && s.scrollTop > 50_000
    )

    // 4d. Arrow-key navigation crossing a virtual window boundary.
    await scroller.evaluate((el) => {
      el.scrollTop = 0
    })
    await waitForVirtualStability(scroller, (s) => s.firstIdx === 2 && s.scrollTop === 0)
    await scroller
      .locator('tbody tr[aria-rowindex="2"] [data-row-link]')
      .focus()
    for (let i = 0; i < 24; i++) {
      await page.keyboard.press("ArrowDown")
    }
    await expect
      .poll(() =>
        page.evaluate(() =>
          Number(
            document.activeElement?.closest("tr")?.getAttribute("aria-rowindex") ??
              0
          )
        )
      )
      .toBe(26)

    // 4e. VirtualTable rowHref variant navigates to a real demo item by pointer AND keyboard.
    await virtualCard
      .getByRole("tab", { name: "VirtualTable (rowHref)" })
      .click()
    await page.waitForTimeout(80)
    const linkScroller = virtualCard.locator('[data-slot="virtual-table-scroll"]')
    const firstVirtualLink = linkScroller.locator(
      'tbody tr[aria-rowindex="2"] a[data-row-link]'
    )
    await expect(firstVirtualLink).toHaveAttribute("href", "/demo/items/item-001")
    await firstVirtualLink.click()
    await expect(page).toHaveURL(/\/demo\/items\/item-001$/)
    await expect(page.locator("h1")).toBeVisible()
    await expect(page.getByText("Item not found")).toHaveCount(0)

    // Go back and verify keyboard Enter navigation on the linked virtual row too.
    await page.goto("/components/tables/matrix")
    await page.waitForLoadState("networkidle")
    const vc2 = page.locator("#matrix-card-virtual")
    await vc2.scrollIntoViewIfNeeded()
    await vc2.getByRole("tab", { name: "VirtualTable (rowHref)" }).click()
    await page.waitForTimeout(80)
    const firstLinkAgain = vc2
      .locator('[data-slot="virtual-table-scroll"] tbody tr[aria-rowindex="2"] a[data-row-link]')
    await firstLinkAgain.focus()
    await page.keyboard.press("Enter")
    await expect(page).toHaveURL(/\/demo\/items\/item-001$/)
    await expect(page.getByText("Item not found")).toHaveCount(0)
  })

  test("5. Loading, skeleton, empty & refreshing preserve responsive header widths on ListTable & DataTable", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "desktop responsive loading/refreshing stability")

    // P2 #4 repro viewport: 1024x800 with sidebar auto-folded (< 1280px). Wait for fold transition to settle.
    await page.setViewportSize({ width: 1024, height: 800 })
    await page.goto("/components/tables/matrix")
    await page.waitForLoadState("networkidle")
    await page.waitForTimeout(260)

    const measureHeaders = (selector: string) =>
      page.evaluate((sel) => {
        const table = document.querySelector<HTMLTableElement>(sel)!
        const tableRect = table.getBoundingClientRect()
        const ths = Array.from(
          table.querySelectorAll<HTMLTableCellElement>("thead tr:first-child th")
        )
        const skel = table.querySelector<HTMLElement>('[data-slot="skeleton"]')
        return {
          tableW: Math.round(tableRect.width),
          headers: ths.map((th) => ({
            id: th.dataset.colId ?? "",
            w: Math.round(th.getBoundingClientRect().width),
          })),
          skelW: skel ? Math.round(skel.getBoundingClientRect().width) : null,
          busy: table.getAttribute("aria-busy"),
        }
      }, selector)

    // ListTable: normal -> loading -> refreshing -> empty -> normal
    const fullSection = page.locator("#matrix-full-list")
    const fullSel = '#matrix-full-list-table table[data-slot="table"]'
    const listNormal = await measureHeaders(fullSel)

    await fullSection.getByRole("radio", { name: "Loading" }).click()
    await page.waitForTimeout(80)
    const listLoading = await measureHeaders(fullSel)
    expect(listLoading.headers).toEqual(listNormal.headers)
    expect(listLoading.skelW).toBeGreaterThan(listNormal.tableW - 40)
    expect(listLoading.busy).toBe("true")
    expectCleanAudits(await auditTables(page, fullSel), "1024px ListTable Loading")

    await fullSection.getByRole("radio", { name: "Refreshing" }).click()
    await page.waitForTimeout(80)
    const listRefreshing = await measureHeaders(fullSel)
    expect(listRefreshing.headers).toEqual(listNormal.headers)
    expect(listRefreshing.busy).toBe("true")
    await expect(
      page.locator("#matrix-full-list-table tbody")
    ).toHaveClass(/opacity-50/)

    await fullSection.getByRole("radio", { name: "Empty" }).click()
    await expect(page.locator("#matrix-full-list-table")).toContainText(
      "No services"
    )
    await fullSection.getByRole("radio", { name: "Normal" }).click()
    await page.waitForTimeout(80)
    expect(await measureHeaders(fullSel)).toEqual(listNormal)

    // DataTable: normal -> loading -> refreshing -> empty -> normal
    const cardSection = page.locator("#matrix-card-virtual")
    const cardSel = '#matrix-card-data-table table[data-slot="table"]'
    await page.locator("#matrix-card-data-table").scrollIntoViewIfNeeded()
    const dataNormal = await measureHeaders(cardSel)

    await cardSection
      .getByRole("radiogroup", { name: "Card DataTable state" })
      .getByRole("radio", { name: "Loading" })
      .click()
    await page.waitForTimeout(80)
    const dataLoading = await measureHeaders(cardSel)
    expect(dataLoading.headers).toEqual(dataNormal.headers)
    expect(dataLoading.skelW).toBeGreaterThan(dataNormal.tableW - 40)
    expectCleanAudits(await auditTables(page, cardSel), "1024px DataTable Loading")

    await cardSection
      .getByRole("radiogroup", { name: "Card DataTable state" })
      .getByRole("radio", { name: "Refreshing" })
      .click()
    await page.waitForTimeout(80)
    expect((await measureHeaders(cardSel)).busy).toBe("true")
    await expect(
      page.locator("#matrix-card-data-table tbody")
    ).toHaveClass(/opacity-50/)

    await cardSection
      .getByRole("radiogroup", { name: "Card DataTable state" })
      .getByRole("radio", { name: "Empty" })
      .click()
    await page.waitForTimeout(80)
    expect((await measureHeaders(cardSel)).headers).toEqual(dataNormal.headers)
    await expect(page.locator("#matrix-card-data-table")).toContainText(
      "No services"
    )
  })

  test("6. Clipping, descender clearance, long sortable header, and 1.5px multiline alignment", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "desktop clipping & multiline alignment")

    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto("/components/tables/matrix")
    await page.waitForLoadState("networkidle")

    // P2 #5 repro: 56px multiline rows must keep StatusBadge, Tag, MeterStack & RowMenu within 1.5px.
    const fullSection = page.locator("#matrix-full-list")
    await fullSection.getByRole("radio", { name: "Multiline" }).click()
    await page.waitForTimeout(80)
    expectCleanAudits(
      await auditTables(
        page,
        '#matrix-full-list-table table[data-slot="table"]'
      ),
      "1440px Multiline exact 1.5px centering"
    )
    await fullSection.getByRole("radio", { name: "Normal" }).click()

    // Clipping Lab: nested block .truncate, plain clamp-2, bare wrap, glyph sample, long sort header.
    const lab = page.locator("#matrix-budget-lab")
    await lab.scrollIntoViewIfNeeded()
    await lab.getByRole("radio", { name: "Clipping" }).click()
    await setLabWidth(page, 920)
    const clipSel = '#lab-clipping-table table[data-slot="table"]'
    expectCleanAudits(await auditTables(page, clipSel), "Clipping Lab 920px")

    const clipMetrics = await page.evaluate(() => {
      const nested = document.querySelector<HTMLElement>(
        '#lab-clipping-table [data-slot="nested-block-truncate"]'
      )!
      const cs = getComputedStyle(nested)
      const rect = nested.getBoundingClientRect()
      const range = document.createRange()
      if (nested.firstChild) range.selectNodeContents(nested.firstChild)
      const rangeRect = range.getBoundingClientRect()
      const clampCell = document.querySelector<HTMLElement>(
        '#lab-clipping-table td[data-col-id="plainClamp"] [data-cell-wrap="clamp-2"]'
      )!
      const wrapCell = document.querySelector<HTMLElement>(
        '#lab-clipping-table td[data-col-id="fullWrap"] [data-cell-wrap="wrap"]'
      )!
      return {
        nestedHeight: rect.height,
        nestedPadTop: parseFloat(cs.paddingTop),
        nestedPadBottom: parseFloat(cs.paddingBottom),
        nestedScrollH: nested.scrollHeight,
        nestedClientH: nested.clientHeight,
        glyphTopClearance: rangeRect.top - rect.top,
        glyphBottomClearance: rect.bottom - rangeRect.bottom,
        clampLineClamp: getComputedStyle(clampCell).webkitLineClamp,
        wrapWhiteSpace: getComputedStyle(wrapCell).whiteSpace,
      }
    })
    // Nested block .truncate immediately inside [data-cell-wrap] must get descender clip padding
    // and keep painted glyph bounds strictly inside its clip rect.
    expect(clipMetrics.nestedHeight).toBeGreaterThanOrEqual(16)
    expect(clipMetrics.nestedScrollH).toBeLessThanOrEqual(
      clipMetrics.nestedClientH + 1
    )
    expect(clipMetrics.glyphTopClearance).toBeGreaterThanOrEqual(0)
    expect(clipMetrics.glyphBottomClearance).toBeGreaterThanOrEqual(0)
    expect(clipMetrics.clampLineClamp).toBe("2")
    expect(clipMetrics.wrapWhiteSpace).toBe("normal")

    // Capture a live painted element screenshot of the `g y p q _` glyph sample cell in each engine.
    const glyphShot = await page
      .locator('#lab-clipping-table td[data-col-id="nestedTruncate"]')
      .first()
      .screenshot()
    expect(glyphShot.byteLength).toBeGreaterThan(200)
  })

  test("7. Real containers (/demo/items icon rail & tablet sheet), MainAside x Tabs, sorting, pagination, context menu & desktop focus", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "desktop real containers & table actions")

    await page.setViewportSize({ width: 1200, height: 900 })
    await page.goto("/components/tables/matrix")
    await page.waitForLoadState("networkidle")

    // 7a. ListTable sorting actually reorders rows (P3 #6).
    const fullTable = page.locator("#matrix-full-list-table")
    await fullTable.getByRole("button", { name: "Service" }).click()
    await page.waitForTimeout(60)
    const firstAsc = await fullTable
      .locator('tbody tr:first-child td[data-col-id="name"]')
      .innerText()
    expect(firstAsc).toContain("Audit Digest Archiver")
    await fullTable.getByRole("button", { name: "Service" }).click()
    await page.waitForTimeout(60)
    const firstDesc = await fullTable
      .locator('tbody tr:first-child td[data-col-id="name"]')
      .innerText()
    expect(firstDesc).toContain("pg_live_8a2f_query")

    // 7b. Desktop Select Mode focus restoration (Done + Escape) and exact row height restoration.
    for (const toggleSidebar of [false, true]) {
      if (toggleSidebar) {
        await page.getByRole("button", { name: "Toggle Sidebar" }).click()
        await page.waitForTimeout(260)
      }
      const beforeHeights = await fullTable.evaluate((root) =>
        Array.from(root.querySelectorAll("tbody tr")).map((r) =>
          Math.round(r.getBoundingClientRect().height)
        )
      )
      await fullTable.locator("tbody tr").first().click({ button: "right" })
      await page.waitForTimeout(60)

      // Checkbox horizontal alignment <= 0.5px.
      const cbDelta = await fullTable.evaluate((root) => {
        const head = root.querySelector<HTMLElement>('thead [role="checkbox"]')!
        const rows = Array.from(
          root.querySelectorAll<HTMLElement>('tbody [role="checkbox"]')
        )
        const hx = head.getBoundingClientRect().x + head.getBoundingClientRect().width / 2
        return Math.max(
          ...rows.map((cb) => {
            const r = cb.getBoundingClientRect()
            return Math.abs(r.x + r.width / 2 - hx)
          })
        )
      })
      expect(cbDelta).toBeLessThanOrEqual(0.5)

      // Row 1 is already selected on right-click; toggle row 2 with Space, then Escape -> exits Select Mode & restores focus to tableHome.
      await expect(
        page.getByRole("region", { name: "Bulk actions" }).getByText("1 row selected")
      ).toBeVisible()
      const secondCb = fullTable.locator('tbody [role="checkbox"]').nth(1)
      await secondCb.focus()
      await page.keyboard.press("Space")
      await expect(
        page.getByRole("region", { name: "Bulk actions" }).getByText("2 rows selected")
      ).toBeVisible()
      await page.keyboard.press("Escape")
      await page.waitForTimeout(60)
      await expect(
        fullTable.locator("table[data-table-home]")
      ).toBeFocused()

      // Row heights restore accurately after exiting Select Mode.
      const afterHeights = await fullTable.evaluate((root) =>
        Array.from(root.querySelectorAll("tbody tr")).map((r) =>
          Math.round(r.getBoundingClientRect().height)
        )
      )
      expect(afterHeights).toEqual(beforeHeights)
    }

    // 7c. MainAside sm/md/lg x both Tabs across 1024px and 1440px.
    const asideSection = page.locator("#matrix-main-aside")
    for (const vpWidth of [1024, 1440]) {
      await page.setViewportSize({ width: vpWidth, height: 900 })
      await page.waitForTimeout(100)
      for (const size of ["sm", "md", "lg"] as const) {
        await asideSection
          .getByRole("radio", { name: size, exact: true })
          .click()
        await page.waitForTimeout(60)
        expectCleanAudits(
          await auditTables(page, '#matrix-aside-list-table table[data-slot="table"]'),
          `${vpWidth}px MainAside(${size}) ListTable`
        )
        await asideSection.getByRole("tab", { name: "DataTable" }).click()
        await page.waitForTimeout(60)
        expectCleanAudits(
          await auditTables(page, '#matrix-aside-data-table table[data-slot="table"]'),
          `${vpWidth}px MainAside(${size}) DataTable`
        )
        await asideSection
          .getByRole("tab", { name: "ListTable (onRowOpen)" })
          .click()
        await page.waitForTimeout(60)
      }
    }

    // 7d. Card DataTable pagination (12 rows, 5/page), sorting, Columns persistence, and right-click + Shift+F10 context menu.
    await page.setViewportSize({ width: 1440, height: 900 })
    const cardTable = page.locator("#matrix-card-data-table")
    await cardTable.scrollIntoViewIfNeeded()
    await expect(cardTable.locator("tbody tr")).toHaveCount(5)
    await cardTable.getByRole("button", { name: "Next" }).click()
    await expect(cardTable.locator("tbody tr")).toHaveCount(5)
    await cardTable.getByRole("button", { name: "Next" }).click()
    await expect(cardTable.locator("tbody tr")).toHaveCount(2)
    await cardTable.getByRole("button", { name: "Previous" }).click()
    await expect(cardTable.locator("tbody tr")).toHaveCount(5)

    // Pointer context menu on row 1 -> Inspect.
    await cardTable.locator("tbody tr").first().click({ button: "right" })
    await page.getByRole("menuitem", { name: "Inspect" }).click()
    await expect(page.locator('[data-slot="matrix-last-opened"]')).toContainText(
      "item-"
    )

    // Keyboard Shift+F10 context menu on row 1.
    await cardTable.locator("tbody tr [data-row-link]").first().focus()
    await page.keyboard.press("Shift+F10")
    await expect(page.getByRole("menuitem", { name: "Inspect" })).toBeVisible()
    await page.keyboard.press("Escape")

    // 7e. Real contained AppShell (/demo/items) with icon rail toggle, earlier auto-collapse (<1280px), ultrawide 3440px, + tablet sheet.
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto("/demo/items")
    await page.waitForLoadState("networkidle")
    expectCleanAudits(await auditTables(page), "/demo/items 1440px expanded rail")
    await page.getByRole("button", { name: "Toggle Sidebar" }).click()
    await page.waitForTimeout(260)
    expectCleanAudits(await auditTables(page), "/demo/items 1440px collapsed icon rail")
    await page.getByRole("button", { name: "Toggle Sidebar" }).click()
    await page.waitForTimeout(260)

    // Earlier auto-collapse (TODO #2): at 1200px (< 1280px), sidebar auto-folds to icon rail.
    await page.setViewportSize({ width: 1200, height: 800 })
    await page.waitForTimeout(260)
    await expect(page.locator('[data-slot="sidebar"]').first()).toHaveAttribute(
      "data-state",
      "collapsed"
    )
    expectCleanAudits(await auditTables(page), "/demo/items 1200px auto-folded rail")

    // Ultrawide scaling (TODO #3): PAGE_CONTAINER caps at 96rem (1536px) centered at 3440px.
    await page.setViewportSize({ width: 3440, height: 1440 })
    await page.waitForTimeout(260)
    expectCleanAudits(await auditTables(page), "/demo/items 3440px ultrawide")
    const containerW = await page.evaluate(() => {
      const frame = document.querySelector<HTMLElement>('[data-slot="main-scroll"] > div')
      return frame ? Math.round(frame.getBoundingClientRect().width) : 0
    })
    expect(containerW).toBeLessThanOrEqual(1536)

    // Tablet width with sheet sidebar opened over /demo/items.
    await page.setViewportSize({ width: 768, height: 1024 })
    await page.waitForTimeout(120)
    expectCleanAudits(await auditTables(page), "/demo/items 768px tablet")
    await page.getByRole("button", { name: "Toggle Sidebar" }).click()
    await page.waitForTimeout(200)
    await expect(page.locator('[data-sidebar="sidebar"]').last()).toBeVisible()
    await page.keyboard.press("Escape")
  })

  test("8. mobile viewports (375x812 & 390x844): zero overflow, card selection, Escape & Done focus return", async ({
    page,
  }) => {
    await page.goto("/components/tables/matrix")
    await page.waitForLoadState("networkidle")

    for (const vp of [
      { width: 375, height: 812 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(vp)
      await page.waitForTimeout(120)

      // Zero page overflow AND zero internal horizontal overflow on non-mobileRow tables.
      const docOverflow = await page.evaluate(() =>
        Math.max(
          0,
          Math.round(document.documentElement.scrollWidth - window.innerWidth)
        )
      )
      expect(docOverflow, `${vp.width}x${vp.height} page overflow`).toBeLessThanOrEqual(1)
      expectCleanAudits(
        await auditTables(page),
        `${vp.width}x${vp.height} visible mobile tables`
      )

      const fullTable = page.locator("#matrix-full-list-table")
      const mobileItems = fullTable.locator(
        'ul[aria-label="Full-width stress services"] > li'
      )
      await expect(mobileItems).toHaveCount(5)

      // Enter Select Mode via contextmenu on first card row -> selects row 1, stays on matrix, updates BulkBar.
      await mobileItems.first().dispatchEvent("contextmenu")
      await expect(fullTable.getByText("Select all on page")).toBeVisible()
      await expect(page).toHaveURL(/\/components\/tables\/matrix/)
      await expect(
        mobileItems.first().locator('[role="checkbox"]')
      ).toHaveAttribute("aria-checked", "true")
      await expect(
        page.getByRole("region", { name: "Bulk actions" }).getByText("1 row selected")
      ).toBeVisible()

      // Escape clears selection and exits Select Mode.
      await page.keyboard.press("Escape")
      await page.waitForTimeout(80)
      await expect(fullTable.getByText("Select all on page")).toHaveCount(0)

      // Re-enter via contextmenu on second card row, click Done in footer -> exits Select Mode & restores focus to list home.
      await mobileItems.nth(1).dispatchEvent("contextmenu")
      await expect(
        page.getByRole("region", { name: "Bulk actions" }).getByText("1 row selected")
      ).toBeVisible()
      await page.getByRole("button", { name: "Done", exact: true }).click()
      await page.waitForTimeout(80)
      await expect(fullTable.getByText("Select all on page")).toHaveCount(0)
      await expect(fullTable.locator("ul[data-table-home]")).toBeFocused()
    }
  })

  test("9. Shared TanStack identity (dotted accessor, accessorFn header, explicit id, column group) in DataTable & VirtualTable", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "desktop TanStack identity regression")

    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto("/components/tables/matrix")
    await page.waitForLoadState("networkidle")

    const lab = page.locator("#matrix-budget-lab")
    await lab.scrollIntoViewIfNeeded()
    await lab.getByRole("radio", { name: "Identity" }).click()
    await page.waitForTimeout(80)

    const dtSel = '#lab-identity-data-table table[data-slot="table"]'
    const vtSel = '#matrix-budget-lab table[aria-label="Lab identity VirtualTable"]'

    // At 300px: priority-2 dotted accessor (nested_detail) and group leaf (nested_score) hide;
    // header-derived accessorFn ("Service") keeps >= 140px floor with zero overflow.
    await setLabWidth(page, 300)
    const [dt300] = await auditTables(page, dtSel)
    const [vt300] = await auditTables(page, vtSel)
    expectCleanAudits([dt300], "Identity DataTable 300px")
    expectCleanAudits([vt300], "Identity VirtualTable 300px")
    expect(dt300.colIds).toEqual(["Service", "explicitStatus"])
    expect(vt300.colIds).toEqual(["Service", "explicitStatus"])

    // At 600px: all four leaf columns show (including dotted accessor & grouped leaf).
    await setLabWidth(page, 600)
    const [dt600] = await auditTables(page, dtSel)
    const [vt600] = await auditTables(page, vtSel)
    expectCleanAudits([dt600], "Identity DataTable 600px")
    expectCleanAudits([vt600], "Identity VirtualTable 600px")
    expect(dt600.colIds).toEqual([
      "Service",
      "nested_detail",
      "nested_score",
      "explicitStatus",
    ])
    expect(vt600.colIds).toEqual([
      "Service",
      "nested_detail",
      "nested_score",
      "explicitStatus",
    ])

    // Columns context menu toggles dotted accessor "Details" cleanly on DataTable.
    await page
      .locator("#lab-identity-data-table thead th")
      .first()
      .click({ button: "right" })
    await page
      .locator('[data-slot="columns-context-menu"]')
      .getByRole("checkbox", { name: "Details" })
      .click()
    await page.keyboard.press("Escape")
    await page.waitForTimeout(80)
    const [dtAfterHide] = await auditTables(page, dtSel)
    expectCleanAudits([dtAfterHide], "Identity DataTable after hiding Details")
    expect(dtAfterHide.colIds).toEqual([
      "Service",
      "nested_score",
      "explicitStatus",
    ])
  })

  test("10. Legacy CSS hidden md:table-cell stays synced across viewports, loading & empty states", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "desktop legacy CSS regression")

    await page.goto("/components/tables/matrix")
    await page.waitForLoadState("networkidle")

    const lab = page.locator("#matrix-budget-lab")
    await lab.scrollIntoViewIfNeeded()
    await lab.getByRole("radio", { name: "Legacy CSS" }).click()
    await setLabWidth(page, 300)

    const legacySel = '#lab-legacy-css-table table[data-slot="table"]'

    // At 390px viewport (< md 768px) with 300px container: Details is hidden, zero overflow,
    // and Loading skeleton spans exact 2 visible columns without crushing Service.
    await page.setViewportSize({ width: 390, height: 844 })
    await page.waitForTimeout(120)
    const [pop390] = await auditTables(page, legacySel)
    expectCleanAudits([pop390], "Legacy CSS 390px viewport Normal")
    expect(pop390.colIds).toEqual(["name", "status"])

    const serviceWNormal = await page.evaluate(() =>
      Math.round(
        document
          .querySelector('#lab-legacy-css-table th[data-col-id="name"]')!
          .getBoundingClientRect().width
      )
    )
    await lab.getByRole("radio", { name: "Loading" }).click()
    await page.waitForTimeout(80)
    const [load390] = await auditTables(page, legacySel)
    expectCleanAudits([load390], "Legacy CSS 390px viewport Loading")
    const serviceWLoading = await page.evaluate(() =>
      Math.round(
        document
          .querySelector('#lab-legacy-css-table th[data-col-id="name"]')!
          .getBoundingClientRect().width
      )
    )
    expect(Math.abs(serviceWLoading - serviceWNormal)).toBeLessThanOrEqual(1)

    await lab.getByRole("radio", { name: "Empty" }).click()
    await expect(page.locator("#lab-legacy-css-table")).toContainText("No services")
    await lab.getByRole("radio", { name: "Normal" }).click()
    await page.waitForTimeout(80)

    // Crossing >= 768px viewport at wide 460px container shows Details cleanly.
    await page.setViewportSize({ width: 900, height: 844 })
    await setLabWidth(page, 460)
    const [pop900] = await auditTables(page, legacySel)
    expectCleanAudits([pop900], "Legacy CSS 900px viewport 460px container")
    expect(pop900.colIds).toEqual(["name", "details", "status"])
  })

  test("11. Widthless menu, minWidth > fixedWidth, and 16px -> 20px root text scaling", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "desktop width allocation & rem scaling")

    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto("/components/tables/matrix")
    await page.waitForLoadState("networkidle")

    const lab = page.locator("#matrix-budget-lab")
    await lab.scrollIntoViewIfNeeded()
    await lab.getByRole("radio", { name: "Width & Rem" }).click()

    const scaleSel = '#lab-width-scale-table table[data-slot="table"]'

    // At 310px (16px root): Service (min 140) + Status (w-24=96 overridden by minWidth 112)
    // + widthless menu (2.75rem=44) = 296 <= 310 -> fits without fallback, menu stays ~44px!
    await setLabWidth(page, 310)
    const [at16] = await auditTables(page, scaleSel)
    expectCleanAudits([at16], "Width & Rem 310px @ 16px root")
    expect(at16.overflowFallback).toBe(false)
    const widths16 = await page.evaluate(() => ({
      service: Math.round(
        document
          .querySelector('#lab-width-scale-table th[data-col-id="name"]')!
          .getBoundingClientRect().width
      ),
      status: Math.round(
        document
          .querySelector('#lab-width-scale-table th[data-col-id="status"]')!
          .getBoundingClientRect().width
      ),
      menu: Math.round(
        document
          .querySelector('#lab-width-scale-table th[data-col-id="actions"]')!
          .getBoundingClientRect().width
      ),
    }))
    expect(widths16.service).toBeGreaterThanOrEqual(140)
    expect(widths16.status).toBeGreaterThanOrEqual(112)
    expect(widths16.menu).toBeLessThanOrEqual(48)

    // Scale root font-size from 16px to 20px: w-24 grows to 120px, menu grows to 55px ->
    // 140 + 120 + 55 = 315 > 310 -> fallback activates so Service NEVER drops below 140px!
    await page.evaluate(() => {
      document.documentElement.style.fontSize = "20px"
    })
    await page.waitForTimeout(100)
    try {
      const [at20] = await auditTables(page, scaleSel)
      expect(at20.overflowFallback).toBe(true)
      expectCleanAudits([at20], "Width & Rem 310px @ 20px root", {
        allowFallbackOverflow: true,
      })

      // Enter Select Mode @ 20px root (checkbox scales to 50px): Service still >= 140px!
      await page
        .locator("#lab-width-scale-table tbody tr")
        .first()
        .click({ button: "right" })
      await page.waitForTimeout(80)
      const [at20Select] = await auditTables(page, scaleSel)
      expect(at20Select.overflowFallback).toBe(true)
      expectCleanAudits([at20Select], "Width & Rem 310px @ 20px Select Mode", {
        allowFallbackOverflow: true,
      })
    } finally {
      await page.evaluate(() => {
        document.documentElement.style.fontSize = ""
      })
    }
  })

  test("12. All-responsive table retains a usable column and interactive RowLink below threshold", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "desktop all-responsive column retention")

    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto("/components/tables/matrix")
    await page.waitForLoadState("networkidle")

    const lab = page.locator("#matrix-budget-lab")
    await lab.scrollIntoViewIfNeeded()
    await lab.getByRole("radio", { name: "All Responsive" }).click()

    const sel = '#lab-all-responsive-table table[data-slot="table"]'

    // Below 600px (245px): both columns are priority-2, yet Service + RowLink stay rendered!
    await setLabWidth(page, 245)
    const [below] = await auditTables(page, sel)
    expectCleanAudits([below], "All Responsive 245px")
    expect(below.colIds).toEqual(["name"])
    await expect(
      page.locator('#lab-all-responsive-table tbody tr:first-child a[data-row-link]')
    ).toHaveAttribute("href", "/demo/items/item-001")

    // Above 600px (620px): both priority-2 columns appear.
    await setLabWidth(page, 620)
    const [above] = await auditTables(page, sel)
    expectCleanAudits([above], "All Responsive 620px")
    expect(above.colIds).toEqual(["name", "status"])
  })
})
