import { expect, type Locator, type Page } from "@playwright/test"

/** Let ResizeObserver → rAF → setState → paint chains (OverflowList, column budget) settle. */
export async function settle(page: Page) {
  for (let i = 0; i < 3; i++)
    await page.evaluate(
      () =>
        new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
        )
    )
}

/**
 * Wait until React answers events on `target`. `networkidle` can come before
 * that, and so can React's keys on the node: it writes them while it still
 * works, and drops what the pointer does until that work is put on the page.
 * So this asks as React does (getNearestMountedFiber): no part above the node
 * still has the flag Placement (2) or Hydrating (4096).
 * While a page's placeholders are held (PageFrame), the page behind them can't
 * be seen or pressed: a click then would make Playwright scroll to reach it.
 */
export async function waitForHydration(target: Locator) {
  await expect
    .poll(
      () =>
        target.evaluate((el) => {
          if (document.querySelector("[data-route-phase=holding]")) return false
          type Fiber = {
            flags: number
            alternate: Fiber | null
            return: Fiber | null
          }
          const key = Object.keys(el).find((k) => k.startsWith("__reactFiber$"))
          if (!key) return false
          let fiber: Fiber | null = (el as unknown as Record<string, Fiber>)[
            key
          ]
          for (; fiber && !fiber.alternate; fiber = fiber.return)
            if (fiber.flags & (2 | 4096)) return false
          return true
        }),
      { message: "the page is live", timeout: 15_000 }
    )
    .toBe(true)
}

/**
 * The in-cell invariants (docs/KIT_MAP.md, "Tables"), for every visible body
 * cell of every table on the page:
 *
 * 1. Containment: nothing a cell paints reaches past the cell's own box.
 * 2. Fit: nothing inside a cell paints past its own parent's box.
 * 3. No overlap: in-flow siblings inside a cell never paint over each other.
 *
 * Returns one line per violation (empty when the page holds).
 * A folded list keeps 3px at its sides for the focus ring and paints nothing
 * there: it is measured by its content, and its chips have to stay inside that.
 * Stretched row targets (absolute/fixed), `aria-hidden` measuring copies and
 * anything inside `[data-audit-skip]` are not content and are ignored.
 */
