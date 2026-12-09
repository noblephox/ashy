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
/** Default width reserved for a row-menu actions column (`w-11` = 2.75rem). */
export const DEFAULT_MENU_REM = 2.75
export const DEFAULT_MENU_WIDTH = 44
/** Width of the Select Mode checkbox column (`w-10` = 2.5rem). */
export const SELECT_COLUMN_REM = 2.5
export const SELECT_COLUMN_WIDTH = 40

/** Standard Tailwind v4 viewport breakpoints in CSS px (media-query rem = 16px). */
const VIEWPORT_BREAKPOINT_PX: Record<string, number> = {
  sm: 640,
  md: 768,
  lg: 1024,
  xl: 1280,
  "2xl": 1536,
}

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
 * Parses a fixed Tailwind width utility (e.g. `w-24` -> `6rem` = 96px at 16px
 * root or 120px at 20px root, `w-[140px]` -> 140, `w-[10rem]` -> 10 * rootFontPx)
 * from `width` / `className`. Returns `null` for flexible columns.
 */
export function parseWidthClassPx(
  ...args: (string | number | undefined)[]
): number | null {
  let rootFontPx = 16
  const classes: string[] = []
  for (const arg of args) {
    if (typeof arg === "number") {
      if (Number.isFinite(arg) && arg > 0) rootFontPx = arg
    } else if (typeof arg === "string" && arg) {
      classes.push(arg)
    }
  }
  const combined = classes.join(" ")
  if (!combined) return null

  const spacingUnit = rootFontPx / 4 // Tailwind v4 `--spacing` = 0.25rem
  let found: number | null = null
  for (const token of combined.split(/\s+/)) {
    if (token.includes(":")) continue
    const scale = /^w-(\d+(?:\.\d+)?)$/.exec(token)
    if (scale) {
      found = Number(scale[1]) * spacingUnit
      continue
    }
    const arbPx = /^w-\[(\d+(?:\.\d+)?)px\]$/.exec(token)
    if (arbPx) {
      found = Number(arbPx[1])
      continue
    }
    const arbRem = /^w-\[(\d+(?:\.\d+)?)rem\]$/.exec(token)
    if (arbRem) {
      found = Number(arbRem[1]) * rootFontPx
    }
  }
  return found
}

function parseMinWidthClassPx(
  rootFontPx: number,
  ...classes: (string | undefined)[]
): number | null {
  const combined = classes.filter(Boolean).join(" ")
  if (!combined) return null

  const spacingUnit = rootFontPx / 4
  let found: number | null = null
  for (const token of combined.split(/\s+/)) {
    if (token.includes(":")) continue
    const scale = /^min-w-(\d+(?:\.\d+)?)$/.exec(token)
    if (scale) {
      found = Number(scale[1]) * spacingUnit
      continue
    }
    const arbPx = /^min-w-\[(\d+(?:\.\d+)?)px\]$/.exec(token)
    if (arbPx) {
      found = Number(arbPx[1])
      continue
    }
    const arbRem = /^min-w-\[(\d+(?:\.\d+)?)rem\]$/.exec(token)
    if (arbRem) {
      found = Number(arbRem[1]) * rootFontPx
    }
  }
  return found
}

/**
 * Inspects caller-supplied responsive hiding classes such as
 * `"hidden md:table-cell"`, `"hidden lg:table-cell"`, or
 * `"hidden @[600px]/table:table-cell"` so the budget solver and `colSpan`
 * stay in sync with CSS visibility.
 */
