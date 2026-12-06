"use client"

import { Children, createContext, useId, useRef, useState } from "react"
import {
  AlertTriangleIcon,
  ListFilterIcon,
  RotateCcwIcon,
  XIcon,
} from "lucide-react"

import { OverflowRow } from "@/components/kit/overflow-row"
import { Button } from "@/components/ui/button"
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer"
import { cn } from "@/lib/utils"

/**
 * True inside the phone filter sheet. MultiSelect closes on each pick
 * there: its list would otherwise cover the sheet's Clear / Done (a short
 * sheet flips it upwards over them).
 */
export const FilterSheetContext = createContext(false)

/** One removable chip in the active-filters summary row below the filter controls. */
export type ActiveFilterChip = {
  key: string
  label: string
  value: string
  onRemove: () => void
}

/**
 * A list's above-table filter bar.
 *
 * - Filter controls sit in a single overflow-safe row (`OverflowRow` ->
 *   `More (+N)`) from `md` up, with stacked `16px` `FilterLabel`s above `h-8`
 *   unified controls, and collapse into a `"Filters (n)"` bottom `Drawer`
 *   below `md`.
 * - Active filters render as a compact per-filter removable chip row below
 *   (`activeFilters`) with an `auto-ghost` `Reset` button (only visible when
 *   `active > 0`), giving every active filter its own `×` reset without
 *   cluttering idle filter rows with disabled buttons.
 * - `primary` remains supported for screens that opt into a primary status
 *   chip/segmented strip above the row; inline status selects sit inside
 *   `children` directly.
 */
