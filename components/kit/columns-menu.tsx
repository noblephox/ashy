"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { Columns3Icon, ListChecksIcon, RotateCcwIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import type { ColumnVisibility } from "@/hooks/use-column-visibility"
import { cn } from "@/lib/utils"

/**
 * Standalone "Columns" dropdown button (kept available for custom toolbars).
 * Tables themselves open `ColumnsContextMenu` on right-clicking the table header.
 */
export function ColumnsMenu({
  visibility,
  className,
}: {
  visibility: ColumnVisibility
  className?: string
}) {
  const hiddenCount = visibility.hidden.size
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="outline"
            data-slot="columns-trigger"
            data-active={hiddenCount > 0 ? "true" : undefined}
            className={cn(
              "shrink-0",
              hiddenCount > 0 &&
                "border-foreground/30 bg-muted/60 text-foreground dark:border-foreground/30 dark:bg-input/55",
              className
            )}
            aria-label={
              hiddenCount
                ? `Columns, ${hiddenCount} hidden`
                : "Columns, all shown"
            }
          />
        }
      >
        <Columns3Icon data-icon="inline-start" aria-hidden />
        Columns
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Show columns</DropdownMenuLabel>
          <ColumnItems visibility={visibility} />
        </DropdownMenuGroup>
        {visibility.customised ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={visibility.reset}>
              <RotateCcwIcon aria-hidden />
              Reset columns
            </DropdownMenuItem>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** Where to open, in viewport px: the pointer, or the left edge of what
 *  opened it (with its `height`). */
export type ColumnsMenuPoint = { x: number; y: number; height?: number }

const enabledBoxes = (menu: HTMLElement) =>
  Array.from(
    menu.querySelectorAll<HTMLElement>(
      '[role="checkbox"]:not([aria-disabled="true"])'
    )
  )

/**
 * Columns menu opened from a table's `<thead>` header row (right-click or
 * Shift+F10 / ContextMenu) or from the keyboard/touch trigger in `TableFooter`.
 * Contains ONLY column visibility checkboxes: no sorting, spacing, or Reset
 * controls (column reset lives in `TableFooter`).
 *
 * The shared menu, opened at a point: its motion, row height and width. It is
 * a set of settings rather than commands, so it is announced as a dialog of
 * checkboxes, and Tab moves between them like the arrow keys.
 */
export function ColumnsContextMenu({
  open,
  onClose,
  visibility,
}: {
  /** Null closes it. */
  open: ColumnsMenuPoint | null
  onClose: () => void
  visibility: ColumnVisibility
}) {
  const popup = useRef<HTMLDivElement>(null)
  // Where it was opened, kept while it animates closed.
  const [point, setPoint] = useState(open)
  if (open && open !== point) setPoint(open)
  const anchor = useMemo(
    () => ({
      getBoundingClientRect: () =>
        new DOMRect(point?.x ?? 0, point?.y ?? 0, 0, point?.height ?? 0),
    }),
    [point]
  )
  const isOpen = Boolean(open && visibility.columns.length > 0)

  const latestOnClose = useRef(onClose)
  useEffect(() => {
    latestOnClose.current = onClose
  })
  // It is pinned to a point of the screen, not to the table: scrolling the
  // page away from under it closes it.
  useEffect(() => {
    if (!isOpen) return
    const onScroll = (event: Event) => {
      if (popup.current?.contains(event.target as Node)) return
      latestOnClose.current()
    }
    window.addEventListener("scroll", onScroll, true)
    return () => window.removeEventListener("scroll", onScroll, true)
  }, [isOpen])

  return (
    <DropdownMenu
      open={isOpen}
      onOpenChange={(next) => {
        if (!next) onClose()
      }}
      // A right-click on another head while it is open moves it there.
      modal={false}
    >
      <DropdownMenuContent
        ref={popup}
        role="dialog"
        aria-label="Show columns"
        data-slot="columns-context-menu"
        anchor={anchor}
        sideOffset={0}
        // Opened from the keyboard, start on the first box, not the frame.
        onFocus={(event) => {
          if (event.target !== event.currentTarget) return
          if (!event.currentTarget.matches(":focus-visible")) return
          enabledBoxes(event.currentTarget)[0]?.focus()
        }}
        onKeyDown={(event) => {
          if (event.key !== "Tab") return
          event.preventDefault()
          // The shared menu's own Shift+Tab closes it.
          event.preventBaseUIHandler()
          const items = enabledBoxes(event.currentTarget)
          const at = items.indexOf(document.activeElement as HTMLElement)
          const step = event.shiftKey ? (at < 0 ? 0 : -1) : 1
          items.at((at + step) % items.length)?.focus()
        }}
      >
        <DropdownMenuGroup>
          <DropdownMenuLabel>Show columns</DropdownMenuLabel>
          <ColumnItems visibility={visibility} role="checkbox" />
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** One checkbox per column; toggling keeps the menu open. */
function ColumnItems({
  visibility,
  role,
}: {
  visibility: ColumnVisibility
  role?: "checkbox"
}) {
  return visibility.columns.map((column) => (
    <DropdownMenuCheckboxItem
      key={column.id}
      role={role}
      look="box"
      checked={visibility.isVisible(column.id)}
      disabled={column.hideable === false}
      closeOnClick={false}
      onCheckedChange={(checked) => visibility.setVisible(column.id, checked)}
    >
      <span className="min-w-0 truncate">{column.label}</span>
    </DropdownMenuCheckboxItem>
  ))
}

/**
 * What sits above a table (ListTable and DataTable draw it):
 * strictly `filters` (a FilterBar) — clean of pagination, Select, and Columns
 * chrome — plus an optional mobile-only control (e.g. phone Sort select).
 */
export function TableStrip({
  filters,
  view,
  className,
}: {
  filters?: React.ReactNode
  /** Optional mobile-only control (e.g. phone Sort select). */
  view?: React.ReactNode
  className?: string
}) {
  if (!filters && !view) return null
  return (
    <div
      data-slot="table-strip"
      className={cn("grid min-w-0 gap-2", className)}
    >
      {filters ? (
        <div data-slot="table-filters" className="min-w-0">
          {filters}
        </div>
      ) : null}
      {view ? (
        <div
          data-slot="table-mobile-controls"
          className="flex min-w-0 items-center gap-2 empty:hidden sm:hidden"
        >
          {view}
        </div>
      ) : null}
    </div>
  )
}

/**
 * What sits directly under a table's `.surface` card — a balanced 3-zone row:
 * - Left: columns reset pill (plus optional `summary` for unpaged tables, and
 *   sr-only keyboard/touch Columns & Select triggers invisible to desktop mouse)
 * - Center: `pager` (`‹ 1–15 of 48 ›`)
 * - Right: `rowsPerPage` selector (`15 / page ▾`)
 * When none of these can be pressed there is no row on desktop.
 */
export function TableFooter({
  pager,
  rowsPerPage,
  summary,
  visibility,
  onOpenColumns,
  onToggleSelect,
  selectMode = false,
  selectLabel = "Select",
  hideColumnsOnMobile = false,
  className,
}: {
  pager?: React.ReactNode
  rowsPerPage?: React.ReactNode
  summary?: React.ReactNode
  visibility?: ColumnVisibility
  /** Keyboard/touch trigger for `ColumnsContextMenu` (sr-only on desktop mouse). */
  onOpenColumns?: (anchor: HTMLElement) => void
  /** Keyboard/touch trigger for Select Mode (sr-only on desktop mouse). */
  onToggleSelect?: () => void
  /** Whether Select Mode is currently active. */
  selectMode?: boolean
  /** Accessible label for entering Select Mode (default `"Select"`). */
  selectLabel?: string
  /** Hide desktop-only column controls below `sm` when a mobile list replaces the table. */
  hideColumnsOnMobile?: boolean
  className?: string
}) {
  const hiddenCount = visibility?.hidden.size ?? 0
  const showResetPill = Boolean(visibility?.customised)
  const showColumnsAction = Boolean(
    onOpenColumns && visibility && visibility.columns.length > 0
  )
  const showSelectAction = Boolean(onToggleSelect)
  const hasVisibleLeft = Boolean(summary || showResetPill)
  const hasAnyLeft = Boolean(
    hasVisibleLeft || showColumnsAction || showSelectAction
  )
  if (!pager && !rowsPerPage && !hasAnyLeft) return null

  return (
    <div
      className={cn(
        "min-w-0 @container/foot",
        // With nothing to press (one page, no hidden columns) a lone count
        // would float between two sections: with a mouse the row takes no
        // room, its gap included. Its keyboard triggers open it again.
        "sm:pointer-fine:not-has-[[data-pager],[data-slot=page-size-select],[data-slot=columns-hidden-pill],:focus-visible]:sr-only"
      )}
    >
      <div
        data-slot="table-foot"
        className={cn(
          "flex min-w-0 flex-wrap items-center justify-between gap-2 empty:hidden @[520px]/foot:grid @[520px]/foot:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] @[520px]/foot:items-center",
          pager || rowsPerPage || hasVisibleLeft
            ? "min-h-8"
            : "min-h-0 focus-within:min-h-8 pointer-coarse:min-h-10",
          className
        )}
      >
        <div
          data-slot="table-foot-meta"
          className={cn(
            "flex min-w-0 flex-wrap items-center gap-2 @[520px]/foot:col-start-1 @[520px]/foot:justify-self-start",
            !hasAnyLeft && "hidden @[520px]/foot:flex",
            hasAnyLeft &&
              !summary &&
              !showSelectAction &&
              hideColumnsOnMobile &&
              "max-sm:hidden"
          )}
        >
          {summary ? (
            <span
              data-slot="table-summary"
              className="px-1 text-sm whitespace-nowrap text-muted-foreground tabular-nums"
            >
              {summary}
            </span>
          ) : null}
          {showResetPill ? (
            <button
              type="button"
              data-slot="columns-hidden-pill"
              onClick={visibility?.reset}
              aria-label={
                hiddenCount > 0
                  ? `Reset columns (${hiddenCount} ${hiddenCount === 1 ? "column" : "columns"} hidden)`
                  : "Reset columns to default"
              }
              title="Reset columns to default"
              className={cn(
                "inline-flex h-8 cursor-pointer items-center gap-2 rounded-lg border border-foreground/30 bg-muted/60 px-2.5 text-sm whitespace-nowrap text-foreground transition-colors outline-none hover:bg-muted/85 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:border-foreground/30 dark:bg-input/55 dark:hover:bg-input/70 pointer-coarse:h-10",
                hideColumnsOnMobile && "max-sm:hidden"
              )}
            >
              <Columns3Icon
                className="size-3.5 shrink-0 text-muted-foreground"
                aria-hidden
              />
              <span className="tabular-nums">
                {hiddenCount > 0
                  ? `${hiddenCount} ${hiddenCount === 1 ? "col" : "cols"} hidden`
                  : "Default columns"}
              </span>
              <RotateCcwIcon
                className="size-3.5 shrink-0 text-muted-foreground"
                aria-hidden
              />
            </button>
          ) : null}
          {showSelectAction ? (
            <button
              type="button"
              data-slot="table-foot-select"
              aria-pressed={selectMode}
              onClick={onToggleSelect}
              className={cn(
                // not-sr-only also zeroes the padding: restated after it.
                "sr-only inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-input bg-background px-2.5 text-sm whitespace-nowrap text-foreground transition-colors outline-none hover:bg-muted focus-visible:not-sr-only focus-visible:px-2.5 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30 dark:hover:bg-input/50 pointer-coarse:not-sr-only pointer-coarse:h-10 pointer-coarse:px-2.5",
                selectMode &&
                  "border-foreground/30 bg-muted/60 dark:border-foreground/30 dark:bg-input/55"
              )}
            >
              <ListChecksIcon
                className="size-4 shrink-0 text-muted-foreground"
                aria-hidden
              />
              <span>{selectMode ? "Exit select mode" : selectLabel}</span>
            </button>
          ) : null}
          {showColumnsAction ? (
            <button
              type="button"
              data-slot="table-foot-columns"
              aria-haspopup="dialog"
              onClick={(event) => onOpenColumns?.(event.currentTarget)}
              className={cn(
                "sr-only inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-input bg-background px-2.5 text-sm whitespace-nowrap text-foreground transition-colors outline-none hover:bg-muted focus-visible:not-sr-only focus-visible:px-2.5 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30 dark:hover:bg-input/50 pointer-coarse:not-sr-only pointer-coarse:h-10 pointer-coarse:px-2.5",
                hideColumnsOnMobile && "max-sm:hidden"
              )}
            >
              <Columns3Icon
                className="size-4 shrink-0 text-muted-foreground"
                aria-hidden
              />
              <span>Columns</span>
            </button>
          ) : null}
        </div>
        <div
          data-slot="table-foot-center"
          className={cn(
            "flex shrink-0 items-center @[520px]/foot:col-start-2 @[520px]/foot:justify-self-center",
            !pager && "hidden @[520px]/foot:flex"
          )}
        >
          {pager}
        </div>
        <div
          data-slot="table-foot-end"
          className={cn(
            "flex shrink-0 items-center @[520px]/foot:col-start-3 @[520px]/foot:justify-self-end",
            !rowsPerPage && "hidden @[520px]/foot:flex"
          )}
        >
          {rowsPerPage}
        </div>
      </div>
    </div>
  )
}
