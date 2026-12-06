import { cn } from "@/lib/utils"

/**
 * Container-aware column visibility priority for responsive non-scrollable
 * tables (`@container/table`, so tables inside `MainAside`, `Tabs`, or `Card`
 * adapt to their own container width rather than the viewport):
 * - `1`: always shown (primary name/title, status, row actions)
 * - `2`: shown from `600px` table container width
 * - `3`: shown from `840px` table container width
 * - `4`: shown from `1080px` table container width
 */
export type ColumnPriority = 1 | 2 | 3 | 4

/**
 * Cell text wrapping behavior in normal mode.
 * When Select Mode is active (`data-select-mode="true"`), `"clamp-2"` and
 * `"wrap"` automatically tighten to single-line truncation so revealing the
 * checkbox column shrinks text cleanly without increasing row height.
 */
export type ColumnWrap = "clamp-2" | "truncate" | "wrap"

export const PRIORITY_MIN_WIDTH: Record<ColumnPriority, number> = {
  1: 0,
  2: 600,
  3: 840,
  4: 1080,
}

/** Default minimum readable width for the primary flexible column (px). */
export const DEFAULT_PRIMARY_MIN_WIDTH = 140
/** Default minimum readable width for secondary flexible columns (px). */
export const DEFAULT_FLEX_MIN_WIDTH = 80
/** Default width reserved for a row-menu actions column when no `w-*` is set. */
export const DEFAULT_MENU_WIDTH = 44
/** Width of the Select Mode checkbox column (`w-10`). */
export const SELECT_COLUMN_WIDTH = 40

const PRIORITY_CLASS: Record<ColumnPriority, string> = {
  1: "",
  2: "hidden @[600px]/table:table-cell",
  3: "hidden @[840px]/table:table-cell",
  4: "hidden @[1080px]/table:table-cell",
}

export function columnPriorityClass(priority?: ColumnPriority): string {
  return priority ? PRIORITY_CLASS[priority] : ""
}

export function columnWrapClass(wrap?: ColumnWrap): string {
  if (wrap === "clamp-2") return "whitespace-normal break-words"
  if (wrap === "wrap") return "whitespace-normal break-words"
  if (wrap === "truncate") return "truncate"
  return ""
}

export function columnWrapContentClass(wrap?: ColumnWrap): string {
  if (wrap === "clamp-2") return "whitespace-normal break-words"
  if (wrap === "wrap") return "whitespace-normal break-words"
  if (wrap === "truncate") return "block truncate"
  return ""
}

/**
 * Parses a fixed Tailwind width utility (e.g. `w-24` -> 96, `w-[140px]` -> 140,
 * `w-[10rem]` -> 160) from `width` / `className`. Returns `null` for flexible
 * columns that do not declare a fixed width.
 */
export function parseWidthClassPx(
  ...classes: (string | undefined)[]
): number | null {
  const combined = classes.filter(Boolean).join(" ")
  if (!combined) return null

  // Match rightmost non-variant width utility so later overrides win.
  let found: number | null = null
  for (const token of combined.split(/\s+/)) {
    if (token.includes(":")) continue
    const scale = /^w-(\d+(?:\.\d+)?)$/.exec(token)
    if (scale) {
      found = Number(scale[1]) * 4
      continue
    }
    const arbPx = /^w-\[(\d+(?:\.\d+)?)px\]$/.exec(token)
    if (arbPx) {
      found = Number(arbPx[1])
      continue
    }
    const arbRem = /^w-\[(\d+(?:\.\d+)?)rem\]$/.exec(token)
    if (arbRem) {
      found = Number(arbRem[1]) * 16
    }
  }
  return found
}

function parseMinWidthClassPx(...classes: (string | undefined)[]): number | null {
  const combined = classes.filter(Boolean).join(" ")
  if (!combined) return null

  let found: number | null = null
  for (const token of combined.split(/\s+/)) {
    if (token.includes(":")) continue
    const scale = /^min-w-(\d+(?:\.\d+)?)$/.exec(token)
    if (scale) {
      found = Number(scale[1]) * 4
      continue
    }
    const arbPx = /^min-w-\[(\d+(?:\.\d+)?)px\]$/.exec(token)
    if (arbPx) {
      found = Number(arbPx[1])
      continue
    }
    const arbRem = /^min-w-\[(\d+(?:\.\d+)?)rem\]$/.exec(token)
    if (arbRem) {
      found = Number(arbRem[1]) * 16
    }
  }
  return found
}

export type ColumnBudgetItem = {
  id: string
  priority?: ColumnPriority
  width?: string
  minWidth?: number
  className?: string
  hideable?: boolean
  cellKind?: "menu" | "text"
}

export type TableColumnBudgetResult = {
  /** True once a non-zero container width has been measured on the client. */
  measured: boolean
  containerWidth: number | null
  /** Column IDs hidden by priority thresholds or width-budget shedding. */
  hiddenIds: ReadonlySet<string>
  /**
   * True when even priority-1 columns exceed `containerWidth` (infeasible
   * budget). The table applies `minTableWidth` so priority-1 columns never
   * crush below their floors and instead use the accessible horizontal scroller.
   */
  overflowFallback: boolean
  /** Minimum table width (px) to enforce when `overflowFallback` is true. */
  minTableWidth: number | null
}

