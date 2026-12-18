"use client"

import { FieldRow, FormField } from "@/components/kit/form-layout"
import { useFormState, type FormSpec } from "@/components/kit/form-state"
import { NumberField } from "@/components/kit/number-field"
import { SelectField } from "@/components/kit/select-field"
import { Checkbox } from "@/components/ui/checkbox"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Slider, SliderValue } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"

const CATEGORIES = [
  { value: "billing", label: "Billing" },
  { value: "catalog", label: "Catalog" },
  { value: "sync", label: "Sync" },
  { value: "webhook", label: "Webhook" },
]

type ControlsDraft = {
  timeout: number | null
  name: string
  category: string
  headers: string
  concurrency: number
  enabled: boolean
  notify: boolean
}

const FIELDS: FormSpec<ControlsDraft> = {
  timeout: { label: "Request timeout" },
  name: { label: "Item name" },
  category: { label: "Category" },
  headers: { label: "Extra headers" },
  concurrency: { label: "Concurrency", show: (v) => `${v} / 64` },
  enabled: { label: "Run on schedule" },
  notify: { label: "Alert on failure" },
}

export function FormControlsExample() {
  const { form } = useFormState<ControlsDraft>(
    {
      timeout: 5000,
      name: "catalog-sync",
      category: "catalog",
      headers: '{\n  "Accept-Language": "en-GB"\n}',
      concurrency: 24,
      enabled: true,
      notify: false,
    },
    FIELDS
  )

  return (
    <FieldGroup className="w-full max-w-xl gap-4">
      <FormField
        form={form}
        name="name"
        id="ex-name"
        hint="Lowercase, digits and dashes"
      >
        {({ id, value, onChange, invalid }) => (
          <Input
            id={id}
            translate="no"
            className="font-mono"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            aria-invalid={invalid}
            spellCheck={false}
          />
        )}
      </FormField>

      <FieldRow>
        <FormField form={form} name="category" id="ex-category">
          {({ id, labelId, value, onChange }) => (
            <SelectField
              id={id}
              labelledBy={labelId}
              value={value}
              onValueChange={(next) => {
                if (next) onChange(next)
              }}
              options={CATEGORIES}
            />
          )}
        </FormField>

        <FormField form={form} name="timeout" id="ex-timeout">
          {({ id, value, onChange, invalid }) => (
            <NumberField
              id={id}
              value={value}
              onValueChange={onChange}
              min={500}
              max={60_000}
              step={100}
              unit="ms"
              invalid={invalid}
            />
          )}
        </FormField>
      </FieldRow>

      <FormField form={form} name="headers" id="ex-headers" optional>
        {({ id, value, onChange, invalid }) => (
          <Textarea
            id={id}
            translate="no"
            className="font-mono"
            rows={3}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            aria-invalid={invalid}
            spellCheck={false}
          />
        )}
      </FormField>

      <FormField form={form} name="concurrency" id="ex-concurrency">
        {({ id, labelId, value, onChange }) => (
          <div className="flex min-h-8 items-center gap-3 in-data-[slot=field]:max-sm:min-h-10 in-data-[slot=field]:pointer-coarse:min-h-10">
            <Slider
              id={id}
              value={[value]}
              onValueChange={(next) =>
                onChange(Array.isArray(next) ? next[0] : next)
              }
              max={64}
              step={1}
              aria-labelledby={labelId}
            />
            <SliderValue className="w-14 text-right">{value} / 64</SliderValue>
          </div>
        )}
      </FormField>

      <FormField
        form={form}
        name="enabled"
        id="ex-enabled"
        layout="switch"
        hint="Trigger automatically on the configured cron cadence"
      >
        {({ id, value, onChange }) => (
          <Switch id={id} checked={value} onCheckedChange={onChange} />
        )}
      </FormField>

      <Field orientation="horizontal">
        <Checkbox
          id="ex-notify"
          aria-labelledby="ex-notify-label"
          checked={form.draft.notify}
          onCheckedChange={(checked) => form.set("notify", Boolean(checked))}
        />
        <FieldLabel id="ex-notify-label" htmlFor="ex-notify">
          Alert on failure
        </FieldLabel>
      </Field>
    </FieldGroup>
  )
}
