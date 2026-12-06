"use client"

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react"
import { CalendarIcon, XIcon } from "lucide-react"
import type { DateRange } from "react-day-picker"

import {
  DateField,
  LazyUnifiedCalendar,
  loadUnifiedCalendar,
} from "@/components/kit/date-field"
import {
  clampDate,
  dayToFocus,
  defaultRangePresets,
  diffDaysInclusive,
  formatDay,
  parseDay,
  resolveDateBounds,
  type DateDirection,
  type DateRangePreset,
} from "@/components/kit/date-field-days"
import { formBarPadding } from "@/components/kit/form-bar"
import { useNow } from "@/components/kit/panel-context"
import type { CalendarQuickAction } from "@/components/kit/unified-date-calendar"
import { Button } from "@/components/ui/button"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { kitConfig } from "@/kit.config"
import { cn } from "@/lib/utils"

export type { DateDirection, DateRangePreset }

export type DateRangeValue = {
  /** Start day (`"YYYY-MM-DD"`), or `""` when unset. */
  from: string
  /** End day (`"YYYY-MM-DD"`), or `""` when unset. */
  to: string
}

const EMPTY_RANGE: DateRangeValue = { from: "", to: "" }

export const DEFAULT_RANGE_PRESETS: readonly DateRangePreset[] =
  defaultRangePresets("any")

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

/**
 * Date-range picker sharing the single-month `UnifiedDateCalendar` widget:
 * - Single month grid (`solid-muted` range tiles + live hover preview)
 * - Left `116px` sidemenu rail: quick actions pinned top, `Apply` / `Clear` /
 *   `Cancel` pinned bottom (stages draft until `Apply`, discards on `Cancel`)
 * - Supports `direction` (`"past"` / `"future"` / `"any"`), `min` / `max`,
 *   and `minDays` / `maxDays` range length limits
 * - Auto-sizing trigger (`min-w-40 w-auto`) with icon left, text right.
 */