export async function auditCells(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const TOLERANCE = 1
    type Box = { left: number; right: number; top: number; bottom: number }
    const issues: string[] = []

    const name = (el: Element) => {
      const slot = el.getAttribute("data-slot")
      const text = (el.textContent ?? "").trim().replace(/\s+/g, " ")
      return `${el.tagName.toLowerCase()}${slot ? `[${slot}]` : ""} "${text.slice(0, 32)}"`
    }

    const isContent = (el: Element, cell: Element) => {
      for (
        let node: Element | null = el;
        node && node !== cell;
        node = node.parentElement
      ) {
        const style = getComputedStyle(node)
        if (style.position === "absolute" || style.position === "fixed")
          return false
        if (style.visibility === "hidden" || style.display === "none")
          return false
        if (node.getAttribute("aria-hidden") === "true") return false
        if (node.hasAttribute("data-audit-skip")) return false
      }
      return true
    }

    /** The box of `el`, without the room a folded list keeps for the ring. */
    const boxOf = (el: Element) => {
      const { left, right, top, bottom } = el.getBoundingClientRect()
      if (el.getAttribute("data-slot") !== "overflow-list")
        return { left, right, top, bottom }
      const style = getComputedStyle(el)
      return {
        left: left + parseFloat(style.paddingLeft),
        right: right - parseFloat(style.paddingRight),
        top,
        bottom,
      }
    }

    /** The part of `el` that is actually painted: clipped by every clipping ancestor up to the cell. */
    const painted = (el: Element, cell: Element): Box | null => {
      const box: Box = boxOf(el)
      if (box.right <= box.left || box.bottom <= box.top) return null
      for (let node = el.parentElement; node; node = node.parentElement) {
        if (getComputedStyle(node).overflowX !== "visible") {
          const clip = node.getBoundingClientRect()
          box.left = Math.max(box.left, clip.left)
          box.right = Math.min(box.right, clip.right)
        }
        if (node === cell) break
      }
      return box.right - box.left > 0 ? box : null
    }

    const tables = Array.from(document.querySelectorAll("table")).filter((t) =>
      t.checkVisibility()
    )
    tables.forEach((table, ti) => {
      const label = table.getAttribute("aria-label") ?? `table ${ti + 1}`
      const rows = Array.from(table.querySelectorAll("tbody tr"))
      rows.forEach((row, ri) => {
        Array.from(row.children).forEach((cell, ci) => {
          const cellBox = cell.getBoundingClientRect()
          if (cellBox.width <= 0 || !cell.checkVisibility()) return
          const where = `${label} r${ri + 1} c${ci + 1}`
          const elements = Array.from(cell.querySelectorAll("*")).filter((el) =>
            isContent(el, cell)
          )
          for (const el of elements) {
            const box = painted(el, cell)
            if (!box) continue
            const past = Math.max(
              box.right - cellBox.right,
              cellBox.left - box.left
            )
            if (past > TOLERANCE)
              issues.push(
                `${where}: ${name(el)} paints ${past.toFixed(1)}px past its cell`
              )
          }
          // 2. No child wider than its own box allows: a chip that does not
          // shrink into the width its list item was given paints over the next item.
          for (const el of elements) {
            const parent = el.parentElement
            if (!parent || parent === cell) continue
            const folds = parent.getAttribute("data-slot") === "overflow-list"
            if (!folds && getComputedStyle(parent).overflowX !== "visible")
              continue
            const box = painted(el, cell)
            const outer = boxOf(parent)
            if (!box || outer.right <= outer.left) continue
            const past = Math.max(
              box.right - outer.right,
              outer.left - box.left
            )
            if (past > TOLERANCE)
              issues.push(
                `${where}: ${name(el)} paints ${past.toFixed(1)}px past its parent ${name(parent)}`
              )
          }
          for (const parent of [cell, ...elements]) {
            const kids = Array.from(parent.children)
              .filter((el) => isContent(el, cell))
              .map((el) => ({ el, box: painted(el, cell) }))
              .filter((k): k is { el: Element; box: Box } => k.box !== null)
            for (let a = 0; a < kids.length; a++)
              for (let b = a + 1; b < kids.length; b++) {
                const x =
                  Math.min(kids[a].box.right, kids[b].box.right) -
                  Math.max(kids[a].box.left, kids[b].box.left)
                const y =
                  Math.min(kids[a].box.bottom, kids[b].box.bottom) -
                  Math.max(kids[a].box.top, kids[b].box.top)
                // Stacked lines may share a few px (clip boxes widened for
                // descenders); a real collision covers most of a line.
                const line = Math.min(
                  kids[a].box.bottom - kids[a].box.top,
                  kids[b].box.bottom - kids[b].box.top
                )
                if (x > TOLERANCE && y > line / 2)
                  issues.push(
                    `${where}: ${name(kids[a].el)} overlaps ${name(kids[b].el)} by ${x.toFixed(1)}px`
                  )
              }
          }
        })
      })
    })
    return Array.from(new Set(issues))
  })
}

/**
 * Weighted columns (docs/KIT_MAP.md, "Tables"): in a table whose flexible
 * columns set `grow`, each head cell carries `data-grow`, and every one of
 * them is as wide as its weight says: width / grow is the same for all.
 */
export async function auditColumnShares(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const issues: string[] = []
    for (const table of Array.from(document.querySelectorAll("table"))) {
      if (!table.checkVisibility()) continue
      const heads = Array.from(
        table.querySelectorAll<HTMLElement>("thead th[data-grow]")
      ).filter((th) => th.getBoundingClientRect().width > 0)
      if (heads.length < 2) continue
      // A table wider than its container is in the scroll fallback: shares
      // are of the container, so they no longer add up to the table.
      const host = table.closest("[data-table-budget]") ?? table.parentElement
      if (host && table.scrollWidth > host.clientWidth + 1) continue
      const unit = heads.map(
        (th) => th.getBoundingClientRect().width / Number(th.dataset.grow)
      )
      const spread = Math.max(...unit) - Math.min(...unit)
      if (spread > 1.5)
        issues.push(
          `${table.getAttribute("aria-label") ?? "table"}: weighted columns are off their shares: ${heads
            .map(
              (th) =>
                `${th.dataset.colId}=${th.getBoundingClientRect().width.toFixed(0)}px/grow ${th.dataset.grow}`
            )
            .join(", ")}`
        )
    }
    return issues
  })
}

/**
 * Fold controls (docs/KIT_MAP.md, "Chips and badges"): the "+N more" of a
 * list looks like what it folds. Over labels it is a bordered pill (it paints
 * like the tag beside it, with bg-pill and border-border); over links and
 * buttons it is an outlined button.
 */
