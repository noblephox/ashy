"use client"

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ComponentType,
} from "react"
import dynamic from "next/dynamic"
import { CalendarIcon, XIcon } from "lucide-react"
import type { DateRange } from "react-day-picker"

import {
  dayToFocus,
  formatDay,
  parseDay,
} from "@/components/kit/date-field-days"
import type DateRangeCalendarType from "@/components/kit/date-range-calendar"
import type { ResolvedRangePreset } from "@/components/kit/date-range-calendar"
import { formBarPadding } from "@/components/kit/form-bar"
import { useNow } from "@/components/kit/panel-context"
import { Button } from "@/components/ui/button"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Skeleton } from "@/components/ui/skeleton"
import { useIsMobile } from "@/hooks/use-mobile"
import { kitConfig } from "@/kit.config"
import { cn } from "@/lib/utils"

export type DateRangeValue = {
  /** Start day (`"YYYY-MM-DD"`), or `""` when unset. */
  from: string
  /** End day (`"YYYY-MM-DD"`), or `""` when unset. */
  to: string
}

export type DateRangePreset = {
  label: string
  /** Returns `[from, to]` ISO dates given `today`. */
  range: (today: Date) => [Date, Date]
}

const EMPTY_RANGE: DateRangeValue = { from: "", to: "" }

function addDays(date: Date, delta: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + delta)
}

export const DEFAULT_RANGE_PRESETS: readonly DateRangePreset[] = [
  { label: "Last 24h", range: (t) => [addDays(t, -1), t] },
  { label: "Last 7d", range: (t) => [addDays(t, -6), t] },
  { label: "Last 30d", range: (t) => [addDays(t, -29), t] },
  {
    label: "This month",
    range: (t) => [
      new Date(t.getFullYear(), t.getMonth(), 1),
      new Date(t.getFullYear(), t.getMonth() + 1, 0),
    ],
  },
]

function RangeCalendarSkeleton() {
  const monthPlaceholder = (
    <div className="flex w-[270px] flex-col gap-3">
      <div className="flex h-8 items-center justify-between">
        <Skeleton className="h-7 w-14 rounded-md" />
        <Skeleton className="h-5 w-28 rounded-md" />
        <Skeleton className="h-7 w-14 rounded-md" />
      </div>
      <div className="grid grid-cols-7 gap-x-[3px] gap-y-1">
        {Array.from({ length: 42 }, (_, i) => (
          <Skeleton key={i} className="size-9 rounded-lg" />
        ))}
      </div>
    </div>
  )
  return (
    <div aria-busy="true" className="flex flex-col md:flex-row">
      <div className="flex gap-1 border-b border-border p-2 md:w-32 md:flex-col md:border-r md:border-b-0">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-7 w-20 rounded-md md:w-full" />
        ))}
      </div>
      <div className="flex gap-4 p-3">
        {monthPlaceholder}
        <div className="hidden md:block">{monthPlaceholder}</div>
      </div>
    </div>
  )
}

let loadedRangeCalendar: ComponentType<
  React.ComponentProps<typeof DateRangeCalendarType>
> | null = null

const loadRangeCalendar = () =>
  import("./date-range-calendar").then((mod) => {
    loadedRangeCalendar = mod.default
    return mod
  })

const DynamicRangeCalendar = dynamic(loadRangeCalendar, {
  ssr: false,
  loading: RangeCalendarSkeleton,
})

const noop = () => () => {}
function localTodayIso(): string {
  const now = new Date()
  return formatDay(new Date(now.getFullYear(), now.getMonth(), now.getDate()))
}

/** Smart compact range label ("Nov 10 – 18, 2026", "Oct 28 – Nov 4, 2026"). */
export function formatDateRange(fromIso: string, toIso: string): string {
  const locale = kitConfig.numbers.locale || "en-US"
  const rawFrom = parseDay(fromIso)
  const rawTo = parseDay(toIso)
  if (!rawFrom) return ""
  const full = (d: Date) =>
    d.toLocaleDateString(locale, {
      month: "short",
      day: "numeric",
      year: "numeric",
    })
  if (!rawTo || fromIso === toIso) return full(rawFrom)
  const [from, to] = rawFrom <= rawTo ? [rawFrom, rawTo] : [rawTo, rawFrom]
  if (from.getFullYear() === to.getFullYear()) {
    if (from.getMonth() === to.getMonth()) {
      const month = from.toLocaleDateString(locale, { month: "short" })
      return `${month} ${from.getDate()} – ${to.getDate()}, ${from.getFullYear()}`
    }
    const md = (d: Date) =>
      d.toLocaleDateString(locale, { month: "short", day: "numeric" })
    return `${md(from)} – ${md(to)}, ${from.getFullYear()}`
  }
  return `${full(from)} – ${full(to)}`
}

