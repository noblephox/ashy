"use client"

import { FormBar } from "@/components/kit/form-bar"
import {
  FieldRow,
  FormCard,
  FormField,
  FormGrid,
} from "@/components/kit/form-layout"
import { useFormState, type FormSpec } from "@/components/kit/form-state"
import { NumberField } from "@/components/kit/number-field"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { plural, withUnit } from "@/lib/format"

type Job = {
  name: string
  notes: string
  workers: number | null
  timeout: number | null
  autoRetry: boolean
}

// Each value: its label, how to say it, when it is wrong. In page order.
const FIELDS: FormSpec<Job> = {
  name: {
    label: "Name",
    check: (value) => (value.trim() ? null : "Enter a name"),
  },
  notes: { label: "Notes" },
  workers: {
    label: "Workers",
    show: (value) => (value === null ? "empty" : plural(value, "worker")),
    check: (value) => (value === null ? "Enter 1 to 64 workers" : null),
  },
  timeout: {
    label: "Timeout",
    show: (value) => (value === null ? "empty" : withUnit(value, "ms")),
    check: (value) => (value === null ? "Enter 100 to 60,000 ms" : null),
  },
  autoRetry: { label: "Auto-retry" },
}

/** An Edit page: what changed and what is wrong stand next to the field. */
export function FormGridExample() {
  const { form, formRef } = useFormState<Job>(
    {
      name: "nightly-sync",
      notes: "",
      workers: 4,
      timeout: 3000,
      autoRetry: true,
    },
    FIELDS
  )
  return (
    <form
      ref={formRef}
      // The page's gap between the last card and the bar.
      className="grid grid-cols-[minmax(0,1fr)] gap-(--page-px)"
      // "dialog" sends nothing: before hydration, Enter would reload the page and lose the text.
      method="dialog"
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        if (form.check()) form.saveAs(form.draft)
      }}
    >
      <FormGrid
        left={
          <FormCard title="General">
            <FormField form={form} name="name" id="fg-name">
              {({ id, value, onChange, invalid }) => (
                <Input
                  id={id}
                  value={value}
                  onChange={(event) => onChange(event.target.value)}
                  aria-invalid={invalid}
                />
              )}
            </FormField>
            <FormField form={form} name="notes" id="fg-notes" optional>
              {({ id, value, onChange }) => (
                <Textarea
                  id={id}
                  rows={3}
                  value={value}
                  onChange={(event) => onChange(event.target.value)}
                />
              )}
            </FormField>
          </FormCard>
        }
        right={
          <FormCard title="Runtime">
            <FieldRow>
              <FormField form={form} name="workers" id="fg-workers">
                {({ id, value, onChange, invalid }) => (
                  <NumberField
                    id={id}
                    value={value}
                    onValueChange={onChange}
                    min={1}
                    max={64}
                    step={1}
                    invalid={invalid}
                  />
                )}
              </FormField>
              <FormField form={form} name="timeout" id="fg-timeout">
                {({ id, value, onChange, invalid }) => (
                  <NumberField
                    id={id}
                    value={value}
                    onValueChange={onChange}
                    min={100}
                    max={60_000}
                    step={100}
                    unit="ms"
                    invalid={invalid}
                  />
                )}
              </FormField>
            </FieldRow>
            <FormField
              form={form}
              name="autoRetry"
              id="fg-auto-retry"
              layout="switch"
              hint="Re-run failed batches using exponential backoff"
            >
              {({ id, value, onChange }) => (
                <Switch id={id} checked={value} onCheckedChange={onChange} />
              )}
            </FormField>
          </FormCard>
        }
      />
      <FormBar form={form}>
        <Button type="submit" disabled={!form.dirty}>
          Save job
        </Button>
      </FormBar>
    </form>
  )
}
