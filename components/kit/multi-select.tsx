"use client"

import {
  Fragment,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react"
import { CheckIcon, ChevronDownIcon, SearchIcon } from "lucide-react"

import {
  FilterSheetContext,
  filterTriggerClass,
  useFilterField,
} from "@/components/kit/filter-context"
import { formBarPadding } from "@/components/kit/form-bar"
import { ClearButton } from "@/components/kit/search-input"
import { Tag } from "@/components/kit/tag"
import {
  SEGMENTED_IDLE,
  SEGMENTED_ITEM,
  SEGMENTED_PILL,
  SEGMENTED_TRACK,
} from "@/components/ui/tabs"
import { Input } from "@/components/ui/input"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { WidgetScroll } from "@/components/ui/scroll-area"
import type { FacetMatch } from "@/lib/facets"
import { num } from "@/lib/format"
import { TOUCH_FIELD } from "@/lib/touch-field"
import { cn } from "@/lib/utils"

export type SelectOption = {
  value: string
  label: React.ReactNode
  /** Facet count, shown muted at the end of the item; 0 disables the option. */
  count?: number
  /** Plain text for the trigger when the label is rich. */
  text?: string
  /** Draw a rule above this option (between facet options and named ones). */
  separator?: boolean
}

function optionText(option: SelectOption): string {
  return (
    option.text ??
    (typeof option.label === "string" ? option.label : option.value)
  )
}

type IndexedOption = {
  option: SelectOption
  text: string
  search: string
  group: number
}

const MATCHES: { value: FacetMatch; label: string; name: string }[] = [
  { value: "any", label: "Any", name: "Has any of them" },
  { value: "all", label: "All", name: "Has all of them" },
]

/**
 * The "Any / All" switch at the top of a `match` list, with a pure-CSS sliding
 * indicator pill that needs no layout measurement while the popup animates in.
 */
function MatchSwitch({
  value,
  onChange,
  onLeave,
}: {
  value: FacetMatch
  onChange: (value: FacetMatch) => void
  /** Arrow down: on to the list. */
  onLeave: () => void
}) {
  return (
    <div
      role="radiogroup"
      aria-label="Match"
      data-slot="match-switch"
      onKeyDown={(event) => {
        if (event.key === "ArrowDown") {
          event.preventDefault()
          event.stopPropagation()
          onLeave()
          return
        }
        if (
          event.key !== "ArrowLeft" &&
          event.key !== "ArrowRight" &&
          event.key !== "Home" &&
          event.key !== "End"
        )
          return
        event.preventDefault()
        event.stopPropagation()
        const next =
          event.key === "Home"
            ? "any"
            : event.key === "End" || value === "any"
              ? "all"
              : "any"
        if (next !== value) onChange(next)
        event.currentTarget
          .querySelector<HTMLElement>(`[data-value="${next}"]`)
          ?.focus()
      }}
      className={cn(
        SEGMENTED_TRACK,
        "relative flex w-full overflow-hidden bg-overlay-band"
      )}
    >
      <span
        aria-hidden
        data-slot="match-switch-indicator"
        className={cn(
          SEGMENTED_PILL,
          "pointer-events-none absolute inset-y-[3px] left-[3px] z-0 w-[calc(50%-4px)] transition-transform duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]",
          value === "all" ? "translate-x-[calc(100%+2px)]" : "translate-x-0"
        )}
      />
      {MATCHES.map((option) => {
        const selected = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={option.name}
            data-value={option.value}
            tabIndex={selected ? 0 : -1}
            onClick={() => {
              if (!selected) onChange(option.value)
            }}
            className={cn(
              SEGMENTED_ITEM,
              "relative z-10 flex-1 cursor-pointer text-xs",
              selected ? "text-foreground" : SEGMENTED_IDLE
            )}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}

/**
 * Select over a fixed list, with facet counts: a filter in a `FilterField`,
 * or a form field, which shows every pick as a tag and wraps:
 * - Multi-select (`multiple={true}`): left checkbox + subtle selected row tint
 *   + flush-right plain counts.
 * - Several picks mean OR: every filter over something a row has one of (a
 *   status, a region, an owner) is this same list.
 * - `match`: for something a row has several of (tags, groups). Its options
 *   are drawn as tags (a string label; pass your own look otherwise), so it
 *   never passes for the plain list, and a switch at the top says whether a
 *   row needs any of the picks (OR) or all of them (AND). Counts come from
 *   `facet` (lib/facets.ts). The pill reads "canary +1" for any, "canary &
 *   audited" for all.
 * - Single-select (`multiple={false}`): flush-left labels (no left tick padding)
 *   + flush-right counts with a trailing check icon after the count when selected.
 * - Automatically shows a search input once options exceed `searchAt` (default 6).
 * - Adds right gutter (`pr-2.5`) when the list overflows so scrollbars never
 *   cover right-aligned facet counts.
 * - No internal `Select all` / `Clear` dropdown footer: clearable filters use
 *   the `FilterField` pill's `×` button.
 * - Inside a `FilterField`, drops its own frame in the content-sized pill
 *   (`min-w-[104px]`, growing to fit its value) and sizes its popover to its
 *   longest option: never narrower than the pill, 208px at least when it
 *   holds a search box, 352px at most.
 */
export function MultiSelect({
  id,
  labelledBy,
  "aria-label": ariaLabel,
  describedBy,
  invalid,
  disabled = false,
  options,
  value,
  onChange,
  placeholder = "Any",
  multiple = true,
  searchAt = 6,
  noun = "options",
  icon,
  match,
  className,
}: {
  /** The "Any / All" switch, for a property a row has several of. */
  match?: { value: FacetMatch; onChange: (value: FacetMatch) => void }
  /** Past this many options, a search box filters the list (default 6). */
  searchAt?: number
  /** Plural noun for the search box ("projects"). */
  noun?: string
  /** Optional leading icon inside the trigger. */
  icon?: React.ReactNode
  id?: string
  labelledBy?: string
  "aria-label"?: string
  describedBy?: string
  invalid?: boolean
  disabled?: boolean
  options: SelectOption[]
  value: string[]
  onChange: (value: string[]) => void
  placeholder?: string
  multiple?: boolean
  className?: string
}) {
  const inSheet = useContext(FilterSheetContext)
  const field = useFilterField()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const [minWidth, setMinWidth] = useState<number | null>(null)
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
  const valueId = useId()

  const snapshotWidth = () => {
    const width = popupRef.current?.offsetWidth ?? 0
    if (width > 0) {
      setMinWidth((prev) => (prev !== null && prev >= width ? prev : width))
    }
  }

  useEffect(() => {
    if (!open) return
    const raf = window.requestAnimationFrame(snapshotWidth)
    return () => window.cancelAnimationFrame(raf)
  }, [open])

  const textByValue = useMemo(() => {
    const map = new Map<string, string>()
    for (const option of options) map.set(option.value, optionText(option))
    return map
  }, [options])
  const textOf = (v: string) => textByValue.get(v) ?? v

  const { pinned, rest } = useMemo(() => {
    const indexed: IndexedOption[] = []
    let group = 0
    for (let i = 0; i < options.length; i++) {
      const option = options[i]
      if (i > 0 && option.separator) group++
      const text = optionText(option)
      indexed.push({ option, text, search: text.toLowerCase(), group })
    }
    const firstRule = options.findIndex((o) => o.separator)
    return {
      pinned: firstRule > 0 ? indexed.slice(0, firstRule) : [],
      rest: firstRule > 0 ? indexed.slice(firstRule) : indexed,
    }
  }, [options])

  const q = query.trim().toLowerCase()
  const shownPinned = useMemo(
    () => (q ? pinned.filter((item) => item.search.includes(q)) : pinned),
    [pinned, q]
  )
  const shownRest = useMemo(
    () => (q ? rest.filter((item) => item.search.includes(q)) : rest),
    [rest, q]
  )
  const showSearch = options.length > searchAt
  const showAny = !multiple && (!q || placeholder.toLowerCase().includes(q))
  const visibleCount =
    shownPinned.length + shownRest.length + (showAny ? 1 : 0)

  const selectedSet = useMemo(() => new Set(value), [value])

  const pick = (v: string) => {
    if (multiple) {
      snapshotWidth()
      onChange(
        selectedSet.has(v) ? value.filter((x) => x !== v) : [...value, v]
      )
      if (inSheet) setOpen(false)
    } else {
      onChange(v ? [v] : [])
      setOpen(false)
    }
  }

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
    const active = document.activeElement as HTMLElement | null
    const inList = active instanceof HTMLButtonElement && list.contains(active)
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
    const at = inList ? all.indexOf(active) : -1
    if (event.key === "ArrowUp" && at <= 0 && !showSearch && match) {
      event.currentTarget
        .closest("[data-slot=select-content]")
        ?.querySelector<HTMLElement>('[role="radio"][aria-checked="true"]')
        ?.focus()
      return
    }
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

  const matchAll = match?.value === "all"
  const visibleSummary =
    value.length === 0
      ? ""
      : value.length === 1
        ? textOf(value[0])
        : !matchAll
          ? `${textOf(value[0])} +${value.length - 1}`
          : value.length === 2
            ? `${textOf(value[0])} & ${textOf(value[1])}`
            : `${textOf(value[0])} & ${value.length - 1} more`
  const asTags = !field && multiple && value.length > 0
  const standaloneValues =
    !field && value.length > 0 ? value.map(textOf).join(", ") : ""
  const triggerAriaLabel =
    field && field.active && visibleSummary
      ? `${field.label}: ${visibleSummary}`
      : ariaLabel
  const triggerLabelledBy =
    field && field.active && visibleSummary ? undefined : labelledBy
  const triggerDescribedBy =
    [standaloneValues ? valueId : null, describedBy]
      .filter(Boolean)
      .join(" ") || undefined

  const needsScrollbarGutter = visibleCount > 8
  const searchPlaceholder = field?.label
    ? `Search ${field.label.toLowerCase()}...`
    : `Search ${noun}...`

  const renderRow = (item: IndexedOption) => {
    const { option, text } = item
    const selected = selectedSet.has(option.value)
    const disabled = option.count === 0 && !selected
    return (
      <li key={option.value} role="presentation">
        <button
          type="button"
          role="option"
          tabIndex={-1}
          aria-selected={selected}
          aria-label={
            option.count !== undefined ? `${text}, ${num(option.count)}` : text
          }
          disabled={disabled}
          onClick={() => pick(option.value)}
          className={cn(
            "group/option flex min-h-8 w-full cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm leading-5 transition-[color,background-color,border-color,box-shadow] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] outline-none select-none not-disabled:hover:bg-accent not-disabled:hover:text-accent-foreground focus-visible:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset disabled:cursor-not-allowed disabled:opacity-45",
            selected && "bg-accent/60 text-accent-foreground"
          )}
        >
          {multiple ? (
            <span
              data-slot="option-checkbox"
              data-checked={selected ? "true" : undefined}
              aria-hidden
              className={cn(
                "flex size-4 shrink-0 items-center justify-center rounded-[4px] border border-foreground/30 transition-[color,background-color,border-color] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] dark:border-input dark:bg-input/30",
                selected &&
                  "border-primary-edge bg-primary text-primary-foreground dark:border-primary-edge dark:bg-primary"
              )}
            >
              <CheckIcon
                className={cn(
                  "size-3.5 transition-[scale,opacity] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]",
                  selected ? "scale-100 opacity-100" : "scale-50 opacity-0"
                )}
              />
            </span>
          ) : null}
          <span className="flex min-w-0 flex-1 items-center overflow-hidden">
            {typeof option.label === "string" ? (
              match ? (
                <Tag size="compact">{option.label}</Tag>
              ) : (
                <span className="truncate">{option.label}</span>
              )
            ) : (
              option.label
            )}
          </span>
          {option.count !== undefined || (!multiple && selected) ? (
            // `pl-3`: in a list as wide as its longest option, the count
            // still stands clear of the label.
            <span className="ml-auto flex shrink-0 items-center gap-1.5 pl-3">
              {option.count !== undefined ? (
                <span
                  className={cn(
                    "text-xs leading-none text-muted-foreground tabular-nums group-not-disabled/option:group-hover/option:text-accent-foreground group-focus-visible/option:text-accent-foreground",
                    // These change under the pointer (they count within the
                    // picks): the list keeps its width.
                    match && "min-w-[3ch] text-right"
                  )}
                >
                  {num(option.count)}
                </span>
              ) : null}
              {!multiple ? (
                // Its place is kept, so every count ends in one column.
                <span className="flex size-3.5 shrink-0" aria-hidden>
                  {selected ? <CheckIcon className="size-3.5" /> : null}
                </span>
              ) : null}
            </span>
          ) : null}
        </button>
      </li>
    )
  }

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (disabled) return
        if (next) syncPadding()
        setOpen(next)
      }}
      onOpenChangeComplete={(next) => {
        if (!next) {
          setQuery("")
          setMinWidth(null)
        }
      }}
    >
      <PopoverTrigger
        id={id}
        disabled={disabled}
        aria-labelledby={triggerLabelledBy}
        aria-label={triggerAriaLabel}
        aria-describedby={triggerDescribedBy}
        aria-invalid={invalid || undefined}
        aria-haspopup="listbox"
        data-slot="select-trigger"
        data-active={value.length > 0 ? "true" : undefined}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" && !open && !disabled) {
            event.preventDefault()
            syncPadding()
            setOpen(true)
          }
        }}
        className={cn(
          "flex h-8 w-fit max-w-full cursor-pointer items-center justify-between gap-1.5 rounded-lg border border-input bg-card py-0 pr-2 pl-2.5 text-sm whitespace-nowrap transition-[color,background-color,border-color,box-shadow] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] outline-none select-none hover:bg-muted focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-60 aria-expanded:bg-muted aria-expanded:text-foreground aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:bg-input/30 dark:hover:bg-input/50 dark:disabled:bg-muted/40 dark:aria-expanded:bg-input/50 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40",
          !field && TOUCH_FIELD,
          asTags &&
            "h-auto min-h-8 pr-2 pl-1.5 in-data-[slot=field]:max-sm:h-auto in-data-[slot=field]:max-sm:min-h-10 in-data-[slot=field]:pointer-coarse:h-auto in-data-[slot=field]:pointer-coarse:min-h-10",
          className,
          filterTriggerClass(field)
        )}
      >
        <span className="flex min-w-0 flex-1 items-center gap-1.5">
          {icon ? (
            <span
              className={cn(
                "inline-flex shrink-0 text-muted-foreground transition-colors duration-150 [&>svg]:size-3.5",
                (value.length > 0 || field?.active || open) &&
                  "text-foreground/75"
              )}
              aria-hidden
            >
              {icon}
            </span>
          ) : null}
          {field ? (
            <span className="flex min-w-0 flex-1 items-center gap-1 text-left">
              <span
                className={cn(
                  "truncate",
                  value.length > 0 && "font-medium text-foreground"
                )}
              >
                {value.length ? textOf(value[0]) : field.label}
              </span>
              {value.length > 1 && matchAll ? (
                <>
                  <span className="shrink-0 text-muted-foreground">&amp;</span>
                  {value.length === 2 ? (
                    <span className="truncate font-medium text-foreground">
                      {textOf(value[1])}
                    </span>
                  ) : (
                    <span className="shrink-0 text-muted-foreground tabular-nums">
                      {value.length - 1} more
                    </span>
                  )}
                </>
              ) : value.length > 1 ? (
                <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                  +{value.length - 1}
                </span>
              ) : null}
            </span>
          ) : value.length === 0 ? (
            <span className="min-w-0 truncate text-muted-foreground">
              {placeholder}
            </span>
          ) : asTags ? (
            <span className="flex min-w-0 flex-1 flex-wrap items-center gap-1 py-1">
              {value.map((v) => (
                <Tag key={v} size="compact">
                  {textOf(v)}
                </Tag>
              ))}
            </span>
          ) : (
            <span className="min-w-0 truncate">{textOf(value[0])}</span>
          )}
        </span>
        {/* Last child: a FilterField with its own × hides it. */}
        <ChevronDownIcon
          className={cn(
            "pointer-events-none size-4 shrink-0 text-muted-foreground transition-transform duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]",
            open && "rotate-180"
          )}
          aria-hidden
        />
      </PopoverTrigger>
      {standaloneValues ? (
        <span id={valueId} className="sr-only">
          {standaloneValues}
        </span>
      ) : null}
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
        style={
          minWidth
            ? {
                minWidth:
                  field && showSearch
                    ? `max(var(--anchor-width), 13rem, ${minWidth}px)`
                    : `max(var(--anchor-width), ${minWidth}px)`,
              }
            : undefined
        }
        className={cn(
          "gap-1 p-1",
          field
            ? // A filter's list fits its longest option: never narrower than
              // its pill, 208px at least when it holds a search box, 352px
              // at most (a longer label then truncates).
              cn(
                "w-max max-w-[min(22rem,calc(100vw-2rem))]",
                showSearch
                  ? "min-w-[max(var(--anchor-width),13rem)]"
                  : "min-w-(--anchor-width)"
              )
            : "w-52 max-w-[min(24rem,calc(100vw-2rem))] min-w-(--anchor-width)"
        )}
        onKeyDown={onKeyDown}
      >
        {match || showSearch ? (
          <div
            data-slot="select-header"
            className="-mx-1 mb-0.5 flex flex-col gap-1.5 border-b border-border px-1.5 pt-0.5 pb-1.5"
          >
            {match ? (
              <MatchSwitch
                value={match.value}
                onChange={(next) => {
                  snapshotWidth()
                  match.onChange(next)
                }}
                onLeave={() =>
                  (showSearch
                    ? popupRef.current?.querySelector<HTMLElement>("input")
                    : document
                        .getElementById(listId)
                        ?.querySelector<HTMLElement>("button:not([disabled])")
                  )?.focus()
                }
              />
            ) : null}
            {showSearch ? (
              <div className="relative">
                <SearchIcon
                  className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
                  aria-hidden
                />
                <Input
                  ref={searchInputRef}
                  // eslint-disable-next-line no-restricted-syntax -- MultiSelect internal filter
                  type="search"
                  // No intrinsic width: the list is sized by its options, not by
                  // the browser's default 20-character input.
                  size={1}
                  autoComplete="off"
                  spellCheck={false}
                  aria-label={`Search ${field?.label?.toLowerCase() ?? noun}`}
                  aria-controls={listId}
                  placeholder={searchPlaceholder}
                  value={query}
                  onChange={(e) => {
                    snapshotWidth()
                    setQuery(e.target.value)
                  }}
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
            ) : null}
          </div>
        ) : null}

        <WidgetScroll scrollable={needsScrollbarGutter}>
          <ul
            id={listId}
            role="listbox"
            aria-multiselectable={multiple || undefined}
            aria-labelledby={labelledBy}
            aria-label={labelledBy ? undefined : (ariaLabel ?? field?.label ?? noun)}
            className="grid gap-0.5"
          >
            {showAny ? (
              <li role="presentation">
                <button
                  type="button"
                  role="option"
                  tabIndex={-1}
                  aria-selected={value.length === 0}
                  onClick={() => pick("")}
                  className={cn(
                    "flex min-h-8 w-full cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm leading-5 text-muted-foreground transition-[color,background-color,border-color,box-shadow] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] outline-none select-none not-disabled:hover:bg-accent not-disabled:hover:text-accent-foreground focus-visible:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                    value.length === 0 && "bg-accent/60 text-accent-foreground"
                  )}
                >
                  <span className="min-w-0 flex-1 truncate">{placeholder}</span>
                  <span className="ml-auto flex shrink-0 items-center gap-1.5 pl-3">
                    <span className="flex size-3.5 shrink-0" aria-hidden>
                      {value.length === 0 ? (
                        <CheckIcon className="size-3.5 text-foreground" />
                      ) : null}
                    </span>
                  </span>
                </button>
              </li>
            ) : null}
            {shownPinned.map(renderRow)}
            {shownPinned.length > 0 && shownRest.length > 0 ? (
              <li role="separator" className="-mx-1 my-1 h-px bg-border" />
            ) : null}
            {shownRest.map((item, index) => (
              <Fragment key={item.option.value}>
                {index > 0 && item.group !== shownRest[index - 1].group ? (
                  <li role="separator" className="-mx-1 my-1 h-px bg-border" />
                ) : null}
                {renderRow(item)}
              </Fragment>
            ))}
          </ul>
          {shownPinned.length + shownRest.length === 0 && !showAny ? (
            <p className="px-3 py-5 text-center text-xs text-muted-foreground">
              No matches
            </p>
          ) : null}
        </WidgetScroll>
      </PopoverContent>
    </Popover>
  )
}
