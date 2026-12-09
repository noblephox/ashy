"use client"

import { useEffect, useRef } from "react"
import { createPortal } from "react-dom"
import { Columns3Icon, ListChecksIcon, RotateCcwIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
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
import { WidgetScroll } from "@/components/ui/scroll-area"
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
          {visibility.columns.map((column) => (
            <DropdownMenuCheckboxItem
              key={column.id}
              checked={visibility.isVisible(column.id)}
              disabled={column.hideable === false}
              closeOnClick={false}
              onCheckedChange={(checked) =>
                visibility.setVisible(column.id, checked)
              }
            >
              {column.label}
            </DropdownMenuCheckboxItem>
          ))}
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

function clampPosition(x: number, y: number, width: number, height: number) {
  if (typeof window === "undefined") return { left: x, top: y }
  const pad = 12
  return {
    left: Math.max(pad, Math.min(x, window.innerWidth - width - pad)),
    top: Math.max(pad, Math.min(y, window.innerHeight - height - pad)),
  }
}

function enabledMenuCheckboxes(menu: HTMLElement | null): HTMLElement[] {
  if (!menu) return []
  return Array.from(
    menu.querySelectorAll<HTMLElement>(
      '[role="checkbox"]:not([aria-disabled="true"]):not([data-disabled]):not([disabled])'
    )
  )
}

function isFocusableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return Boolean(
    target.closest(
      'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'
    )
  )
}

/**
 * Columns menu opened from a table's `<thead>` header row (right-click or
 * Shift+F10 / ContextMenu) or from the keyboard/touch trigger in `TableFooter`.
 * Contains ONLY column visibility checkboxes — no sorting, spacing, or Reset
 * controls (column reset lives in `TableFooter`) — sized to match the filter
 * pills (`min-h-8 text-sm`).
 */