export function parseLegacyResponsiveVisibility(className?: string): {
  viewportMinPx: number | null
  containerMinPx: number | null
  alwaysHidden: boolean
} {
  if (!className) {
    return { viewportMinPx: null, containerMinPx: null, alwaysHidden: false }
  }
  const tokens = className.trim().split(/\s+/)
  if (!tokens.includes("hidden")) {
    return { viewportMinPx: null, containerMinPx: null, alwaysHidden: false }
  }

  let viewportMinPx: number | null = null
  let containerMinPx: number | null = null

  for (const token of tokens) {
    const vpMatch = /^(sm|md|lg|xl|2xl):(table-cell|block|inline-block|flex)$/.exec(
      token
    )
    if (vpMatch) {
      const px = VIEWPORT_BREAKPOINT_PX[vpMatch[1]]
      viewportMinPx =
        viewportMinPx === null ? px : Math.min(viewportMinPx, px)
      continue
    }
    const arbVp = /^min-\[(\d+(?:\.\d+)?)px\]:(table-cell|block|flex)$/.exec(
      token
    )
    if (arbVp) {
      const px = Number(arbVp[1])
      viewportMinPx =
        viewportMinPx === null ? px : Math.min(viewportMinPx, px)
      continue
    }
    const cqMatch = /^@\[(\d+(?:\.\d+)?)px\](?:\/[a-z0-9_-]+)?:(table-cell|block|flex)$/.exec(
      token
    )
    if (cqMatch) {
      const px = Number(cqMatch[1])
      containerMinPx =
        containerMinPx === null ? px : Math.min(containerMinPx, px)
    }
  }

  return {
    viewportMinPx,
    containerMinPx,
    alwaysHidden: viewportMinPx === null && containerMinPx === null,
  }
}

/** Strips legacy responsive `hidden` / `*:table-cell` tokens once JS budget owns visibility. */
export function stripLegacyVisibilityClasses(className?: string): string {
  if (!className) return ""
  return className
    .trim()
    .split(/\s+/)
    .filter(
      (token) =>
        token !== "hidden" &&
        !/^(sm|md|lg|xl|2xl):table-cell$/.test(token) &&
        !/^min-\[\d+(?:\.\d+)?px\]:table-cell$/.test(token) &&
        !/^@\[\d+(?:\.\d+)?px\](?:\/[a-z0-9_-]+)?:table-cell$/.test(token)
    )
    .join(" ")
}

export type ColumnBudgetItem = {
  id: string
  priority?: ColumnPriority
  width?: string
  minWidth?: number
  className?: string
  hideable?: boolean
  cellKind?: "menu" | "text"
  /** A flexible column's share of the leftover width (default 1). */
  grow?: number
}

/** A column's `grow`, or 1 when unset or not a positive number. */
export function columnGrow(col: { grow?: number }): number {
  return col.grow !== undefined && Number.isFinite(col.grow) && col.grow > 0
    ? col.grow
    : 1
}

export type ColumnBudgetOptions = {
  /** Extra fixed width in px (deprecated alias; prefer `selectColumn`). */
  extraFixedPx?: number
  /** Reserve the `w-10` (2.5rem) Select Mode checkbox column scaled by `rootFontPx`. */
  selectColumn?: boolean
  /** Current document root font size in px (default 16). */
  rootFontPx?: number
  /** Current viewport width in px for legacy `hidden md:table-cell` classes. */
  viewportWidth?: number | null
}

export type TableColumnBudgetResult = {
  /** True once a non-zero container width has been measured on the client. */
  measured: boolean
  containerWidth: number | null
  /** Current root font size in px used for width math. */
  rootFontPx: number
  /** Column IDs hidden by priority thresholds, legacy CSS breakpoints, or width shedding. */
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
    grow?: number
  }[],
  extraFixedPx: number
): number {
  let fixedSum = extraFixedPx
  let growSum = 0
  let maxFloorPerShare = 0

  for (const col of active) {
    if (col.fixedPx !== null) {
      fixedSum += Math.max(col.fixedPx, col.floorPx)
    } else {
      const grow = col.grow ?? 1
      growSum += grow
      if (col.floorPx / grow > maxFloorPerShare)
        maxFloorPerShare = col.floorPx / grow
    }
  }

  // Flexible columns divide the remaining space by `grow` (equally when none
  // is set), so each stays >= its floor iff one share >= the largest
  // floor-per-share: remaining >= growSum * max(floor / grow).
  return fixedSum + growSum * maxFloorPerShare
}

