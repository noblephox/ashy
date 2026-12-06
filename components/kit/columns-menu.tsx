"use client"

import { Children } from "react"
import { Columns3Icon, RotateCcwIcon } from "lucide-react"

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
 * The table toolbar's "Columns" menu: one checkbox item per column, the
 * columns that may not be hidden listed checked and disabled, and Reset when
 * a choice is stored. The menu stays open while you tick, so several columns
 * change in one visit.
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
        {hiddenCount ? (
          <span className="text-muted-foreground tabular-nums" aria-hidden>
            · {hiddenCount} hidden
          </span>
        ) : null}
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

/**
 * The table-attached controls cap (`attached`, default `false` for standalone
 * callers): left side holds top-only pagination (`children`) and optional row
 * count `summary` separated by a vertical hairline; right side holds view
 * actions (`Select` / `Done`) and the `Columns` menu.
 *
 * When `attached` is true, padding is strictly equal on all four sides (`p-3`)
 * so the left/top/bottom/right insets around the controls match identically.
 */
export function TableToolbar({
  visibility,
  menuClassName,
  actions,
  summary,
  attached = false,
  className,
  children,
}: {
  visibility?: ColumnVisibility
  menuClassName?: string
  /** Right-side toolbar actions (e.g. Select Mode toggle), placed beside Columns. */
  actions?: React.ReactNode
  /** Optional total/filtered count summary rendered beside the left controls. */
  summary?: React.ReactNode
  /** Dock directly inside the table `.surface` top cap with equal `p-3` insets. */
  attached?: boolean
  className?: string
  children?: React.ReactNode
}) {
  const hasChildren = Children.toArray(children).length > 0
  const hasSummary = Boolean(summary)
  return (
    <div
      data-slot="table-toolbar"
      data-attached={attached ? "true" : undefined}
      className={cn(
        "flex min-h-8 flex-wrap items-center gap-2.5",
        attached && "border-b bg-table-tint/50 p-3",
        className
      )}
    >
      {hasChildren || hasSummary ? (
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2.5">
          {children}
          {hasChildren && hasSummary ? (
            <span
              aria-hidden
              className="hidden h-4 w-px shrink-0 bg-border sm:inline-block"
            />
          ) : null}
          {hasSummary ? (
            <span
              data-slot="table-summary"
              className="text-xs whitespace-nowrap text-muted-foreground tabular-nums"
            >
              {summary}
            </span>
          ) : null}
        </div>
      ) : null}
      {actions || visibility ? (
        <div className="ml-auto flex shrink-0 items-center gap-2">
          {actions}
          {visibility ? (
            <ColumnsMenu
              visibility={visibility}
              className={menuClassName}
            />
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
