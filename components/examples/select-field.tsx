"use client"

import { useState } from "react"

import { SelectField } from "@/components/kit/select-field"
import { Field, FieldLabel } from "@/components/ui/field"

export function SelectFieldExample() {
  const [plan, setPlan] = useState<"free" | "team" | "enterprise" | null>(null)
  return (
    <Field className="max-w-xs">
      {/* labelledBy (aria-labelledby), not htmlFor: a label click would open the popup. */}
      <FieldLabel id="plan-label">Plan</FieldLabel>
      <SelectField
        id="plan"
        labelledBy="plan-label"
        value={plan}
        onValueChange={setPlan}
        placeholder="Pick a plan"
        className="w-full"
        options={[
          { value: "free", label: "Free", hint: "3 seats" },
          { value: "team", label: "Team", hint: "25 seats" },
          {
            value: "enterprise",
            label: "Enterprise",
            hint: "unlimited",
            separator: true,
          },
        ]}
      />
    </Field>
  )
}
