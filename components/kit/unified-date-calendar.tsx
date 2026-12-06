"use client"

import { useEffect, useMemo, useState, type RefObject } from "react"
import type { DateRange, Matcher } from "react-day-picker"

import {
  dayToFocus,
  diffDaysInclusive,
  formatDay,
} from "@/components/kit/date-field-days"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import { cn } from "@/lib/utils"

export type CalendarQuickAction = {
  label: string
  active?: boolean
  disabled?: boolean
  /** Month to jump to when clicked. */
  focusMonth?: Date
  onSelect: () => void
}

type SharedProps = {
  popup: RefObject<HTMLDivElement | null>
  defaultMonth: Date
  startMonth?: Date
  endMonth?: Date
  disabled: Matcher[]
  today: Date
  presets: readonly CalendarQuickAction[]
  canApply: boolean
  canClear?: boolean
  onApply: () => void
  onClear: () => void
  onCancel: () => void
}

type SingleCalendarProps = SharedProps & {
  mode: "single"
  selected: Date | undefined
  onSelectDay: (date: Date | undefined) => void
}

type RangeCalendarProps = SharedProps & {
  mode: "range"
  selected: DateRange | undefined
  pickingEnd: boolean
  minDays?: number
  maxDays?: number
  onSelectRange: (range: DateRange | undefined, triggerDate?: Date) => void
}

export type UnifiedDateCalendarProps = SingleCalendarProps | RangeCalendarProps

/**
 * Shared single-month calendar widget used by both `DateField` (`mode="single"`)
 * and `DateRangeField` (`mode="range"`):
 * - Left `116px` sidemenu rail: quick actions pinned top, hairline divider +
 *   stacked `Apply` / `Clear` / `Cancel` pinned bottom.
 * - Right `294px` single-month calendar grid (`solid-muted` range tiles,
 *   double-arrow year/month header, Monday start, fixed 6 weeks, live hover
 *   range preview, and live `minDays` / `maxDays` end-date enforcement).
 */
export default function UnifiedDateCalendar(props: UnifiedDateCalendarProps) {
  const {
    popup,
    defaultMonth,
    startMonth,
    endMonth,
    disabled,
    today,
    presets,
    canApply,
    canClear = true,
    onApply,
    onClear,
    onCancel,
  } = props

  const [month, setMonth] = useState<Date>(defaultMonth)
  const [hoverDate, setHoverDate] = useState<Date | undefined>(undefined)

  useEffect(() => {
    const root = popup.current
    if (
      root &&
      (!root.contains(document.activeElement) ||
        document.activeElement === root)
    ) {
      dayToFocus(root)?.focus({ preventScroll: true })
    }
  }, [popup])

  const rangeFrom = props.mode === "range" ? props.selected?.from : undefined
  const pickingEnd = props.mode === "range" && props.pickingEnd
  const minDays = props.mode === "range" ? props.minDays : undefined
  const maxDays = props.mode === "range" ? props.maxDays : undefined

  const effectiveDisabled = useMemo<Matcher[]>(() => {
    if (!pickingEnd || !rangeFrom || (!minDays && !maxDays)) return disabled
    const spanMatcher: Matcher = (date: Date) => {
      const span = diffDaysInclusive(rangeFrom, date)
      if (minDays !== undefined && span < minDays) return true
      if (maxDays !== undefined && span > maxDays) return true
      return false
    }
    return [...disabled, spanMatcher]
  }, [disabled, pickingEnd, rangeFrom, minDays, maxDays])

  const rangePreviewMatcher = useMemo<Matcher | undefined>(() => {
    if (!pickingEnd || !rangeFrom || !hoverDate) return undefined
    const span = diffDaysInclusive(rangeFrom, hoverDate)
    if (minDays !== undefined && span < minDays) return undefined
    if (maxDays !== undefined && span > maxDays) return undefined
    const [lo, hi] =
      rangeFrom <= hoverDate ? [rangeFrom, hoverDate] : [hoverDate, rangeFrom]
    const fromIso = formatDay(rangeFrom)
    return (date: Date) =>
      date >= lo && date <= hi && formatDay(date) !== fromIso
  }, [pickingEnd, rangeFrom, hoverDate, minDays, maxDays])

  return (
    <div
      data-slot="unified-calendar"
      data-mode={props.mode}
      className="flex flex-row items-stretch overflow-hidden rounded-[10px]"
    >
      {/* Left sidemenu rail: quick actions top, Apply / Clear / Cancel pinned bottom */}
      <div
        data-slot="calendar-rail"
        className="flex w-[116px] shrink-0 flex-col justify-between gap-2 border-r border-border bg-muted/25 px-2 py-2.5"
      >
        <div
          data-slot="calendar-presets"
          className="flex flex-col gap-0.5"
        >
          {presets.map((preset) => (
            <Button
              key={preset.label}
              type="button"
              variant="ghost"
              size="xs"
              disabled={preset.disabled}
              onClick={() => {
                preset.onSelect()
                if (preset.focusMonth) {
                  setMonth(
                    new Date(
                      preset.focusMonth.getFullYear(),
                      preset.focusMonth.getMonth(),
                      1
                    )
                  )
                }
              }}
              className={cn(
                "h-7 w-full justify-start px-2 text-xs font-normal text-muted-foreground hover:text-foreground",
                preset.active && "bg-muted font-medium text-foreground"
              )}
            >
              <span className="truncate">{preset.label}</span>
            </Button>
          ))}
        </div>

        <div
          data-slot="calendar-actions"
          className="mt-auto flex flex-col gap-1 border-t border-border pt-2"
        >
          <Button
            type="button"
            variant="default"
            size="xs"
            disabled={!canApply}
            onClick={onApply}
            className="h-7 w-full"
          >
            Apply
          </Button>
          {canClear ? (
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={() => {
                setHoverDate(undefined)
                onClear()
              }}
              className="h-7 w-full text-muted-foreground hover:text-foreground"
            >
              Clear
            </Button>
          ) : null}
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={() => {
              setHoverDate(undefined)
              onCancel()
            }}
            className="h-7 w-full text-muted-foreground hover:text-foreground"
          >
            Cancel
          </Button>
        </div>
      </div>

      {/* Right single-month calendar grid */}
      <div
        className="w-[294px] shrink-0"
        onMouseLeave={() => {
          if (hoverDate) setHoverDate(undefined)
        }}
      >
        {props.mode === "single" ? (
          <Calendar
            mode="single"
            required
            numberOfMonths={1}
            captionLayout="label"
            navStyle="double"
            fixedWeeks
            weekStartsOn={1}
            month={month}
            onMonthChange={setMonth}
            selected={props.selected}
            startMonth={startMonth}
            endMonth={endMonth}
            disabled={effectiveDisabled}
            today={today}
            onSelect={(date) => props.onSelectDay(date)}
          />
        ) : (
          <Calendar
            mode="range"
            numberOfMonths={1}
            captionLayout="label"
            navStyle="double"
            fixedWeeks
            weekStartsOn={1}
            month={month}
            onMonthChange={setMonth}
            selected={props.selected}
            startMonth={startMonth}
            endMonth={endMonth}
            disabled={effectiveDisabled}
            today={today}
            modifiers={
              rangePreviewMatcher
                ? { range_preview: rangePreviewMatcher }
                : undefined
            }
            onDayMouseEnter={(day) => {
              if (pickingEnd) setHoverDate(day)
            }}
            onSelect={(range, triggerDate) => {
              setHoverDate(undefined)
              props.onSelectRange(range, triggerDate)
            }}
          />
        )}
      </div>
    </div>
  )
}
