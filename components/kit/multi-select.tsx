"use client"

import {
  Fragment,
  useContext,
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
import { Input } from "@/components/ui/input"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { WidgetScroll } from "@/components/ui/scroll-area"
import { num } from "@/lib/format"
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

/**
 * Filter select over a fixed list, with facet counts:
 * - Multi-select (`multiple={true}`): left checkbox + subtle selected row tint
 *   + flush-right plain counts.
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
  options,
  value,
  onChange,
  placeholder = "Any",
  multiple = true,
  searchAt = 6,
  noun = "options",
  icon,
  className,
}: {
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
  const popupRef = useRef<HTMLDivElement>(null)
  const listId = useId()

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
  const visibleCount =
    shownPinned.length + shownRest.length + (multiple ? 0 : 1)

  const selectedSet = useMemo(() => new Set(value), [value])

  const pick = (v: string) => {
    if (multiple) {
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

  const visibleSummary =
    value.length === 0
      ? ""
      : value.length === 1
        ? textOf(value[0])
        : `${textOf(value[0])} +${value.length - 1}`
  const shown = visibleSummary || placeholder
  const triggerAriaLabel =
    field && field.active && visibleSummary
      ? `${field.label}: ${visibleSummary}`
      : ariaLabel
  const triggerLabelledBy =
    field && field.active && visibleSummary ? undefined : labelledBy

  const needsScrollbarGutter = visibleCount > 7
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
            "flex min-h-8 w-full cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm leading-5 transition-colors outline-none select-none hover:bg-accent hover:text-accent-foreground focus-visible:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset disabled:cursor-not-allowed disabled:opacity-45",
            selected && "bg-accent/60 text-accent-foreground"
          )}
        >
          {multiple ? (
            <span
              data-slot="option-checkbox"
              data-checked={selected ? "true" : undefined}
              aria-hidden
              className={cn(
                "flex size-4 shrink-0 items-center justify-center rounded-[4px] border border-foreground/30 transition-colors dark:border-input dark:bg-input/30",
                selected &&
                  "border-primary bg-primary text-primary-foreground dark:border-primary dark:bg-primary"
              )}
            >
              {selected ? <CheckIcon className="size-3.5" /> : null}
            </span>
          ) : null}
          <span className="flex min-w-0 flex-1 items-center overflow-hidden">
            {typeof option.label === "string" ? (
              <span className="truncate">{option.label}</span>
            ) : (
              option.label
            )}
          </span>
          {option.count !== undefined || (!multiple && selected) ? (
            // `pl-3`: in a list as wide as its longest option, the count
            // still stands clear of the label.
            <span className="ml-auto flex shrink-0 items-center gap-1.5 pl-3">
              {option.count !== undefined ? (
                <span className="text-xs leading-none text-muted-foreground tabular-nums">
                  {num(option.count)}
                </span>
              ) : null}
              {!multiple && selected ? (
                <CheckIcon
                  className="size-3.5 shrink-0 text-foreground"
                  aria-hidden
                />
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
      onOpenChange={setOpen}
      onOpenChangeComplete={(next) => {
        if (!next) setQuery("")
      }}
    >
      <PopoverTrigger
        id={id}
        aria-labelledby={triggerLabelledBy}
        aria-label={triggerAriaLabel}
        aria-describedby={describedBy}
        aria-invalid={invalid || undefined}
        aria-haspopup="listbox"
        data-active={value.length > 0 ? "true" : undefined}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" && !open) {
            event.preventDefault()
            setOpen(true)
          }
        }}
        className={cn(
          "flex h-8 w-40 max-w-full cursor-pointer items-center justify-between gap-1.5 rounded-lg border border-input bg-background py-0 pr-2 pl-2.5 text-sm whitespace-nowrap transition-colors outline-none select-none hover:bg-muted focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:bg-input/30 dark:hover:bg-input/50",
          value.length > 0 &&
            !field &&
            "border-foreground/30 bg-muted/60 text-foreground dark:border-foreground/30 dark:bg-input/55",
          className,
          filterTriggerClass(field)
        )}
      >
        <span className="flex min-w-0 flex-1 items-center gap-1.5">
          {icon ? (
            <span
              className="inline-flex shrink-0 text-muted-foreground [&>svg]:size-3.5"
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
              {value.length > 1 ? (
                <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                  +{value.length - 1}
                </span>
              ) : null}
            </span>
          ) : value.length === 0 ? (
            <span className="min-w-0 truncate text-muted-foreground">
              {placeholder}
            </span>
          ) : multiple ? (
            <span className="flex min-w-0 items-center gap-1">
              <span className="truncate font-medium text-foreground">
                {textOf(value[0])}
              </span>
              {value.length > 1 ? (
                <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                  +{value.length - 1}
                </span>
              ) : null}
            </span>
          ) : (
            <span className="min-w-0 truncate font-medium text-foreground">
              {shown}
            </span>
          )}
        </span>
        {/* Last child: a FilterField with its own × hides it. */}
        <ChevronDownIcon
          className="pointer-events-none size-4 shrink-0 text-muted-foreground"
          aria-hidden
        />
      </PopoverTrigger>
      <PopoverContent
        ref={popupRef}
        align="start"
        sideOffset={6}
        data-slot="select-content"
        initialFocus={
          showSearch
            ? undefined
            : () =>
                popupRef.current?.querySelector<HTMLElement>(
                  'button[role="option"][aria-selected="true"]:not([disabled]), button[role="option"]:not([disabled])'
                ) ?? true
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
        {showSearch ? (
          <div className="relative px-0.5 pt-0.5 pb-1">
            <SearchIcon
              className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              // eslint-disable-next-line no-restricted-syntax -- MultiSelect internal filter
              type="search"
              // No intrinsic width: the list is sized by its options, not by
              // the browser's default 20-character input.
              size={1}
              autoFocus
              autoComplete="off"
              spellCheck={false}
              aria-label={`Search ${field?.label?.toLowerCase() ?? noun}`}
              aria-controls={listId}
              placeholder={searchPlaceholder}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="h-8 pl-8 text-base md:text-sm [&::-webkit-search-cancel-button]:hidden"
            />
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
            {multiple ? null : (
              <li role="presentation">
                <button
                  type="button"
                  role="option"
                  tabIndex={-1}
                  aria-selected={value.length === 0}
                  onClick={() => pick("")}
                  className={cn(
                    "flex min-h-8 w-full cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm leading-5 text-muted-foreground transition-colors outline-none select-none hover:bg-accent hover:text-accent-foreground focus-visible:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                    value.length === 0 && "bg-accent/60 text-accent-foreground"
                  )}
                >
                  <span className="min-w-0 flex-1 truncate">{placeholder}</span>
                  {value.length === 0 ? (
                    <CheckIcon
                      className="ml-auto size-3.5 shrink-0 text-foreground"
                      aria-hidden
                    />
                  ) : null}
                </button>
              </li>
            )}
            {shownPinned.map(renderRow)}
            {shownPinned.length > 0 && shownRest.length > 0 ? (
              <li role="separator" className="my-1 h-px bg-border" />
            ) : null}
            {shownRest.map((item, index) => (
              <Fragment key={item.option.value}>
                {index > 0 && item.group !== shownRest[index - 1].group ? (
                  <li role="separator" className="my-1 h-px bg-border" />
                ) : null}
                {renderRow(item)}
              </Fragment>
            ))}
          </ul>
          {shownPinned.length + shownRest.length === 0 ? (
            <p className="px-2 py-2 text-center text-xs text-muted-foreground">
              No matches.
            </p>
          ) : null}
        </WidgetScroll>
      </PopoverContent>
    </Popover>
  )
}
