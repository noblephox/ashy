"use client"

import { useMemo, useState } from "react"

import { formBarPadding } from "@/components/kit/form-bar"
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  useComboboxAnchor,
} from "@/components/ui/combobox"
import { cn } from "@/lib/utils"

export type SearchSelectOption = {
  value: string
  label: string
  /** A muted second line ("used by 3 projects", "extends Default"). */
  detail?: string
}

/**
 * A pick from many (docs/DESIGN_GUIDELINES.md §5): a searchable Combobox, `h-8`, never a
 * long plain Select. The input shows the picked item while closed (with its
 * full text as `title`) and is the search box while open; open option rows
 * omit `title` so native tooltips never overlap the listbox.
 * The input never grows wider than its column (a 95-character option can't
 * widen a phone form).
 *
 *   <SearchSelect id="owner" options={...} value={id} onChange={setId}
 *     placeholder="Pick an owner" noun="owners" />
 */
export function SearchSelect({
  id,
  options,
  value,
  onChange,
  placeholder,
  noun = "items",
  disabled = false,
  invalid,
  describedBy,
  labelledBy,
  "aria-label": ariaLabel,
  className,
}: {
  id?: string
  options: SearchSelectOption[]
  value: string
  onChange: (value: string) => void
  placeholder: string
  /** Plural noun for "No <noun> match" */
  noun?: string
  disabled?: boolean
  invalid?: boolean
  describedBy?: string
  labelledBy?: string
  "aria-label"?: string
  className?: string
}) {
  const selected = options.find((o) => o.value === value) ?? null
  // `null` = the user has not typed since the popup opened: the input shows
  // the picked name and the list shows EVERY option (the picked one
  // highlighted). Only typing (reason "input-change") sets a query; Base UI
  // also writes the item's string back on pick / close / Escape, which must
  // never become a filter (or the list would open with one row).
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState<string | null>(null)
  const [collisionPadding, setCollisionPadding] = useState({
    top: 8,
    right: 8,
    bottom: 8,
    left: 8,
  })
  const filtered = useMemo(() => {
    const q = query?.trim().toLowerCase()
    if (!q) return options
    return options.filter((o) =>
      `${o.label} ${o.detail ?? ""}`.toLowerCase().includes(q)
    )
  }, [options, query])
  // One item height per list (docs/DESIGN_GUIDELINES.md §6): two-line rows when any option
  // carries a detail, so a list never mixes 32px and 48px rows.
  const twoLine = options.some((o) => o.detail)
  // The popup lines up with the whole field (input + chevron), as Select's
  // popup does with its trigger, not with the inner input.
  const anchor = useComboboxAnchor()
  return (
    <Combobox<SearchSelectOption>
      items={options}
      filteredItems={filtered}
      value={selected}
      open={open}
      disabled={disabled}
      inputValue={open ? (query ?? selected?.label ?? "") : (selected?.label ?? "")}
      onInputValueChange={(next, details) => {
        if (details.reason === "escape-key") {
          details.allowPropagation()
          return
        }
        if (details.reason === "input-change") setQuery(next)
        else if (details.reason === "input-clear") setQuery("")
      }}
      onOpenChange={(next) => {
        if (next && disabled) return
        if (next) {
          const pad = formBarPadding()
          setCollisionPadding((prev) =>
            prev.bottom === pad.bottom ? prev : pad
          )
          setQuery(null)
        }
        setOpen(next)
      }}
      onOpenChangeComplete={(next) => {
        if (!next) setQuery(null)
      }}
      onValueChange={(item, details) => {
        if (details.reason === "escape-key") {
          details.allowPropagation()
          return
        }
        if (item) onChange(item.value)
      }}
      // The input shows the name only; the detail is a second line in the
      // list and part of the search (`filtered` above).
      itemToStringLabel={(item) => item.label}
      isItemEqualToValue={(a, b) => a.value === b.value}
    >
      <ComboboxInput
        groupRef={anchor}
        id={id}
        disabled={disabled}
        aria-labelledby={labelledBy}
        aria-label={ariaLabel}
        aria-describedby={describedBy}
        aria-invalid={invalid || undefined}
        title={
          !open && selected
            ? selected.detail
              ? `${selected.label} (${selected.detail})`
              : selected.label
            : undefined
        }
        placeholder={placeholder}
        className={cn(
          "w-full min-w-0 transition-[color,background-color,border-color,box-shadow] duration-150 [&_input]:truncate",
          className
        )}
      />
      <ComboboxContent
        anchor={anchor}
        collisionPadding={collisionPadding}
        className="w-(--anchor-width) max-w-[calc(100vw-2rem)] min-w-72"
      >
        <ComboboxEmpty>No {noun} match</ComboboxEmpty>
        <ComboboxList>
          {(item: SearchSelectOption) => (
            <ComboboxItem key={item.value} value={item}>
              {/* Two-line lists keep one row height (name + detail line);
                  a name without a detail is centred in it, not top-aligned. */}
              <span
                className={cn(
                  "grid min-w-0",
                  twoLine && "min-h-9 content-center"
                )}
              >
                <span className="truncate">{item.label}</span>
                {item.detail ? (
                  <span className="truncate text-xs text-muted-foreground group-data-highlighted/combobox-item:text-accent-foreground/75">
                    {item.detail}
                  </span>
                ) : null}
              </span>
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  )
}
