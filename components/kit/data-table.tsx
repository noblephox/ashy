"use client"

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react"

import {
  columnFilteringFeature,
  columnVisibilityFeature,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  filterFn_includesString,
  flexRender,
  globalFilteringFeature,
  metaHelper,
  rowPaginationFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_basic,
  sortFn_datetime,
  sortFn_text,
  tableFeatures,
  useTable,
  type ColumnDef,
  type ColumnVisibilityState,
  type PaginationState,
  type RowData,
  type SortingState,
} from "@tanstack/react-table"

import { BulkBar, tableHome } from "@/components/kit/bulk-bar"
import { contentWidth } from "@/components/kit/cell-width"
import {
  ColumnsContextMenu,
  TableFooter,
  TableStrip,
  type ColumnsMenuPoint,
} from "@/components/kit/columns-menu"
import {
  DEFAULT_PAGE_SIZE_OPTIONS,
  PageSizeSelect,
  Pager,
} from "@/components/kit/pager"
import { cutTextTitles } from "@/components/kit/cut-text"
import { RowAction, RowLink } from "@/components/kit/row-link"
import {
  RowSelectContext,
  SelectCell,
  SelectHead,
  useSelectSlide,
} from "@/components/kit/row-select"
import { SortHead } from "@/components/kit/sort-head"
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
  type ColumnBudgetItem,
  type ColumnPriority,
  type ColumnWrap,
} from "@/components/kit/table-columns"
import { Button } from "@/components/ui/button"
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
import { useIsomorphicLayoutEffect } from "@/hooks/use-isomorphic-layout-effect"
import { usePageSizePref } from "@/hooks/use-page-size-pref"
import { useSearchState } from "@/hooks/use-search-state"
import { useColumnWidthsSeen } from "@/hooks/use-column-widths-seen"
import { usePendingPhase } from "@/hooks/use-pending-phase"
import { useTableColumnBudget } from "@/hooks/use-table-column-budget"
import type { RowSelection } from "@/hooks/use-row-selection"
import { num } from "@/lib/format"
import { safeHref } from "@/lib/safe-href"
import { offPage, type BulkContext } from "@/lib/selection"
import { cn } from "@/lib/utils"

/**
 * The feature set every list table uses (TanStack Table v9 registers
 * features explicitly). Build columns against it:
 *
 *   const columns: Columns<Invoice> = [{ accessorKey: "name", header: "Name" }]
 */
export const tableKit = tableFeatures({
  rowSortingFeature,
  columnFilteringFeature,
  globalFilteringFeature,
  rowPaginationFeature,
  columnVisibilityFeature,
  sortedRowModel: createSortedRowModel(),
  filteredRowModel: createFilteredRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  sortFns: {
    alphanumeric: sortFn_alphanumeric,
    basic: sortFn_basic,
    datetime: sortFn_datetime,
    text: sortFn_text,
  },
  filterFns: { includesString: filterFn_includesString },
  columnMeta: metaHelper<{
    align?: "start" | "end"
    priority?: ColumnPriority
    wrap?: ColumnWrap
    /** `"fit"` (as wide as its head and widest cell) or a width class; none: flexible. As `ListColumn.width`. */
    width?: string
    /** Minimum readable width floor in px enforced by the responsive column budget. */
    minWidth?: number
    /** A flexible (widthless) column's share of the room no column needs; default 1. */
    grow?: number
    className?: string
    /** The Columns menu's name for it, when `header` isn't a plain string. */
    label?: string
    /** false: always shown (the name column). Same as `enableHiding: false`. */
    hideable?: boolean
    /** Explicit cell kind for CSS alignment without :has() selectors (e.g. "menu"). */
    cellKind?: "menu" | "text"
  }>(),
})

export type TableKit = typeof tableKit
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- columns hold mixed value types
export type Columns<TData extends RowData> = ColumnDef<TableKit, TData, any>[]

/** Rows looked at for the column widths; past that, the rest look like these. */
const MEASURED_ROWS = 200

const HIDDEN_TOKEN = /(^|\s)hidden(\s|$)/

export type ResolvedTanStackLeaf<TData extends RowData> = {
  id: string
  column: Columns<TData>[number]
}

/**
 * Flattens TanStack `Columns<TData>` (including column groups) using the exact
 * leaf ID derivation from `@tanstack/table-core/constructColumn`:
 * `id ?? String(accessorKey).replaceAll(".", "_") ?? (typeof header === "string" ? header : undefined)`.
 */