export function FilterBar({
  primary,
  children,
  active = 0,
  fieldsActive = active,
  activeFilters,
  onClear,
  className,
}: {
  primary?: React.ReactNode
  children?: React.ReactNode
  /** How many filters are set (for Reset visibility and mobile badge). */
  active?: number
  /** How many of the `children` fields are set: the phone "Filters (n)".
   *  Defaults to `active`; pass it when `primary` holds a filter too. */
  fieldsActive?: number
  /** Per-filter active summary chips rendered below the filter row with individual `×` resets. */
  activeFilters?: readonly ActiveFilterChip[]
  onClear?: () => void
  className?: string
}) {
  const [open, setOpen] = useState(false)
  // Stay true through the drawer's 200ms exit transition so desktop filter-row
  // does not remount duplicate DOM IDs while the portal is still animating out.
  const [drawerMounted, setDrawerMounted] = useState(false)
  const title = useRef<HTMLHeadingElement>(null)
  const single = Children.toArray(children).length === 1
  const chips = activeFilters ?? []
  const hasChipRow = chips.length > 0
  const effectiveActive = Math.max(active, chips.length)

  const handleReset = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (!onClear) return
    const bar = e.currentTarget.closest("[data-slot=filter-bar]")
    const sheet = e.currentTarget.closest("[data-slot=drawer-popup]")
    onClear()
    setTimeout(() => {
      const first = bar?.querySelector<HTMLElement>(
        "[data-slot=filter-row] :is(input, button, [tabindex='0']):not(:disabled), [data-slot=filter-primary] :is(input, button):not(:disabled)"
      )
      const target =
        first ??
        sheet?.querySelector<HTMLElement>("[data-slot=drawer-title]")
      target?.focus()
    }, 0)
  }

  // Auto-ghost global reset: only visible when at least one filter is active.
  const resetGhost = (className?: string) =>
    onClear && effectiveActive > 0 ? (
      <Button
        type="button"
        variant="ghost"
        onClick={handleReset}
        data-slot="filter-reset"
        className={cn(
          "h-8 shrink-0 px-2.5 text-xs text-muted-foreground hover:text-foreground",
          className
        )}
      >
        <RotateCcwIcon data-icon="inline-start" aria-hidden />
        Reset
      </Button>
    ) : null

  return (
    <div data-slot="filter-bar" className={cn("grid min-w-0 gap-2.5", className)}>
      {primary ? (
        <div className="min-w-0" data-slot="filter-primary">
          <div
            className={cn(
              "min-w-0",
              "max-sm:[&>*:not([role=group]):not([data-slot=segmented])]:flex-col max-sm:[&>*:not([role=group]):not([data-slot=segmented])]:flex-nowrap max-sm:[&>*:not([role=group]):not([data-slot=segmented])]:items-start max-sm:[&>*:not([role=group]):not([data-slot=segmented])]:gap-2",
              "max-sm:[&_[role=group]:not([data-slot=segmented])]:flex-wrap"
            )}
          >
            {primary}
          </div>
        </div>
      ) : null}
      {children ? (
        <>
          {drawerMounted ? null : single ? (
            <div
              data-slot="filter-row"
              className={cn(
                "flex flex-nowrap items-end gap-x-3 has-[[data-filter-hint]]:pb-5",
                "max-md:[&_[data-slot=search-input]]:w-full max-md:[&_[data-slot=select-trigger]]:w-full max-md:[&>*:first-child]:flex-1"
              )}
            >
              {children}
              {!hasChipRow && effectiveActive > 0 && onClear ? (
                <div className="flex h-8 shrink-0 items-center">
                  {resetGhost()}
                </div>
              ) : null}
            </div>
          ) : (
            <div
              data-slot="filter-row"
              className="min-w-0 has-[[data-filter-hint]]:pb-5 max-md:hidden"
            >
              <OverflowRow
                align="end"
                gap={12}
                shrinkFirst
                minFirstWidth={180}
                activeCount={fieldsActive}
                trailing={!hasChipRow ? resetGhost() : undefined}
              >
                {children}
              </OverflowRow>
            </div>
          )}

          {/* Below md: a "Filters (n)" button and a bottom drawer. */}
          {single ? null : (
            <div className="flex items-center gap-2 md:hidden">
              <Button
                type="button"
                variant="outline"
                data-active={fieldsActive > 0 ? "true" : undefined}
                onClick={() => {
                  setDrawerMounted(true)
                  setOpen(true)
                }}
                className={cn(
                  fieldsActive > 0 &&
                    "border-foreground/30 bg-muted/60 text-foreground dark:border-foreground/30 dark:bg-input/55"
                )}
              >
                <ListFilterIcon data-icon="inline-start" aria-hidden />
                Filters{fieldsActive > 0 ? ` (${fieldsActive})` : ""}
              </Button>
              {!hasChipRow ? resetGhost() : null}
            </div>
          )}

          {/* Per-filter active summary chips row with individual × resets + auto-ghost Reset */}
          {hasChipRow ? (
            <div
              data-slot="active-filter-chips"
              aria-label="Active filters"
              className="flex flex-wrap items-center gap-1.5"
            >
              {chips.map((chip) => (
                <span
                  key={chip.key}
                  data-slot="active-filter-chip"
                  className="inline-flex h-6 max-w-full items-center gap-1 rounded-md border border-foreground/20 bg-background pr-1 pl-2 text-xs text-foreground dark:bg-input/30"
                >
                  <span className="shrink-0 text-muted-foreground">
                    {chip.label}:
                  </span>
                  <span className="truncate font-medium">{chip.value}</span>
                  <button
                    type="button"
                    aria-label={`Remove ${chip.label} filter`}
                    onClick={chip.onRemove}
                    className="inline-flex size-4 shrink-0 items-center justify-center rounded-sm text-muted-foreground transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <XIcon className="size-3" aria-hidden />
                  </button>
                </span>
              ))}
              {resetGhost("h-6 px-2")}
            </div>
          ) : null}

          <Drawer
            open={open}
            onOpenChange={(next) => {
              if (next) setDrawerMounted(true)
              setOpen(next)
            }}
            onOpenChangeComplete={(next) => {
              if (!next) setDrawerMounted(false)
            }}
            showSwipeHandle
          >
            <DrawerContent
              initialFocus={title}
              className="max-h-[85dvh]"
            >
              <DrawerHeader className="text-left!">
                <DrawerTitle ref={title} tabIndex={-1} className="outline-none">
                  Filters
                </DrawerTitle>
                <DrawerDescription>
                  Changes apply as you make them.
                </DrawerDescription>
              </DrawerHeader>
              <DrawerFooter className="mt-0 flex-row pt-3 [&_[data-slot=button]]:h-10">
                {effectiveActive > 0 && onClear ? (
                  <Button
                    type="button"
                    variant="outline"
                    className="flex-1"
                    onClick={handleReset}
                  >
                    <RotateCcwIcon data-icon="inline-start" aria-hidden />
                    Reset
                  </Button>
                ) : null}
                <Button
                  type="button"
                  variant="outline"
                  className="flex-1"
                  onClick={() => setOpen(false)}
                >
                  Done
                </Button>
              </DrawerFooter>
              <div className="grid gap-4 overflow-y-auto px-4 pb-4 [&_[data-slot=filter-toggle]]:h-10 [&_[data-slot=filter-toggle]]:w-full [&_[data-slot=input]]:h-10 [&_[data-slot=popover-trigger]]:h-10 [&_[data-slot=popover-trigger]]:w-full [&_[data-slot=search-input]]:w-full [&_[data-slot=segmented]]:h-10 [&_[data-slot=segmented]]:w-full [&_[data-slot=segmented]>button]:h-9 [&_[data-slot=segmented]>button]:flex-1 [&_[data-slot=select-trigger]]:h-10 [&_[data-slot=select-trigger]]:w-full">
                <FilterSheetContext value={true}>{children}</FilterSheetContext>
              </div>
            </DrawerContent>
          </Drawer>
        </>
      ) : null}
    </div>
  )
}

