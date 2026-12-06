"use client"

// DateRangeField's calendar, loaded on demand by date-range-field.tsx
// (react-day-picker stays out of the field's bundle). Keep the files together.
import { useEffect, type RefObject } from "react"
import type { DateRange, Matcher } from "react-day-picker"

import { dayToFocus, formatDay } from "@/components/kit/date-field-days"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import { cn } from "@/lib/utils"

export type ResolvedRangePreset = {
  label: string
  from: Date
  to: Date
  disabled?: boolean
}

export default function DateRangeCalendar({
  popup,
  selected,
  defaultMonth,
  startMonth,
  endMonth,
  disabled,
  today,
  numberOfMonths,
  presets,
  onSelectRange,
  onPickPreset,
}: {
  popup: RefObject<HTMLDivElement | null>
  selected: DateRange | undefined
  defaultMonth: Date | undefined
  startMonth?: Date
  endMonth?: Date
  disabled: Matcher[]
  today: Date | undefined
  numberOfMonths: number
  presets: ResolvedRangePreset[]
  onSelectRange: (range: DateRange | undefined, triggerDate?: Date) => void
  onPickPreset: (from: Date, to: Date) => void
}) {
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

  const selectedFromIso = selected?.from ? formatDay(selected.from) : ""
  const selectedToIso = selected?.to ? formatDay(selected.to) : ""

  return (
    <div
      data-slot="date-range-calendar"
      className="flex flex-col md:flex-row"
    >
      {presets.length > 0 ? (
        <div
          data-slot="date-range-presets"
          className="flex flex-wrap gap-1 border-b border-border p-2 md:w-32 md:shrink-0 md:flex-col md:border-r md:border-b-0"
        >
          {presets.map((preset) => {
            const active =
              selectedFromIso === formatDay(preset.from) &&
              selectedToIso === formatDay(preset.to)
            return (
              <Button
                key={preset.label}
                type="button"
                variant="ghost"
                size="xs"
                disabled={preset.disabled}
                onClick={() => onPickPreset(preset.from, preset.to)}
                className={cn(
                  "justify-start px-2 text-xs font-normal text-muted-foreground hover:text-foreground md:h-7 md:w-full",
                  active && "bg-muted font-medium text-foreground"
                )}
              >
                {preset.label}
              </Button>
            )
          })}
        </div>
      ) : null}
      <Calendar
        mode="range"
        captionLayout="label"
        navStyle="double"
        fixedWeeks
        numberOfMonths={numberOfMonths}
        selected={selected}
        defaultMonth={defaultMonth}
        startMonth={startMonth}
        endMonth={endMonth}
        disabled={disabled}
        weekStartsOn={1}
        today={today}
        onSelect={(range, triggerDate) => onSelectRange(range, triggerDate)}
      />
    </div>
  )
}
