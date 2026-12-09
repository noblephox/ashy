"use client"

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react"

import {
  columnFilteringFeature,
  columnVisibilityFeature,
  createFilteredRowModel,
  createSortedRowModel,
  filterFn_includesString,
  flexRender,
  globalFilteringFeature,
  metaHelper,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_basic,
  sortFn_datetime,
  sortFn_text,
  tableFeatures,
  useTable,
  type ColumnDef,
  type RowData,
  type SortingState,
} from "@tanstack/react-table"
import { useVirtualizer } from "@tanstack/react-virtual"

import {
  ColumnsContextMenu,
  TableFooter,
  TableStrip,
} from "@/components/kit/columns-menu"
import {
  columnOptionsOf,
  flattenTanStackLeafColumns,
  hiddenByWidth,
  visibilityState,
  type Columns,
} from "@/components/kit/data-table"
import { RowAction, RowLink } from "@/components/kit/row-link"
import { SortHead } from "@/components/kit/sort-head"
import {
  buildTableBudgetCss,
  columnHeadStyle,
  parseLegacyResponsiveVisibility,
  tableColumnClass,
  tableHeadClass,
  type ColumnBudgetItem,
  type ColumnPriority,
  type ColumnWrap,
} from "@/components/kit/table-columns"
import {
  TableBody,
  TableCell,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { useColumnVisibility } from "@/hooks/use-column-visibility"
import { useIsomorphicLayoutEffect } from "@/hooks/use-isomorphic-layout-effect"
import { useTableColumnBudget } from "@/hooks/use-table-column-budget"
import { num } from "@/lib/format"
import { safeHref } from "@/lib/safe-href"
import { cn } from "@/lib/utils"

/**
 * VirtualTable's feature set: sorting, filtering and column visibility, with
 * no pagination feature so `table.getRowModel()` is always the full list.
 */
const virtualTableKit = tableFeatures({
  rowSortingFeature,
  columnFilteringFeature,
  globalFilteringFeature,
  columnVisibilityFeature,
  sortedRowModel: createSortedRowModel(),
  filteredRowModel: createFilteredRowModel(),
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
    minWidth?: number
    /** A flexible (widthless) column's share of the leftover width; default 1. */
    grow?: number
    className?: string
    label?: string
    hideable?: boolean
    cellKind?: "menu" | "text"
  }>(),
})

type VirtualTableKit = typeof virtualTableKit
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- columns hold mixed value types
type VirtualColumns<TData extends RowData> = ColumnDef<VirtualTableKit, TData, any>[]

/** kit.css `--row-h` in px, for the first render (before it is measured). */
const ROW_H = 44
/** Rows drawn past each side of the view. */
const OVERSCAN = 12

/**
 * One long client list that scrolls as a whole (10k+ rows: a log, every
 * product of a feed), drawing only the rows in view (@tanstack/react-virtual).
 * Same columns as DataTable (`Columns<T>`), sorted and filtered in the
 * browser, no pages.
 *
 * - Fixed row geometry: every row is kit.css `--row-h` (44px), read from
 *   the table once mounted. Cells are one line
 *   (`whitespace-nowrap`, truncate long text); a two-line cell would break
 *   the maths.
 * - Its own scroller, `height` px tall, with a sticky header. The scroller
 *   is a named, focusable region, so arrow keys and Page Down scroll it.
 * - `rowHref` rows open as a whole (RowLink); ↑/↓ move between rows as in
 *   any table, and the list scrolls to keep the focused row in view (the
 *   rows past it are drawn ahead).
 * - `aria-rowcount` is the whole list (+1 for the header) and every row has
 *   its `aria-rowindex`, so a screen reader says "row 9,412 of 20,001".
 * - The server renders the first screen of rows (`initialRect`), so there is
 *   no blank frame before hydration.
 * - Not for selection or bulk actions (use DataTable or ListTable), nor for
 *   rows of uneven height.
 */