/**
 * A labelled filter control. The label has id `${id}-label`: point a Select
 * or Combobox trigger's `aria-labelledby` at it (kit rule), or give an Input
 * `id={id}`.
 */
export function FilterField({
  id,
  label,
  hint,
  children,
  className,
}: {
  id: string
  label: string
  /** One muted line under the control. It hangs below the row (the bar
   *  reserves the space) so the controls stay on one line. */
  hint?: React.ReactNode
  children: React.ReactNode
  className?: string
}) {
  return (
    <div className={cn("relative grid min-w-0 gap-1", className)}>
      <FilterLabel id={`${id}-label`} htmlFor={id}>
        {label}
      </FilterLabel>
      {children}
      {hint ? (
        <p
          id={`${id}-hint`}
          data-filter-hint=""
          className="text-xs text-muted-foreground md:absolute md:inset-x-0 md:top-full md:mt-1 md:truncate"
        >
          {hint}
        </p>
      ) : null}
    </div>
  )
}

/** The label line of a filter field (`text-xs`, one 16px line). */
export function FilterLabel({
  id,
  htmlFor,
  children,
}: {
  id?: string
  htmlFor?: string
  children: React.ReactNode
}) {
  return htmlFor ? (
    <label
      id={id}
      htmlFor={htmlFor}
      className="h-4 truncate text-xs leading-4 text-muted-foreground"
    >
      {children}
    </label>
  ) : (
    <span
      id={id}
      className="h-4 truncate text-xs leading-4 text-muted-foreground"
    >
      {children}
    </span>
  )
}

/**
 * A boolean filter ("Has errors") as a unified `h-8` pressable toggle button
 * under its stacked `FilterLabel`, with border-and-text active emphasis and a
 * leading icon matching the selects and search inputs beside it.
 */
export function FilterToggle({
  id,
  label,
  icon,
  children,
  checked,
  onCheckedChange,
  className,
}: {
  id?: string
  /** The field label above the button. */
  label: string
  /** Optional leading icon (defaults to a subtle alert icon). */
  icon?: React.ReactNode
  /** The button text ("Has errors"). */
  children: React.ReactNode
  checked: boolean
  onCheckedChange: (checked: boolean) => void
  className?: string
}) {
  const auto = useId()
  const btnId = id ?? `${auto}-toggle`
  const resolvedIcon =
    icon !== undefined ? (
      icon
    ) : (
      <AlertTriangleIcon
        className={cn(
          "size-3.5 shrink-0",
          checked ? "text-warn-fg" : "text-muted-foreground"
        )}
        aria-hidden
      />
    )
  return (
    <div className={cn("grid min-w-0 gap-1", className)}>
      <FilterLabel id={`${btnId}-label`} htmlFor={btnId}>
        {label}
      </FilterLabel>
      <button
        id={btnId}
        type="button"
        data-slot="filter-toggle"
        data-active={checked ? "true" : undefined}
        aria-pressed={checked}
        aria-labelledby={`${btnId}-label ${btnId}-text`}
        onClick={() => onCheckedChange(!checked)}
        className={cn(
          "inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-sm whitespace-nowrap transition-colors outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
          checked
            ? "border-foreground/30 bg-muted/60 font-medium text-foreground dark:border-foreground/30 dark:bg-input/55"
            : "border-input bg-background text-muted-foreground hover:bg-muted hover:text-foreground dark:bg-input/30 dark:hover:bg-input/50"
        )}
      >
        {resolvedIcon}
        <span
          id={`${btnId}-text`}
          className="inline-flex items-center gap-1.5 whitespace-nowrap"
        >
          {children}
        </span>
      </button>
    </div>
  )
}
