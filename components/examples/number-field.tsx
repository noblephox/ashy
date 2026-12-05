"use client"

import { useState } from "react"

import { NumberField } from "@/components/kit/number-field"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"

export function NumberFieldExample() {
  const [interval, setInterval] = useState<number | null>(30)
  const [retention, setRetention] = useState<number | null>(90)

  return (
    <FieldGroup className="max-w-xs">
      <Field>
        <FieldLabel htmlFor="ex-interval">Refresh interval</FieldLabel>
        <NumberField
          id="ex-interval"
          value={interval}
          onValueChange={setInterval}
          min={5}
          max={3600}
          step={5}
          unit="sec"
        />
      </Field>
      <Field>
        <FieldLabel htmlFor="ex-retention">Audit retention</FieldLabel>
        <NumberField
          id="ex-retention"
          value={retention}
          onValueChange={setRetention}
          min={7}
          max={365}
          step={1}
          unit="days"
        />
      </Field>
    </FieldGroup>
  )
}