export function flattenTanStackLeafColumns<TData extends RowData>(
  columns: Columns<TData>
): ResolvedTanStackLeaf<TData>[] {
  const out: ResolvedTanStackLeaf<TData>[] = []
  const visit = (cols: Columns<TData>) => {
    for (const column of cols) {
      if ("columns" in column && Array.isArray(column.columns)) {
        visit(column.columns as Columns<TData>)
        continue
      }
      const accessorKey =
        "accessorKey" in column ? column.accessorKey : undefined
      const accessorKeyString =
        accessorKey === undefined ? undefined : String(accessorKey)
      const id =
        column.id ??
        accessorKeyString?.replaceAll(".", "_") ??
        (typeof column.header === "string" ? column.header : undefined)
      if (id) out.push({ id, column })
    }
  }
  visit(columns)
  return out
}

/**
 * The Columns menu's entries for a column set: every leaf column with a name
 * (`meta.label`, else a string `header`). Columns with neither (the row-menu
 * column) are not listed and always show.
 */
export function columnOptionsOf<TData extends RowData>(
  columns: Columns<TData>
): ColumnOption[] {
  return flattenTanStackLeafColumns(columns).flatMap(({ id, column }) => {
    const label =
      column.meta?.label ??
      (typeof column.header === "string" ? column.header : undefined)
    if (!label) return []
    return [
      {
        id,
        label,
        hideable:
          column.meta?.hideable !== false && column.enableHiding !== false,
      },
    ]
  })
}

/** TanStack's visibility state for a set of hidden ids. */
export function visibilityState(
  hidden: ReadonlySet<string>
): ColumnVisibilityState {
  return Object.fromEntries([...hidden].map((id) => [id, false]))
}

/** Whether a column's className hides it at some width (`hidden md:table-cell`). */
export function hiddenByWidth(className: string | undefined) {
  return HIDDEN_TOKEN.test(className ?? "")
}

/**
 * Draws a column's cell or header. `flexRender` makes the column's function
 * the component type, so a `columns` array rebuilt on a state change remounts
 * every cell: an open RowMenu snapped shut and lost the focus. Called from
 * here instead, the cell keeps its place, as in ListTable.
 */
function ColumnSlot<P extends object>({
  render,
  context,
}: {
  render: unknown
  context: P
}): React.ReactNode {
  const plain =
    typeof render === "function" && !render.prototype?.isReactComponent
  return plain
    ? (render as (context: P) => React.ReactNode)(context)
    : flexRender(render as React.ComponentType<P>, context)
}

/**
 * The list table every panel has: bordered, sortable headers, client-side
 * filter and pagination, rows that open a detail page as a whole, and an
 * empty row that says what to do.
 *
 * - `rowHref` makes each row one target (docs/DESIGN_GUIDELINES.md › Rows that
 *   open): `row-host` (hover, pointer) plus a `RowLink` stretched over the
 *   row, named by `rowLabel`. Tab / Enter / ⌘-click / middle-click behave as
 *   on any link; chips and buttons in the cells keep their own click.
 *   Without `rowHref` rows don't light up. (≠ kit: no `onRowClick`.)
 *
 * - `urlState` keeps the sort and the page in the URL (`?sort=-name&page=2`),
 *   so reload, Back and a shared link restore them: set it on every list
 *   screen's table (a string is a key prefix, for a page with two tables).
 *   The page must render per request or sit inside `<Suspense>`, as for
 *   `useSearchState`. Without it sort and page are the table's own state.
 * - Polled data keeps its page: a refresh never jumps back to page 1, and a
 *   page that no longer exists is clamped. Changing the filter goes to page 1.
 * - The search matches columns that allow it; set `enableGlobalFilter: false`
 *   on columns like timestamps whose text would match everything.
 * - Filtering, sorting and paging run in the browser. That covers a few
 *   thousand rows; beyond that, page on the server and render a page at a time.
 *   A table never scrolls on its own: long data is always paged.
 * - Above the table (`TableStrip`): strictly `filters` (a FilterBar, on as
 *   many rows as its pills need). The table has one head.
 * - Below the table (`TableFooter`): a balanced 3-zone row with the column-reset
 *   pill (plus keyboard/touch-only Select and Columns triggers) on the left,
 *   centered `Pager` (or `summary` on one page), and right-aligned
 *   `PageSizeSelect`.
 * - `columnsKey` enables `ColumnsContextMenu` (right-click or `Shift+F10` /
 *   `ContextMenu` on the header, or the keyboard/touch Columns trigger in
 *   `TableFooter`) and remembers the choice per key in localStorage;
 *   `meta.hideable: false` keeps a column.
 * - `selection` (`useRowSelection`) enables Select Mode (right-click or
 *   `Shift+F10` / `ContextMenu` on a row, or the keyboard/touch Select trigger
 *   in `TableFooter`): it shows the checkbox column and opens the floating
 *   BulkBar with `bulkActions` and a `Done` exit button. The head has no
 *   checkbox: the bar's chip has "Select this page" and "Select all N".
 *   `selectionMode="always"` keeps the checkboxes on screen instead. Needs
 *   `getRowId`. Where rows have a `RowMenu`, right-click opens that instead
 *   and its "Select" item (added by the kit) enters Select Mode.
 */
