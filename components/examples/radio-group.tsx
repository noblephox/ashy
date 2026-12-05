"use client"

import { useState } from "react"

import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"

const MODES = [
  {
    value: "realtime",
    label: "Real-time",
    hint: "Deliver alerts immediately on every failure.",
  },
  {
    value: "digest",
    label: "Hourly digest",
    hint: "Batch non-critical warnings into one summary.",
  },
  {
    value: "muted",
    label: "Muted",
    hint: "Record incidents without outbound notifications.",
  },
] as const

export function RadioGroupExample() {
  const [mode, setMode] = useState<string>("digest")

  return (
    <FieldSet className="max-w-md">
      <FieldLegend variant="label">Alert delivery</FieldLegend>
      <RadioGroup value={mode} onValueChange={setMode}>
        {MODES.map((opt) => (
          <FieldLabel
            key={opt.value}
            htmlFor={`delivery-${opt.value}`}
            className="cursor-pointer rounded-lg border border-input px-3 py-2.5 font-normal transition-colors hover:bg-muted/50 has-data-checked:border-primary/40 has-data-checked:bg-primary/5"
          >
            <Field orientation="horizontal">
              <RadioGroupItem id={`delivery-${opt.value}`} value={opt.value} />
              <FieldContent>
                <span className="text-sm font-medium">{opt.label}</span>
                <FieldDescription>{opt.hint}</FieldDescription>
              </FieldContent>
            </Field>
          </FieldLabel>
        ))}
      </RadioGroup>
    </FieldSet>
  )
}
