import { expect, test, type Page } from "@playwright/test"

import { waitForHydration } from "./audit"

/**
 * Comprehensive Table Layout, Wrapping & Stability Matrix (TODO-TABLES.md + REVIEW-TABLES.md).
 *
 * Covers ListTable and DataTable across:
 * 1. Viewport matrix (375px mobile -> 2560px ultrawide) + sidebar toggles
 * 3. Deterministic container-width column budget (599/600/601, 839/840/841,
 *    1079/1080/1081, stock 1346x900 Select Mode repro, and infeasible fallback)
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
      const selecting = table.dataset.selectMode === "true"
      const scrollHost = table.closest<HTMLElement>(
        '[data-slot="table-container"]'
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
        // Sort button label & icon must stay within th bounds. Its hover fill may
        // end up to 6px further, in the next cell's padding (sort-head.tsx), but
        // never on the next one's button.
        const btn = th.querySelector<HTMLElement>("button")
        if (btn) {
          const br = btn.getBoundingClientRect()
          const parts = [...btn.children].map((el) => el.getBoundingClientRect())
          const nextBtn = visibleThs[i + 1]?.querySelector("button")?.getBoundingClientRect()
          if (
            parts.some((part) => part.left < r.left - 1 || part.right > r.right + 1) ||
            br.left < r.left - 7 ||
            br.right > r.right + 7 ||
            (nextBtn && br.right > nextBtn.left + 1)
          ) {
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
        // Minimum readable floor: select/menu >= 30px, primary >= 140px (less
        // the checkbox column's 32px, which Select Mode takes from it rather
        // than hide a column), others >= 68px.
        const isPrimary = text === "Service" || colId === "name"
        const isMenuOrSelect =
          cellType === "select" || colId === "actions" || text === ""
        const minW = isMenuOrSelect ? 30 : isPrimary ? 140 - (selecting ? 32 : 0) : 68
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
            // Measure against the largest visible text run inside the wrapper:
            // a `[data-cell-wrap]` inherits the table's 14px `text-sm` even when
            // its only child is a 12px `text-xs` mono span (16px line-height).
            let fontSize = 0
            const walk = document.createTreeWalker(wrap, NodeFilter.SHOW_TEXT)
            for (let n = walk.nextNode(); n; n = walk.nextNode()) {
              const el = n.parentElement
              if (
                !el ||
                !n.textContent?.trim() ||
                el.closest(".sr-only,[aria-hidden='true']")
              )
                continue
              const size = parseFloat(getComputedStyle(el).fontSize)
              if (size > fontSize) fontSize = size
            }
            if (!fontSize) {
              fontSize = parseFloat(getComputedStyle(wrap).fontSize) || 14
            }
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

/**
 * The checkbox column has arrived (or is gone) and its slide is over. On a
 * slow machine that takes longer than the slide's 150ms: wait for the state.
 */
async function waitForSelectCol(
  page: Page,
  tableSelector: string,
  active: boolean
) {
  const sel = page.locator(`${tableSelector} thead th[data-cell="select"]`)
  if (active) {
    await expect
      .poll(async () => {
        const box = await sel.boundingBox()
        return box ? box.width : 0
      })
      .toBeGreaterThanOrEqual(30)
  } else {
    await expect(sel).toHaveCount(0)
  }
  // The cells have glided to their places.
  await expect
    .poll(() =>
      page
        .locator(tableSelector)
        .first()
        .evaluate((el) => el.getAnimations({ subtree: true }).length)
    )
    .toBe(0)
}

async function selectLabMode(page: Page, name: string) {
  const lab = page.locator("#matrix-budget-lab")
  const radio = lab.getByRole("radio", { name, exact: true })
  // Wait for client hydration before clicking SSR-rendered Segmented radios
  // (under CI load, networkidle can resolve before React attaches handlers).
  await waitForHydration(radio)
  await lab.scrollIntoViewIfNeeded()
  await radio.scrollIntoViewIfNeeded()
  await radio.click()
  await expect(radio).toHaveAttribute("aria-checked", "true")
}

