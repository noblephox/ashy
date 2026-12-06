import { expect, test, type Page } from "@playwright/test"

/**
 * Comprehensive Table Layout, Wrapping & Stability Matrix (TODO-TABLES.md).
 *
 * Audits ListTable, DataTable, and VirtualTable across container contexts
 * (full-width PAGE_CONTAINER expanded & collapsed, MainAside sm/md/lg, nested
 * Tabs, standalone Card), cell stress shapes (short vs 60-char unspaced slugs,
 * descenders, MeterStack, OverflowList, EntityChip, Time, RowMenu), Select Mode,
 * and every viewport from 375px mobile to 2560px ultrawide.
 */

type TableAudit = {
  label: string
  overflowPx: number
  headerCollisions: string[]
  wrappedHeaders: string[]
  crushedCols: string[]
  clippedText: string[]
  misalignedBoxes: string[]
}

async function auditVisibleTables(page: Page): Promise<TableAudit[]> {
  return page.evaluate(() => {
    const results: TableAudit[] = []
    const tables = Array.from(
      document.querySelectorAll<HTMLTableElement>('table[data-slot="table"]')
    )

    for (const table of tables) {
      const tableRect = table.getBoundingClientRect()
      if (tableRect.width === 0 || tableRect.height === 0) continue
      const label = table.getAttribute("aria-label") ?? "unnamed-table"
      const scrollHost = table.closest<HTMLElement>(
        '[data-slot="table-container"], [data-slot="virtual-table-scroll"]'
      )
      const overflowPx = scrollHost
        ? Math.max(0, Math.round(scrollHost.scrollWidth - scrollHost.clientWidth))
        : 0

      const headerCollisions: string[] = []
      const wrappedHeaders: string[] = []
      const crushedCols: string[] = []
      const clippedText: string[] = []
      const misalignedBoxes: string[] = []

      const visibleThs = Array.from(
        table.querySelectorAll<HTMLTableCellElement>("thead tr:first-child th")
      ).filter((th) => {
        const r = th.getBoundingClientRect()
        return r.width > 0 && r.height > 0
      })

      for (let i = 0; i < visibleThs.length; i++) {
        const th = visibleThs[i]
        const r = th.getBoundingClientRect()
        const cellType = th.getAttribute("data-cell")
        const text = (th.textContent ?? "").trim()
        // Single-line h-9 (36px) header must never wrap onto two lines.
        if (r.height > 39) {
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
        // Minimum readable floor: select/menu >= 36px, primary >= 140px, others >= 68px.
        const isPrimary = text === "Service"
        const minW =
          cellType === "select" || text === ""
            ? 36
            : isPrimary
              ? 140
              : 68
        if (r.width < minW) {
          crushedCols.push(`${text || `#${i}`}: w=${Math.round(r.width)} < ${minW}`)
        }
      }

      // Inspect first 5 visible body rows for clipping and optical vertical alignment.
      const bodyRows = Array.from(
        table.querySelectorAll<HTMLTableRowElement>(
          "tbody tr:not([aria-hidden])"
        )
      ).slice(0, 5)

      for (const [ri, row] of bodyRows.entries()) {
        const visibleTds = Array.from(row.cells).filter((td) => {
          const r = td.getBoundingClientRect()
          return r.width > 0 && r.height > 0
        })
        if (visibleTds.length === 0) continue
        const firstTd = visibleTds[0]
        const firstRect = firstTd.getBoundingClientRect()
        const borderB =
          parseFloat(getComputedStyle(firstTd).borderBottomWidth) || 0
        const rowMidY = firstRect.top + (firstRect.height - borderB) / 2

        for (const td of visibleTds) {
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

          // Check inline badges, tags, checkboxes, row-menus, and meter stacks sit on row center.
          for (const box of Array.from(
            td.querySelectorAll<HTMLElement>(
              "[data-slot=badge],[data-slot=tag],[data-slot=row-menu],[data-slot=meter-stack],[role=checkbox]"
            )
          )) {
            // Skip tags inside OverflowList if hidden/off-line, or meters inside MeterStack.
            if (box.closest("[data-slot=overflow-wrap]") && box.offsetParent === null)
              continue
            const br = box.getBoundingClientRect()
            if (br.width === 0 || br.height === 0) continue
            // Only enforce exact row-center on single-line rows (<= 52px); on multiline
            // wrapped rows cells stay align-middle so content group centers in td.
            if (firstRect.height <= 52) {
              const offset = Math.abs((br.top + br.bottom) / 2 - rowMidY)
              if (offset > 1.6) {
                misalignedBoxes.push(
                  `row ${ri} ${box.dataset.slot ?? box.getAttribute("role")}: dy=${offset.toFixed(2)}px`
                )
              }
            }
          }
        }
      }

      results.push({
        label,
        overflowPx,
        headerCollisions,
        wrappedHeaders,
        crushedCols,
        clippedText,
        misalignedBoxes,
      })
    }
    return results
  })
}

function expectCleanAudits(audits: TableAudit[], context: string) {
  expect(audits.length, `${context}: expected at least 1 visible table`).toBeGreaterThan(0)
  for (const a of audits) {
    expect(a.overflowPx, `${context} [${a.label}] horizontal overflow`).toBeLessThanOrEqual(1)
    expect(a.headerCollisions, `${context} [${a.label}] header collisions`).toEqual([])
    expect(a.wrappedHeaders, `${context} [${a.label}] wrapped headers`).toEqual([])
    expect(a.crushedCols, `${context} [${a.label}] crushed columns`).toEqual([])
    expect(a.clippedText, `${context} [${a.label}] clipped text`).toEqual([])
    expect(a.misalignedBoxes, `${context} [${a.label}] vertical alignment`).toEqual([])
  }
}

test.describe("TODO-TABLES matrix", () => {
  test("desktop, tablet & ultrawide viewports pass all hard invariants across full-width, MainAside, Tabs, Card & VirtualTable", async ({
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
    ]

    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height })
      await page.waitForTimeout(120)
      const audits = await auditVisibleTables(page)
      expectCleanAudits(audits, vp.name)
    }

    // 1440×900 with sidebar collapsed AND expanded.
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.waitForTimeout(120)
    await page.getByRole("button", { name: "Toggle Sidebar" }).click()
    await page.waitForTimeout(260)
    expectCleanAudits(await auditVisibleTables(page), "1440x900 collapsed sidebar")
    await page.getByRole("button", { name: "Toggle Sidebar" }).click()
    await page.waitForTimeout(260)
    expectCleanAudits(await auditVisibleTables(page), "1440x900 re-expanded sidebar")
  })

  test("MainAside width variants (sm/md/lg) and nested Tabs stay overflow-free and readable", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "desktop MainAside matrix")

    await page.setViewportSize({ width: 1200, height: 900 })
    await page.goto("/components/tables/matrix")
    await page.waitForLoadState("networkidle")

    const asideSection = page.locator("#matrix-main-aside")
    for (const size of ["sm", "md", "lg"] as const) {
      await asideSection
        .getByRole("radio", { name: size, exact: true })
        .click()
      await page.waitForTimeout(80)
      expectCleanAudits(
        await auditVisibleTables(page),
        `1200x900 MainAside(${size}) ListTable tab`
      )

      await asideSection.getByRole("tab", { name: "DataTable" }).click()
      await page.waitForTimeout(80)
      expectCleanAudits(
        await auditVisibleTables(page),
        `1200x900 MainAside(${size}) DataTable tab`
      )

      await asideSection
        .getByRole("tab", { name: "ListTable (onRowOpen)" })
        .click()
      await page.waitForTimeout(80)
    }
  })

  test("Select Mode, onRowOpen, multiline, empty, loading & refreshing states hold all invariants", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "desktop Select Mode matrix")

    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto("/components/tables/matrix")
    await page.waitForLoadState("networkidle")

    // 1. onRowOpen fires in Normal mode on MainAside ListTable.
    const asideTable = page.locator("#matrix-aside-list-table")
    await asideTable.locator("tbody tr [data-row-link]").first().click()
    await expect(page.locator('[data-slot="matrix-last-opened"]')).toContainText(
      "drawer:item-001"
    )

    // 2. Enter Select Mode on Full-width ListTable at 1440px and 1024px.
    const fullTable = page.locator("#matrix-full-list-table")
    for (const width of [1440, 1024]) {
      await page.setViewportSize({ width, height: 900 })
      await page.waitForTimeout(120)

      const normalHeights = await fullTable.evaluate((root) =>
        Array.from(root.querySelectorAll("tbody tr")).map((r) =>
          Math.round(r.getBoundingClientRect().height)
        )
      )

      await fullTable.getByRole("button", { name: "Select", exact: true }).click()
      await page.waitForTimeout(80)
      expectCleanAudits(await auditVisibleTables(page), `${width}px Select Mode`)

      // Header and every row checkbox align horizontally within <= 0.5px.
      const cbDelta = await fullTable.evaluate((root) => {
        const head = root.querySelector<HTMLElement>('thead [role="checkbox"]')
        const rows = Array.from(
          root.querySelectorAll<HTMLElement>('tbody [role="checkbox"]')
        )
        if (!head || rows.length === 0) return 999
        const hx = head.getBoundingClientRect().x + head.getBoundingClientRect().width / 2
        return Math.max(
          ...rows.map((cb) => {
            const r = cb.getBoundingClientRect()
            return Math.abs(r.x + r.width / 2 - hx)
          })
        )
      })
      expect(cbDelta).toBeLessThanOrEqual(0.5)

      // Row heights never jump taller when checkboxes appear.
      const selectHeights = await fullTable.evaluate((root) =>
        Array.from(root.querySelectorAll("tbody tr")).map((r) =>
          Math.round(r.getBoundingClientRect().height)
        )
      )
      selectHeights.forEach((h, i) => {
        expect(h).toBeLessThanOrEqual(normalHeights[i] + 1)
      })

      // Exit via Done and confirm focus is restored (not dropped to body).
      await fullTable.getByRole("button", { name: "Done", exact: true }).click()
      await page.waitForTimeout(40)
      const activeTag = await page.evaluate(() => document.activeElement?.tagName)
      expect(activeTag).not.toBe("BODY")
    }

    // 3. Multiline, empty, loading, and refreshing states render cleanly.
    const fullSection = page.locator("#matrix-full-list")
    await page.setViewportSize({ width: 1440, height: 900 })
    await fullSection.getByRole("radio", { name: "Multiline" }).click()
    await page.waitForTimeout(80)
    expectCleanAudits(await auditVisibleTables(page), "1440px multiline")

    await fullSection.getByRole("radio", { name: "Empty" }).click()
    await expect(fullTable).toContainText("No services")

    await fullSection.getByRole("radio", { name: "Loading" }).click()
    await expect(
      fullTable.locator('[data-slot="skeleton"]').first()
    ).toBeVisible()

    await fullSection.getByRole("radio", { name: "Refreshing" }).click()
    await expect(fullTable.locator("tbody")).toHaveClass(/opacity-50/)
  })

  test("VirtualTable (1,200 rows) keeps sticky header aligned with body columns on scroll and fires onRowOpen", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "desktop VirtualTable matrix")

    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto("/components/tables/matrix")
    await page.waitForLoadState("networkidle")

    const scroller = page.locator('[data-slot="virtual-table-scroll"]').first()
    await scroller.scrollIntoViewIfNeeded()

    // Scroll deep into the 1,200-row virtualized table.
    await scroller.evaluate((el) => {
      el.scrollTop = 1400
    })
    await page.waitForTimeout(120)

    const alignment = await scroller.evaluate((el) => {
      const scrollerRect = el.getBoundingClientRect()
      const thead = el.querySelector<HTMLElement>("thead")
      const ths = Array.from(
        el.querySelectorAll<HTMLTableCellElement>("thead tr:first-child th")
      ).filter((th) => th.getBoundingClientRect().width > 0)
      const bodyRow = Array.from(
        el.querySelectorAll<HTMLTableRowElement>("tbody tr[aria-rowindex]")
      ).find((tr) => {
        const r = tr.getBoundingClientRect()
        return r.top >= scrollerRect.top + 36 && r.bottom <= scrollerRect.bottom
      })
      const tds = bodyRow
        ? Array.from(bodyRow.cells).filter(
            (td) => td.getBoundingClientRect().width > 0
          )
        : []
      return {
        stickyTopDelta: thead
          ? Math.abs(thead.getBoundingClientRect().top - scrollerRect.top)
          : 999,
        colCountMatch: ths.length === tds.length && ths.length > 0,
        maxColDelta:
          ths.length === tds.length
            ? Math.max(
                ...ths.map((th, i) => {
                  const hr = th.getBoundingClientRect()
                  const dr = tds[i].getBoundingClientRect()
                  return Math.max(
                    Math.abs(hr.left - dr.left),
                    Math.abs(hr.width - dr.width)
                  )
                })
              )
            : 999,
        rowIndex: bodyRow?.getAttribute("aria-rowindex") ?? null,
      }
    })
    expect(alignment.stickyTopDelta).toBeLessThanOrEqual(2)
    expect(alignment.colCountMatch).toBe(true)
    expect(alignment.maxColDelta).toBeLessThanOrEqual(1)
    expect(Number(alignment.rowIndex)).toBeGreaterThan(20)

    // Clicking a visible virtualized row fires onRowOpen.
    await scroller.locator("tbody tr[aria-rowindex] [data-row-link]").first().click()
    await expect(page.locator('[data-slot="matrix-last-opened"]')).toContainText(
      "virtual:v-"
    )
  })

  test("mobile viewports (375x812 & 390x844) render mobileRow cards with 0px page overflow and working Select Mode", async ({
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

      const overflow = await page.evaluate(() => ({
        docOverflow: Math.max(
          0,
          Math.round(
            document.documentElement.scrollWidth - window.innerWidth
          )
        ),
        mobileItems: document.querySelectorAll(
          '#matrix-full-list-table ul[aria-label="Full-width stress services"] > li'
        ).length,
      }))
      expect(overflow.docOverflow).toBeLessThanOrEqual(1)
      expect(overflow.mobileItems).toBe(5)
    }

    // Enter Select Mode on mobile and select first card row.
    const fullTable = page.locator("#matrix-full-list-table")
    await fullTable.getByRole("button", { name: "Select", exact: true }).click()
    await expect(fullTable.getByText("Select all on page")).toBeVisible()
    await fullTable.getByRole("button", { name: "Done", exact: true }).click()
    await expect(fullTable.getByText("Select all on page")).toHaveCount(0)
  })
})
