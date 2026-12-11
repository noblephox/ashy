"use client"

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ComponentType,
} from "react"
import dynamic from "next/dynamic"
import { CalendarIcon, ChevronDownIcon, XIcon } from "lucide-react"

import {
  clampDate,
  dayToFocus,
  defaultSinglePresets,
  formatDay,
  isDateOutOfBounds,
  parseDay,
  resolveDateBounds,
  type DateDirection,
  type SingleDatePreset,
} from "@/components/kit/date-field-days"
import {
  filterTriggerClass,
  useFilterField,
} from "@/components/kit/filter-context"
import { formBarPadding } from "@/components/kit/form-bar"
import { useNow } from "@/components/kit/ashy-context"
import type UnifiedDateCalendarType from "@/components/kit/unified-date-calendar"
import type { CalendarQuickAction } from "@/components/kit/unified-date-calendar"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Skeleton } from "@/components/ui/skeleton"
import { kitConfig } from "@/kit.config"
import { TOUCH_CLEAR, TOUCH_FIELD } from "@/lib/touch-field"
import { cn } from "@/lib/utils"

export type { DateDirection, SingleDatePreset }

export function UnifiedCalendarSkeleton() {
  return (
    <div
      aria-busy="true"
      className="flex w-[294px] flex-col sm:h-[338px] sm:w-[430px] sm:flex-row"
    >
      <div className="order-2 flex w-[294px] shrink-0 flex-col gap-1.5 border-t border-border px-2.5 py-2 sm:order-1 sm:w-[136px] sm:justify-between sm:gap-2 sm:border-t-0 sm:border-r sm:p-2">
        <div className="flex flex-row flex-wrap gap-1 sm:flex-col sm:flex-nowrap sm:gap-0.5">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-7 w-14 rounded-md sm:h-8 sm:w-full" />
          ))}
        </div>
        <div className="flex flex-col gap-1 border-t border-border pt-1.5 sm:pt-2">
          <Skeleton className="h-7 w-full rounded-md sm:h-8" />
        </div>
      </div>
      <div className="order-1 flex w-[294px] flex-col gap-3 p-3 sm:order-2">
        <div className="flex h-8 items-center justify-between gap-2">
          <div className="flex gap-0.5">
            <Skeleton className="size-7 rounded-md" />
            <Skeleton className="size-7 rounded-md" />
          </div>
          <Skeleton className="h-5 w-28 rounded-md" />
          <div className="flex gap-0.5">
            <Skeleton className="size-7 rounded-md" />
            <Skeleton className="size-7 rounded-md" />
          </div>
        </div>
        <div className="flex flex-col">
          <div className="mb-1.5 grid grid-cols-7 gap-x-[3px] border-b border-border pb-1.5">
            {Array.from({ length: 7 }, (_, i) => (
              <Skeleton key={i} className="mx-auto h-5 w-7 rounded-sm" />
            ))}
          </div>
          <div className="grid grid-cols-7 gap-x-[3px] gap-y-1">
            {Array.from({ length: 42 }, (_, i) => (
              <Skeleton key={i} className="size-9 rounded-lg" />
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

let loadedCalendar: ComponentType<
  React.ComponentProps<typeof UnifiedDateCalendarType>
> | null = null

export const loadUnifiedCalendar = () =>
  import("./unified-date-calendar").then((mod) => {
    loadedCalendar = mod.default
    return mod
  })

export function getLoadedUnifiedCalendar() {
  return loadedCalendar
}

/**
 * react-day-picker (~30 kB gzipped) loads on demand: when the browser is
 * idle after a DateField mounts, or on hover / focus of its trigger.
 */
export const DynamicUnifiedCalendar = dynamic(loadUnifiedCalendar, {
  ssr: false,
  loading: UnifiedCalendarSkeleton,
})

/** Renders the preloaded calendar synchronously when available, else dynamic with fixed skeleton. */
export function LazyUnifiedCalendar(
  props: React.ComponentProps<typeof UnifiedDateCalendarType>
) {
  const Panel = loadedCalendar ?? DynamicUnifiedCalendar
  return <Panel {...props} />
}

const noop = () => () => {}
function localTodayIso(): string {
  const now = new Date()
  return formatDay(new Date(now.getFullYear(), now.getMonth(), now.getDate()))
}

/** "Dec 05, 2026" (in the panel's locale): always 2-digit day, never ambiguous 05/12. */
function longDay(value: string): string {
  const date = parseDay(value)
  return date
    ? date.toLocaleDateString(kitConfig.numbers.locale || "en-US", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : ""
}

/** Characters in the longest day the panel's locale writes. */
let longestDay = 0
export function longestDayLength() {
  if (!longestDay)
    for (let month = 0; month < 12; month++)
      longestDay = Math.max(
        longestDay,
        longDay(formatDay(new Date(2028, month, 28))).length
      )
  return longestDay
}

/**
 * How wide a date field grows in a form column: its longest text, the icon
 * and the ×, never the column's 700px (docs/DESIGN_GUIDELINES.md §7). A phone
 * gives it the full width; a caller widens it with `max-w-none`.
 */
export const DATE_FIELD_CAP =
  "max-w-[min(100%,var(--date-field-w))] max-sm:max-w-full"
export function dateFieldCap(chars: number) {
  return {
    "--date-field-w": `calc(${chars}ch + 4.5rem)`,
  } as React.CSSProperties
}

/**
 * THE single-date picker (docs/DESIGN_GUIDELINES.md §5): an `h-8` outline
 * trigger, the calendar icon then the date ("Nov 18, 2026"), that opens the
 * shared single-month `UnifiedDateCalendar` with a left quick-action +
 * `Apply` sidemenu. Content-sized; in a form `Field` as wide as its longest
 * date (`DATE_FIELD_CAP`).
 *
 * Clicking days or quick actions stages a draft inside the popover; `Apply`
 * commits it, and `Esc` / outside click discards any uncommitted changes.
 * Standalone pickers default to `clearable = true` (pass `clearable={false}`
 * for required fields).
 */
export function DateField({
  id,
  value,
  defaultValue,
  onChange,
  placeholder = "Pick a date",
  clearable = true,
  disabled: isDisabled = false,
  direction = "any",
  presets,
  min,
  max,
  today,
  size = "default",
  "aria-label": ariaLabel,
  labelledBy,
  "aria-describedby": describedBy,
  "aria-invalid": invalid,
  className,
}: {
  id?: string
  value?: string
  defaultValue?: string
  onChange?: (value: string) => void
  placeholder?: string
  /** Inline clear (`×`) on the standalone trigger (default `true`; pass `false` for required fields). */
  clearable?: boolean
  disabled?: boolean
  /** Restrict selectable days to past (`<= today`), future (`>= today`), or any. */
  direction?: DateDirection
  /** Override the left-rail quick actions. */
  presets?: readonly SingleDatePreset[]
  /** Earliest pickable day, `"YYYY-MM-DD"`. */
  min?: string
  /** Latest pickable day, `"YYYY-MM-DD"`. */
  max?: string
  /** The day marked as today (and default when uncontrolled), `"YYYY-MM-DD"`. */
  today?: string
  size?: "default" | "sm"
  "aria-label"?: string
  labelledBy?: string
  "aria-describedby"?: string
  "aria-invalid"?: boolean
  className?: string
}) {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<Date | undefined>(undefined)
  const [collisionPadding, setCollisionPadding] = useState<{
    top: number
    right: number
    bottom: number
    left: number
  }>({ top: 8, right: 8, bottom: 8, left: 8 })
  const popup = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const panelNow = useNow()
  const clientToday = useSyncExternalStore(noop, localTodayIso, () => "")

  useEffect(() => {
    const idle =
      window.requestIdleCallback ??
      ((run: () => void) => window.setTimeout(run, 1500))
    const handle = idle(() => void loadUnifiedCalendar())
    return () => (window.cancelIdleCallback ?? window.clearTimeout)(handle)
  }, [])

  const todayIso = today ?? (panelNow ? panelNow.slice(0, 10) : clientToday)
  const todayDate = useMemo(() => {
    const parsed = parseDay(todayIso)
    if (parsed) return parsed
    const now = new Date()
    return new Date(now.getFullYear(), now.getMonth(), now.getDate())
  }, [todayIso])

  const { minDate, maxDate } = useMemo(
    () => resolveDateBounds({ min, max, direction, todayDate }),
    [min, max, direction, todayDate]
  )
  const clampedTodayDate = useMemo(
    () => clampDate(todayDate, minDate, maxDate),
    [todayDate, minDate, maxDate]
  )
  const clampedTodayIso = formatDay(clampedTodayDate)

  const [uncontrolledValue, setUncontrolledValue] = useState<
    string | undefined
  >(defaultValue)
  const isControlled = value !== undefined
  const activeValue = isControlled
    ? value
    : (uncontrolledValue ?? clampedTodayIso)

  const committedDate = useMemo(() => parseDay(activeValue), [activeValue])

  const disabled = useMemo(
    () => [
      ...(minDate ? [{ before: minDate }] : []),
      ...(maxDate ? [{ after: maxDate }] : []),
    ],
    [minDate, maxDate]
  )

  const commit = (nextIso: string) => {
    if (!isControlled) setUncontrolledValue(nextIso)
    onChange?.(nextIso)
  }

  const resolvedPresets = useMemo<CalendarQuickAction[]>(() => {
    const source = presets ?? defaultSinglePresets(direction)
    const draftIso = draft ? formatDay(draft) : ""
    return source.map((preset) => {
      const target = preset.date(todayDate)
      const outOfBounds = isDateOutOfBounds(target, minDate, maxDate)
      return {
        label: preset.label,
        active: !outOfBounds && draftIso === formatDay(target),
        disabled: outOfBounds,
        focusMonth: target,
        onSelect: () => setDraft(target),
      }
    })
  }, [presets, direction, todayDate, minDate, maxDate, draft])

  const display = activeValue ? longDay(activeValue) : ""
  const cap = dateFieldCap(Math.max(longestDayLength(), placeholder.length))
  // Inside a FilterField: the field's pill, named by the field while unset.
  const field = useFilterField()
  const effectiveClearable = clearable && !field
  const showTriggerClear =
    effectiveClearable && Boolean(activeValue) && !isDisabled
  const triggerAriaLabel =
    field && field.active && display
      ? `${field.label}: ${display}`
      : ariaLabel
        ? `${ariaLabel}: ${display || placeholder}`
        : undefined
  const triggerLabelledBy =
    field && field.active && display ? undefined : labelledBy

  const triggerEl = (
    <PopoverTrigger
      render={
        <Button
          ref={triggerRef}
          id={id}
          variant="outline"
          size={size}
          disabled={isDisabled}
          {...(!effectiveClearable && !field
            ? { "data-slot": "date-field" }
            : undefined)}
          style={effectiveClearable || field ? undefined : cap}
          data-active={display ? "true" : undefined}
          aria-label={triggerAriaLabel}
          aria-labelledby={triggerLabelledBy}
          aria-describedby={describedBy}
          aria-invalid={invalid || undefined}
          onPointerEnter={() => void loadUnifiedCalendar()}
          onFocus={() => void loadUnifiedCalendar()}
          className={cn(
            effectiveClearable ? "w-full min-w-0" : "w-auto",
            showTriggerClear && "pr-8",
            "justify-start gap-2 text-sm font-normal tabular-nums",
            !field && size === "default" && TOUCH_FIELD,
            !effectiveClearable && !field && DATE_FIELD_CAP,
            !effectiveClearable && className,
            filterTriggerClass(field),
            field?.active && "font-medium"
          )}
        />
      }
    >
      {field ? (
        <CalendarIcon
          className="size-3.5 shrink-0 text-muted-foreground"
          aria-hidden="true"
        />
      ) : (
        <CalendarIcon data-icon="inline-start" aria-hidden="true" />
      )}
      {field ? (
        <span className="min-w-0 flex-1 truncate text-left">
          {display || field.label}
        </span>
      ) : (
        <span
          className={cn(
            "truncate text-left",
            !display && "text-muted-foreground"
          )}
        >
          {display || placeholder}
        </span>
      )}
      {/* In a FilterField it opens like the selects beside it (last child:
          the field's × hides it). */}
      {field ? (
        <ChevronDownIcon
          className="ml-auto size-4 text-muted-foreground"
          aria-hidden="true"
        />
      ) : null}
    </PopoverTrigger>
  )

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (next && isDisabled) return
        if (next) {
          setDraft(committedDate)
          const pad = formBarPadding()
          setCollisionPadding((prev) =>
            prev.bottom === pad.bottom ? prev : pad
          )
        }
        setOpen(next)
      }}
      onOpenChangeComplete={(next) => {
        if (!next) setDraft(committedDate)
      }}
    >
      {effectiveClearable ? (
        <div
          data-slot="date-field"
          style={cap}
          className={cn(
            "relative inline-flex w-auto items-center text-sm",
            // Its cap is in characters of the text it holds.
            "in-data-[slot=field]:pointer-coarse:text-base",
            DATE_FIELD_CAP,
            className
          )}
        >
          {triggerEl}
          {showTriggerClear ? (
            <button
              type="button"
              aria-label={ariaLabel ? `Clear ${ariaLabel}` : "Clear date"}
              onClick={() => {
                setDraft(undefined)
                commit("")
                triggerRef.current?.focus()
              }}
              className={cn(
                "absolute right-[3px] inline-flex size-6 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-foreground/10 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                TOUCH_CLEAR
              )}
            >
              <XIcon className="size-3.5" aria-hidden="true" />
            </button>
          ) : null}
        </div>
      ) : (
        triggerEl
      )}
      <PopoverContent
        align="start"
        sideOffset={6}
        collisionPadding={collisionPadding}
        className="w-auto rounded-lg p-0 transition-[opacity,translate] will-change-[opacity,translate] data-ending-style:scale-100 data-starting-style:scale-100"
        ref={popup}
        initialFocus={() => dayToFocus(popup.current)}
      >
        <LazyUnifiedCalendar
          mode="single"
          popup={popup}
          selected={draft}
          defaultMonth={committedDate ?? clampedTodayDate}
          startMonth={minDate}
          endMonth={maxDate}
          disabled={disabled}
          today={todayDate}
          presets={resolvedPresets}
          canApply={Boolean(draft)}
          onSelectDay={(date) => {
            if (date) setDraft(date)
          }}
          onApply={() => {
            if (!draft) return
            commit(formatDay(draft))
            setOpen(false)
          }}
        />
      </PopoverContent>
    </Popover>
  )
}

/** 24-hour "HH:MM". */
const TIME = /^([01]\d|2[0-3]):([0-5]\d)$/

/**
 * A UTC day + time: `DateField` and a 5-character `HH:MM` text input, one
 * row, both the same height. Value `"YYYY-MM-DDTHH:MM"`, `""` = none.
 */
export function DateTimeField({
  id,
  value,
  onChange,
  label,
  clearable = true,
  direction = "any",
  min,
  max,
  today,
  defaultTime = "00:00",
  size = "default",
  "aria-describedby": describedBy,
  "aria-invalid": invalid,
  title,
  className,
}: {
  id: string
  value: string
  onChange: (value: string) => void
  /** Accessible name of the pair ("From (UTC)"). */
  label: string
  /** Inline clear (`×`) on the date trigger (default `true`; pass `false` for required fields). */
  clearable?: boolean
  direction?: DateDirection
  min?: string
  max?: string
  /** Optional today override (`"YYYY-MM-DD"`). */
  today?: string
  /** The time a freshly picked day gets. */
  defaultTime?: string
  size?: "default" | "sm"
  "aria-describedby"?: string
  "aria-invalid"?: boolean
  title?: string
  className?: string
}) {
  const panelNow = useNow()
  const clientToday = useSyncExternalStore(noop, localTodayIso, () => "")
  const todayIso = today ?? (panelNow ? panelNow.slice(0, 10) : clientToday)
  const day = value.slice(0, 10)
  const time = value.length >= 16 ? value.slice(11, 16) : ""
  const [draft, setDraft] = useState<string | null>(null)
  const [timeError, setTimeError] = useState(false)
  const errorId = useId()
  const timeDescribedBy =
    [describedBy, timeError ? errorId : null].filter(Boolean).join(" ") ||
    undefined
  return (
    <div className={cn("grid min-w-0 gap-1", className)}>
      <div
        role="group"
        aria-label={label}
        title={title}
        className="flex min-w-0 items-center gap-1"
      >
        <DateField
          id={id}
          value={day}
          clearable={clearable}
          direction={direction}
          min={min}
          max={max}
          today={today}
          size={size}
          aria-label={`${label} day`}
          aria-describedby={describedBy}
          aria-invalid={invalid}
          // Up to its cap, so the time stays put as the date is set.
          className="w-full"
          onChange={(next) => {
            if (!next) {
              setDraft(null)
              setTimeError(false)
              onChange("")
              return
            }
            const pickedTime =
              draft !== null && TIME.test(draft) ? draft : time || defaultTime
            if (draft !== null && TIME.test(draft)) {
              setDraft(null)
              setTimeError(false)
            }
            onChange(`${next}T${pickedTime}`)
          }}
        />
        <Input
          aria-label={`${label} time, HH:MM`}
          inputMode="numeric"
          autoComplete="off"
          spellCheck={false}
          maxLength={5}
          placeholder="HH:MM"
          value={draft ?? time}
          aria-describedby={timeDescribedBy}
          aria-invalid={invalid || timeError || undefined}
          onChange={(event) => {
            const text = event.target.value
            setDraft(text)
            const targetDay = day || todayIso
            if (TIME.test(text) && targetDay) {
              setDraft(null)
              setTimeError(false)
              onChange(`${targetDay}T${text}`)
            } else if (timeError && TIME.test(text)) setTimeError(false)
          }}
          onBlur={() => {
            if (draft === null || draft === "") {
              setDraft(null)
              setTimeError(false)
            } else if (!TIME.test(draft)) setTimeError(true)
            else if (day) setDraft(null)
          }}
          className={cn(
            "w-20 shrink-0 px-2 tabular-nums",
            size === "sm" ? "h-7" : "h-8"
          )}
        />
      </div>
      {timeError ? (
        <p id={errorId} className="text-xs text-danger-fg">
          A time from 00:00 to 23:59; {time || defaultTime} is still set.
        </p>
      ) : null}
    </div>
  )
}