export function DataTable<TData extends RowData>(
  props: DataTableProps<TData>
) {
  return props.urlState ? (
    <DataTableInUrl {...props} />
  ) : (
    <DataTableView {...props} />
  )
}

/** Sort and page, held by whoever owns them: the table or the URL. */
type TableView = {
  sorting: SortingState
  pageIndex: number
  /** One write for both: a new sort also goes back to page 1. */
  set: (next: { sorting?: SortingState; pageIndex?: number }) => void
}

/** `-name` is name, descending; `none` is "unsorted" when there is a default. */
function sortToken(sorting: SortingState) {
  const first = sorting[0]
  if (!first) return "none"
  return first.desc ? `-${first.id}` : first.id
}

function DataTableInUrl<TData extends RowData>(props: DataTableProps<TData>) {
  const { urlState, initialSorting = [] } = props
  const defaultSort = sortToken(initialSorting)
  const [params, setParams] = useSearchState(
    { sort: defaultSort, page: "1" },
    typeof urlState === "string" ? { prefix: urlState } : undefined
  )
  const sorting = useMemo<SortingState>(() => {
    if (params.sort === "none" || params.sort === "") return []
    const desc = params.sort.startsWith("-")
    return [{ id: desc ? params.sort.slice(1) : params.sort, desc }]
  }, [params.sort])
  const pageIndex = Math.max(0, (Number.parseInt(params.page, 10) || 1) - 1)
  const set = useCallback<TableView["set"]>(
    (next) => {
      const write: Partial<Record<"sort" | "page", string>> = {}
      if (next.sorting) write.sort = sortToken(next.sorting)
      if (next.pageIndex !== undefined) write.page = String(next.pageIndex + 1)
      setParams(write)
    },
    [setParams]
  )
  const view = useMemo(
    () => ({ sorting, pageIndex, set }),
    [sorting, pageIndex, set]
  )
  return <DataTableView {...props} view={view} />
}

export type DataTableProps<TData extends RowData> = {
  /** The table's accessible name. */
  label?: string
  /** On the root (`data-slot="data-table"`): find it for `tableHome`. */
  id?: string
  columns: Columns<TData>
  data: TData[]
  /** Text matched against every column that allows global filtering. */
  globalFilter?: string
  /** Optional external filter key: changing it resets pagination to page 1. */
  filterKey?: string
  /** A stable id per row (the resource name), so rows keep identity across polls. */
  getRowId?: (row: TData) => string
  /** First load: skeleton rows instead of the empty row. */
  loading?: boolean
  /** Makes each row open this URL as a whole (a link over the row). */
  rowHref?: (row: TData) => string
  /** Drawer/dialog row opener (accessible stretched `<button>` sibling to `rowHref`). */
  onRowOpen?: (row: TData) => void
  /** Highlight the currently inspected row (matching `getRowId`). */
  activeRowId?: string | null
  /** The row link/button's accessible name ("Open invoice 2041"); default "Open row". */
  rowLabel?: (row: TData) => string
  /** Handlers for each row, e.g. `rowMenuOpeners(...)`. */
  rowEvents?: (
    row: TData
  ) => Pick<React.HTMLAttributes<HTMLElement>, "onContextMenu" | "onKeyDown">
  /** Use `table-fixed` for strict non-scrollable viewport budget (auto-enabled when columns use `wrap`/`priority`/`width`). */
  fixedLayout?: boolean
  pageSize?: number
  /** Choices offered in the footer's rows-per-page selector (default `[10, 20, 50, 100, 200]`). */
  pageSizeOptions?: readonly number[]
  /** Show the rows-per-page selector in the footer (defaults to true for filtered or multi-page tables). */
  showPageSize?: boolean
  /** Controlled page-size callback. When omitted, `DataTable` manages (and persists by `columnsKey`) its own page size. */
  onPageSizeChange?: (pageSize: number) => void
  initialSorting?: SortingState
  /** Keep the sort and the page in the URL (`?sort=-name&page=2`) so reload,
   *  Back and a shared link restore them. A string is a key prefix
   *  (`"events"` -> `events_sort`, `events_page`) for a page with two tables. */
  urlState?: boolean | string
  empty: React.ReactNode
  /** Remember column visibility under this key (enables header `ColumnsContextMenu` and footer reset/keyboard controls). */
  columnsKey?: string
  /** Hidden until the reader shows them. */
  defaultHidden?: readonly string[]
  /** Above the table (`TableStrip`): a FilterBar. It stays when no
   *  rows match, so the filter that emptied the table can be cleared. */
  filters?: React.ReactNode
  /** The footer stays as it is whatever the filters leave. On with `filters`;
   *  set it where the filters stand outside the table. */
  steady?: boolean
  /** The footer's count when everything fits on one page (defaults to
   *  "{total} items" when `showTotal` is true; a paged table shows its range). */
  summary?: React.ReactNode
  /** Show that one-page count (default `true`). */
  showTotal?: boolean
  selection?: RowSelection
  /** `"toggle"` (default): checkboxes only in Select Mode, entered by
   *  right-clicking a row, pressing `Shift+F10` / `ContextMenu`, or activating
   *  the keyboard/touch Select trigger in `TableFooter`. `"always"`: the
   *  checkbox column is always there. */
  selectionMode?: "toggle" | "always"
  /** The BulkBar's actions for the selected ids. */
  bulkActions?: (
    ids: readonly string[],
    /** `offPage`: the selected ids not on this page (name them in the confirm). */
    context: BulkContext
  ) => React.ReactNode
  /** A bulk action is running (`useBulkRunner().busy`): the bar is busy. */
  bulkBusy?: boolean
  /** "3 items selected". */
  selectionNoun?: { one: string; other: string }
  /** The row checkbox's name; default "Select row". */
  selectLabel?: (row: TData) => string
  className?: string
}