function clampDate(date: Date, min?: Date, max?: Date): Date {
  if (min && date < min) return min
  if (max && date > max) return max
  return date
}

/**
 * Dedicated date-range picker (audit windows, analytics intervals, schedules).
 * Built on the shared `Calendar` (`mode="range"`) with dual-month desktop view
 * (single month on mobile), a left quick-preset rail, `min`/`max` clamping,
 * fixed trigger width, and optional inline `clearable` support.
 */
export function DateRangeField({
  id,
  value,
  defaultValue,
  onChange,
  placeholder = "Pick date range",
  clearable = false,
  disabled: isDisabled = false,
  months = 2,
  presets = DEFAULT_RANGE_PRESETS,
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
  value?: DateRangeValue
  defaultValue?: DateRangeValue
  onChange?: (value: DateRangeValue) => void
  placeholder?: string
  /** Show an accessible inline clear button (`×`) when a range is set. */
  clearable?: boolean
  disabled?: boolean
  /** Months shown side-by-side on desktop (`md+`); mobile always shows 1. */
  months?: 1 | 2
  /** Left-rail relative presets (pass `[]` to hide the rail). */
  presets?: readonly DateRangePreset[]
  /** Earliest pickable day (`"YYYY-MM-DD"`). */
  min?: string
  /** Latest pickable day (`"YYYY-MM-DD"`). */
  max?: string
  /** Server-supplied today (`"YYYY-MM-DD"`). */
  today?: string
  size?: "default" | "sm"
  "aria-label"?: string
  labelledBy?: string
  "aria-describedby"?: string
  "aria-invalid"?: boolean
  className?: string
}) {
  const [open, setOpen] = useState(false)
  // Tracks an in-progress selection (start day picked, awaiting end day) while
  // the popover is open so controlled callers only receive complete ranges.
  const [draft, setDraft] = useState<DateRange | null>(null)
  const [collisionPadding, setCollisionPadding] = useState({
    top: 8,
    right: 8,
    bottom: 8,
    left: 8,
  })
  const popup = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const isMobile = useIsMobile()
  const panelNow = useNow()
  const clientToday = useSyncExternalStore(noop, localTodayIso, () => "")

  useEffect(() => {
    const idle =
      window.requestIdleCallback ??
      ((run: () => void) => window.setTimeout(run, 1500))
    const handle = idle(() => void loadRangeCalendar())
    return () => (window.cancelIdleCallback ?? window.clearTimeout)(handle)
  }, [])

  const isControlled = value !== undefined
  const [uncontrolled, setUncontrolled] = useState<DateRangeValue>(
    defaultValue ?? EMPTY_RANGE
  )
  const activeValue = isControlled ? value : uncontrolled

  const todayIso =
    today ?? (panelNow ? panelNow.slice(0, 10) : clientToday)
  const fromBound = useMemo(() => parseDay(min), [min])
  const toBound = useMemo(() => parseDay(max), [max])
  const todayDate = useMemo(() => {
    const parsed = parseDay(todayIso)
    if (parsed) return parsed
    const now = new Date()
    return new Date(now.getFullYear(), now.getMonth(), now.getDate())
  }, [todayIso])

  const committedRange = useMemo<DateRange | undefined>(() => {
    const from = parseDay(activeValue.from)
    if (!from) return undefined
    const to = parseDay(activeValue.to)
    return { from, to }
  }, [activeValue.from, activeValue.to])

  const disabled = useMemo(
    () => [
      ...(fromBound ? [{ before: fromBound }] : []),
      ...(toBound ? [{ after: toBound }] : []),
    ],
    [fromBound, toBound]
  )

  const resolvedPresets = useMemo<ResolvedRangePreset[]>(() => {
    return presets.map((preset) => {
      const [rawFrom, rawTo] = preset.range(todayDate)
      const fullyOutside = Boolean(
        (fromBound && rawTo < fromBound) || (toBound && rawFrom > toBound)
      )
      const clampedFrom = clampDate(rawFrom, fromBound, toBound)
      const clampedTo = clampDate(rawTo, fromBound, toBound)
      return {
        label: preset.label,
        from: clampedFrom,
        to: clampedTo < clampedFrom ? clampedFrom : clampedTo,
        disabled: fullyOutside,
      }
    })
  }, [presets, todayDate, fromBound, toBound])

  const commit = (next: DateRangeValue) => {
    if (!isControlled) setUncontrolled(next)
    onChange?.(next)
  }

  const display = formatDateRange(activeValue.from, activeValue.to)
  const hasValue = Boolean(committedRange?.from)
  const showClear = clearable && hasValue && !isDisabled
  const CalendarPanel = loadedRangeCalendar ?? DynamicRangeCalendar
  const displayedRange = draft ?? committedRange
  const defaultMonth =
    committedRange?.from ?? clampDate(todayDate, fromBound, toBound)

  const triggerEl = (
    <PopoverTrigger
      render={
        <Button
          ref={triggerRef}
          id={id}
          variant="outline"
          size={size}
          disabled={isDisabled}
          aria-label={
            ariaLabel ? `${ariaLabel}: ${display || placeholder}` : undefined
          }
          aria-labelledby={labelledBy}
          aria-describedby={describedBy}
          aria-invalid={invalid || undefined}
          onPointerEnter={() => void loadRangeCalendar()}
          onFocus={() => void loadRangeCalendar()}
          className={cn(
            clearable ? "w-full min-w-0" : "w-56 min-w-56",
            showClear && "pr-8",
            "justify-between text-sm font-normal tabular-nums",
            !clearable && className
          )}
        />
      }
    >
      <CalendarIcon data-icon="inline-start" aria-hidden="true" />
      <span
        className={cn(
          "truncate text-right",
          !display && "text-muted-foreground"
        )}
      >
        {display || placeholder}
      </span>
    </PopoverTrigger>
  )

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (next && isDisabled) return
        if (next) {
          const pad = formBarPadding()
          setCollisionPadding((prev) =>
            prev.bottom === pad.bottom ? prev : pad
          )
        } else {
          setDraft(null)
        }
        setOpen(next)
      }}
    >
      {clearable ? (
        <div
          data-slot="date-range-field"
          className={cn(
            "relative inline-flex w-56 min-w-56 items-center",
            className
          )}
        >
          {triggerEl}
          {showClear ? (
            <button
              type="button"
              aria-label={ariaLabel ? `Clear ${ariaLabel}` : "Clear date range"}
              onClick={() => {
                setDraft(null)
                commit(EMPTY_RANGE)
                triggerRef.current?.focus()
              }}
              className="absolute right-1 inline-flex size-6 items-center justify-center rounded-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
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
        collisionPadding={collisionPadding}
        className="w-auto rounded-[10px] p-0 transition-[opacity,translate] will-change-[opacity,translate] data-starting-style:scale-100 data-ending-style:scale-100"
        ref={popup}
        initialFocus={() => dayToFocus(popup.current)}
      >
        <CalendarPanel
          popup={popup}
          selected={displayedRange}
          defaultMonth={defaultMonth}
          startMonth={fromBound}
          endMonth={toBound}
          disabled={disabled}
          today={todayDate}
          numberOfMonths={isMobile ? 1 : months}
          presets={resolvedPresets}
          onPickPreset={(from, to) => {
            setDraft(null)
            commit({ from: formatDay(from), to: formatDay(to) })
            setOpen(false)
          }}
          onSelectRange={(range, triggerDate) => {
            // Starting a fresh range when a complete range is already committed
            // (including single-day from === to where react-day-picker passes
            // range === undefined on clicking the same day): seed draft with
            // the clicked day so the next click completes the new range.
            if (!draft && committedRange?.from && committedRange?.to) {
              const clickedDay =
                triggerDate ??
                (range?.from &&
                formatDay(range.from) === activeValue.from &&
                range.to
                  ? range.to
                  : range?.from)
              if (clickedDay) {
                setDraft({ from: clickedDay, to: undefined })
              }
              return
            }
            if (!range?.from) {
              if (triggerDate) {
                setDraft({ from: triggerDate, to: undefined })
              } else {
                setDraft(null)
              }
              return
            }
            if (
              !range.to ||
              (!draft && formatDay(range.from) === formatDay(range.to))
            ) {
              setDraft({ from: range.from, to: undefined })
              return
            }
            const [start, end] =
              range.from <= range.to
                ? [range.from, range.to]
                : [range.to, range.from]
            setDraft(null)
            commit({ from: formatDay(start), to: formatDay(end) })
            setOpen(false)
          }}
        />
      </PopoverContent>
    </Popover>
  )
}
