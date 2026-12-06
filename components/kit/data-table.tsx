"use client"

import { useCallback, useMemo, useRef, useState } from "react"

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

import { BulkBar } from "@/components/kit/bulk-bar"
import { TableToolbar } from "@/components/kit/columns-menu"
import { Pager } from "@/components/kit/pager"
import { RowAction, RowLink } from "@/components/kit/row-link"
import { SelectCell, SelectHead } from "@/components/kit/row-select"
import { SortHead } from "@/components/kit/sort-head"
import {
  columnHeadStyle,
  columnWrapContentClass,
  parseLegacyResponsiveVisibility,
  tableColumnClass,
  tableHeadClass,
  type ColumnBudgetItem,
  type ColumnPriority,
  type ColumnWrap,
} from "@/components/kit/table-columns"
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
    width?: string
    /** Minimum readable width floor in px enforced by the responsive column budget. */
    minWidth?: number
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
 * - Polled data keeps its page: a refresh never jumps back to page 1, and a
 *   page that no longer exists is clamped. Changing the filter goes to page 1.
 * - The search matches columns that allow it; set `enableGlobalFilter: false`
 *   on columns like timestamps whose text would match everything.
 * - Filtering, sorting and paging run in the browser. That covers a few
 *   thousand rows; beyond that, page on the server and render a page at a time.
 *   For 10k+ rows that must scroll as one list, use VirtualTable.
 * - `columnsKey` adds the Columns menu (toolbar, right) and remembers the
 *   choice per key in localStorage; `meta.hideable: false` keeps a column.
 *   `toolbar` is the left of that row (filter chips, search).
 * - `selection` (useRowSelection) adds a checkbox column; `bulkActions`
 *   renders the BulkBar while rows are selected. Needs `getRowId`.
 */
