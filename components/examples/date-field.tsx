"use client"

import { useState } from "react"

import { DateField, DateTimeField } from "@/components/kit/date-field"
import {
  DateRangeField,
  type DateRangeValue,
} from "@/components/kit/date-range-field"
import { Field, FieldLabel } from "@/components/ui/field"

export function DateFieldExample() {
  const [day, setDay] = useState("2026-11-18")
  const [from, setFrom] = useState("2026-11-18T09:00")
  const [window, setWindow] = useState<DateRangeValue>({
    from: "2026-11-10",
    to: "2026-11-18",
  })
  return (
    <div className="flex flex-wrap items-start gap-4">
      {/* Named by id, not htmlFor: a label click would open the calendar. */}
      <Field className="w-fit">
        <FieldLabel id="due-label">Due</FieldLabel>
        <DateField
          labelledBy="due-label"
          value={day}
          onChange={setDay}
          today="2026-11-18"
        />
      </Field>
      <Field className="w-fit">
        <FieldLabel id="from-label">From (UTC)</FieldLabel>
        <DateTimeField
          id="from"
          label="From (UTC)"
          value={from}
          onChange={setFrom}
          today="2026-11-18"
        />
      </Field>
      <Field className="w-fit">
        <FieldLabel id="window-label">Window</FieldLabel>
        <DateRangeField
          labelledBy="window-label"
          value={window}
          onChange={setWindow}
          today="2026-11-18"
          clearable
        />
      </Field>
    </div>
  )
}