/**
 * The width of each flexible column when at least one of them sets `grow`:
 * its share of what the fixed columns leave, as a CSS length. Empty when no
 * visible flexible column is weighted (the browser's equal split is right).
 *
 * `100cqw` is the `@container/table` surface, so the share is a plain length:
 * it holds on the server's first paint and needs no measuring. (A percentage
 * would not do: `calc()` with a percentage is `auto` on a table cell.)
 */
export function columnFlexShares(
  columns: readonly ColumnBudgetItem[],
  options?: {
    extraFixedPx?: number
    selectColumn?: boolean
    rootFontPx?: number
    hiddenIds?: ReadonlySet<string>
  }
): ReadonlyMap<string, { grow: number; width: string }> {
  const rootFontPx =
    options?.rootFontPx &&
    Number.isFinite(options.rootFontPx) &&
    options.rootFontPx > 0
      ? options.rootFontPx
      : 16
  let fixedSum =
    (options?.extraFixedPx ?? 0) +
    (options?.selectColumn ? SELECT_COLUMN_REM * rootFontPx : 0)
  const flex: { id: string; grow: number }[] = []
  for (const col of columns) {
    if (options?.hiddenIds?.has(col.id)) continue
    const classPx = parseWidthClassPx(col.width, col.className, rootFontPx)
    const fixedPx =
      classPx !== null
        ? classPx
        : col.cellKind === "menu"
          ? DEFAULT_MENU_REM * rootFontPx
          : null
    if (fixedPx !== null) fixedSum += Math.max(fixedPx, col.minWidth ?? 0)
    else flex.push({ id: col.id, grow: columnGrow(col) })
  }
  const shares = new Map<string, { grow: number; width: string }>()
  if (flex.length < 2 || flex.every((col) => col.grow === flex[0].grow))
    return shares
  const growSum = flex.reduce((sum, col) => sum + col.grow, 0)
  const fixed = Math.round(fixedSum * 1000) / 1000
  for (const col of flex)
    shares.set(col.id, {
      grow: col.grow,
      width: `calc((100cqw - ${fixed}px) * ${col.grow} / ${growSum})`,
    })
  return shares
}

/**
 * Pure width-budget solver shared across `ListTable`, `DataTable`, and
 * `VirtualTable`:
 * 1. Filters columns by `@container/table` priority thresholds (`600 / 840 / 1080px`)
 *    and legacy responsive CSS classes (`hidden sm/md/lg/xl:table-cell`).
 * 2. Retains at least one usable data column if all columns were hidden by
 *    responsive thresholds (so rows and `RowLink` never vanish).
 * 3. Scales Tailwind `w-*` / `rem` widths, menu width (`2.75rem`), and the
 *    Select Mode checkbox (`2.5rem`) against the live `rootFontPx`.
 * 4. Sheds lowest-priority (highest priority number, rightmost first) droppable
 *    columns (`priority >= 2` or legacy responsive) whenever remaining columns
 *    would crush below their floors.
 * 5. If remaining essential columns still exceed `containerWidth`, enables the
 *    documented horizontal-scroll fallback (`overflowFallback: true`, `minTableWidth`).
 */