export function ColumnsContextMenu({
  open,
  onClose,
  visibility,
}: {
  open: { x: number; y: number } | null
  onClose: () => void
  visibility: ColumnVisibility
}) {
  const menuRef = useRef<HTMLDivElement>(null)
  const previousFocusRef = useRef<HTMLElement | null>(null)
  const onCloseRef = useRef(onClose)
  const restoreFocusRef = useRef(false)
  const isOpen = Boolean(open && visibility.columns.length > 0)

  useEffect(() => {
    onCloseRef.current = onClose
  })

  useEffect(() => {
    if (!isOpen) return
    const menuEl = menuRef.current
    restoreFocusRef.current = false
    previousFocusRef.current =
      document.activeElement instanceof HTMLElement &&
      document.activeElement !== document.body
        ? document.activeElement
        : null

    const firstCheckbox = enabledMenuCheckboxes(menuEl)[0]
    ;(firstCheckbox ?? menuEl)?.focus({ preventScroll: true })

    const onPointerDown = (event: PointerEvent) => {
      if (menuRef.current?.contains(event.target as Node)) return
      restoreFocusRef.current = !isFocusableElement(event.target)
      onCloseRef.current()
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault()
        event.stopPropagation()
        restoreFocusRef.current = true
        onCloseRef.current()
      }
    }
    const onScroll = (event: Event) => {
      if (menuRef.current?.contains(event.target as Node)) return
      restoreFocusRef.current = false
      onCloseRef.current()
    }
    const onBlur = () => {
      restoreFocusRef.current = false
      onCloseRef.current()
    }
    const onFocusOut = (event: FocusEvent) => {
      const next = event.relatedTarget as Node | null
      if (next && !menuRef.current?.contains(next)) {
        restoreFocusRef.current = false
        onCloseRef.current()
      }
    }

    window.addEventListener("pointerdown", onPointerDown, true)
    window.addEventListener("keydown", onKeyDown, true)
    window.addEventListener("scroll", onScroll, true)
    window.addEventListener("blur", onBlur)
    menuEl?.addEventListener("focusout", onFocusOut)
    return () => {
      window.removeEventListener("pointerdown", onPointerDown, true)
      window.removeEventListener("keydown", onKeyDown, true)
      window.removeEventListener("scroll", onScroll, true)
      window.removeEventListener("blur", onBlur)
      menuEl?.removeEventListener("focusout", onFocusOut)
      if (restoreFocusRef.current) {
        const prev = previousFocusRef.current
        if (prev?.isConnected) prev.focus({ preventScroll: true })
      }
    }
  }, [isOpen])

  if (!open || visibility.columns.length === 0) return null

  const estimatedHeight = Math.min(360, 44 + visibility.columns.length * 34)
  const pos = clampPosition(open.x, open.y, 224, estimatedHeight)

  const handleMenuKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const items = enabledMenuCheckboxes(menuRef.current)
    if (event.key === "Tab") {
      event.preventDefault()
      if (items.length === 0) {
        menuRef.current?.focus({ preventScroll: true })
        return
      }
      const active = document.activeElement as HTMLElement | null
      const idx = active ? items.indexOf(active) : -1
      const nextIdx = event.shiftKey
        ? idx <= 0
          ? items.length - 1
          : idx - 1
        : idx === -1 || idx >= items.length - 1
          ? 0
          : idx + 1
      items[nextIdx]?.focus({ preventScroll: true })
      return
    }
    if (
      event.key !== "ArrowDown" &&
      event.key !== "ArrowUp" &&
      event.key !== "Home" &&
      event.key !== "End"
    ) {
      return
    }
    event.preventDefault()
    event.stopPropagation()
    if (items.length === 0) return
    const active = document.activeElement as HTMLElement | null
    const idx = active ? items.indexOf(active) : -1
    if (event.key === "Home") {
      items[0]?.focus({ preventScroll: true })
    } else if (event.key === "End") {
      items[items.length - 1]?.focus({ preventScroll: true })
    } else if (event.key === "ArrowDown") {
      items[idx === -1 || idx >= items.length - 1 ? 0 : idx + 1]?.focus({
        preventScroll: true,
      })
    } else {
      items[idx <= 0 ? items.length - 1 : idx - 1]?.focus({
        preventScroll: true,
      })
    }
  }

  const menu = (
    <div
      ref={menuRef}
      role="dialog"
      tabIndex={-1}
      aria-label="Show columns"
      data-slot="columns-context-menu"
      onKeyDown={handleMenuKeyDown}
      style={{ left: pos.left, top: pos.top }}
      className="fixed z-50 w-56 rounded-lg bg-popover p-1 text-popover-foreground shadow-popup ring-1 ring-foreground/10 outline-none"
    >
      <div className="flex items-center px-2 py-1.5">
        <span className="text-xs font-medium text-muted-foreground">
          Show columns
        </span>
      </div>
      <WidgetScroll
        scrollable={visibility.columns.length > 9}
        viewportClassName="max-h-80"
      >
        <div className="grid gap-0.5">
          {visibility.columns.map((column) => {
            const visible = visibility.isVisible(column.id)
            const locked = column.hideable === false
            return (
              <label
                key={column.id}
                className={cn(
                  "flex min-h-8 w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm font-normal text-foreground select-none transition-colors",
                  locked
                    ? "cursor-not-allowed opacity-50"
                    : "cursor-pointer hover:bg-accent hover:text-accent-foreground"
                )}
              >
                <Checkbox
                  checked={visible}
                  disabled={locked}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && !locked) {
                      event.preventDefault()
                      visibility.setVisible(column.id, !visible)
                    }
                  }}
                  onCheckedChange={(checked) =>
                    visibility.setVisible(column.id, checked === true)
                  }
                />
                <span className="min-w-0 truncate">{column.label}</span>
              </label>
            )
          })}
        </div>
      </WidgetScroll>
    </div>
  )

  return typeof document !== "undefined"
    ? createPortal(menu, document.body)
    : menu
}

/**
 * What sits above a table (ListTable, DataTable and VirtualTable draw it):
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
    <div className="min-w-0 @container/foot">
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
                className="size-4 shrink-0 text-muted-foreground"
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
                "sr-only inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-input bg-background px-2.5 text-sm whitespace-nowrap text-foreground transition-colors outline-none hover:bg-muted focus-visible:not-sr-only focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30 dark:hover:bg-input/50 pointer-coarse:not-sr-only pointer-coarse:h-10",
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
                "sr-only inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-input bg-background px-2.5 text-sm whitespace-nowrap text-foreground transition-colors outline-none hover:bg-muted focus-visible:not-sr-only focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30 dark:hover:bg-input/50 pointer-coarse:not-sr-only pointer-coarse:h-10",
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