async function setLabWidth(page: Page, width: number) {
  const input = page.locator("#lab-width-input")
  await input.fill(String(width))
  await input.press("Enter")
  await expect
    .poll(() =>
      page
        .locator('[data-slot="lab-container"]')
        .evaluate((el, targetWidth) => {
          const actual = Math.round(el.getBoundingClientRect().width)
          const parent = el.parentElement
          const max = parent
            ? Math.round(parent.getBoundingClientRect().width)
            : targetWidth
          return Math.abs(actual - Math.min(targetWidth, max))
        }, width)
    )
    .toBeLessThanOrEqual(1)
  await page.evaluate(
    () =>
      new Promise<void>((r) =>
        requestAnimationFrame(() =>
          requestAnimationFrame(() => requestAnimationFrame(() => r()))
        )
      )
  )
  await page.waitForTimeout(160)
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
      await expect(
        page.locator('[data-sidebar-transitioning="true"]')
      ).toHaveCount(0)
      await page.evaluate(
        () =>
          new Promise<void>((r) =>
            requestAnimationFrame(() => requestAnimationFrame(() => r()))
          )
      )
      expectCleanAudits(await auditTables(page), vp.name)
    }

    await page.setViewportSize({ width: 1440, height: 900 })
    await page.waitForTimeout(100)
    await page.getByRole("button", { name: "Toggle Sidebar" }).click()
    await page.waitForTimeout(260)
    await expect(
      page.locator('[data-sidebar-transitioning="true"]')
    ).toHaveCount(0)
    await page.evaluate(
      () =>
        new Promise<void>((r) =>
          requestAnimationFrame(() => requestAnimationFrame(() => r()))
        )
    )
    expectCleanAudits(await auditTables(page), "1440x900 collapsed sidebar")
    await page.getByRole("button", { name: "Toggle Sidebar" }).click()
    await page.waitForTimeout(260)
    await expect(
      page.locator('[data-sidebar-transitioning="true"]')
    ).toHaveCount(0)
    await page.evaluate(
      () =>
        new Promise<void>((r) =>
          requestAnimationFrame(() => requestAnimationFrame(() => r()))
        )
    )
    expectCleanAudits(await auditTables(page), "1440x900 re-expanded sidebar")
  })

  test("3. Column budget enforces 140px floor across breakpoints, Select Mode (1346x900 repro), and infeasible fallback", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "desktop column budget matrix")
    test.slow()

    await page.goto("/components/tables/matrix")
    await page.waitForLoadState("networkidle")

    // Stock repro from REVIEW-TABLES.md P1 #2: 1346x900 with sidebar expanded (1080px content).
    await page.setViewportSize({ width: 1346, height: 900 })
    await page.waitForTimeout(120)
    const fullTable = page.locator("#matrix-full-list-table")
    const fullSel = '#matrix-full-list-table table[data-slot="table"]'
    expectCleanAudits(
      await auditTables(page, '#matrix-full-list-table table[data-slot="table"]'),
      "1346x900 Normal"
    )
    await fullTable.locator("tbody tr").first().click({ button: "right" })
    await page.getByRole("menuitem", { name: "Select" }).click()
    await waitForSelectCol(page, fullSel, true)
    expectCleanAudits(
      await auditTables(page, '#matrix-full-list-table table[data-slot="table"]'),
      "1346x900 Select Mode"
    )
    await page.getByRole("button", { name: "Done", exact: true }).click()
    await waitForSelectCol(page, fullSel, false)
    expectCleanAudits(
      await auditTables(page, '#matrix-full-list-table table[data-slot="table"]'),
      "1346x900 Restored"
    )

    // Deterministic exact container-width boundaries (599..1081px) in normal, selected, restored.
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.waitForTimeout(100)
    const lab = page.locator("#matrix-budget-lab")
    await lab.scrollIntoViewIfNeeded()
    await lab.getByRole("radio", { name: "List budget" }).click()
    const labSel = '#lab-budget-list-table table[data-slot="table"]'
    await page.locator(labSel).waitFor()

    for (const width of [599, 600, 601, 839, 840, 841, 1079, 1080, 1081]) {
      await setLabWidth(page, width)
      const [normalAudit] = await auditTables(page, labSel)
      expectCleanAudits([normalAudit], `Lab List ${width}px normal`)

      await lab.locator("tbody tr").first().click({ button: "right" })
      await page.getByRole("menuitem", { name: "Select" }).click()
      await waitForSelectCol(page, labSel, true)
      const [selectAudit] = await auditTables(page, labSel)
      expectCleanAudits([selectAudit], `Lab List ${width}px Select Mode`)
      // Select Mode adds its column and hides none.
      expect(selectAudit.colIds).toEqual(["select", ...normalAudit.colIds])

      await page.getByRole("button", { name: "Done", exact: true }).click()
      await waitForSelectCol(page, labSel, false)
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

  test("5. Loading, skeleton, empty & refreshing preserve responsive header widths on ListTable & DataTable", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "desktop responsive loading/refreshing stability")

    // P2 #4 repro viewport: 1024x800 with sidebar auto-folded (< 1280px). Wait for fold transition to settle.
    await page.setViewportSize({ width: 1024, height: 800 })
    await page.goto("/components/tables/matrix")
    await page.waitForLoadState("networkidle")
    await expect(
      page.locator('[data-slot="sidebar"]').first()
    ).toHaveAttribute("data-state", "collapsed")
    await expect(
      page.locator('[data-sidebar-transitioning="true"]')
    ).toHaveCount(0)
    await page.evaluate(
      () =>
        new Promise<void>((r) =>
          requestAnimationFrame(() => requestAnimationFrame(() => r()))
        )
    )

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
    const cardSection = page.locator("#matrix-card")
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
    expect((await measureHeaders(cardSel)).headers).toEqual([])
    await expect(page.locator("#matrix-card-data-table")).toContainText(
      "No services"
    )
    await cardSection
      .getByRole("radiogroup", { name: "Card DataTable state" })
      .getByRole("radio", { name: "Normal" })
      .click()
    await page.waitForTimeout(80)
    expect((await measureHeaders(cardSel)).headers).toEqual(dataNormal.headers)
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
    await selectLabMode(page, "Clipping")
    const clipSel = '#lab-clipping-table table[data-slot="table"]'
    await page.locator(clipSel).waitFor()
    await setLabWidth(page, 1000)
    expectCleanAudits(await auditTables(page, clipSel), "Clipping Lab 1000px")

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
    test.slow()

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
    const fullTableSel = '#matrix-full-list-table table[data-slot="table"]'
    for (const toggleSidebar of [false, true]) {
      if (toggleSidebar) {
        await page.getByRole("button", { name: "Toggle Sidebar" }).click()
        await page.waitForTimeout(260)
        await expect(
          page.locator('[data-sidebar-transitioning="true"]')
        ).toHaveCount(0)
        await page.evaluate(
          () =>
            new Promise<void>((r) =>
              requestAnimationFrame(() => requestAnimationFrame(() => r()))
            )
        )
      }
      const beforeHeights = await fullTable.evaluate((root) =>
        Array.from(root.querySelectorAll("tbody tr")).map((r) =>
          Math.round(r.getBoundingClientRect().height)
        )
      )
      await fullTable.locator("tbody tr").first().click({ button: "right" })
      await page.getByRole("menuitem", { name: "Select" }).click()
      await expect(page.locator('[role="menu"]')).toHaveCount(0)
      await page.waitForTimeout(60)

      // The head has no checkbox; the row boxes line up with each other <= 0.5px.
      await expect(fullTable.locator('thead [role="checkbox"]')).toHaveCount(0)
      const cbDelta = await fullTable.evaluate((root) => {
        const rows = Array.from(
          root.querySelectorAll<HTMLElement>('tbody [role="checkbox"]')
        )
        const first = rows[0].getBoundingClientRect()
        const hx = first.x + first.width / 2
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
      await waitForSelectCol(page, fullTableSel, false)
      await expect(
        fullTable.locator("table[data-table-home]")
      ).toBeFocused()

      // Row heights restore accurately after exiting Select Mode.
      await expect
        .poll(() =>
          fullTable.evaluate((root) =>
            Array.from(root.querySelectorAll("tbody tr")).map((r) =>
              Math.round(r.getBoundingClientRect().height)
            )
          )
        )
        .toEqual(beforeHeights)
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
    await page.waitForTimeout(400)
    await page.evaluate(
      () =>
        new Promise<void>((r) =>
          requestAnimationFrame(() => requestAnimationFrame(() => r()))
        )
    )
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

      // Zero page overflow, and no table at all: below sm every table is a
      // list of phone rows (its mobileRow, else built from its columns).
      const overflow = await page.evaluate(() => {
        const main = document.querySelector("#main")
        return {
          doc: Math.max(
            0,
            Math.round(document.documentElement.scrollWidth - window.innerWidth)
          ),
          main: main
            ? Math.max(0, Math.round(main.scrollWidth - main.clientWidth))
            : 0,
        }
      })
      expect(overflow.doc, `${vp.width}x${vp.height} page overflow`).toBeLessThanOrEqual(1)
      expect(overflow.main, `${vp.width}x${vp.height} #main overflow`).toBeLessThanOrEqual(1)
      expect(
        await auditTables(page),
        `${vp.width}x${vp.height} visible mobile tables`
      ).toHaveLength(0)

      const fullTable = page.locator("#matrix-full-list-table")
      const mobileItems = fullTable.locator(
        'ul[aria-label="Full-width stress services"] > li'
      )
      await expect(mobileItems).toHaveCount(5)

      // Enter Select Mode via contextmenu -> RowMenu -> Select on first card row -> selects row 1, stays on matrix, updates BulkBar.
      await mobileItems.first().dispatchEvent("contextmenu")
      await page.getByRole("menuitem", { name: "Select" }).click()
      await expect(page.locator('[role="menu"]')).toHaveCount(0)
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
      await expect(mobileItems.first().locator('[role="checkbox"]')).toHaveCount(0)

      // Re-enter via contextmenu -> RowMenu -> Select on second card row, click Done in footer -> exits Select Mode & restores focus to list home.
      await mobileItems.nth(1).dispatchEvent("contextmenu")
      await page.getByRole("menuitem", { name: "Select" }).click()
      await expect(
        page.getByRole("region", { name: "Bulk actions" }).getByText("1 row selected")
      ).toBeVisible()
      await page.getByRole("button", { name: "Done", exact: true }).click()
      await page.waitForTimeout(80)
      await expect(mobileItems.first().locator('[role="checkbox"]')).toHaveCount(0)
      await expect(fullTable.locator("ul[data-table-home]")).toBeFocused()
    }
  })

  test("9. Shared TanStack identity (dotted accessor, accessorFn header, explicit id, column group) in DataTable", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "desktop TanStack identity regression")

    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto("/components/tables/matrix")
    await page.waitForLoadState("networkidle")

    await selectLabMode(page, "Identity")
    const dtSel = '#lab-identity-data-table table[data-slot="table"]'
    await page.locator(dtSel).waitFor()

    // At 300px: priority-2 dotted accessor (nested_detail) and group leaf (nested_score) hide;
    // header-derived accessorFn ("Service") keeps >= 140px floor with zero overflow,
    // and the now-empty Metrics group header row is omitted.
    await setLabWidth(page, 300)
    const [dt300] = await auditTables(page, dtSel)
    expectCleanAudits([dt300], "Identity DataTable 300px")
    expect(dt300.colIds).toEqual(["Service", "explicitStatus"])
    await expect(page.locator("#lab-identity-data-table thead tr")).toHaveCount(1)

    // At 600px: all four leaf columns show (including dotted accessor & grouped leaf).
    await setLabWidth(page, 600)
    const [dt600] = await auditTables(page, dtSel)
    expectCleanAudits([dt600], "Identity DataTable 600px")
    await expect(page.locator("#lab-identity-data-table thead tr")).toHaveCount(2)
    expect(dt600.colIds).toEqual([
      "Service",
      "nested_detail",
      "nested_score",
      "explicitStatus",
    ])

    // Columns context menu toggles dotted accessor "Details" cleanly on DataTable.
    // Scroll & settle before right-clicking so no deferred scroll event fires
    // after ColumnsContextMenu mounts its scroll-to-dismiss listener.
    const leafHead = page
      .locator("#lab-identity-data-table thead tr:last-child th")
      .first()
    await leafHead.scrollIntoViewIfNeeded()
    await page.evaluate(
      () =>
        new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
        )
    )
    await leafHead.click({ button: "right" })
    const columnsMenu = page.locator(
      '[data-slot="dropdown-menu-content"][data-columns-menu]'
    )
    await expect(columnsMenu).toBeVisible()
    await columnsMenu.getByRole("checkbox", { name: "Details" }).click()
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
    await selectLabMode(page, "Legacy CSS")
    const legacySel = '#lab-legacy-css-table table[data-slot="table"]'
    await page.locator(legacySel).waitFor()
    await setLabWidth(page, 300)

    // At 700px viewport (< md 768px; below sm every table is a phone list) with 300px
    // container: Details is hidden, zero overflow, and Loading skeleton spans exact 2
    // visible columns without crushing Service.
    await page.setViewportSize({ width: 700, height: 844 })
    await page.waitForTimeout(120)
    const [pop700] = await auditTables(page, legacySel)
    expectCleanAudits([pop700], "Legacy CSS 700px viewport Normal")
    expect(pop700.colIds).toEqual(["name", "status"])

    const serviceWNormal = await page.evaluate(() =>
      Math.round(
        document
          .querySelector('#lab-legacy-css-table th[data-col-id="name"]')!
          .getBoundingClientRect().width
      )
    )
    await lab.getByRole("radio", { name: "Loading" }).click()
    await page.waitForTimeout(80)
    const [load700] = await auditTables(page, legacySel)
    expectCleanAudits([load700], "Legacy CSS 700px viewport Loading")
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

    await selectLabMode(page, "Width and rem")

    const scaleSel = '#lab-width-scale-table table[data-slot="table"]'
    await page.locator(scaleSel).waitFor()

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
    await expect(page.locator(scaleSel)).toHaveAttribute(
      "data-overflow-fallback",
      "true"
    )
    try {
      const [at20] = await auditTables(page, scaleSel)
      expect(at20.overflowFallback).toBe(true)
      expectCleanAudits([at20], "Width & Rem 310px @ 20px root", {
        allowFallbackOverflow: true,
      })

      // Enter Select Mode @ 20px root (checkbox scales to 40px): Service still >= 140px!
      await page
        .locator("#lab-width-scale-table tbody tr")
        .first()
        .click({ button: "right" })
      await waitForSelectCol(page, scaleSel, true)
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

    await selectLabMode(page, "All responsive")

    const sel = '#lab-all-responsive-table table[data-slot="table"]'
    await page.locator(sel).waitFor()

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

  test("13. clamp-2 .cell-line ellipsis & hover tooltip, independent DataTable RowMenu state, and Lab Width keyboard editing", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "desktop matrix interaction guards")

    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto("/components/tables/matrix")
    await page.waitForLoadState("networkidle")

    // S9-2-1: clamp-2 .cell-line uses -webkit-line-clamp: 2 and sets hover tooltip only when clipped.
    const c1 = page.locator("#matrix-full-list-table")
    const clippedSpan = c1
      .locator('[data-cell-wrap="clamp-2"] > .cell-line > span', {
        hasText: "Multi-region Billing",
      })
      .first()
    expect(
      await clippedSpan.evaluate((el) => getComputedStyle(el).webkitLineClamp)
    ).toBe("2")
    await page.evaluate(() => document.fonts.ready)
    await waitForHydration(clippedSpan)
    await clippedSpan.scrollIntoViewIfNeeded()
    const clippedBox = (await clippedSpan.boundingBox())!
    await page.mouse.move(
      clippedBox.x + clippedBox.width / 2,
      clippedBox.y + clippedBox.height / 2,
      { steps: 3 }
    )
    await page.mouse.move(
      clippedBox.x + clippedBox.width / 2 + 4,
      clippedBox.y + clippedBox.height / 2
    )
    await expect(
      clippedSpan.locator("xpath=ancestor::tr//a[@data-row-link]")
    ).toHaveAttribute(
      "title",
      "Multi-region Billing Reconciliation Pipeline & Invoice PDF Generator"
    )

    const unclippedSpan = c1
      .locator('[data-cell-wrap="clamp-2"] > .cell-line > span', {
        hasText: "Catalog Search Indexer",
      })
      .first()
    await unclippedSpan.scrollIntoViewIfNeeded()
    const unclippedBox = (await unclippedSpan.boundingBox())!
    await page.mouse.move(
      unclippedBox.x + unclippedBox.width / 2,
      unclippedBox.y + unclippedBox.height / 2,
      { steps: 3 }
    )
    await page.mouse.move(
      unclippedBox.x + unclippedBox.width / 2 + 4,
      unclippedBox.y + unclippedBox.height / 2
    )
    await expect(
      unclippedSpan.locator("xpath=ancestor::tr//a[@data-row-link]")
    ).not.toHaveAttribute("title")

    // S9-2-2: Card DataTable RowMenu opens independently from MainAside DataTable.
    const aside = page.locator("#matrix-main-aside")
    await aside.scrollIntoViewIfNeeded()
    await aside.getByRole("tab", { name: "DataTable" }).click()
    const card = page.locator("#matrix-card-data-table")
    await card.scrollIntoViewIfNeeded()
    await card
      .getByRole("button", { name: "Actions for Catalog Search Indexer" })
      .click()
    await expect(page.locator('[role="menu"]')).toHaveCount(1)
    await page.keyboard.press("Escape")
    await expect(page.locator('[role="menu"]')).toHaveCount(0)

    // S9-2-3: Lab Width input allows Backspace, typing "560", and clamps min/max on commit.
    const lab = page.locator("#matrix-budget-lab")
    await lab.scrollIntoViewIfNeeded()
    const widthInput = page.locator("#lab-width-input")
    await widthInput.click()
    await page.keyboard.press("ArrowRight")
    await page.keyboard.press("ArrowRight")
    await page.keyboard.press("ArrowRight")
    await page.keyboard.press("Backspace")
    await expect(widthInput).toHaveValue("84")
    await widthInput.selectText()
    await page.keyboard.type("560")
    await expect(widthInput).toHaveValue("560")
    await expect(page.locator('[data-slot="lab-container"]')).toHaveCSS(
      "width",
      "560px"
    )
    await widthInput.selectText()
    await page.keyboard.type("9999")
    await page.keyboard.press("Enter")
    await expect(widthInput).toHaveValue("1400")
  })
})