export function resolveTableColumnBudget(
  columns: readonly ColumnBudgetItem[],
  containerWidth: number | null,
  extraOrOptions: number | ColumnBudgetOptions = 0
): TableColumnBudgetResult {
  const opts: ColumnBudgetOptions =
    typeof extraOrOptions === "number"
      ? { extraFixedPx: extraOrOptions }
      : extraOrOptions
  const rootFontPx =
    opts.rootFontPx && Number.isFinite(opts.rootFontPx) && opts.rootFontPx > 0
      ? opts.rootFontPx
      : 16
  const selectPx = opts.selectColumn ? SELECT_COLUMN_REM * rootFontPx : 0
  const extraFixedPx = (opts.extraFixedPx ?? 0) + selectPx
  const viewportWidth = opts.viewportWidth ?? null

  if (containerWidth === null || containerWidth <= 0) {
    return {
      measured: false,
      containerWidth: null,
      rootFontPx,
      hiddenIds: new Set<string>(),
      overflowFallback: false,
      minTableWidth: null,
    }
  }

  const menuDefaultPx = DEFAULT_MENU_REM * rootFontPx
  let primaryAssigned = false

  const entries = columns.map((col, order) => {
    const fixedPx = parseWidthClassPx(col.width, col.className, rootFontPx)
    const minClassPx = parseMinWidthClassPx(rootFontPx, col.width, col.className)
    const legacy = parseLegacyResponsiveVisibility(col.className)
    const isMenu = col.cellKind === "menu"
    const isFlex = fixedPx === null && !isMenu
    const isPrimary = isFlex && !primaryAssigned
    if (isPrimary) primaryAssigned = true

    const effectiveFixedPx =
      fixedPx !== null ? fixedPx : isMenu ? menuDefaultPx : null

    const floorPx =
      col.minWidth !== undefined
        ? Math.max(col.minWidth, effectiveFixedPx ?? 0)
        : effectiveFixedPx !== null
          ? effectiveFixedPx
          : Math.max(
              isPrimary ? DEFAULT_PRIMARY_MIN_WIDTH : DEFAULT_FLEX_MIN_WIDTH,
              minClassPx ?? 0
            )

    const isLegacyResponsive =
      legacy.viewportMinPx !== null || legacy.containerMinPx !== null

    return {
      id: col.id,
      order,
      priority: col.priority ?? 1,
      hideable: col.hideable !== false,
      isMenu,
      legacy,
      isLegacyResponsive,
      fixedPx: effectiveFixedPx,
      floorPx,
      grow: isFlex ? columnGrow(col) : undefined,
    }
  })

  const hiddenIds = new Set<string>()
  const active = entries.filter((entry) => {
    if (containerWidth < PRIORITY_MIN_WIDTH[entry.priority]) {
      hiddenIds.add(entry.id)
      return false
    }
    if (entry.legacy.alwaysHidden) {
      hiddenIds.add(entry.id)
      return false
    }
    if (
      entry.legacy.containerMinPx !== null &&
      containerWidth < entry.legacy.containerMinPx
    ) {
      hiddenIds.add(entry.id)
      return false
    }
    if (
      entry.legacy.viewportMinPx !== null &&
      viewportWidth !== null &&
      viewportWidth < entry.legacy.viewportMinPx
    ) {
      hiddenIds.add(entry.id)
      return false
    }
    return true
  })

  // Guarantee at least one usable data column stays visible when all columns
  // are responsive (prevents zero-cell rows and vanished row links).
  if (active.length === 0 && entries.length > 0) {
    const retained =
      entries.find((e) => !e.isMenu && !e.legacy.alwaysHidden) ??
      entries.find((e) => !e.legacy.alwaysHidden) ??
      entries[0]
    hiddenIds.delete(retained.id)
    active.push(retained)
  }

  // Shed droppable (priority >= 2 or legacy-responsive) columns until every
  // remaining column meets its minimum readable width floor.
  while (
    active.length > 1 &&
    requiredTableWidth(active, extraFixedPx) > containerWidth
  ) {
    let dropIndex = -1
    for (let i = 0; i < active.length; i++) {
      const candidate = active[i]
      const droppable =
        candidate.hideable &&
        (candidate.priority >= 2 || candidate.isLegacyResponsive)
      if (!droppable) continue
      const candidateRank =
        candidate.priority >= 2 ? candidate.priority : 2
      const bestRank =
        dropIndex === -1
          ? -1
          : active[dropIndex].priority >= 2
            ? active[dropIndex].priority
            : 2
      if (
        dropIndex === -1 ||
        candidateRank > bestRank ||
        (candidateRank === bestRank &&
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
    rootFontPx,
    hiddenIds,
    overflowFallback,
    minTableWidth: overflowFallback ? Math.ceil(finalRequired) : null,
  }
}

/**
 * Computes the exact minimum `@container/table` width (`revealPx`) at which
 * `resolveTableColumnBudget` keeps each droppable column visible (at default
 * `rootFontPx = 16`).
 *
 * Used during SSR (before client `ResizeObserver` measurement) to emit scoped
 * `@container table (min-width: <revealPx>px)` CSS rules for columns whose
 * width-budget floor exceeds their static `priority` breakpoint (`600/840/1080`),
 * eliminating column-count & column-width jumps on hard reload.
 */
export function computeColumnRevealBreakpoints(
  columns: readonly ColumnBudgetItem[],
  options?: { extraFixedPx?: number; selectColumn?: boolean; rootFontPx?: number }
): ReadonlyMap<
  string,
  { ownMinPx: number; revealPx: number; viewportMinPx: number | null }
> {
  const rootFontPx =
    options?.rootFontPx && Number.isFinite(options.rootFontPx) && options.rootFontPx > 0
      ? options.rootFontPx
      : 16
  const selectPx = options?.selectColumn ? SELECT_COLUMN_REM * rootFontPx : 0
  const extraFixedPx = (options?.extraFixedPx ?? 0) + selectPx
  const menuDefaultPx = DEFAULT_MENU_REM * rootFontPx

  let primaryAssigned = false
  const entries = columns.map((col, order) => {
    const fixedPx = parseWidthClassPx(col.width, col.className, rootFontPx)
    const minClassPx = parseMinWidthClassPx(rootFontPx, col.width, col.className)
    const legacy = parseLegacyResponsiveVisibility(col.className)
    const isMenu = col.cellKind === "menu"
    const isFlex = fixedPx === null && !isMenu
    const isPrimary = isFlex && !primaryAssigned
    if (isPrimary) primaryAssigned = true

    const effectiveFixedPx =
      fixedPx !== null ? fixedPx : isMenu ? menuDefaultPx : null

    const floorPx =
      col.minWidth !== undefined
        ? Math.max(col.minWidth, effectiveFixedPx ?? 0)
        : effectiveFixedPx !== null
          ? effectiveFixedPx
          : Math.max(
              isPrimary ? DEFAULT_PRIMARY_MIN_WIDTH : DEFAULT_FLEX_MIN_WIDTH,
              minClassPx ?? 0
            )

    const isLegacyResponsive =
      legacy.viewportMinPx !== null || legacy.containerMinPx !== null

    const ownMinPx = Math.max(
      PRIORITY_MIN_WIDTH[col.priority ?? 1],
      legacy.containerMinPx ?? 0
    )

    return {
      id: col.id,
      order,
      priority: col.priority ?? 1,
      hideable: col.hideable !== false,
      isMenu,
      legacy,
      isLegacyResponsive,
      fixedPx: effectiveFixedPx,
      floorPx,
      grow: isFlex ? columnGrow(col) : undefined,
      ownMinPx,
    }
  })

  const active = entries.filter((e) => !e.legacy.alwaysHidden)
  const result = new Map<
    string,
    { ownMinPx: number; revealPx: number; viewportMinPx: number | null }
  >()

  while (active.length > 1) {
    let dropIndex = -1
    for (let i = 0; i < active.length; i++) {
      const candidate = active[i]
      const droppable =
        candidate.hideable &&
        (candidate.priority >= 2 || candidate.isLegacyResponsive)
      if (!droppable) continue
      const candidateRank =
        candidate.priority >= 2 ? candidate.priority : 2
      const bestRank =
        dropIndex === -1
          ? -1
          : active[dropIndex].priority >= 2
            ? active[dropIndex].priority
            : 2
      if (
        dropIndex === -1 ||
        candidateRank > bestRank ||
        (candidateRank === bestRank &&
          candidate.order > active[dropIndex].order)
      ) {
        dropIndex = i
      }
    }
    if (dropIndex === -1) break
    const req = Math.ceil(requiredTableWidth(active, extraFixedPx))
    const [dropped] = active.splice(dropIndex, 1)
    result.set(dropped.id, {
      ownMinPx: dropped.ownMinPx,
      revealPx: Math.max(dropped.ownMinPx, req),
      viewportMinPx: dropped.legacy.viewportMinPx,
    })
  }

  return result
}

function escapeCssAttr(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"')
}

/**
 * Builds a minimal scoped `<style>` string for SSR first paint so columns that
 * `resolveTableColumnBudget` will shed above their static priority threshold
 * stay hidden from frame 0, preventing column-width jumps on hydration.
 */
export function buildTableBudgetCss(
  scopeId: string,
  columns: readonly ColumnBudgetItem[],
  options?: { extraFixedPx?: number; selectColumn?: boolean }
): string {
  const breakpoints = computeColumnRevealBreakpoints(columns, options)
  const scope = escapeCssAttr(scopeId)
  const rules: string[] = []
  for (const [colId, { ownMinPx, revealPx, viewportMinPx }] of breakpoints) {
    if (revealPx <= ownMinPx) continue
    const col = escapeCssAttr(colId)
    const sel = `[data-table-budget="${scope}"] :is(th,td)[data-col-id="${col}"]`
    const revealRule = `@container table (min-width:${revealPx}px){${sel}{display:table-cell}}`
    rules.push(
      viewportMinPx !== null
        ? `${sel}{display:none}@media (min-width:${viewportMinPx}px){${revealRule}}`
        : `${sel}{display:none}${revealRule}`
    )
  }
  return rules.join("")
}

/**
 * Returns inline `style` for a `<th>` so the rendered CSS `table-fixed` width
 * matches what `resolveTableColumnBudget` reserved:
 * - Applies `2.75rem` (`w-11`) to a widthless `cellKind: "menu"` column so it
 *   does not split 50/50 with the flexible Service column.
 * - Applies `minWidth` when a caller declares both a narrower fixed `width`
 *   and a larger `minWidth`.
 * - Applies a flexible column's weighted `share` (`grow`).
 */
export function columnHeadStyle(
  col: {
    width?: string
    className?: string
    minWidth?: number
    cellKind?: "menu" | "text"
  },
  rootFontPx = 16,
  /** This column's `columnFlexShares` width, when the table weights its flexible columns. */
  share?: string
): React.CSSProperties | undefined {
  const fixedPx = parseWidthClassPx(col.width, col.className, rootFontPx)
  if (share && fixedPx === null && col.cellKind !== "menu") {
    return { width: share }
  }
  if (col.minWidth !== undefined && fixedPx !== null && col.minWidth > fixedPx) {
    return { width: col.minWidth }
  }
  if (col.cellKind === "menu" && fixedPx === null) {
    const menuPx = DEFAULT_MENU_REM * rootFontPx
    return {
      width:
        col.minWidth !== undefined && col.minWidth > menuPx
          ? col.minWidth
          : `${DEFAULT_MENU_REM}rem`,
    }
  }
  return undefined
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
  /** Set true once JS column budgeting owns visibility (avoids subpixel/legacy CSS disagreement). */
  omitPriority?: boolean
}): string {
  const cleanClass = omitPriority
    ? stripLegacyVisibilityClasses(className)
    : className
  return cn(omitPriority ? "" : columnPriorityClass(priority), width, cleanClass)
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
  /** Set true once JS column budgeting owns visibility (avoids subpixel/legacy CSS disagreement). */
  omitPriority?: boolean
}): string {
  const cleanClass = omitPriority
    ? stripLegacyVisibilityClasses(className)
    : className
  return cn(
    omitPriority ? "" : columnPriorityClass(priority),
    columnWrapClass(wrap),
    width,
    cleanClass
  )
}
