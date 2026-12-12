"use client"

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react"

import { BulkBar, tableHome } from "@/components/kit/bulk-bar"
import { contentWidth } from "@/components/kit/cell-width"
import {
  ColumnsContextMenu,
  TableFooter,
  TableStrip,
  type ColumnsMenuPoint,
} from "@/components/kit/columns-menu"
import { cutTextTitles } from "@/components/kit/cut-text"
import { RowAction, RowLink } from "@/components/kit/row-link"
import {
  RowSelectContext,
  SelectCell,
  SelectHead,
  SelectRowCheckbox,
  useSelectSlide,
} from "@/components/kit/row-select"
import {
  buildColumnWidthCss,
  buildTableBudgetCss,
  columnCellPx,
  columnHeadPx,
  columnHeadStyle,
  columnWrapContentClass,
  parseLegacyResponsiveVisibility,
  tableColumnClass,
  tableHeadClass,
  type ColumnPriority,
  type ColumnWrap,
} from "@/components/kit/table-columns"
import { Button } from "@/components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  useColumnVisibility,
  type ColumnOption,
} from "@/hooks/use-column-visibility"
import { useColumnWidthsSeen } from "@/hooks/use-column-widths-seen"
import { usePendingPhase } from "@/hooks/use-pending-phase"
import { useTableColumnBudget } from "@/hooks/use-table-column-budget"
import type { RowSelection } from "@/hooks/use-row-selection"
import { safeHref } from "@/lib/safe-href"
import { offPage, type BulkContext } from "@/lib/selection"
import { cn } from "@/lib/utils"
import { SortHead } from "@/components/kit/sort-head"

export type ListColumn<T> = {
  id: string
  header: React.ReactNode
  cell: (row: T, ctx: { index: number }) => React.ReactNode
  align?: "start" | "end"
  /** Responsive visibility priority: 1 always, 2 md+, 3 lg+, 4 xl+. */
  priority?: ColumnPriority
  /** Cell wrapping in normal mode; tightens to single-line truncate in Select Mode. */
  wrap?: ColumnWrap
  /**
   * `"fit"`: as wide as its head and the widest cell on the page (text, Tag,
   * StatusBadge, EntityChip, NameLine, Time; components/kit/cell-width.ts).
   * Or a width class ("w-28"), never narrower than that. None: the column is
   * flexible and takes the room left.
   */
  width?: string
  /** Minimum readable width floor in px enforced by the responsive column budget. */
  minWidth?: number
  /**
   * A flexible (widthless) column's share of the room no column needs;
   * default 1. Room that is needed goes by need: each flexible column up to
   * its widest cell.
   */
  grow?: number
  /** On th and td: widths and responsive hiding, e.g. "hidden lg:table-cell". */
  className?: string
  /** Server sort field; makes the header a sort button. */
  sort?: string
  /** First click sorts this way (default "asc"; times and severities want "desc"). */
  sortFirst?: "asc" | "desc"
  /** The Columns menu's name for it, when `header` isn't a plain string. */
  label?: string
  /** false: always shown, the menu can't hide it (the name column). */
  hideable?: boolean
  /** Explicit cell kind for CSS alignment without :has() selectors (e.g. "menu"). */
  cellKind?: "menu" | "text"
}

export type { ColumnPriority, ColumnWrap }
export { tableColumnClass }

/** The Columns menu's entries: columns with a name (`label` or a string header). */
export function listColumnOptions<T>(columns: ListColumn<T>[]): ColumnOption[] {
  return columns.flatMap((column) => {
    const label =
      column.label ??
      (typeof column.header === "string" ? column.header : undefined)
    return label
      ? [{ id: column.id, label, hideable: column.hideable !== false }]
      : []
  })
}

const SM_QUERY = "(min-width: 640px)"

function subscribeSm(onChange: () => void) {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return () => {}
  }
  const mql = window.matchMedia(SM_QUERY)
  mql.addEventListener("change", onChange)
  return () => mql.removeEventListener("change", onChange)
}

function getSmSnapshot() {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return true
  }
  return window.matchMedia(SM_QUERY).matches
}

function getSmServerSnapshot() {
  return true
}

function useIsSmUp() {
  return useSyncExternalStore(subscribeSm, getSmSnapshot, getSmServerSnapshot)
}

function nextSort(
  current: string | undefined,
  field: string,
  first: "asc" | "desc"
) {
  if (current === field) return `-${field}`
  if (current === `-${field}`) return field
  return first === "desc" ? `-${field}` : field
}

