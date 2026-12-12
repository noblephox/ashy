"use client"

import { Fragment, useId, useMemo, useRef, useState } from "react"
import { CheckIcon, ChevronDownIcon, SearchIcon } from "lucide-react"

import {
  filterTriggerClass,
  useFilterField,
} from "@/components/kit/filter-context"
import { formBarPadding } from "@/components/kit/form-bar"
import { ClearButton } from "@/components/kit/search-input"
import { Input } from "@/components/ui/input"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { WidgetScroll } from "@/components/ui/scroll-area"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { num } from "@/lib/format"
import { TOUCH_SELECT } from "@/lib/touch-field"
import { cn } from "@/lib/utils"

export type SelectFieldOption<V extends string = string> = {
  value: V
  /** What the item and the trigger show. */
  label: React.ReactNode
  /** Plain text for the trigger and the accessible name when `label` is rich. */
  text?: string
  /** Muted text at the item's end ("3 items"); never on the trigger. */
  hint?: React.ReactNode
  disabled?: boolean
  /** Draw a rule above this option. */
  separator?: boolean
}

/**
 * THE single-value dropdown (docs/DESIGN_GUIDELINES.md §6 Dropdowns). As a
 * filter it is only for what truly takes one value (a preset, a chart's
 * metric): a filter by status, region, owner... is a `MultiSelect`.
 * - Flush-left labels (no left tick padding) + subtle selected tint +
 *   flush-right muted hints with a trailing check icon after the hint when selected.
 * - Inside a `FilterField` (or with >6 options): uses a popover listbox. In
 *   a filter it fits its longest option (never narrower than the pill, 208px
 *   at least with a search box, 352px at most), with automatic search
 *   (>6 options) and scrollbar-safe right gutter (`pr-2.5`) when overflowing.
 *   No internal `Clear` dropdown footer: clearable filters use the `FilterField`
 *   pill's `×` button (the pill is content-sized from `min-w-[104px]`, growing
 *   to fit its value).
 * - Standalone short form selects (`<=6` options outside a `FilterField`) use
 *   Base UI `<Select>` with matching trailing-check and subtle-tint items.
 */