export async function auditFoldControls(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const issues: string[] = []
    const lists = document.querySelectorAll('[data-slot="overflow-list"]')
    for (const list of Array.from(lists)) {
      if (!list.checkVisibility()) continue
      // The one that shows: until React has measured, both shapes stand ready
      // in the list, hidden.
      const more = Array.from(
        list.querySelectorAll<HTMLElement>("[data-overflow-more]")
      ).find((el) => el.checkVisibility())
      if (!more) continue
      // The measuring copy: every item, then both shapes of the control.
      const probe = list.parentElement?.querySelector("[data-fold-probe]")
      const items = Array.from(probe?.children ?? []).slice(0, -2)
      const clickable = items.some((li) =>
        li.querySelector("a[href], button, [role='button']")
      )
      const expected = clickable ? "button" : "label"
      const where = `${list.getAttribute("aria-label")} "${more.textContent}"`
      if (more.dataset.overflowMore !== expected)
        issues.push(
          `${where}: fold control is a ${more.dataset.overflowMore}, its items need a ${expected}`
        )
      const style = getComputedStyle(more)
      const bordered = parseFloat(style.borderTopWidth) > 0
      if (expected === "label") {
        const tag = list.querySelector<HTMLElement>('[data-slot="tag"]')
        if (!bordered)
          issues.push(`${where}: a label fold control has no border`)
        if (tag) {
          const ref = getComputedStyle(tag)
          if (
            ref.backgroundColor !== style.backgroundColor ||
            ref.borderTopColor !== style.borderTopColor ||
            ref.height !== style.height
          )
            issues.push(
              `${where}: a label fold control does not match the tag beside it`
            )
        }
      } else if (!bordered)
        issues.push(`${where}: a button fold control has no border`)
    }
    return Array.from(new Set(issues))
  })
}

/**
 * Cell tokens & contextual pill/tag padding (docs/KIT_MAP.md, "Tables" and
 * "Chips and badges"):
 * - Inside a table cell (compact): read-only tokens (badge, tag) are 21px high
 *   with 12px text and compact horizontal padding (--pill-px 8px with 6px
 *   optical leading/trailing icon trim, or 0px for dashed tags);
 *   actions are 24px (entity chip & fold button 6px horizontal padding) or
 *   28px (row menu), with 12px text at weight 500.
 * - Inside regular containers (all 14 containers in docs/DESIGN_GUIDELINES.md §4:
 *   PageHeader, Section header, CardHeader, DialogHeader, AlertDialogHeader,
 *   SheetHeader, DrawerHeader, Facts, Stat/StatGrid/KpiStrip, DefinitionList/
 *   Definition, FormBar, BulkBar, AlertDialogBody): badge, StatusBadge, Tag,
 *   and Delta look="badge" step up to 24px height and regular horizontal padding
 *   (--pill-px 10px / 8px icon-trimmed); EntityChip keeps 24px height and 6px
 *   horizontal padding.
 */
