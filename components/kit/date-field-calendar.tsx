"use client"

// DateField's calendar, loaded on demand by date-field.tsx (react-day-picker
// stays out of the field's bundle). Keep the files together.
import { useEffect, type RefObject } from "react"
import type { Matcher } from "react-day-picker"

import { dayToFocus } from "@/components/kit/date-field-days"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"

export default function DateFieldCalendar({
  popup,
  selected,
  defaultMonth,
  startMonth,
  endMonth,
  disabled,
  today,
  todayDate,
  todayDisabled,
  clearable = true,
  onSelect,
  onClear,
}: {
  popup: RefObject<HTMLDivElement | null>
  selected: Date | undefined
  defaultMonth: Date | undefined
  startMonth?: Date
  endMonth?: Date
  disabled: Matcher[]
  today: Date | undefined
  todayDate: Date
  todayDisabled?: boolean
  clearable?: boolean
  onSelect: (date: Date | undefined) => void
  onClear: () => void
}) {
  // Arrived after the popover opened (no idle moment yet): the popover's
  // initialFocus found no day, so focus the day it would have picked without
  // scrolling the page mid-entrance.
  useEffect(() => {
    const root = popup.current
    if (
      root &&
      (!root.contains(document.activeElement) ||
        document.activeElement === root)
    )
      dayToFocus(root)?.focus({ preventScroll: true })
  }, [popup])

  return (
    <div className="w-[276px]">
      <Calendar
        mode="single"
        captionLayout="dropdown"
        fixedWeeks
        selected={selected}
        defaultMonth={defaultMonth}
        startMonth={startMonth}
        endMonth={endMonth}
        disabled={disabled}
        weekStartsOn={1}
        today={today}
        onSelect={onSelect}
      />
      <div className="flex items-center justify-between border-t border-border/60 px-3 py-2">
        <Button
          type="button"
          variant="ghost"
          size="xs"
          disabled={todayDisabled}
          onClick={() => onSelect(todayDate)}
        >
          Today
        </Button>
        {clearable ? (
          <Button
            type="button"
            variant="ghost"
            size="xs"
            disabled={!selected}
            onClick={onClear}
          >
            Clear
          </Button>
        ) : null}
      </div>
    </div>
  )
}