export function DataTable<TData extends RowData>({
  label,
  id,
  columns,
  data,
  globalFilter = "",
  getRowId,
  loading = false,
  rowHref,
  onRowOpen,
  rowLabel,
  rowEvents,
  fixedLayout,
  pageSize = 10,
  initialSorting = [],
  empty,
  columnsKey,
  defaultHidden,
  toolbar,
  summary,
  showTotal = true,
  selection,
  bulkActions,
  bulkBusy = false,
  selectionNoun,
  selectLabel,
  className,
}: {
  /** The table's accessible name. */
  label?: string
  /** On the root (`data-slot="data-table"`): find it for `tableHome`. */
  id?: string
  columns: Columns<TData>
  data: TData[]
  /** Text matched against every column that allows global filtering. */
  globalFilter?: string
  /** A stable id per row (the resource name), so rows keep identity across polls. */
  getRowId?: (row: TData) => string
  /** First load: skeleton rows instead of the empty row. */
  loading?: boolean
  /** Makes each row open this URL as a whole (a link over the row). */
  rowHref?: (row: TData) => string
  /** Drawer/dialog row opener (accessible stretched `<button>` sibling to `rowHref`). */
  onRowOpen?: (row: TData) => void
  /** The row link/button's accessible name ("Open invoice 2041"); default "Open row". */
  rowLabel?: (row: TData) => string
  /** Handlers for each row, e.g. `rowMenuOpeners(...)`. */
  rowEvents?: (
    row: TData
  ) => Pick<React.HTMLAttributes<HTMLElement>, "onContextMenu" | "onKeyDown">
  /** Use `table-fixed` for strict non-scrollable viewport budget (auto-enabled when columns use `wrap`/`priority`/`width`). */
  fixedLayout?: boolean
  pageSize?: number
  initialSorting?: SortingState
  empty: React.ReactNode
  /** Remember the Columns menu's choice under this key (and show the menu). */
  columnsKey?: string
  /** Hidden until the reader shows them. */
  defaultHidden?: readonly string[]
  /** Left side of the table-attached controls cap (search, extra controls). */
  toolbar?: React.ReactNode
  /** Custom total summary beside pagination (defaults to "{total} items" when `showTotal` is true). */
  summary?: React.ReactNode
  /** Show the row count summary in the attached controls cap (default `true`). */
  showTotal?: boolean
  selection?: RowSelection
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
}) {
  const safePageSize = Math.max(1, pageSize)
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
  const [sorting, setSorting] = useState<SortingState>(initialSorting)
  const [pagination, setPagination] = useState<PaginationState>({
    pageIndex: 0,
    pageSize: safePageSize,
  })
  // React to `pageSize` prop changes immediately (adjusting state during render).
  const activePagination =
    pagination.pageSize === safePageSize
      ? pagination
      : { pageIndex: 0, pageSize: safePageSize }
  if (pagination.pageSize !== safePageSize) {
    setPagination(activePagination)
  }
  // A new filter starts from page 1 (adjusting state during render).
  const [filterSeen, setFilterSeen] = useState(globalFilter)
  if (filterSeen !== globalFilter) {
    setFilterSeen(globalFilter)
    setPagination((current) => ({ ...current, pageIndex: 0 }))
  }

  const stableGetRowId = useCallback(
    (row: TData) => (getRowId ? getRowId(row) : ""),
    [getRowId]
  )

  const surfaceRef = useRef<HTMLDivElement>(null)
  const leafColumns = useMemo(
    () => flattenTanStackLeafColumns(columns),
    [columns]
  )
  const userBudgetItems = useMemo<ColumnBudgetItem[]>(() => {
    const items: ColumnBudgetItem[] = []
    for (const { id: colId, column } of leafColumns) {
      if (visibility.hidden.has(colId)) continue
      const meta = column.meta
      items.push({
        id: colId,
        priority: meta?.priority,
        width: meta?.width,
        minWidth: meta?.minWidth,
        className: meta?.className,
        hideable: meta?.hideable !== false && column.enableHiding !== false,
        cellKind: meta?.cellKind,
      })
    }
    return items
  }, [leafColumns, visibility.hidden])

  const useFixedLayout =
    fixedLayout ??
    leafColumns.some(({ id: colId, column }) => {
      if (visibility.hidden.has(colId)) return false
      const m = column.meta
      return Boolean(m?.wrap || m?.width || m?.priority || m?.minWidth)
    })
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

  const budget = useTableColumnBudget(surfaceRef, userBudgetItems, {
    selectColumn: Boolean(selection),
    enabled: hasBudgetRules,
  })

  const effectiveColumnVisibility = useMemo(() => {
    if (!budget.measured || budget.hiddenIds.size === 0) {
      return columnVisibility
    }
    const merged = new Set(visibility.hidden)
    for (const colId of budget.hiddenIds) merged.add(colId)
    return visibilityState(merged)
  }, [budget.measured, budget.hiddenIds, columnVisibility, visibility.hidden])

  const table = useTable({
    features: tableKit,
    data,
    columns,
    state: {
      sorting,
      globalFilter,
      pagination: activePagination,
      columnVisibility: effectiveColumnVisibility,
    },
    onSortingChange: setSorting,
    onPaginationChange: setPagination,
    getRowId: getRowId ? stableGetRowId : undefined,
    globalFilterFn: "includesString",
    // Polls hand in a new array every time; that must not reset the page.
    autoResetPageIndex: false,
  })

  const rows = table.getRowModel().rows
  const total = table.getFilteredRowModel().rows.length
  const { pageIndex } = activePagination
  // Rows went away under the current page (a poll, a delete): clamp.
  const lastPage = Math.max(0, Math.ceil(total / safePageSize) - 1)
  if (pageIndex > lastPage) {
    setPagination((current) => ({ ...current, pageIndex: lastPage }))
  }
  const pageIds = useMemo(() => rows.map((row) => row.id), [rows])
  // Selected rows out of sight (other pages): counted in the BulkBar and
  // handed to bulkActions, so the confirm can say the action reaches them.
  const offPageIds = selection ? offPage(selection.ids, pageIds) : []
  const visibleCols = table.getVisibleLeafColumns()
  const span = Math.max(1, visibleCols.length + (selection ? 1 : 0))
  const totalPages = Math.max(1, Math.ceil(total / safePageSize))
  const hasPager = table.getCanPreviousPage() || table.getCanNextPage()
  const showBulkInline = Boolean(
    selection && bulkActions && selection.count > 0
  )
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
  const showToolbarCap =
    !showBulkInline &&
    (rows.length > 0 || loading) &&
    Boolean(toolbar || columnsKey || hasPager || resolvedSummary)

  return (
    <div
      id={id}
      data-slot="data-table"
      className={cn("grid min-w-0 gap-3", className)}
      onKeyDown={(event) => {
        // Esc clears the selection from the table or the bar (not from a
        // field, nor a menu in a portal, which isn't inside this element).
        if (
          event.key !== "Escape" ||
          event.defaultPrevented ||
          !selection?.count ||
          !event.currentTarget.contains(event.target as Node) ||
          (event.target as HTMLElement).closest("input,textarea")
        )
          return
        event.preventDefault()
        selection.clear()
      }}
    >
      <div className="min-w-0 overflow-clip surface">
        {selection && bulkActions ? (
          <BulkBar
            variant="inline"
            count={selection.count}
            noun={selectionNoun}
            onClear={selection.clear}
            offPage={offPageIds.length}
            busy={bulkBusy}
            notice={
              selection.clearedByReset ? "Selection cleared: filter changed" : ""
            }
          >
            {bulkActions(selection.ids, { offPage: offPageIds })}
          </BulkBar>
        ) : null}
        {showToolbarCap ? (
          <TableToolbar
            attached
            visibility={columnsKey ? visibility : undefined}
            summary={resolvedSummary}
          >
            {hasPager ? (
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
              />
            ) : null}
            {toolbar}
          </TableToolbar>
        ) : null}
        <div ref={surfaceRef} className="min-w-0 @container/table">
        <Table
          aria-label={label}
          aria-busy={loading || undefined}
          tabIndex={-1}
          data-table-home=""
          data-overflow-fallback={
            useFixedLayout && budget.overflowFallback ? "true" : undefined
          }
          style={
            useFixedLayout && budget.minTableWidth
              ? { minWidth: budget.minTableWidth }
              : undefined
          }
          className={cn(
            "outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
            useFixedLayout && "table-fixed"
          )}
        >
          <TableHeader>
            {table.getHeaderGroups().map((group) => (
              <TableRow key={group.id}>
                {selection ? (
                  <SelectHead selection={selection} pageIds={pageIds} />
                ) : null}
                {group.headers.map((header) => {
                  const meta = header.column.columnDef.meta
                  const headStyle =
                    !header.isPlaceholder && header.colSpan === 1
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
                      colSpan={header.colSpan > 1 ? header.colSpan : undefined}
                      onSort={
                        !header.isPlaceholder && header.column.getCanSort()
                          ? header.column.getToggleSortingHandler()
                          : undefined
                      }
                    >
                      {header.isPlaceholder ? null : (
                        <table.FlexRender header={header} />
                      )}
                    </SortHead>
                  )
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody
            className={cn(
              "transition-opacity",
              loading && rows.length > 0 && "opacity-50"
            )}
          >
            {loading && rows.length === 0 ? (
              Array.from({ length: Math.min(safePageSize, 6) }, (_, index) => (
                <TableRow key={index}>
                  <TableCell colSpan={span}>
                    <Skeleton className="h-6 w-full" />
                  </TableCell>
                </TableRow>
              ))
            ) : rows.length ? (
              rows.map((row) => {
                const cells = row.getVisibleCells()
                // The row link goes in the first cell that shows at every
                // width (never the checkbox, never a `hidden md:…` column).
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
                const interactive = Boolean(href || onRowOpen)
                return (
                  <TableRow
                    key={row.id}
                    {...rowEvents?.(row.original)}
                    className={cn(interactive && "row-host")}
                    data-state={
                      selection?.isSelected(row.id) ? "selected" : undefined
                    }
                  >
                    {selection ? (
                      <SelectCell
                        selection={selection}
                        id={row.id}
                        order={pageIds}
                        label={selectLabel?.(row.original) ?? "Select row"}
                      />
                    ) : null}
                    {cells.map((cell, at) => {
                      const meta = cell.column.columnDef.meta
                      const content = flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext()
                      )
                      const rendered = meta?.wrap ? (
                        <div
                          data-cell-wrap={meta.wrap}
                          className={cn(
                            "min-w-0",
                            columnWrapContentClass(meta.wrap)
                          )}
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
                            href ? (
                              <RowLink
                                href={href}
                                label={rowLabel?.(row.original) ?? "Open row"}
                              />
                            ) : onRowOpen ? (
                              <RowAction
                                onClick={() => onRowOpen(row.original)}
                                label={rowLabel?.(row.original) ?? "Open row"}
                              />
                            ) : null
                          ) : null}
                          {rendered}
                        </TableCell>
                      )
                    })}
                  </TableRow>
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
    </div>
  )
}