/**
 * The server-paged list table (jobs, events, audit logs). The kit's
 * DataTable pages and sorts in the browser; this one renders the page it is
 * given and reports sort changes, so the server sorts and pages with cursors.
 *
 * - Rows with `rowHref` open as a whole (docs/DESIGN_GUIDELINES.md › Rows that open): the
 *   row is `row-host` (hover background, pointer) and holds a `RowLink`, a
 *   real link stretched over it named by `rowLabel` ("Open invoice 2041"). Tab
 *   stops on each row (ring inset), Enter opens, ↑/↓ move between rows,
 *   ⌘/Ctrl/middle-click open a new tab. Chips and buttons in the cells keep
 *   their own click. No chevron column. Don't also link the row's own name
 *   ; rows without `rowHref` don't light up.
 * - `sort` is the API's form (`-fired_at`); header buttons cycle it.
 * - `loading` with no rows shows skeleton rows; with rows, the table stays
 *   and is marked busy (a refresh never blanks it).
 * - `mobileRow` replaces the table below `sm` with a list of two-line rows.
 *
 * - Above the table (`TableStrip`): strictly `filters` (a FilterBar, on as
 *   many rows as its pills need), plus the mobile-only Sort select below `sm`.
 *   The table has one head.
 * - Below the table (`TableFooter`): a balanced 3-zone row with optional
 *   `summary` and column-reset pill (plus keyboard/touch-only Select and
 *   Columns triggers) on the left, centered `pager`, and right-aligned
 *   `rowsPerPage` (`PageSizeSelect`).
 * - `columnsKey` enables `ColumnsContextMenu` (right-click or `Shift+F10` /
 *   `ContextMenu` on the header, or the keyboard/touch Columns trigger in
 *   `TableFooter`) and remembers the choice; it covers the table only (the
 *   phone list is its own rendering), so column controls hide where
 *   `mobileRow` takes over.
 * - `selection` enables Select Mode (right-click or `Shift+F10` / `ContextMenu`
 *   on a row, or the keyboard/touch Select trigger in `TableFooter`; with a
 *   `RowMenu` in the row, right-click opens that and its "Select" item, added
 *   by the kit, enters Select Mode): it shows
 *   the checkbox column (and a checkbox on each phone row) and opens the
 *   floating BulkBar with `bulkActions` and a `Done` exit button. Nothing
 *   above the table moves. The head has no checkbox: the bar's chip has
 *   "Select this page" and, with `selectAll`, "Select all N".
 *   Selection survives paging (ids from other pages stay selected) and
 *   survives a bulk action. ↑/↓ move between checkboxes;
 *   Esc anywhere in the table or the bar clears the selection. A filter
 *   change that clears it says so ("Selection cleared: filter changed").
 * - `loading` with rows (a new filter's page on its way) dims the rows and
 *   marks them busy.
 * - `sortOptions` adds a Sort select where `mobileRow` takes over (phones
 *   have no column headers to click).
 * - `rowEvents` spreads handlers on each row (table row and phone item):
 *   `rowMenuOpeners` for a RowMenu in the row.
 * - The table (and the phone list) is focusable with tabIndex -1
 *   (`data-table-home`): where focus goes when a control in it vanishes
 *   (`tableHome` in bulk-bar.tsx; ConfirmDialog `returnFocus`).
 *
 *   <ListTable label="Runs" columns={columns} rows={page.items} getRowId={(r) => r.id}
 *     rowHref={(r) => `/jobs/${r.id}`} sort={sort} onSortChange={setSort}
 *     loading={poll.initial} empty={<NoMatches what="jobs" />}
 *     filters={<FilterBar ... />} pager={<Pager ... />} />
 */