function requiredTableWidth(
  active: readonly {
    fixedPx: number | null
    floorPx: number
  }[],
  extraFixedPx: number
): number {
  let fixedSum = extraFixedPx
  let flexCount = 0
  let maxFlexFloor = 0

  for (const col of active) {
    if (col.fixedPx !== null) {
      fixedSum += Math.max(col.fixedPx, col.floorPx)
    } else {
      flexCount += 1
      if (col.floorPx > maxFlexFloor) maxFlexFloor = col.floorPx
    }
  }

  // Under `table-layout: fixed`, all flexible columns divide remaining space
  // equally, so every flexible column stays >= its floor iff remaining >=
  // flexCount * maxFlexFloor.
  return fixedSum + flexCount * maxFlexFloor
}

/**
 * Pure width-budget solver shared across `ListTable`, `DataTable`, and
 * `VirtualTable`:
 * 1. Filters columns by `@container/table` priority thresholds (`600 / 840 / 1080px`).
 * 2. Accounts for `extraFixedPx` (e.g. Select Mode's 40px checkbox column) and
 *    every column's fixed width / `minWidth` floor (140px default primary floor).
 * 3. Sheds lowest-priority (highest priority number, rightmost first) droppable
 *    columns (`priority >= 2`) whenever remaining columns would crush below
 *    their floors.
 * 4. If even priority-1 columns exceed `containerWidth`, enables the documented
 *    horizontal-scroll fallback (`overflowFallback: true`, `minTableWidth`).
 */
export function resolveTableColumnBudget(
  columns: readonly ColumnBudgetItem[],
  containerWidth: number | null,
  extraFixedPx = 0
): TableColumnBudgetResult {
  if (containerWidth === null || containerWidth <= 0) {
    return {
      measured: false,
      containerWidth: null,
      hiddenIds: new Set<string>(),
      overflowFallback: false,
      minTableWidth: null,
    }
  }

  let primaryAssigned = false
  const entries = columns.map((col, order) => {
    const fixedPx = parseWidthClassPx(col.width, col.className)
    const minClassPx = parseMinWidthClassPx(col.width, col.className)
    const isMenu = col.cellKind === "menu"
    const isFlex = fixedPx === null && !isMenu
    const isPrimary = isFlex && !primaryAssigned
    if (isPrimary) primaryAssigned = true

    const floorPx =
      col.minWidth !== undefined
        ? Math.max(col.minWidth, fixedPx ?? 0)
        : fixedPx !== null
          ? fixedPx
          : isMenu
            ? DEFAULT_MENU_WIDTH
            : Math.max(
                isPrimary ? DEFAULT_PRIMARY_MIN_WIDTH : DEFAULT_FLEX_MIN_WIDTH,
                minClassPx ?? 0
              )

    return {
      id: col.id,
      order,
      priority: col.priority ?? 1,
      hideable: col.hideable !== false,
      fixedPx: fixedPx !== null ? fixedPx : isMenu ? DEFAULT_MENU_WIDTH : null,
      floorPx,
    }
  })

  const hiddenIds = new Set<string>()
  const active = entries.filter((entry) => {
    if (containerWidth < PRIORITY_MIN_WIDTH[entry.priority]) {
      hiddenIds.add(entry.id)
      return false
    }
    return true
  })

  // Shed droppable (priority >= 2) columns until every remaining column meets
  // its minimum readable width floor.
  while (
    active.length > 1 &&
    requiredTableWidth(active, extraFixedPx) > containerWidth
  ) {
    let dropIndex = -1
    for (let i = 0; i < active.length; i++) {
      const candidate = active[i]
      if (candidate.priority < 2 || !candidate.hideable) continue
      if (
        dropIndex === -1 ||
        candidate.priority > active[dropIndex].priority ||
        (candidate.priority === active[dropIndex].priority &&
          candidate.order > active[dropIndex].order)
      ) {
        dropIndex = i
      }
    }
    if (dropIndex === -1) break
    const [dropped] = active.splice(dropIndex, 1)
    hiddenIds.add(dropped.id)
  }

  const finalRequired = requiredTableWidth(active, extraFixedPx)
  const overflowFallback = finalRequired > containerWidth

  return {
    measured: true,
    containerWidth,
    hiddenIds,
    overflowFallback,
    minTableWidth: overflowFallback ? Math.ceil(finalRequired) : null,
  }
}

/**
 * Composes responsive priority and width utility classes for a `<th>` header
 * (omits cell wrapping so single-line `h-9` headers stay `whitespace-nowrap`).
 */
export function tableHeadClass({
  priority,
  width,
  className,
  omitPriority,
}: {
  priority?: ColumnPriority
  width?: string
  className?: string
  /** Set true once JS column budgeting owns visibility (avoids subpixel CSS disagreement). */
  omitPriority?: boolean
}): string {
  return cn(omitPriority ? "" : columnPriorityClass(priority), width, className)
}

/**
 * Composes responsive priority, wrapping, and width utility classes for a
 * `<td>` body cell in `ListColumn` or `DataTable` column `meta`.
 */
export function tableColumnClass({
  priority,
  wrap,
  width,
  className,
  omitPriority,
}: {
  priority?: ColumnPriority
  wrap?: ColumnWrap
  width?: string
  className?: string
  /** Set true once JS column budgeting owns visibility (avoids subpixel CSS disagreement). */
  omitPriority?: boolean
}): string {
  return cn(
    omitPriority ? "" : columnPriorityClass(priority),
    columnWrapClass(wrap),
    width,
    className
  )
}