export async function auditCellTokens(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const issues: string[] = []
    const expect = (
      el: Element,
      kind: string,
      where: string,
      want: {
        height?: number
        width?: number
        font?: string
        weight?: string
        padLeft?: number
        padRight?: number
      }
    ) => {
      const box = el.getBoundingClientRect()
      if (box.width === 0 || el.closest("[aria-hidden='true']")) return
      const style = getComputedStyle(el)
      const got: string[] = []
      if (want.height !== undefined && Math.abs(box.height - want.height) > 0.5)
        got.push(`height ${box.height}px, not ${want.height}px`)
      if (want.width !== undefined && Math.abs(box.width - want.width) > 0.5)
        got.push(`width ${box.width}px, not ${want.width}px`)
      if (want.font && style.fontSize !== want.font)
        got.push(`text ${style.fontSize}, not ${want.font}`)
      if (want.weight && style.fontWeight !== want.weight)
        got.push(`weight ${style.fontWeight}, not ${want.weight}`)
      if (want.padLeft !== undefined) {
        const pl = parseFloat(style.paddingLeft)
        if (Math.abs(pl - want.padLeft) > 0.5)
          got.push(`paddingLeft ${pl}px, not ${want.padLeft}px`)
      }
      if (want.padRight !== undefined) {
        const pr = parseFloat(style.paddingRight)
        if (Math.abs(pr - want.padRight) > 0.5)
          got.push(`paddingRight ${pr}px, not ${want.padRight}px`)
      }
      if (got.length) issues.push(`${kind} ${where}: ${got.join("; ")}`)
    }

    const badgePadding = (el: Element, regular: boolean) => {
      const base = regular ? 10 : 8
      const trim = base - 2
      const trimmedLeft =
        el.classList.contains("pl-[calc(var(--pill-px)-0.125rem)]") ||
        el.classList.contains("ps-[calc(var(--pill-px)-0.125rem)]") ||
        el.matches(":has(>svg:first-child:not(:last-child))") ||
        el.querySelector('[data-icon="inline-start"]') !== null
      const trimmedRight =
        el.classList.contains("pr-[calc(var(--pill-px)-0.125rem)]") ||
        el.classList.contains("pe-[calc(var(--pill-px)-0.125rem)]") ||
        el.matches(":has(>svg:last-child:not(:first-child))") ||
        el.querySelector('[data-icon="inline-end"]') !== null
      return {
        padLeft: trimmedLeft ? trim : base,
        padRight: trimmedRight ? trim : base,
      }
    }

    const tagPadding = (el: Element, regular: boolean) => {
      if (el.classList.contains("px-0")) return { padLeft: 0, padRight: 0 }
      return badgePadding(el, regular)
    }

    const mediumWeight = (el: Element) => {
      const dark =
        document.documentElement.classList.contains("dark") ||
        Boolean(
          el.closest('[data-sidebar-surface], [data-slot="sidebar-inner"]')
        )
      return dark && !el.closest(".light") ? "540" : "500"
    }

    const coarse = matchMedia("(pointer: coarse)").matches
    for (const cell of Array.from(document.querySelectorAll("tbody td"))) {
      if (!cell.checkVisibility()) continue
      const all = (selector: string) =>
        Array.from(cell.querySelectorAll(selector))
      for (const el of all('[data-slot="badge"]')) {
        const regular = el.getAttribute("data-badge-size") === "regular"
        expect(el, "badge", "in a cell", {
          height: regular ? 24 : 21,
          font: regular ? "13px" : "12px",
          weight: mediumWeight(el),
          ...badgePadding(el, regular),
        })
      }
      for (const el of all('[data-slot="tag"], [data-overflow-more="label"]')) {
        const regular = el.getAttribute("data-badge-size") === "regular"
        expect(el, "tag", "in a cell", {
          height: regular ? 24 : 21,
          font: regular ? "13px" : "12px",
          weight: mediumWeight(el),
          ...tagPadding(el, regular),
        })
      }
      for (const el of all('[data-slot="delta"]')) {
        if (!el.classList.contains("rounded-full")) continue
        const regular = el.getAttribute("data-badge-size") === "regular"
        expect(el, "delta badge", "in a cell", {
          height: regular ? 24 : 21,
          font: regular ? "13px" : "12px",
          weight: mediumWeight(el),
          ...badgePadding(el, regular),
        })
      }
      for (const el of all('[data-slot="entity-chip"]'))
        expect(el, "entity chip", "in a cell", {
          height: 24,
          font: "12px",
          weight: mediumWeight(el),
          padLeft: 6,
          padRight: 6,
        })
      for (const el of all('[data-overflow-more="button"]'))
        expect(el, "fold button", "in a cell", {
          height: 24,
          font: "12px",
          weight: mediumWeight(el),
          padLeft: 6,
          padRight: 6,
        })
      if (!coarse)
        for (const el of all('[data-slot="row-menu"]'))
          expect(el, "row menu", "in a cell", { height: 28, width: 28 })
    }

    const regularHosts = Array.from(
      document.querySelectorAll(
        [
          'header[data-badge-size="regular"]',
          '[data-slot="page-header"]',
          '[data-slot="section-header"]',
          '[data-slot="card-header"]',
          '[data-slot="dialog-header"]',
          '[data-slot="alert-dialog-header"]',
          '[data-slot="sheet-header"]',
          '[data-slot="drawer-header"]',
          '[data-slot="facts"]',
          '[data-slot="stat"]',
          '[data-slot="stat-grid"]',
          '[data-slot="kpi-strip"]',
          '[data-slot="kpi-strip-item"]',
          '[data-slot="definition-list"]',
          '[data-slot="definition"]',
          '[data-slot="form-bar"]',
          '[data-slot="bulk-bar"]',
          '[data-slot="alert-dialog-body"]',
        ].join(", ")
      )
    )
    for (const host of regularHosts) {
      if (
        !host.checkVisibility() ||
        host.closest("[data-audit-skip]") ||
        host.getAttribute("data-badge-size") === "compact"
      )
        continue
      const inRegularContext = (el: Element) => {
        if (el.closest("[data-audit-skip]")) return false
        const scope = el.closest('[data-badge-size], [data-slot="table"]')
        if (
          scope &&
          (scope.getAttribute("data-badge-size") === "compact" ||
            scope.getAttribute("data-slot") === "table")
        )
          return false
        return true
      }
      for (const el of Array.from(
        host.querySelectorAll('[data-slot="badge"]')
      )) {
        if (!inRegularContext(el)) continue
        expect(el, "badge", "in a regular container", {
          height: 24,
          font: "13px",
          weight: mediumWeight(el),
          ...badgePadding(el, true),
        })
      }
      for (const el of Array.from(
        host.querySelectorAll('[data-slot="tag"], [data-overflow-more="label"]')
      )) {
        if (!inRegularContext(el)) continue
        expect(el, "tag", "in a regular container", {
          height: 24,
          font: "13px",
          weight: mediumWeight(el),
          ...tagPadding(el, true),
        })
      }
      for (const el of Array.from(
        host.querySelectorAll('[data-slot="delta"]')
      )) {
        if (!inRegularContext(el) || !el.classList.contains("rounded-full"))
          continue
        expect(el, "delta badge", "in a regular container", {
          height: 24,
          font: "13px",
          weight: mediumWeight(el),
          ...badgePadding(el, true),
        })
      }
      for (const el of Array.from(
        host.querySelectorAll('[data-slot="entity-chip"]')
      )) {
        if (!inRegularContext(el)) continue
        expect(el, "entity chip", "in a regular container", {
          height: 24,
          font: "12px",
          weight: mediumWeight(el),
          padLeft: 6,
          padRight: 6,
        })
      }
    }

    return Array.from(new Set(issues))
  })
}