export function DateRangeField({
  id,
  value,
  defaultValue,
  onChange,
  placeholder = "Pick date range",
  clearable = false,
  allowClear = true,
  disabled: isDisabled = false,
  direction = "any",
  presets,
  min,
  max,
  minDays,
  maxDays,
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
  /** Optional inline clear (`×`) on the trigger itself (Clear is also in the left rail). */
  clearable?: boolean
  /** Show the `Clear` button inside the left sidemenu rail (default `true`). */
  allowClear?: boolean
  disabled?: boolean
  /** Restrict selectable days to past (`<= today`), future (`>= today`), or any. */
  direction?: DateDirection
  /** Override the left-rail quick actions. */
  presets?: readonly DateRangePreset[]
  /** Earliest pickable day (`"YYYY-MM-DD"`). */
  min?: string
  /** Latest pickable day (`"YYYY-MM-DD"`). */
  max?: string
  /** Minimum inclusive days in a valid range (e.g. `minDays={3}`). */
  minDays?: number
  /** Maximum inclusive days in a valid range (e.g. `maxDays={30}`). */
  maxDays?: number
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
  const [draft, setDraft] = useState<DateRange | undefined>(undefined)
  const [pickingEnd, setPickingEnd] = useState(false)
  const [collisionPadding, setCollisionPadding] = useState({
    top: 8,
    right: 8,
    bottom: 8,
    left: 8,
  })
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

  const isControlled = value !== undefined
  const [uncontrolled, setUncontrolled] = useState<DateRangeValue>(
    defaultValue ?? EMPTY_RANGE
  )
  const activeValue = isControlled ? value : uncontrolled

  const todayIso =
    today ?? (panelNow ? panelNow.slice(0, 10) : clientToday)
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

  const committedRange = useMemo<DateRange | undefined>(() => {
    const from = parseDay(activeValue.from)
    if (!from) return undefined
    const to = parseDay(activeValue.to) ?? from
    return { from, to }
  }, [activeValue.from, activeValue.to])

  const disabled = useMemo(
    () => [
      ...(minDate ? [{ before: minDate }] : []),
      ...(maxDate ? [{ after: maxDate }] : []),
    ],
    [minDate, maxDate]
  )

  const commit = (next: DateRangeValue) => {
    if (!isControlled) setUncontrolled(next)
    onChange?.(next)
  }

  const isValidSpan = (from: Date, to: Date) => {
    const span = diffDaysInclusive(from, to)
    if (minDays !== undefined && span < minDays) return false
    if (maxDays !== undefined && span > maxDays) return false
    return true
  }

  const resolvedPresets = useMemo<CalendarQuickAction[]>(() => {
    const source = presets ?? defaultRangePresets(direction)
    const draftFromIso = draft?.from ? formatDay(draft.from) : ""
    const draftToIso = draft?.to ? formatDay(draft.to) : ""
    return source.map((preset) => {
      const [rawFrom, rawTo] = preset.range(todayDate)
      const [normFrom, normTo] =
        rawFrom <= rawTo ? [rawFrom, rawTo] : [rawTo, rawFrom]
      const fullyOutside = Boolean(
        (minDate && normTo < minDate) || (maxDate && normFrom > maxDate)
      )
      const clampedFrom = clampDate(normFrom, minDate, maxDate)
      const clampedTo = clampDate(normTo, minDate, maxDate)
      const safeTo = clampedTo < clampedFrom ? clampedFrom : clampedTo
      const valid = !fullyOutside && isValidSpan(clampedFrom, safeTo)
      return {
        label: preset.label,
        active:
          valid &&
          !pickingEnd &&
          draftFromIso === formatDay(clampedFrom) &&
          draftToIso === formatDay(safeTo),
        disabled: !valid,
        focusMonth: safeTo,
        onSelect: () => {
          setDraft({ from: clampedFrom, to: safeTo })
          setPickingEnd(false)
        },
      }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- isValidSpan closes over minDays/maxDays listed below
  }, [presets, direction, todayDate, minDate, maxDate, minDays, maxDays, draft, pickingEnd])

  const canApply = (() => {
    if (pickingEnd) return false
    if (!draft?.from) return allowClear
    const end = draft.to ?? draft.from
    return isValidSpan(draft.from, end)
  })()

  const display = formatDateRange(activeValue.from, activeValue.to)
  const hasValue = Boolean(committedRange?.from)
  const showTriggerClear = clearable && hasValue && !isDisabled
  const defaultMonth =
    committedRange?.from ?? clampDate(todayDate, minDate, maxDate)

  const triggerEl = (
    <PopoverTrigger
      render={
        <Button
          ref={triggerRef}
          id={id}
          variant="outline"
          size={size}
          disabled={isDisabled}
          data-active={hasValue ? "true" : undefined}
          aria-label={
            ariaLabel ? `${ariaLabel}: ${display || placeholder}` : undefined
          }
          aria-labelledby={labelledBy}
          aria-describedby={describedBy}
          aria-invalid={invalid || undefined}
          onPointerEnter={() => void loadUnifiedCalendar()}
          onFocus={() => void loadUnifiedCalendar()}
          className={cn(
            "justify-between gap-2 text-sm font-normal tabular-nums",
            clearable ? "w-full min-w-0" : "w-auto",
            showTriggerClear && "pr-8",
            hasValue &&
              "border-foreground/30 bg-muted/60 font-medium text-foreground dark:border-foreground/30 dark:bg-input/55",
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
          setDraft(committedRange)
          setPickingEnd(false)
          const pad = formBarPadding()
          setCollisionPadding((prev) =>
            prev.bottom === pad.bottom ? prev : pad
          )
        } else {
          setDraft(committedRange)
          setPickingEnd(false)
        }
        setOpen(next)
      }}
    >
      {clearable ? (
        <div
          data-slot="date-range-field"
          className={cn("relative inline-flex w-auto items-center", className)}
        >
          {triggerEl}
          {showTriggerClear ? (
            <button
              type="button"
              aria-label={ariaLabel ? `Clear ${ariaLabel}` : "Clear date range"}
              onClick={() => {
                setDraft(undefined)
                setPickingEnd(false)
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
        <LazyUnifiedCalendar
          mode="range"
          popup={popup}
          selected={draft}
          pickingEnd={pickingEnd}
          minDays={minDays}
          maxDays={maxDays}
          defaultMonth={defaultMonth}
          startMonth={minDate}
          endMonth={maxDate}
          disabled={disabled}
          today={todayDate}
          presets={resolvedPresets}
          canApply={canApply}
          canClear={allowClear}
          onSelectRange={(range, triggerDate) => {
            // First click (starting a fresh range): stage `from` and enter pickingEnd.
            if (!pickingEnd) {
              const clicked =
                triggerDate ??
                (range?.from &&
                draft?.from &&
                formatDay(range.from) === formatDay(draft.from) &&
                range.to
                  ? range.to
                  : range?.from)
              if (clicked) {
                setDraft({ from: clicked, to: undefined })
                setPickingEnd(true)
              }
              return
            }
            // Second click (completing range): normalize [start, end] and stage draft for Apply.
            const anchor = draft?.from
            const end = triggerDate ?? range?.to ?? range?.from
            if (!anchor || !end) return
            const [start, finish] =
              anchor <= end ? [anchor, end] : [end, anchor]
            if (!isValidSpan(start, finish)) return
            setDraft({ from: start, to: finish })
            setPickingEnd(false)
          }}
          onApply={() => {
            if (!canApply) return
            if (!draft?.from) {
              commit(EMPTY_RANGE)
            } else {
              const end = draft.to ?? draft.from
              const [start, finish] =
                draft.from <= end ? [draft.from, end] : [end, draft.from]
              commit({ from: formatDay(start), to: formatDay(finish) })
            }
            setPickingEnd(false)
            setOpen(false)
          }}
          onClear={() => {
            setDraft(undefined)
            setPickingEnd(false)
          }}
          onCancel={() => {
            setDraft(committedRange)
            setPickingEnd(false)
            setOpen(false)
          }}
        />
      </PopoverContent>
    </Popover>
  )
}

/**
 * Unified single-component entry point for both `"single"` and `"range"` modes
 * backed by the exact same single-month `UnifiedDateCalendar` widget.
 */
export function DatePicker(
  props:
    | ({ mode?: "single" } & React.ComponentProps<typeof DateField>)
    | ({ mode: "range" } & React.ComponentProps<typeof DateRangeField>)
) {
  if (props.mode === "range") {
    const { mode: _mode, ...rest } = props
    void _mode
    return <DateRangeField {...rest} />
  }
  const { mode: _mode, ...rest } = props
  void _mode
  return <DateField {...rest} />
}