export function VirtualTable<TData extends RowData>({
  label,
  columns,
  data,
  getRowId,
  globalFilter = "",
  initialSorting = [],
  rowHref,
  onRowOpen,
  rowLabel,
  mobileRow,
  mobileRowHeight = 64,
  fixedLayout,
  height = 560,
  empty,
  columnsKey,
  defaultHidden,
  filters,
  summary,
  className,
}: {
  /** The table's accessible name ("Feed products"). */
  label: string
  columns: Columns<TData>
  data: TData[]
  getRowId: (row: TData) => string
  globalFilter?: string
  initialSorting?: SortingState
  rowHref?: (row: TData) => string
  /** Drawer/dialog row opener (accessible stretched `<button>` sibling to `rowHref`). */
  onRowOpen?: (row: TData) => void
  rowLabel?: (row: TData) => string
  /** Optional virtualized mobile card renderer shown below `sm` instead of the table. */
  mobileRow?: (row: TData) => React.ReactNode
  /** Estimated/fixed height in px per mobile card row (default `64`). */
  mobileRowHeight?: number
  /** Use `table-fixed` for strict non-scrollable viewport budget (auto-enabled when columns use `wrap`/`width`). */
  fixedLayout?: boolean
  /** The scroller's height in px (it never grows past the rows). */
  height?: number
  empty: React.ReactNode
  columnsKey?: string
  defaultHidden?: readonly string[]
  /** Above the table (`TableStrip`): a FilterBar. */
  filters?: React.ReactNode
  /** Left side of `TableFooter` ("12,480 products"). */
  summary?: React.ReactNode
  className?: string
}) {
  const options = useMemo(() => columnOptionsOf(columns), [columns])
  const visibility = useColumnVisibility(
    columnsKey ?? null,
    options,
    defaultHidden
  )
  const columnVisibility = useMemo(
    () => visibilityState(visibility.hidden),
    [visibility.hidden]
  )
  const [sorting, setSorting] = useState<SortingState>(initialSorting)
  const [headerMenu, setHeaderMenu] = useState<{ x: number; y: number } | null>(
    null
  )
  const stableGetRowId = useCallback((row: TData) => getRowId(row), [getRowId])
  const scroller = useRef<HTMLDivElement>(null)
  const theadRef = useRef<HTMLTableSectionElement>(null)
  const [rowHeight, setRowHeight] = useState(ROW_H)
  const [headerHeight, setHeaderHeight] = useState(36)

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
        grow: meta?.grow,
      })
    }
    return items
  }, [leafColumns, visibility.hidden])

  const useFixedLayout =
    fixedLayout ??
    leafColumns.some(({ id: colId, column }) => {
      if (visibility.hidden.has(colId)) return false
      const m = column.meta
      return Boolean(
        m?.wrap || m?.width || m?.priority || m?.minWidth || m?.grow
      )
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

  const openColumnsAtElement = useCallback((el: HTMLElement) => {
    const rect = el.getBoundingClientRect()
    setHeaderMenu({ x: rect.left, y: rect.bottom + 4 })
  }, [])

  const budgetScopeId = useId()
  const budget = useTableColumnBudget(scroller, userBudgetItems, {
    enabled: hasBudgetRules,
  })
  const ssrBudgetCss = useMemo(
    () =>
      hasBudgetRules && !budget.measured
        ? buildTableBudgetCss(budgetScopeId, userBudgetItems)
        : "",
    [hasBudgetRules, budget.measured, budgetScopeId, userBudgetItems]
  )

  const effectiveColumnVisibility = useMemo(() => {
    if (!budget.measured || budget.hiddenIds.size === 0) {
      return columnVisibility
    }
    const merged = new Set(visibility.hidden)
    for (const colId of budget.hiddenIds) merged.add(colId)
    return visibilityState(merged)
  }, [budget.measured, budget.hiddenIds, columnVisibility, visibility.hidden])

  const table = useTable({
    features: virtualTableKit,
    data,
    // `tableKit` is a strict superset of `virtualTableKit` (adds pagination);
    // columns built against `Columns<TData>` are compatible with virtualTableKit.
    columns: columns as unknown as VirtualColumns<TData>,
    state: {
      sorting,
      globalFilter,
      columnVisibility: effectiveColumnVisibility,
    },
    onSortingChange: setSorting,
    getRowId: stableGetRowId,
    globalFilterFn: "includesString",
  })
  const rows = table.getRowModel().rows
  const visibleCols = table.getVisibleLeafColumns()
  const span = Math.max(1, visibleCols.length)

  // The row height from kit.css (`--row-h`, in rem), so a theme change of
  // the token is followed. Read once, before paint.
  useIsomorphicLayoutEffect(() => {
    const el = scroller.current
    if (!el) return
    const value = getComputedStyle(el).getPropertyValue("--row-h").trim()
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize)
    const px = value.endsWith("rem")
      ? parseFloat(value) * rem
      : parseFloat(value)
    if (Number.isFinite(px) && px > 0) setRowHeight(px)
    const thH = theadRef.current?.offsetHeight
    if (thH && thH > 0) setHeaderHeight(thH)
  }, [])

  // The virtualizer is a mutable instance read fresh every render; this
  // component is not compiler-memoized (no reactCompiler in next.config), so
  // the rule's warning about stale memoized results does not apply.
  // eslint-disable-next-line react-hooks/incompatible-library -- see above
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scroller.current,
    estimateSize: () => rowHeight,
    getItemKey: (index) => rows[index]?.id ?? index,
    overscan: OVERSCAN,
    // Server render: the first screen of rows.
    initialRect: { width: 0, height },
    // The header is sticky over the rows: keep focused rows clear of it.
    scrollPaddingStart: headerHeight,
    // React 19: no flushSync from inside a scroll handler.
    useFlushSync: false,
  })
  const items = virtualizer.getVirtualItems()
  const renderedRangeKey = items.length
    ? `${items[0].index}-${items[items.length - 1].index}`
    : ""

  // ↑/↓ past the drawn rows: RowLink moves focus among the rows in the DOM;
  // when the next one isn't drawn yet it lets the key through, and we
  // scroll to it and focus it once the virtualized window updates.
  const pendingFocus = useRef<number | null>(null)
  useEffect(() => {
    const index = pendingFocus.current
    if (index === null) return
    const link = scroller.current?.querySelector<HTMLElement>(
      `tr[aria-rowindex="${index + 2}"] [data-row-link]`
    )
    if (!link) return
    pendingFocus.current = null
    link.focus({ preventScroll: true })
  }, [renderedRangeKey, rows.length])

  function onKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.defaultPrevented) return
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return
    const target = event.target as HTMLElement
    if (!target.matches("[data-row-link]")) return
    const at = Number(target.closest("tr")?.getAttribute("aria-rowindex")) - 2
    const base = pendingFocus.current ?? at
    const next = base + (event.key === "ArrowDown" ? 1 : -1)
    if (!Number.isInteger(next) || next < 0 || next >= rows.length) return
    event.preventDefault()
    const existing = scroller.current?.querySelector<HTMLElement>(
      `tr[aria-rowindex="${next + 2}"] [data-row-link]`
    )
    if (existing) {
      virtualizer.scrollToIndex(next, { align: "auto" })
      existing.focus({ preventScroll: true })
      return
    }
    pendingFocus.current = next
    virtualizer.scrollToIndex(next, { align: "auto" })
  }
  const before = items.length ? items[0].start : 0
  const after = items.length
    ? virtualizer.getTotalSize() - items[items.length - 1].end
    : 0

  return (
    <div
      data-slot="virtual-table"
      className={cn("grid min-w-0 gap-2", className)}
    >
      <TableStrip filters={filters} />
      <div className="grid min-w-0 gap-2">
      <div
        ref={scroller}
        data-slot="virtual-table-scroll"
        data-table-budget={ssrBudgetCss ? budgetScopeId : undefined}
        onKeyDown={onKeyDown}
        role="region"
        aria-label={`${label}, ${num(rows.length)} rows, scrolls`}
        tabIndex={0}
        style={{ maxHeight: height }}
        className={cn(
          "@container/table min-w-0 scroll-pt-9 overflow-auto surface outline-none [overflow-anchor:none] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
          mobileRow && "max-sm:hidden"
        )}
      >
        {ssrBudgetCss ? <style>{ssrBudgetCss}</style> : null}
        {/* Keeping a stable total minHeight wrapper prevents WebKit from
            clamping scrollTop to 0 mid-commit when React removes old rows and
            spacers before inserting the new virtual window. */}
        <div
          className="min-w-0"
          style={
            rows.length > 0
              ? { minHeight: virtualizer.getTotalSize() + headerHeight }
              : undefined
          }
        >
          {/* A bare <table>: ui/Table wraps it in its own sideways scroller,
              which would stop the header sticking to this one. */}
          <table
            data-slot="table"
            aria-label={label}
            aria-rowcount={rows.length + 1}
            data-overflow-fallback={
              useFixedLayout && budget.overflowFallback ? "true" : undefined
            }
            style={
              useFixedLayout && budget.minTableWidth
                ? { minWidth: budget.minTableWidth }
                : undefined
            }
            className={cn(
              "w-full caption-bottom border-separate border-spacing-0 text-sm",
              useFixedLayout && "table-fixed"
            )}
          >
            <TableHeader
              ref={theadRef}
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
              className="sticky top-0 z-10 bg-table-tint shadow-[inset_0_-1px_0_var(--border)] [&>tr>th]:border-b-0"
            >
              {table.getHeaderGroups().map((group) => (
                <TableRow
                  key={group.id}
                  aria-rowindex={1}
                  className="border-b-0 bg-table-tint hover:bg-table-tint"
                >
                  {group.headers.map((header) => {
                    const meta = header.column.columnDef.meta
                    const share =
                      !header.isPlaceholder && header.colSpan === 1
                        ? budget.flexShares.get(header.column.id)
                        : undefined
                    const headStyle =
                      !header.isPlaceholder && header.colSpan === 1
                        ? columnHeadStyle(meta ?? {}, budget.rootFontPx, share?.width)
                        : undefined
                    return (
                      <SortHead
                        key={header.id}
                        colId={header.column.id}
                        colSpan={
                          header.colSpan > 1 ? header.colSpan : undefined
                        }
                        style={headStyle}
                        grow={share?.grow}
                        sorted={header.column.getIsSorted()}
                        align={meta?.align}
                        className={tableHeadClass({
                          ...(meta ?? {}),
                          omitPriority: budget.measured,
                        })}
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
            <TableBody>
              {rows.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={span}
                    className="h-28 text-center whitespace-normal text-muted-foreground"
                  >
                    {empty}
                  </TableCell>
                </TableRow>
              ) : null}
              {/* Spacers keep the scroll height of the whole list. They are
                  not row-hosts, so ↑/↓ skip them. */}
              {before > 0 ? (
                <tr aria-hidden>
                  <td
                    colSpan={span}
                    className="border-b-0!"
                    style={{ height: before }}
                  />
                </tr>
              ) : null}
              {items.map((item) => {
                const row = rows[item.index]
                if (!row) return null
                const cells = row.getVisibleCells()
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
                    key={item.key.toString()}
                    aria-rowindex={item.index + 2}
                    style={{ height: rowHeight }}
                    className={cn(interactive && "row-host")}
                  >
                    {cells.map((cell, at) => {
                      const meta = cell.column.columnDef.meta
                      const content = flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext()
                      )
                      // VirtualTable rows have fixed single-line height, so any
                      // wrapped column truncates cleanly on one line.
                      const effectiveWrap = meta?.wrap ? "truncate" : undefined
                      const rendered = effectiveWrap ? (
                        <div
                          data-cell-wrap="truncate"
                          className="block min-w-0 truncate"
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
                            "whitespace-nowrap",
                            meta?.align === "end" && "text-right tabular-nums",
                            tableColumnClass({
                              priority: meta?.priority,
                              width: meta?.width,
                              wrap: effectiveWrap,
                              className: meta?.className,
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
              })}
              {after > 0 ? (
                <tr aria-hidden>
                  <td
                    colSpan={span}
                    className="border-b-0!"
                    style={{ height: after }}
                  />
                </tr>
              ) : null}
            </TableBody>
          </table>
        </div>
      </div>
      {mobileRow ? (
        <VirtualMobileList
          label={label}
          rows={rows.map((r) => ({ id: r.id, original: r.original }))}
          mobileRow={mobileRow}
          rowHref={rowHref}
          onRowOpen={onRowOpen}
          rowLabel={rowLabel}
          height={height}
          rowHeight={mobileRowHeight}
          empty={empty}
        />
      ) : null}
      <TableFooter
        summary={rows.length > 0 ? summary : null}
        visibility={columnsKey ? visibility : undefined}
        onOpenColumns={columnsKey ? openColumnsAtElement : undefined}
        hideColumnsOnMobile={Boolean(mobileRow)}
      />
      </div>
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

function VirtualMobileList<TData>({
  label,
  rows,
  mobileRow,
  rowHref,
  onRowOpen,
  rowLabel,
  height,
  rowHeight,
  empty,
}: {
  label: string
  rows: { id: string; original: TData }[]
  mobileRow: (row: TData) => React.ReactNode
  rowHref?: (row: TData) => string
  onRowOpen?: (row: TData) => void
  rowLabel?: (row: TData) => string
  height: number
  rowHeight: number
  empty: React.ReactNode
}) {
  const scroller = useRef<HTMLDivElement>(null)
  // eslint-disable-next-line react-hooks/incompatible-library -- not compiler-memoized
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scroller.current,
    estimateSize: () => rowHeight,
    getItemKey: (index) => rows[index]?.id ?? index,
    overscan: OVERSCAN,
    initialRect: { width: 0, height },
    useFlushSync: false,
  })
  const items = virtualizer.getVirtualItems()
  const before = items.length ? items[0].start : 0
  const after = items.length
    ? virtualizer.getTotalSize() - items[items.length - 1].end
    : 0

  return (
    <div
      ref={scroller}
      data-slot="virtual-table-mobile-scroll"
      role="region"
      aria-label={`${label}, ${num(rows.length)} rows, scrolls`}
      tabIndex={0}
      style={{ maxHeight: height }}
      className="min-w-0 overflow-auto surface outline-none [overflow-anchor:none] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset sm:hidden"
    >
      {rows.length === 0 ? (
        <div className="p-6 text-center text-sm text-muted-foreground">
          {empty}
        </div>
      ) : (
        <div style={{ minHeight: virtualizer.getTotalSize() }}>
          <ul aria-label={label} className="divide-y">
            {before > 0 ? <li aria-hidden style={{ height: before }} /> : null}
            {items.map((item) => {
              const row = rows[item.index]
              if (!row) return null
              const href = rowHref ? safeHref(rowHref(row.original)) : undefined
              const interactive = Boolean(href || onRowOpen)
              return (
                <li
                  key={item.key.toString()}
                  aria-setsize={rows.length}
                  aria-posinset={item.index + 1}
                  style={{ minHeight: rowHeight }}
                  className={cn(
                    "grid min-w-0 grid-cols-[minmax(0,1fr)] gap-1 px-4 py-2.5 text-sm",
                    interactive && "row-host"
                  )}
                >
                  {href ? (
                    <RowLink
                      href={href}
                      label={rowLabel?.(row.original) ?? "Open row"}
                    />
                  ) : onRowOpen ? (
                    <RowAction
                      onClick={() => onRowOpen(row.original)}
                      label={rowLabel?.(row.original) ?? "Open row"}
                    />
                  ) : null}
                  {mobileRow(row.original)}
                </li>
              )
            })}
            {after > 0 ? <li aria-hidden style={{ height: after }} /> : null}
          </ul>
        </div>
      )}
    </div>
  )
}