export function SelectField<V extends string = string>({
  id,
  value,
  onValueChange,
  options,
  placeholder,
  size = "default",
  labelledBy,
  "aria-label": ariaLabel,
  "aria-describedby": describedBy,
  "aria-invalid": invalid,
  disabled,
  name,
  mono = false,
  icon,
  active = false,
  searchAt = 6,
  className,
  popupClassName,
}: {
  id?: string
  /** `null` shows the placeholder. */
  value: V | null
  onValueChange: (value: V) => void
  options: readonly SelectFieldOption<V>[]
  placeholder?: string
  /** `default` h-8 (forms, filter bars), `sm` h-7 (dense rows, popovers). */
  size?: "default" | "sm"
  labelledBy?: string
  "aria-label"?: string
  "aria-describedby"?: string
  "aria-invalid"?: boolean
  disabled?: boolean
  name?: string
  /** Mono values (versions, keys): trigger and items. */
  mono?: boolean
  /** Optional leading icon inside the trigger. */
  icon?: React.ReactNode
  /** Highlight trigger as an active filter (border + foreground text). */
  active?: boolean
  /** Past this many options, show a search input inside the dropdown (default 6). */
  searchAt?: number
  /** On the trigger: its width (`w-full`, `w-28`). */
  className?: string
  popupClassName?: string
}) {
  const textOf = (option: SelectFieldOption<V> | undefined) =>
    option
      ? (option.text ??
        (typeof option.label === "string" ? option.label : option.value))
      : ""
  const current = options.find((o) => o.value === value)
  const field = useFilterField()
  const shown = field && !field.active ? null : current
  const visibleSummary = shown ? textOf(shown) : ""
  const triggerAriaLabel =
    field && field.active && visibleSummary
      ? `${field.label}: ${visibleSummary}`
      : ariaLabel
  const triggerLabelledBy =
    field && field.active && visibleSummary ? undefined : labelledBy

  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const [collisionPadding, setCollisionPadding] = useState({
    top: 8,
    right: 8,
    bottom: 8,
    left: 8,
  })
  const syncPadding = () => {
    const pad = formBarPadding()
    setCollisionPadding((prev) => (prev.bottom === pad.bottom ? prev : pad))
  }
  const popupRef = useRef<HTMLDivElement>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const listId = useId()

  const usePopoverMenu = Boolean(field) || options.length > searchAt
  const showSearch = options.length > searchAt
  const q = query.trim().toLowerCase()

  const indexed = useMemo(() => {
    let group = 0
    return options.map((option, i) => {
      if (i > 0 && option.separator) group++
      const text = textOf(option)
      return { option, text, search: text.toLowerCase(), group }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [options])

  const filtered = useMemo(
    () => (q ? indexed.filter((item) => item.search.includes(q)) : indexed),
    [indexed, q]
  )

  if (usePopoverMenu) {
    const needsScrollbarGutter = filtered.length > 8
    const searchPlaceholder = field?.label
      ? `Search ${field.label.toLowerCase()}...`
      : "Search..."

    const onKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
      if (
        event.key !== "ArrowDown" &&
        event.key !== "ArrowUp" &&
        event.key !== "Home" &&
        event.key !== "End"
      )
        return
      const list = document.getElementById(listId)
      if (!list) return
      const all = Array.from(
        list.querySelectorAll<HTMLButtonElement>("button:not([disabled])")
      )
      if (!all.length) return
      const activeEl = document.activeElement as HTMLElement | null
      const inList =
        activeEl instanceof HTMLButtonElement && list.contains(activeEl)
      if (!inList && (event.key === "Home" || event.key === "End")) return
      event.preventDefault()
      if (event.key === "Home") {
        all[0].focus()
        return
      }
      if (event.key === "End") {
        all[all.length - 1].focus()
        return
      }
      const at = inList ? all.indexOf(activeEl) : -1
      const next =
        event.key === "ArrowDown"
          ? all[Math.min(all.length - 1, at + 1)]
          : at <= 0
            ? showSearch
              ? null
              : all[0]
            : all[at - 1]
      if (next) next.focus()
      else
        (
          event.currentTarget.closest(
            "[data-slot=select-content]"
          ) as HTMLElement | null
        )
          ?.querySelector<HTMLInputElement>("input")
          ?.focus()
    }

    return (
      <>
        {name ? <input type="hidden" name={name} value={value ?? ""} /> : null}
        <Popover
          open={open}
          onOpenChange={(next) => {
            if (disabled) return
            if (next) syncPadding()
            setOpen(next)
          }}
          onOpenChangeComplete={(next) => {
            if (!next) setQuery("")
          }}
        >
          <PopoverTrigger
            id={id}
            disabled={disabled}
            aria-labelledby={triggerLabelledBy}
            aria-label={triggerAriaLabel}
            aria-describedby={describedBy}
            aria-invalid={invalid || undefined}
            aria-haspopup="listbox"
            data-slot="select-trigger"
            data-size={size}
            data-active={active || field?.active ? "true" : undefined}
            onKeyDown={(event) => {
              if (event.key === "ArrowDown" && !open && !disabled) {
                event.preventDefault()
                syncPadding()
                setOpen(true)
              }
            }}
            className={cn(
              "flex w-fit min-w-0 cursor-pointer items-center justify-between gap-1.5 rounded-lg border border-input bg-card py-0 pr-2 pl-2.5 text-sm whitespace-nowrap transition-[color,background-color,border-color,box-shadow] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] outline-none select-none hover:bg-muted focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-60 aria-expanded:bg-muted aria-expanded:text-foreground aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:bg-input/30 dark:hover:bg-input/50 dark:disabled:bg-muted/40 dark:aria-expanded:bg-input/50 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40",
              !field && [
                "data-[size=default]:h-8 data-[size=sm]:h-7 data-[size=sm]:rounded-[min(var(--radius-md),10px)]",
                TOUCH_SELECT,
              ],
              mono && "font-mono",
              active &&
                !field &&
                "border-foreground/18 bg-muted text-foreground dark:border-foreground/20 dark:bg-input/55",
              className,
              filterTriggerClass(field)
            )}
          >
            <span className="flex min-w-0 flex-1 items-center gap-1.5 text-left">
              {icon ? (
                <span
                  className={cn(
                    "inline-flex shrink-0 text-muted-foreground transition-colors duration-150 [&>svg]:size-3.5",
                    (field?.active || active || open) && "text-foreground/75"
                  )}
                  aria-hidden
                >
                  {icon}
                </span>
              ) : null}
              <span
                className={cn(
                  "truncate",
                  !shown && !field && "text-muted-foreground",
                  (field?.active || active) && "font-medium text-foreground"
                )}
              >
                {shown ? shown.label : field ? field.label : (placeholder ?? "")}
              </span>
            </span>
            <ChevronDownIcon
              className={cn(
                "pointer-events-none size-4 shrink-0 text-muted-foreground transition-transform duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]",
                open && "rotate-180"
              )}
              aria-hidden
            />
          </PopoverTrigger>
          <PopoverContent
            ref={popupRef}
            anchor={field?.anchorRef}
            align="start"
            sideOffset={6}
            collisionPadding={collisionPadding}
            data-slot="select-content"
            initialFocus={
              showSearch
                ? searchInputRef
                : () =>
                    popupRef.current?.querySelector<HTMLElement>(
                      'button[role="option"][aria-selected="true"]:not([disabled]), button[role="option"]:not([disabled])'
                    ) ?? true
            }
            className={cn(
              "gap-1 p-1",
              field
                ? // A filter's list fits its longest option: never narrower
                  // than its pill, 208px at least when it holds a search
                  // box, 352px at most (a longer label then truncates).
                  cn(
                    "w-max max-w-[min(22rem,calc(100vw-2rem))]",
                    showSearch
                      ? "min-w-[max(var(--anchor-width),13rem)]"
                      : "min-w-(--anchor-width)"
                  )
                : "w-max max-w-[min(30rem,calc(100vw-2rem))] min-w-[max(var(--anchor-width),13rem)]",
              popupClassName
            )}
            onKeyDown={onKeyDown}
          >
            {showSearch ? (
              <div
                data-slot="select-header"
                className="-mx-1 mb-0.5 flex flex-col gap-1.5 border-b border-border px-1.5 pt-0.5 pb-1.5"
              >
                <div className="relative">
                  <SearchIcon
                    className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
                    aria-hidden
                  />
                  <Input
                    ref={searchInputRef}
                    // eslint-disable-next-line no-restricted-syntax -- SelectField internal filter
                    type="search"
                    // No intrinsic width: the list is sized by its options, not
                    // by the browser's default 20-character input.
                    size={1}
                    autoComplete="off"
                    spellCheck={false}
                    aria-label={`Search ${field?.label?.toLowerCase() ?? "options"}`}
                    aria-controls={listId}
                    placeholder={searchPlaceholder}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    className={cn(
                      "h-8 border-border/80 bg-muted/50 pl-8 text-sm shadow-none pointer-coarse:text-base dark:border-border dark:bg-background/35 [&::-webkit-search-cancel-button]:hidden",
                      query ? "pr-8" : "pr-2.5"
                    )}
                  />
                  <ClearButton
                    aria-label="Clear search"
                    aria-hidden={!query || undefined}
                    tabIndex={query ? 0 : -1}
                    onClick={() => {
                      if (!query) return
                      setQuery("")
                      searchInputRef.current?.focus()
                    }}
                    className={cn(
                      "absolute top-1/2 right-[3px] -translate-y-1/2",
                      query
                        ? "scale-100 opacity-100"
                        : "pointer-events-none scale-75 opacity-0"
                    )}
                  />
                </div>
              </div>
            ) : null}

            <WidgetScroll scrollable={needsScrollbarGutter}>
              <ul
                id={listId}
                role="listbox"
                aria-labelledby={labelledBy}
                aria-label={
                  labelledBy ? undefined : (ariaLabel ?? field?.label ?? "Options")
                }
                className="grid gap-0.5"
              >
                {filtered.map((item, index) => {
                  const { option } = item
                  const selected = value === option.value
                  const isZeroDisabled =
                    option.disabled ||
                    (option.hint === 0 && !selected)
                  const showSeparator =
                    index > 0 && item.group !== filtered[index - 1].group
                  return (
                    <Fragment key={option.value}>
                      {showSeparator ? (
                        <li
                          role="separator"
                          className="-mx-1 my-1 h-px bg-border"
                        />
                      ) : null}
                      <li role="presentation">
                        <button
                          type="button"
                          role="option"
                          tabIndex={-1}
                          aria-selected={selected}
                          disabled={isZeroDisabled}
                          onClick={() => {
                            onValueChange(option.value)
                            setOpen(false)
                          }}
                          className={cn(
                            "group/option flex min-h-8 w-full cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm leading-5 transition-[color,background-color,border-color,box-shadow] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] outline-none select-none not-disabled:hover:bg-accent not-disabled:hover:text-accent-foreground focus-visible:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset disabled:cursor-not-allowed disabled:opacity-45",
                            mono && "font-mono text-xs",
                            selected && "bg-accent/60 text-accent-foreground"
                          )}
                        >
                          <span className="flex min-w-0 flex-1 items-center overflow-hidden">
                            {typeof option.label === "string" ? (
                              <span className="truncate">{option.label}</span>
                            ) : (
                              option.label
                            )}
                          </span>
                          {option.hint !== undefined || selected ? (
                            <span className="ml-auto flex shrink-0 items-center gap-1.5 pl-3">
                              {option.hint !== undefined ? (
                                <span className="font-sans text-xs leading-none text-muted-foreground tabular-nums group-not-disabled/option:group-hover/option:text-accent-foreground group-focus-visible/option:text-accent-foreground">
                                  {typeof option.hint === "number"
                                    ? num(option.hint)
                                    : option.hint}
                                </span>
                              ) : null}
                              {/* Its place is kept, so every hint ends in
                                  one column. */}
                              <span className="flex size-3.5 shrink-0" aria-hidden>
                                {selected ? (
                                  <CheckIcon className="size-3.5" />
                                ) : null}
                              </span>
                            </span>
                          ) : null}
                        </button>
                      </li>
                    </Fragment>
                  )
                })}
              </ul>
              {filtered.length === 0 ? (
                <p className="px-3 py-5 text-center text-xs text-muted-foreground">
                  No matches
                </p>
              ) : null}
            </WidgetScroll>
          </PopoverContent>
        </Popover>
      </>
    )
  }

  return (
    <Select<V>
      value={value}
      onValueChange={(next) => {
        if (next !== null) onValueChange(next)
      }}
      onOpenChange={(next) => {
        if (next) syncPadding()
      }}
      disabled={disabled}
      name={name}
      items={options.map((o) => ({ value: o.value, label: textOf(o) }))}
    >
      <SelectTrigger
        id={id}
        size={size}
        aria-labelledby={labelledBy}
        aria-label={ariaLabel}
        aria-describedby={describedBy}
        aria-invalid={invalid || undefined}
        data-active={active ? "true" : undefined}
        className={cn(
          "min-w-0",
          mono && "font-mono",
          active &&
            "border-foreground/18 bg-muted text-foreground dark:border-foreground/20 dark:bg-input/55",
          className
        )}
      >
        <span className="flex min-w-0 flex-1 items-center gap-1.5">
          {icon ? (
            <span
              className={cn(
                "inline-flex shrink-0 text-muted-foreground transition-colors duration-150 [[aria-expanded=true]_&]:text-foreground/75 [[data-popup-open]_&]:text-foreground/75 [&>svg]:size-3.5",
                active && "text-foreground/75"
              )}
              aria-hidden
            >
              {icon}
            </span>
          ) : null}
          <SelectValue className="min-w-0">
            <span
              className={cn(
                "truncate",
                !shown && "text-muted-foreground",
                active && "font-medium text-foreground"
              )}
            >
              {shown ? shown.label : (placeholder ?? "")}
            </span>
          </SelectValue>
        </span>
      </SelectTrigger>
      <SelectContent
        align="start"
        collisionPadding={collisionPadding}
        className={cn(
          "w-max max-w-[min(30rem,calc(100vw-2rem))] min-w-(--anchor-width)",
          popupClassName
        )}
      >
        {options.map((option) => (
          <Fragment key={option.value}>
            {option.separator ? <SelectSeparator /> : null}
            <SelectItem
              value={option.value}
              label={textOf(option)}
              disabled={
                option.disabled ||
                (option.hint === 0 && value !== option.value)
              }
              className={cn(mono && "font-mono text-xs")}
            >
              <span className="flex w-full min-w-0 items-center justify-between gap-3">
                <span className="truncate">{option.label}</span>
                {option.hint !== undefined ? (
                  <span className="shrink-0 font-sans text-xs text-muted-foreground tabular-nums">
                    {typeof option.hint === "number"
                      ? num(option.hint)
                      : option.hint}
                  </span>
                ) : null}
              </span>
            </SelectItem>
          </Fragment>
        ))}
      </SelectContent>
    </Select>
  )
}
