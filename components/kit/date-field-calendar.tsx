"use client"

// DateField's calendar, loaded on demand by date-field.tsx (react-day-picker
// stays out of the field's bundle). Keep the files together.
import { useEffect, type RefObject } from "react"
import type { Matcher } from "react-day-picker"

import { dayToFocus } from "@/components/kit/date-field-days"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"

function addDays(date: Date, delta: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + delta)
}

export default function DateFieldCalendar({
  popup,
  selected,
  defaultMonth,
  startMonth,
  endMonth,
  disabled,
  today,
  todayDate,
  minDate,
  maxDate,
  onSelect,
}: {
  popup: RefObject<HTMLDivElement | null>
  selected: Date | undefined
  defaultMonth: Date | undefined
  startMonth?: Date
  endMonth?: Date
  disabled: Matcher[]
  today: Date | undefined
  todayDate: Date
  minDate?: Date
  maxDate?: Date
  onSelect: (date: Date | undefined) => void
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

  const anchor = selected ?? todayDate
  const quickActions: Array<{ label: string; target: Date }> = [
    { label: "-7d", target: addDays(anchor, -7) },
    { label: "-1d", target: addDays(anchor, -1) },
    { label: "Today", target: todayDate },
    { label: "+1d", target: addDays(anchor, 1) },
    { label: "+7d", target: addDays(anchor, 7) },
  ]

  const isOutOfBounds = (date: Date) =>
    Boolean((minDate && date < minDate) || (maxDate && date > maxDate))

  return (
    <div className="w-[294px]">
      <Calendar
        mode="single"
        required
        captionLayout="label"
        navStyle="double"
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
      <div className="flex items-center justify-between gap-1 border-t border-border px-3 py-2">
        {quickActions.map((action) => (
          <Button
            key={action.label}
            type="button"
            variant="ghost"
            size="xs"
            className="px-2 tabular-nums text-muted-foreground hover:text-foreground"
            disabled={isOutOfBounds(action.target)}
            onClick={() => onSelect(action.target)}
          >
            {action.label}
          </Button>
        ))}
      </div>
    </div>
  )
}