export function ListTable<T>({
  label,
  columns,
  rows,
  getRowId,
  rowHref,
  onRowOpen,
  rowLabel,
  sort,
  onSortChange,
  loading = false,
  empty,
  mobileRow,
  multiline = false,
  alignTop = false,
  fixedLayout,
  skeletonClassName = "h-6",
  columnsKey,
  defaultHidden,
  filters,
  steady = Boolean(filters),
  pager,
  rowsPerPage,
  summary,
  selection,
  selectionMode = "toggle",
  selectMode: controlledSelectMode,
  onSelectModeChange,
  selectAll,
  selectToggleLabel = "Select",
  bulkActions,
  selectionNoun,
  selectLabel,
  bulkBusy = false,
  sortOptions,
  rowEvents,
  id,
  className,
}: {
  /** The table's accessible name. */
  label: string
  /** On the root (`data-slot="list-table"`): find it for `tableHome` / `returnFocus`. */
  id?: string
  /** A bulk action is running (`useBulkRunner().busy`): the bar is busy. */
  bulkBusy?: boolean
  /** The phone Sort select's choices (`sort` values, e.g. "-sessions"). */
  sortOptions?: { value: string; label: string }[]
  /** Handlers for each row, e.g. `rowMenuOpeners(...)`. */
  rowEvents?: (
    row: T
  ) => Pick<React.HTMLAttributes<HTMLElement>, "onContextMenu" | "onKeyDown">
  columns: ListColumn<T>[]
  rows: T[]
  getRowId: (row: T) => string
  rowHref?: (row: T) => string
  /** Drawer/dialog row opener (accessible stretched `<button>` sibling to `rowHref`). */
  onRowOpen?: (row: T) => void
  /** The row link/button's accessible name ("Open invoice 2041"); default "Open row". */
  rowLabel?: (row: T) => string
  sort?: string
  onSortChange?: (sort: string) => void
  loading?: boolean
  empty: React.ReactNode
  mobileRow?: (row: T) => React.ReactNode
  /** Rows contain stacked lines (`leading-6`); stays middle-aligned unless `alignTop` is also set. */
  multiline?: boolean
  /** Opt-in top alignment for multi-paragraph prose tables (default stays `align-middle`). */
  alignTop?: boolean
  /** Use `table-fixed` for strict non-scrollable viewport budget (auto-enabled when columns use `wrap`/`priority`/`width`). */
  fixedLayout?: boolean
  /** The skeleton bar inside each skeleton row: give it the loaded row's
   *  content height (`h-6` = a 44px row; two-line rows `h-9`). */
  skeletonClassName?: string
  /** Remember column visibility under this key (enables header `ColumnsContextMenu` and footer reset/keyboard controls). */
  columnsKey?: string
  defaultHidden?: readonly string[]
  /** Above the table (`TableStrip`): a FilterBar. It stays when no
   *  rows match, so the filters that emptied the table can be cleared. */
  filters?: React.ReactNode
  /** The footer stays when no rows are left. On with `filters`; set it where
   *  the filters stand outside the table. */
  steady?: boolean
  /** Center of the bottom controls row: a Pager (`steady` on a filtered list). */
  pager?: React.ReactNode
  /** Right side of the bottom controls row: a `PageSizeSelect` control. */
  rowsPerPage?: React.ReactNode
  /** Left side of the bottom controls row, for a table without a pager ("29 items"). */
  summary?: React.ReactNode
  selection?: RowSelection
  /**
   * - `"toggle"` (default): Normal mode has clickable rows with no checkboxes;
   *   right-clicking a row, pressing `Shift+F10` / `ContextMenu` on a row, or
   *   activating the keyboard/touch Select trigger in `TableFooter` enters
   *   Select Mode (reveals checkboxes, switches row click to toggle selection,
   *   tightens wrapped cells to single-line truncation, and opens the
   *   floating BulkBar with `Done`).
   * - `"always"`: the checkbox column is always there; the BulkBar opens
   *   once a row is ticked.
   */
  selectionMode?: "toggle" | "always"
  /**
   * "Select all N" in the bulk bar: every row the filter matches, across
   * all pages. `count` is that total (the pager's); `ids` hands over their
   * ids when the operator asks, from memory or from the server (a promise).
   * If it fails, say so yourself (a toast) and reject: the selection is
   * left as it was. Left out, the bar offers "Select this page" only.
   */
  selectAll?: {
    count: number
    ids: () => readonly string[] | Promise<readonly string[]>
  }
  /** Controlled Select Mode state (when `selectionMode="toggle"`). */
  selectMode?: boolean
  onSelectModeChange?: (active: boolean) => void
  /** @deprecated Used only for the keyboard/touch Select trigger in `TableFooter` (default `"Select"`). */
  selectToggleLabel?: string
  bulkActions?: (
    ids: readonly string[],
    /** `offPage`: the selected ids not on this page (name them in the confirm). */
    context: BulkContext
  ) => React.ReactNode
  selectionNoun?: { one: string; other: string }
  /** The row checkbox's name ("Select invoice 2041"); default "Select row". */
  selectLabel?: (row: T) => string
  className?: string
}) {
  const [uncontrolledSelectMode, setUncontrolledSelectMode] = useState(false)
  const [headerMenu, setHeaderMenu] = useState<ColumnsMenuPoint | null>(null)
  const isDesktop = useIsSmUp()
  const showDesktopTable = !mobileRow || isDesktop
  const showMobileList = Boolean(mobileRow && !isDesktop)
  if (showMobileList && headerMenu) setHeaderMenu(null)
  const isSelectModeControlled = controlledSelectMode !== undefined
  const selectModeActive = isSelectModeControlled
    ? controlledSelectMode
    : uncontrolledSelectMode
  const setSelectMode = useCallback(
    (next: boolean) => {
      if (!isSelectModeControlled) setUncontrolledSelectMode(next)
      onSelectModeChange?.(next)
    },
    [isSelectModeControlled, onSelectModeChange]
  )

  const select = useSelectSlide(
    Boolean(selection && (selectionMode === "always" || selectModeActive)),
    selectionMode === "toggle"
  )
  const showSelectColumn = Boolean(selection && select.mounted)
  const inToggleSelectMode = Boolean(
    selection && selectionMode === "toggle" && selectModeActive
  )

  const exitSelectMode = useCallback(() => {
    const hadFocusInTable =
      typeof document !== "undefined" &&
      Boolean(
        root.current?.contains(document.activeElement) ||
          document.activeElement?.closest('[data-slot="bulk-bar"]')
      )
    selection?.clear()
    setSelectMode(false)
    if (hadFocusInTable) {
      window.setTimeout(() => {
        tableHome(root.current)?.focus({ preventScroll: true })
      }, 0)
    }
  }, [selection, setSelectMode])

  const hasActiveSelection = Boolean(
    inToggleSelectMode || (selection && selection.count > 0)
  )

  useEffect(() => {
    if (!hasActiveSelection) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented || headerMenu) return
      const target = event.target as HTMLElement | null
      if (
        target?.closest(
          "input,textarea,[role=dialog],[role=alertdialog],[role=menu],[role=listbox],[data-slot=popover-content],[data-slot=select-content],[data-slot=combobox-content]"
        ) ||
        document.querySelector(
          '[data-slot="popover-content"][data-open],[data-slot="select-content"][data-open],[data-slot="combobox-content"][data-open],[data-slot="dropdown-menu-content"][data-open],[data-slot="columns-context-menu"],[role="dialog"],[role="alertdialog"]'
        )
      ) {
        return
      }
      if (
        !inToggleSelectMode &&
        target &&
        !root.current?.contains(target) &&
        !target.closest('[data-slot="bulk-bar"]')
      ) {
        return
      }
      event.preventDefault()
      if (inToggleSelectMode) exitSelectMode()
      else selection?.clear()
    }
    document.addEventListener("keydown", onKeyDown)
    return () => document.removeEventListener("keydown", onKeyDown)
  }, [hasActiveSelection, headerMenu, inToggleSelectMode, exitSelectMode, selection])

  const options = useMemo(() => listColumnOptions(columns), [columns])
  const visibility = useColumnVisibility(
    columnsKey ?? null,
    options,
    defaultHidden
  )
  const shown = useMemo(
    () => columns.filter((column) => !visibility.hidden.has(column.id)),
    [columns, visibility.hidden]
  )
  const pageIds = useMemo(() => rows.map(getRowId), [rows, getRowId])
  // Selected rows out of sight (other pages): counted in the BulkBar and
  // handed to bulkActions, so the confirm can say the action reaches them.
  const offPageIds = selection ? offPage(selection.ids, pageIds) : []
  // Data-supplied: a row whose href is off-site or malformed stays unlinked.
  const hrefs = rows.map((row) =>
    rowHref ? safeHref(rowHref(row)) : undefined
  )
  const showSkeleton = loading && rows.length === 0
  // Stale rows under a pending answer: dimmed with hysteresis so fast (<150ms)
  // refreshes never flash, while aria-busy stays immediate for Pager anchoring.
  const refreshing = loading && rows.length > 0
  const refreshDim = usePendingPhase(refreshing, {
    delayMs: 150,
    minVisibleMs: 300,
    fadeOutMs: 0,
  }).show
  const root = useRef<HTMLDivElement>(null)
  const surfaceRef = useRef<HTMLDivElement>(null)
  // An empty result is a message, not a table with no rows under a header.
  const showHeader = showSkeleton || rows.length > 0
  const useFixedLayout =
    fixedLayout ??
    shown.some((c) =>
      Boolean(c.wrap || c.width || c.priority || c.minWidth || c.grow)
    )
  const hasBudgetRules =
    useFixedLayout ||
    shown.some((c) => {
      const legacy = parseLegacyResponsiveVisibility(c.className)
      return Boolean(
        c.priority ||
          c.minWidth ||
          legacy.viewportMinPx !== null ||
          legacy.containerMinPx !== null ||
          legacy.alwaysHidden
      )
    })
  // What the columns hold, worked out from the elements: no DOM, so the
  // server's first paint has the widths (table-columns.ts).
  const cellPx = useColumnWidthsSeen(
    useMemo(() => {
      const widest: Record<string, number> = {}
      if (!useFixedLayout) return widest
      shown.forEach((c, at) => {
        if (!rows.length || c.cellKind === "menu") return
        let width = 0
        for (let index = 0; index < rows.length; index++) {
          const cell = contentWidth(c.cell(rows[index], { index }))
          if (cell === null) return
          width = Math.max(width, cell)
        }
        widest[c.id] = columnCellPx(width, at === 0 || at === shown.length - 1)
      })
      return widest
    }, [rows, shown, useFixedLayout])
  )
  const sortable = Boolean(onSortChange)
  const budgetItems = useMemo(
    () =>
      shown.map((c, at) => {
        const headWidth = contentWidth(c.header, { size: 12, medium: true })
        return {
          id: c.id,
          priority: c.priority,
          width: c.width,
          minWidth: c.minWidth,
          className: c.className,
          hideable: c.hideable,
          cellKind: c.cellKind,
          wrap: c.wrap,
          grow: c.grow,
          headPx:
            headWidth === null
              ? undefined
              : columnHeadPx(headWidth, {
                  sortable: sortable && Boolean(c.sort),
                  edge: at === 0 || at === shown.length - 1,
                }),
          cellPx: cellPx[c.id],
        }
      }),
    [shown, cellPx, sortable]
  )
  const budgetScopeId = useId()
  const budget = useTableColumnBudget(surfaceRef, budgetItems, {
    enabled: hasBudgetRules && showDesktopTable,
  })
  const hiddenIds = budget.measured ? budget.hiddenIds : undefined
  const budgetCss = useMemo(
    () =>
      (useFixedLayout
        ? buildColumnWidthCss(budgetScopeId, budgetItems, {
            rootFontPx: budget.rootFontPx,
            hiddenIds,
          })
        : "") +
      (hasBudgetRules && !hiddenIds
        ? buildTableBudgetCss(budgetScopeId, budgetItems)
        : ""),
    [
      useFixedLayout,
      hasBudgetRules,
      hiddenIds,
      budget.rootFontPx,
      budgetScopeId,
      budgetItems,
    ]
  )
  const renderedColumns = useMemo(
    () =>
      budget.measured
        ? shown.filter((c) => !budget.hiddenIds.has(c.id))
        : shown,
    [budget.measured, budget.hiddenIds, shown]
  )
  const span = Math.max(
    1,
    renderedColumns.length + (showSelectColumn ? 1 : 0)
  )
  // The row link lives in the first column that is never hidden, so it is
  // there at every width (a `hidden md:table-cell` column would hide it).
  const linkColumn = Math.max(
    0,
    renderedColumns.findIndex(
      (c) =>
        !/(^|\s)hidden(\s|$)/.test(
          tableColumnClass({ ...c, omitPriority: budget.measured })
        )
    )
  )

  const openColumnsAtElement = useCallback((el: HTMLElement) => {
    const rect = el.getBoundingClientRect()
    // The element itself, with a gap: the menu goes under it, or over it
    // where there is no room, and never covers it.
    setHeaderMenu({ x: rect.left, y: rect.top - 4, height: rect.height + 8 })
  }, [])

  const startSelecting = (rowId: string) => {
    if (!selection) return
    setSelectMode(true)
    selection.toggle(rowId, true, { order: pageIds })
  }

  const handleRowRightClick = (
    event: React.MouseEvent<HTMLElement>,
    row: T,
    rowId: string
  ) => {
    if ((event.target as HTMLElement | null)?.closest("input,textarea")) return
    const rowContextMenu = rowEvents?.(row)?.onContextMenu
    if (rowContextMenu && !inToggleSelectMode) {
      rowContextMenu(event)
      return
    }
    if (selection) {
      event.preventDefault()
      setHeaderMenu(null)
      if (selectionMode === "toggle" && !selectModeActive) {
        startSelecting(rowId)
      } else {
        selection.toggle(rowId, !selection.isSelected(rowId), {
          range: event.shiftKey,
          order: pageIds,
        })
      }
      return
    }
    rowContextMenu?.(event)
  }

  const handleRowKeyDown = (
    event: React.KeyboardEvent<HTMLElement>,
    row: T,
    rowId: string
  ) => {
    const rowOnKeyDown = rowEvents?.(row)?.onKeyDown
    if (rowOnKeyDown && !inToggleSelectMode) {
      rowOnKeyDown(event)
      if (event.defaultPrevented) return
    }
    if (
      selection &&
      ((event.key === "F10" && event.shiftKey) || event.key === "ContextMenu")
    ) {
      if ((event.target as HTMLElement | null)?.closest("input,textarea")) return
      event.preventDefault()
      setHeaderMenu(null)
      if (selectionMode === "toggle" && !selectModeActive) {
        startSelecting(rowId)
      } else {
        selection.toggle(rowId, !selection.isSelected(rowId), {
          order: pageIds,
        })
      }
      return
    }
    if (inToggleSelectMode && rowOnKeyDown) {
      rowOnKeyDown(event)
    }
  }

  // The count and the pager belong to rows (or steady empty filtered results).
  const showView =
    rows.length > 0 || loading || inToggleSelectMode || steady
  const mobileSort =
    showMobileList && sortOptions && onSortChange ? (
      <MobileSort
        className="sm:hidden"
        options={sortOptions}
        value={sort}
        onChange={onSortChange}
      />
    ) : null

  return (
    <div
      ref={root}
      id={id}
      data-slot="list-table"
      data-select-mode={inToggleSelectMode ? "true" : undefined}
      className={cn("grid min-w-0 gap-2", className)}
    >
      <TableStrip filters={filters} view={mobileSort} />
      <div className="grid min-w-0 gap-2">
      <div className="min-w-0 overflow-clip surface">
        {showDesktopTable ? (
        <div
          ref={surfaceRef}
          data-table-budget={budgetCss ? budgetScopeId : undefined}
          className={cn(
            "min-w-0 @container/table",
            mobileRow && "max-sm:hidden"
          )}
        >
        {budgetCss ? <style>{budgetCss}</style> : null}
        <Table
          aria-label={label}
          aria-busy={loading || undefined}
          tabIndex={-1}
          data-table-home=""
          // Until the checkboxes have slid out: text tightened to one line
          // for them must not wrap again before they are gone.
          data-select-mode={
            inToggleSelectMode || select.slide === "out" ? "true" : undefined
          }
          data-select-slide={select.slide}
          data-overflow-fallback={
            useFixedLayout && budget.overflowFallback ? "true" : undefined
          }
          style={
            useFixedLayout && budget.minTableWidth
              ? {
                  minWidth: `calc(${budget.minTableWidth}px + var(--select-col))`,
                }
              : undefined
          }
          className={cn(
            "outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
            useFixedLayout && "table-fixed"
          )}
        >
          {showHeader ? (
            <TableHeader
              onContextMenu={
                columnsKey
                  ? (event) => {
                      event.preventDefault()
                      setHeaderMenu({ x: event.clientX, y: event.clientY })
                    }
                  : undefined
              }
              onKeyDown={
                columnsKey
                  ? (event) => {
                      if (
                        event.key !== "ContextMenu" &&
                        !(event.key === "F10" && event.shiftKey)
                      ) {
                        return
                      }
                      event.preventDefault()
                      const target =
                        event.target instanceof HTMLElement
                          ? event.target
                          : event.currentTarget
                      openColumnsAtElement(target)
                    }
                  : undefined
              }
            >
              <TableRow>
                {showSelectColumn && selection ? (
                  <SelectHead />
                ) : null}
                {renderedColumns.map((column) => {
                  const headStyle = useFixedLayout
                    ? undefined
                    : columnHeadStyle(column, budget.rootFontPx)
                  return (
                    <SortHead
                      key={column.id}
                      colId={column.id}
                      style={headStyle}
                      sorted={
                        column.sort && sort === column.sort
                          ? "asc"
                          : column.sort && sort === `-${column.sort}`
                            ? "desc"
                            : null
                      }
                      align={column.align}
                      className={tableHeadClass({
                        ...column,
                        omitPriority: budget.measured,
                      })}
                      onSort={
                        column.sort && onSortChange
                          ? () =>
                              onSortChange(
                                nextSort(
                                  sort,
                                  column.sort!,
                                  column.sortFirst ?? "asc"
                                )
                              )
                          : undefined
                      }
                    >
                      {column.header}
                    </SortHead>
                  )
                })}
              </TableRow>
            </TableHeader>
          ) : null}
          <TableBody
            {...cutTextTitles}
            className={cn(
              "transition-opacity duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]",
              refreshDim && "opacity-50"
            )}
          >
            {showSkeleton ? (
              Array.from({ length: 8 }, (_, index) => (
                <TableRow key={index} className="animate-skeleton-in">
                  <TableCell colSpan={span}>
                    <Skeleton className={cn("w-full", skeletonClassName)} />
                  </TableCell>
                </TableRow>
              ))
            ) : rows.length ? (
              rows.map((row, index) => {
                const rowId = pageIds[index]
                const interactive = Boolean(
                  inToggleSelectMode || hrefs[index] || onRowOpen
                )
                return (
                  <RowSelectContext
                    key={rowId}
                    value={
                      selection && selectionMode === "toggle"
                        ? () => startSelecting(rowId)
                        : null
                    }
                  >
                    <TableRow
                      {...rowEvents?.(row)}
                      onContextMenu={(event) =>
                        handleRowRightClick(event, row, rowId)
                      }
                      onKeyDown={(event) => handleRowKeyDown(event, row, rowId)}
                      data-state={
                        selection?.isSelected(rowId) ? "selected" : undefined
                      }
                      // Opt-in top alignment: no optical centring (kit.css).
                      data-multiline={alignTop || undefined}
                      className={cn(
                        interactive && "row-host",
                        multiline && !alignTop && "[&>td]:py-2.5",
                        alignTop && "[&>td]:leading-6 [&>td]:align-top"
                      )}
                    >
                      {showSelectColumn && selection ? (
                        <SelectCell
                          selection={selection}
                          id={rowId}
                          order={pageIds}
                          label={selectLabel?.(row) ?? "Select row"}
                          leaving={select.slide === "out"}
                        />
                      ) : null}
                      {renderedColumns.map((column, at) => {
                        const content = column.cell(row, { index })
                        const cellKind =
                          column.cellKind ??
                          (typeof content === "string" ||
                          typeof content === "number"
                            ? "text"
                            : undefined)
                        // Apply inert directly to non-link cells and keep a
                        // persistent element tree for the link cell so toggling
                        // Select Mode never unmounts or remounts cell subtrees.
                        const inertCell =
                          inToggleSelectMode && at !== linkColumn
                        const canToggleSelect = Boolean(
                          selection && selectionMode === "toggle"
                        )
                        const rendered = column.wrap ? (
                          <div
                            data-cell-wrap={column.wrap}
                            inert={
                              (inToggleSelectMode && at === linkColumn) ||
                              undefined
                            }
                            className={cn(
                              "min-w-0",
                              columnWrapContentClass(column.wrap)
                            )}
                          >
                            {content}
                          </div>
                        ) : at === linkColumn && canToggleSelect ? (
                          <div
                            inert={inToggleSelectMode || undefined}
                            className="contents"
                          >
                            {content}
                          </div>
                        ) : (
                          content
                        )
                        return (
                          <TableCell
                            key={column.id}
                            data-col-id={column.id}
                            inert={inertCell || undefined}
                            data-cell={cellKind}
                            className={cn(
                              column.align === "end" && "text-right tabular-nums",
                              tableColumnClass({
                                ...column,
                                omitPriority: budget.measured,
                              })
                            )}
                          >
                            {at === linkColumn ? (
                              inToggleSelectMode && selection ? (
                                <RowAction
                                  label={selectLabel?.(row) ?? "Select row"}
                                  pressed={selection.isSelected(rowId)}
                                  tabIndex={-1}
                                  ariaHidden
                                  preventShiftTextSelect
                                  onClick={(event) => {
                                    selection.toggle(
                                      rowId,
                                      !selection.isSelected(rowId),
                                      { range: event.shiftKey, order: pageIds }
                                    )
                                  }}
                                />
                              ) : hrefs[index] ? (
                                <RowLink
                                  href={hrefs[index]}
                                  label={rowLabel?.(row) ?? "Open row"}
                                />
                              ) : onRowOpen ? (
                                <RowAction
                                  onClick={() => onRowOpen(row)}
                                  label={rowLabel?.(row) ?? "Open row"}
                                />
                              ) : null
                            ) : null}
                            {rendered}
                          </TableCell>
                        )
                      })}
                    </TableRow>
                  </RowSelectContext>
                )
              })
            ) : (
              <TableRow>
                <TableCell
                  colSpan={span}
                  className="h-28 text-center whitespace-normal text-muted-foreground"
                >
                  {empty}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
        </div>
        ) : null}
        {showMobileList && mobileRow ? (
          <div className="min-w-0 sm:hidden">
          {showSkeleton ? (
            <div className="grid animate-skeleton-in gap-2 p-3" aria-busy="true">
              {Array.from({ length: 5 }, (_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : rows.length ? (
            <ul
              aria-label={label}
              aria-busy={refreshing || undefined}
              data-select-slide={select.slide}
              tabIndex={-1}
              data-table-home=""
              className={cn(
                "divide-y transition-opacity duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                refreshDim && "opacity-50"
              )}
            >
              {rows.map((row, index) => {
                const rowId = pageIds[index]
                const interactive = Boolean(
                  inToggleSelectMode || hrefs[index] || onRowOpen
                )
                return (
                  <RowSelectContext
                    key={rowId}
                    value={
                      selection && selectionMode === "toggle"
                        ? () => startSelecting(rowId)
                        : null
                    }
                  >
                    <li
                      {...rowEvents?.(row)}
                      onContextMenu={(event) =>
                        handleRowRightClick(event, row, rowId)
                      }
                      onKeyDown={(event) => handleRowKeyDown(event, row, rowId)}
                      data-state={
                        selection?.isSelected(rowId) ? "selected" : undefined
                      }
                      className={cn(
                        // minmax(0,1fr): a long name truncates instead of widening
                        // the track past the card (counts stay on screen).
                        "grid min-w-0 grid-cols-[minmax(0,1fr)] gap-1 px-4 py-2.5 text-sm transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] not-data-[state=selected]:has-[[aria-expanded=true]]:bg-table-tint data-[state=selected]:bg-muted",
                        showSelectColumn &&
                          "grid-cols-[auto_minmax(0,1fr)] gap-x-3",
                        interactive && "row-host"
                      )}
                    >
                      {showSelectColumn && selection ? (
                        // The checkbox's own column, above the row link, in
                        // every line of the row.
                        <span
                          data-select-box=""
                          inert={select.slide === "out" || undefined}
                          className="row-span-full flex items-start pt-1"
                        >
                          <SelectRowCheckbox
                            selection={selection}
                            id={rowId}
                            order={pageIds}
                            label={selectLabel?.(row) ?? "Select row"}
                          />
                        </span>
                      ) : null}
                      {inToggleSelectMode && selection ? (
                        <RowAction
                          label={selectLabel?.(row) ?? "Select row"}
                          pressed={selection.isSelected(rowId)}
                          tabIndex={-1}
                          ariaHidden
                          preventShiftTextSelect
                          onClick={(event) => {
                            selection.toggle(
                              rowId,
                              !selection.isSelected(rowId),
                              { range: event.shiftKey, order: pageIds }
                            )
                          }}
                        />
                      ) : hrefs[index] ? (
                        <RowLink
                          href={hrefs[index]}
                          label={rowLabel?.(row) ?? "Open row"}
                        />
                      ) : onRowOpen ? (
                        <RowAction
                          onClick={() => onRowOpen(row)}
                          label={rowLabel?.(row) ?? "Open row"}
                        />
                      ) : null}
                      {/* One wrapper in both modes, so the row's own menu isn't
                          remounted as it closes. */}
                      <div
                        inert={inToggleSelectMode || undefined}
                        className={
                          showSelectColumn ? "grid min-w-0 gap-1" : "contents"
                        }
                      >
                        {mobileRow(row)}
                      </div>
                    </li>
                  </RowSelectContext>
                )
              })}
            </ul>
          ) : (
            <div
              tabIndex={-1}
              data-table-home=""
              className="flex h-28 items-center justify-center p-4 text-center text-sm text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
            >
              {empty}
            </div>
          )}
          </div>
        ) : null}
      </div>
      <TableFooter
        pager={showView ? pager : null}
        rowsPerPage={showView ? rowsPerPage : null}
        summary={showView ? summary : null}
        visibility={columnsKey ? visibility : undefined}
        onOpenColumns={columnsKey ? openColumnsAtElement : undefined}
        onToggleSelect={
          selection &&
          selectionMode === "toggle" &&
          (rows.length > 0 || inToggleSelectMode)
            ? () => {
                if (selectModeActive) exitSelectMode()
                else setSelectMode(true)
              }
            : undefined
        }
        selectMode={inToggleSelectMode}
        selectLabel={selectToggleLabel}
        hideColumnsOnMobile={Boolean(mobileRow)}
      />
      </div>
      {selection && bulkActions ? (
        <BulkBar
          variant="footer"
          active={inToggleSelectMode}
          count={selection.count}
          noun={selectionNoun}
          onClear={selection.clear}
          page={{
            count: pageIds.length,
            only: selection.isOnlyPage(pageIds),
            onSelect: () => selection.selectPage(pageIds),
          }}
          all={
            selectAll
              ? {
                  count: selectAll.count,
                  onSelect: () => {
                    // A rejection is the screen's to report; nothing changes.
                    void Promise.resolve()
                      .then(selectAll.ids)
                      .then(selection.set, () => {})
                  },
                }
              : undefined
          }
          offPage={offPageIds.length}
          busy={bulkBusy}
          notice={
            selection.clearedByReset ? "Selection cleared: filter changed" : ""
          }
          trailing={
            inToggleSelectMode ? (
              <Button
                type="button"
                variant="outline"
                onClick={exitSelectMode}
                data-slot="select-mode-done"
              >
                Done
              </Button>
            ) : undefined
          }
        >
          {bulkActions(selection.ids, { offPage: offPageIds })}
        </BulkBar>
      ) : null}
      {columnsKey ? (
        <ColumnsContextMenu
          open={headerMenu}
          onClose={() => setHeaderMenu(null)}
          visibility={visibility}
        />
      ) : null}
    </div>
  )
}

/** The phone Sort select (no column headers to click below `sm`). */
function MobileSort({
  options,
  value,
  onChange,
  className,
}: {
  options: { value: string; label: string }[]
  value: string | undefined
  onChange: (value: string) => void
  className?: string
}) {
  const labelId = useId()
  const current = options.find((o) => o.value === value)
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <span id={labelId} className="text-xs text-muted-foreground">
        Sort
      </span>
      <Select
        value={value ?? ""}
        onValueChange={(next) => {
          if (next) onChange(String(next))
        }}
      >
        <SelectTrigger
          aria-labelledby={labelId}
          className="h-8 w-40 max-w-full pointer-coarse:h-10!"
        >
          <SelectValue>
            <span className="truncate">{current?.label ?? "Custom"}</span>
          </SelectValue>
        </SelectTrigger>
        <SelectContent align="end">
          {options.map((option) => (
            <SelectItem
              key={option.value}
              value={option.value}
              label={option.label}
            >
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