function DataTableView<TData extends RowData>({
  view,
  label,
  id,
  columns,
  data,
  globalFilter = "",
  filterKey,
  getRowId,
  loading = false,
  rowHref,
  onRowOpen,
  activeRowId,
  rowLabel,
  rowEvents,
  fixedLayout,
  pageSize = 10,
  pageSizeOptions = DEFAULT_PAGE_SIZE_OPTIONS,
  showPageSize,
  onPageSizeChange,
  initialSorting = [],
  empty,
  columnsKey,
  defaultHidden,
  filters,
  steady = Boolean(filters),
  summary,
  showTotal = true,
  selection,
  selectionMode = "toggle",
  bulkActions,
  bulkBusy = false,
  selectionNoun,
  selectLabel,
  className,
}: DataTableProps<TData> & {
  /** Sort and page kept outside the table (the URL) in place of its own. */
  view?: TableView
}) {
  const [selectMode, setSelectMode] = useState(false)
  const [headerMenu, setHeaderMenu] = useState<ColumnsMenuPoint | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const inSelectMode = Boolean(
    selection && selectionMode === "toggle" && selectMode
  )
  // The checkbox column: always, or only while selecting.
  const select = useSelectSlide(
    Boolean(selection && (selectionMode === "always" || selectMode)),
    selectionMode === "toggle"
  )
  const showSelect = Boolean(selection && select.mounted)
  const exitSelectMode = useCallback(() => {
    const hadFocusInTable =
      typeof document !== "undefined" &&
      Boolean(
        rootRef.current?.contains(document.activeElement) ||
          document.activeElement?.closest('[data-slot="bulk-bar"]')
      )
    selection?.clear()
    setSelectMode(false)
    if (hadFocusInTable) {
      window.setTimeout(() => {
        tableHome(rootRef.current)?.focus({ preventScroll: true })
      }, 0)
    }
  }, [selection])

  const hasActiveSelection = Boolean(
    inSelectMode || (selection && selection.count > 0)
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
        !inSelectMode &&
        target &&
        !rootRef.current?.contains(target) &&
        !target.closest('[data-slot="bulk-bar"]')
      ) {
        return
      }
      event.preventDefault()
      if (inSelectMode) exitSelectMode()
      else selection?.clear()
    }
    document.addEventListener("keydown", onKeyDown)
    return () => document.removeEventListener("keydown", onKeyDown)
  }, [hasActiveSelection, headerMenu, inSelectMode, exitSelectMode, selection])
  const safePropPageSize = Math.max(1, pageSize)
  const isPageSizeControlled = Boolean(onPageSizeChange)
  const [prefPageSize, setPrefPageSize] = usePageSizePref(
    !isPageSizeControlled ? (columnsKey ?? null) : null,
    safePropPageSize
  )
  const safePageSize = isPageSizeControlled ? safePropPageSize : prefPageSize
  const columnOptions = useMemo(() => columnOptionsOf(columns), [columns])
  const visibility = useColumnVisibility(
    columnsKey ?? null,
    columnOptions,
    defaultHidden
  )
  const columnVisibility = useMemo(
    () => visibilityState(visibility.hidden),
    [visibility.hidden]
  )
  // Sort and page: the table's own, or the caller's (`urlState`).
  const [ownSorting, setOwnSorting] = useState<SortingState>(initialSorting)
  const [ownPageIndex, setOwnPageIndex] = useState(0)
  const sorting = view ? view.sorting : ownSorting
  const storedPageIndex = view ? view.pageIndex : ownPageIndex
  const viewSet = view?.set
  const setView = useCallback<TableView["set"]>(
    (next) => {
      if (viewSet) {
        viewSet(next)
        return
      }
      if (next.sorting) setOwnSorting(next.sorting)
      if (next.pageIndex !== undefined) setOwnPageIndex(next.pageIndex)
    },
    [viewSet]
  )
  const handlePageSizeChange = useCallback(
    (next: number) => {
      const clamped = Math.max(1, next)
      if (onPageSizeChange) {
        onPageSizeChange(clamped)
      } else {
        setPrefPageSize(clamped)
      }
    },
    [onPageSizeChange, setPrefPageSize]
  )
  // A new filter or page size starts from page 1. This render already shows
  // page 1; the stored page follows before paint.
  const resetKey = `${globalFilter}|${filterKey ?? ""}|${safePageSize}`
  const [resetSeen, setResetSeen] = useState(resetKey)
  const filterChanged = resetSeen !== resetKey
  const effectivePagination = useMemo<PaginationState>(
    () => ({
      pageIndex: filterChanged ? 0 : storedPageIndex,
      pageSize: safePageSize,
    }),
    [filterChanged, storedPageIndex, safePageSize]
  )
  useIsomorphicLayoutEffect(() => {
    if (!filterChanged) return
    setResetSeen(resetKey)
    setView({ pageIndex: 0 })
  }, [filterChanged, resetKey, setView])

  const stableGetRowId = useCallback(
    (row: TData) => (getRowId ? getRowId(row) : ""),
    [getRowId]
  )

  const surfaceRef = useRef<HTMLDivElement>(null)
  const leafColumns = useMemo(
    () => flattenTanStackLeafColumns(columns),
    [columns]
  )
  const useFixedLayout =
    fixedLayout ??
    leafColumns.some(({ id: colId, column }) => {
      if (visibility.hidden.has(colId)) return false
      const m = column.meta
      return Boolean(
        m?.wrap || m?.width || m?.priority || m?.minWidth || m?.grow
      )
    })
  const table = useTable({
    features: tableKit,
    data,
    columns,
    state: {
      sorting,
      globalFilter,
      pagination: effectivePagination,
      columnVisibility,
    },
    onSortingChange: (updater) => {
      setView({
        sorting: typeof updater === "function" ? updater(sorting) : updater,
        pageIndex: 0,
      })
    },
    onPaginationChange: (updater) => {
      const next =
        typeof updater === "function" ? updater(effectivePagination) : updater
      setView({ pageIndex: next.pageIndex })
    },
    getRowId: getRowId ? stableGetRowId : undefined,
    globalFilterFn: "includesString",
    // Polls hand in a new array every time; that must not reset the page.
    autoResetPageIndex: false,
  })

  // What the columns hold, worked out from the elements: no DOM, so the
  // server's first paint has the widths (table-columns.ts). From every row,
  // not just this page's: paging moves no column.
  const sampleRows = table.getCoreRowModel().rows
  const cellPx = useColumnWidthsSeen(
    useMemo(() => {
      const widest: Record<string, number> = {}
      if (!useFixedLayout) return widest
      const sample = sampleRows.slice(0, MEASURED_ROWS)
      leafColumns.forEach(({ id: colId, column }, at) => {
        if (!sample.length || column.meta?.cellKind === "menu") return
        let width = 0
        for (const row of sample) {
          const cell = row
            .getAllCells()
            .find((candidate) => candidate.column.id === colId)
          if (!cell) return
          const def = cell.column.columnDef.cell
          const content =
            typeof def === "string"
              ? contentWidth(def)
              : typeof def === "function" && !def.prototype?.isReactComponent
                ? contentWidth(
                    (def as (context: unknown) => React.ReactNode)(
                      cell.getContext()
                    )
                  )
                : null
          if (content === null) return
          width = Math.max(width, content)
        }
        widest[colId] = columnCellPx(
          width,
          at === 0 || at === leafColumns.length - 1
        )
      })
      return widest
    }, [sampleRows, leafColumns, useFixedLayout])
  )
  const userBudgetItems = useMemo<ColumnBudgetItem[]>(() => {
    const shown = leafColumns.filter(({ id: colId }) => !visibility.hidden.has(colId))
    return shown.map(({ id: colId, column }, at) => {
      const meta = column.meta
      const headWidth = contentWidth(
        typeof column.header === "string" ? column.header : meta?.label,
        { size: 12, medium: true }
      )
      return {
        id: colId,
        priority: meta?.priority,
        width: meta?.width,
        minWidth: meta?.minWidth,
        className: meta?.className,
        hideable: meta?.hideable !== false && column.enableHiding !== false,
        cellKind: meta?.cellKind,
        wrap: meta?.wrap,
        grow: meta?.grow,
        headPx: headWidth
          ? columnHeadPx(headWidth, {
              sortable: table.getColumn(colId)?.getCanSort(),
              edge: at === 0 || at === shown.length - 1,
            })
          : undefined,
        cellPx: cellPx[colId],
      }
    })
  }, [leafColumns, visibility.hidden, cellPx, table])
  const hasBudgetRules =
    useFixedLayout ||
    userBudgetItems.some((c) => {
      const legacy = parseLegacyResponsiveVisibility(c.className)
      return Boolean(
        c.priority ||
          c.minWidth ||
          legacy.viewportMinPx !== null ||
          legacy.containerMinPx !== null ||
          legacy.alwaysHidden
      )
    })

  const budgetScopeId = useId()
  const budget = useTableColumnBudget(surfaceRef, userBudgetItems, {
    enabled: hasBudgetRules,
  })
  const hiddenIds = budget.measured ? budget.hiddenIds : undefined
  const budgetCss = useMemo(
    () =>
      (useFixedLayout
        ? buildColumnWidthCss(budgetScopeId, userBudgetItems, {
            rootFontPx: budget.rootFontPx,
            hiddenIds,
          })
        : "") +
      (hasBudgetRules && !hiddenIds
        ? buildTableBudgetCss(budgetScopeId, userBudgetItems)
        : ""),
    [
      useFixedLayout,
      hasBudgetRules,
      hiddenIds,
      budget.rootFontPx,
      budgetScopeId,
      userBudgetItems,
    ]
  )
  // The columns the table has no room for stay out of the DOM.
  const fits = (colId: string) => !hiddenIds?.has(colId)

  const rows = table.getRowModel().rows
  const total = table.getFilteredRowModel().rows.length
  const { pageIndex } = effectivePagination
  // Rows went away under the current page (a poll, a delete), or the URL
  // names a page past the end: clamp before paint.
  const lastPage = Math.max(0, Math.ceil(total / safePageSize) - 1)
  const pastEnd = !filterChanged && !loading && pageIndex > lastPage
  useIsomorphicLayoutEffect(() => {
    if (pastEnd) setView({ pageIndex: lastPage })
  }, [pastEnd, lastPage, setView])
  const pageIds = useMemo(() => rows.map((row) => row.id), [rows])
  // A client table knows every row the filter matches: "Select all N".
  const filteredRows = table.getFilteredRowModel().rows
  const allIds = useMemo(
    () => filteredRows.map((row) => row.id),
    [filteredRows]
  )
  // Selected rows out of sight (other pages): counted in the BulkBar and
  // handed to bulkActions, so the confirm can say the action reaches them.
  const offPageIds = selection ? offPage(selection.ids, pageIds) : []
  const visibleCols = table
    .getVisibleLeafColumns()
    .filter((column) => fits(column.id))
  const span = Math.max(1, visibleCols.length + (showSelect ? 1 : 0))
  const totalPages = Math.max(1, Math.ceil(total / safePageSize))
  const resolvedSummary =
    summary !== undefined
      ? summary
      : showTotal && total > 0
        ? (
            <>
              <span className="font-medium text-foreground">{num(total)}</span>{" "}
              {total === 1 ? "item" : "items"}
            </>
          )
        : null
  const showHeader = (loading && rows.length === 0) || rows.length > 0
  const refreshDim = usePendingPhase(Boolean(loading && rows.length > 0), {
    delayMs: 150,
    minVisibleMs: 300,
    fadeOutMs: 0,
  }).show
  const showView =
    rows.length > 0 || loading || inSelectMode || steady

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
    original: TData,
    rowId: string
  ) => {
    if ((event.target as HTMLElement | null)?.closest("input,textarea")) return
    const rowContextMenu = rowEvents?.(original)?.onContextMenu
    if (rowContextMenu && !inSelectMode) {
      rowContextMenu(event)
      return
    }
    if (selection) {
      event.preventDefault()
      setHeaderMenu(null)
      if (selectionMode === "toggle" && !selectMode) {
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
    original: TData,
    rowId: string
  ) => {
    const rowOnKeyDown = rowEvents?.(original)?.onKeyDown
    if (rowOnKeyDown && !inSelectMode) {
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
      if (selectionMode === "toggle" && !selectMode) {
        startSelecting(rowId)
      } else {
        selection.toggle(rowId, !selection.isSelected(rowId), {
          order: pageIds,
        })
      }
      return
    }
    if (inSelectMode && rowOnKeyDown) {
      rowOnKeyDown(event)
    }
  }

  return (
    <div
      ref={rootRef}
      id={id}
      data-slot="data-table"
      data-select-mode={inSelectMode ? "true" : undefined}
      className={cn("grid min-w-0 gap-2", className)}
    >
      <TableStrip filters={filters} />
      <div className="grid min-w-0 gap-2">
      <div className="min-w-0 overflow-clip surface">
        <div
          ref={surfaceRef}
          data-table-budget={budgetCss ? budgetScopeId : undefined}
          className="min-w-0 @container/table"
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
            inSelectMode || select.slide === "out" ? "true" : undefined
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
              {table.getHeaderGroups().map((group) => (
                <TableRow key={group.id}>
                  {showSelect && selection ? (
                    <SelectHead />
                  ) : null}
                  {group.headers.map((header) => {
                    const meta = header.column.columnDef.meta
                    // A group's head spans the columns of it that fit.
                    const colSpan = header
                      .getLeafHeaders()
                      .filter(
                        (leaf) => !leaf.subHeaders.length && fits(leaf.column.id)
                      ).length
                    if (colSpan === 0) return null
                    const headStyle =
                      !useFixedLayout && !header.isPlaceholder && colSpan === 1
                        ? columnHeadStyle(meta ?? {}, budget.rootFontPx)
                        : undefined
                    return (
                      <SortHead
                        key={header.id}
                        colId={header.column.id}
                        style={headStyle}
                        sorted={header.column.getIsSorted()}
                        align={meta?.align}
                        className={tableHeadClass({
                          ...(meta ?? {}),
                          omitPriority: budget.measured,
                        })}
                        colSpan={colSpan > 1 ? colSpan : undefined}
                        onSort={
                          !header.isPlaceholder && header.column.getCanSort()
                            ? header.column.getToggleSortingHandler()
                            : undefined
                        }
                      >
                        {header.isPlaceholder ? null : (
                          <ColumnSlot
                            render={header.column.columnDef.header}
                            context={header.getContext()}
                          />
                        )}
                      </SortHead>
                    )
                  })}
                </TableRow>
              ))}
            </TableHeader>
          ) : null}
          <TableBody
            {...cutTextTitles}
            className={cn(
              "transition-opacity duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]",
              refreshDim && "opacity-50"
            )}
          >
            {loading && rows.length === 0 ? (
              Array.from({ length: Math.min(safePageSize, 6) }, (_, index) => (
                <TableRow key={index} className="animate-skeleton-in">
                  <TableCell colSpan={span}>
                    <Skeleton className="h-6 w-full" />
                  </TableCell>
                </TableRow>
              ))
            ) : rows.length ? (
              rows.map((row) => {
                const cells = row
                  .getVisibleCells()
                  .filter((cell) => fits(cell.column.id))
                // The row link goes in the first cell that shows at every
                // width (never the checkbox, never a `hidden md:...` column).
                const linkAt = Math.max(
                  0,
                  cells.findIndex(
                    (cell) =>
                      !hiddenByWidth(
                        tableColumnClass({
                          ...(cell.column.columnDef.meta ?? {}),
                          omitPriority: budget.measured,
                        })
                      )
                  )
                )
                // Data-supplied: an off-site href leaves the row unlinked.
                const href = rowHref
                  ? safeHref(rowHref(row.original))
                  : undefined
                const interactive = Boolean(inSelectMode || href || onRowOpen)
                const isActive = activeRowId != null && row.id === activeRowId
                return (
                  <RowSelectContext
                    key={row.id}
                    value={
                      selection && selectionMode === "toggle"
                        ? () => startSelecting(row.id)
                        : null
                    }
                  >
                    <TableRow
                      {...rowEvents?.(row.original)}
                      onContextMenu={(event) =>
                        handleRowRightClick(event, row.original, row.id)
                      }
                      onKeyDown={(event) =>
                        handleRowKeyDown(event, row.original, row.id)
                      }
                      className={cn(
                        interactive &&
                          "row-host not-data-[state=selected]:data-[active=true]:hover:bg-primary-tint-hover not-data-[state=selected]:data-[active=true]:has-[[data-row-link]:focus-visible]:bg-primary-tint-hover",
                        "transition-[background-color,box-shadow] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] [&>td:first-child]:transition-[box-shadow] [&>td:first-child]:duration-150 [&>td:first-child]:ease-[cubic-bezier(0.22,1,0.36,1)] data-[active=true]:[&>td:first-child]:shadow-[inset_2px_0_0_var(--ring)]"
                      )}
                      data-active={isActive ? "true" : undefined}
                      data-state={
                        selection?.isSelected(row.id) ? "selected" : undefined
                      }
                    >
                      {showSelect && selection ? (
                        <SelectCell
                          selection={selection}
                          id={row.id}
                          order={pageIds}
                          label={selectLabel?.(row.original) ?? "Select row"}
                          leaving={select.slide === "out"}
                        />
                      ) : null}
                      {cells.map((cell, at) => {
                        const meta = cell.column.columnDef.meta
                        const def = cell.column.columnDef.cell
                        const content =
                          typeof def === "string" ? (
                            def
                          ) : (
                            <ColumnSlot render={def} context={cell.getContext()} />
                          )
                        // Apply inert directly to non-link cells and keep a
                        // persistent element tree for the link cell so toggling
                        // Select Mode never unmounts or remounts cell subtrees.
                        const inertCell = inSelectMode && at !== linkAt
                        const canToggleSelect = Boolean(
                          selection && selectionMode === "toggle"
                        )
                        const rendered = meta?.wrap ? (
                          <div
                            data-cell-wrap={meta.wrap}
                            inert={(inSelectMode && at === linkAt) || undefined}
                            className={cn(
                              "min-w-0",
                              columnWrapContentClass(meta.wrap)
                            )}
                          >
                            {content}
                          </div>
                        ) : at === linkAt && canToggleSelect ? (
                          <div
                            inert={inSelectMode || undefined}
                            className="contents"
                          >
                            {content}
                          </div>
                        ) : (
                          content
                        )
                        return (
                          <TableCell
                            key={cell.id}
                            data-col-id={cell.column.id}
                            inert={inertCell || undefined}
                            data-cell={
                              meta?.cellKind ??
                              (typeof content === "string" ||
                              typeof content === "number"
                                ? "text"
                                : undefined)
                            }
                            className={cn(
                              meta?.align === "end" && "text-right tabular-nums",
                              tableColumnClass({
                                ...(meta ?? {}),
                                omitPriority: budget.measured,
                              })
                            )}
                          >
                            {at === linkAt ? (
                              inSelectMode && selection ? (
                                <RowAction
                                  label={selectLabel?.(row.original) ?? "Select row"}
                                  pressed={selection.isSelected(row.id)}
                                  tabIndex={-1}
                                  ariaHidden
                                  preventShiftTextSelect
                                  onClick={(event) => {
                                    selection.toggle(
                                      row.id,
                                      !selection.isSelected(row.id),
                                      { range: event.shiftKey, order: pageIds }
                                    )
                                  }}
                                />
                              ) : href ? (
                                <RowLink
                                  href={href}
                                  label={rowLabel?.(row.original) ?? "Open row"}
                                />
                              ) : onRowOpen ? (
                                <RowAction
                                  onClick={() => onRowOpen(row.original)}
                                  label={rowLabel?.(row.original) ?? "Open row"}
                                  current={isActive}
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
      </div>
      <TableFooter
        pager={
          showView ? (
            <Pager
              total={total}
              offset={pageIndex * safePageSize}
              count={rows.length}
              page={pageIndex + 1}
              pageSize={safePageSize}
              totalPages={totalPages}
              hasPrev={table.getCanPreviousPage()}
              hasNext={table.getCanNextPage()}
              onPrev={() => table.previousPage()}
              onNext={() => table.nextPage()}
              onPageChange={(nextPage) => table.setPageIndex(nextPage - 1)}
              prevLabel="Previous"
              nextLabel="Next"
              summary={resolvedSummary}
              // A filtered list keeps its footer the same whatever is left.
              steady={steady}
              loading={loading}
            />
          ) : null
        }
        rowsPerPage={
          showView &&
          (showPageSize ??
            Boolean(
              steady ||
                total >
                  Math.min(
                    safePageSize,
                    ...(pageSizeOptions.length ? pageSizeOptions : [safePageSize])
                  )
            )) ? (
            <PageSizeSelect
              value={safePageSize}
              onChange={handlePageSizeChange}
              options={pageSizeOptions}
            />
          ) : null
        }
        visibility={columnsKey ? visibility : undefined}
        onOpenColumns={columnsKey ? openColumnsAtElement : undefined}
        onToggleSelect={
          selection &&
          selectionMode === "toggle" &&
          (rows.length > 0 || inSelectMode)
            ? () => {
                if (inSelectMode) exitSelectMode()
                else setSelectMode(true)
              }
            : undefined
        }
        selectMode={inSelectMode}
      />
      </div>
      {selection && bulkActions ? (
        <BulkBar
          variant="footer"
          active={inSelectMode}
          count={selection.count}
          noun={selectionNoun}
          onClear={selection.clear}
          page={{
            count: pageIds.length,
            only: selection.isOnlyPage(pageIds),
            onSelect: () => selection.selectPage(pageIds),
          }}
          all={
            allIds
              ? { count: allIds.length, onSelect: () => selection.set(allIds) }
              : undefined
          }
          offPage={offPageIds.length}
          busy={bulkBusy}
          notice={
            selection.clearedByReset ? "Selection cleared: filter changed" : ""
          }
          trailing={
            inSelectMode ? (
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