/**
 * Tooltips (docs/KIT_MAP.md, "Chips and badges"): a native tooltip never
 * repeats text that is already readable in full. It may carry text that is
 * cut off, or say something the element does not (a full timestamp, "Back to
 * Items").
 */
export async function auditRepeatedTitles(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const issues: string[] = []
    const norm = (text: string | null) =>
      (text ?? "").replace(/\s+/g, " ").trim()
    for (const el of Array.from(
      document.querySelectorAll<HTMLElement>("[title]")
    )) {
      if (!el.checkVisibility() || el.closest("[aria-hidden='true']")) continue
      const title = norm(el.getAttribute("title"))
      const text = norm(el.textContent)
      if (!title || !text || !text.includes(title)) continue
      const cut = [
        el,
        ...Array.from(el.querySelectorAll<HTMLElement>("*")),
      ].some(
        (node) =>
          node.scrollWidth > node.clientWidth + 1 &&
          getComputedStyle(node).overflowX !== "visible"
      )
      if (!cut)
        issues.push(
          `${el.tagName.toLowerCase()}[${el.getAttribute("data-slot") ?? el.className.split(" ")[0] ?? ""}] repeats its text in a tooltip: "${title.slice(0, 32)}"`
        )
    }
    return Array.from(new Set(issues))
  })
}

/**
 * Cursor in a table row (docs/KIT_MAP.md, "Tables"): the hand is only over
 * what you press in the row. The row, its click target and the labels, badges
 * and text in it show the arrow.
 */
export async function auditRowCursors(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const issues: string[] = []
    const check = (el: Element, kind: string, want: "default" | "pointer") => {
      if (el.closest("[aria-hidden='true']")) return
      if (el.getBoundingClientRect().width === 0) return
      const got = getComputedStyle(el).cursor
      if (got !== want)
        issues.push(`${kind} in a row shows the ${got} cursor, not ${want}`)
    }
    for (const row of Array.from(
      document.querySelectorAll('[data-slot="table"] tbody tr')
    )) {
      if (!row.checkVisibility()) continue
      // A row that opens shows the hand all over; a plain row the arrow.
      const opens = row.classList.contains("row-host")
      const rowCursor = opens ? "pointer" : "default"
      check(row, opens ? "opening row" : "plain row", rowCursor)
      const all = (selector: string) =>
        Array.from(row.querySelectorAll(selector))
      for (const el of all("[data-row-link]"))
        check(el, "row target", "pointer")
      for (const el of all(
        '[data-slot="tag"], [data-slot="badge"]:not(a):not(button), [data-overflow-more="label"]'
      ))
        check(el, "label or badge", "default")
      for (const el of all(
        '[data-slot="row-menu"], [data-slot="row-action"], a[data-slot="entity-chip"], [data-overflow-more="button"], [data-slot="button"]'
      ))
        if (
          !(el as HTMLButtonElement).disabled &&
          el.getAttribute("aria-disabled") !== "true"
        )
          check(el, "button or chip", "pointer")
    }
    return Array.from(new Set(issues))
  })
}
