"use client"

import { useState } from "react"

import { ActionButton } from "@/components/kit/action-button"
import { FieldRow, FormField } from "@/components/kit/form-layout"
import { useFormState, type FormSpec } from "@/components/kit/form-state"
import { NumberField } from "@/components/kit/number-field"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { FieldGroup } from "@/components/ui/field"
import { Switch } from "@/components/ui/switch"
import { toast } from "@/components/ui/toast"
import { plural } from "@/lib/format"

type RetentionDraft = {
  keepDays: number | null
  workers: number | null
  alerts: boolean
}

const SAVED: RetentionDraft = { keepDays: 30, workers: 16, alerts: true }

const FIELDS: FormSpec<RetentionDraft> = {
  keepDays: {
    label: "Keep history for",
    show: (value) => (value === null ? "empty" : plural(value, "day")),
    check: (value) =>
      value === null || !Number.isInteger(value) || value < 1 || value > 365
        ? "Enter 1 to 365 days"
        : null,
  },
  workers: {
    label: "Worker concurrency",
    show: (value) => (value === null ? "empty" : plural(value, "slot")),
    check: (value) =>
      value === null || !Number.isInteger(value) || value < 1 || value > 64
        ? "Enter 1 to 64 slots"
        : null,
  },
  alerts: {
    label: "Failure alerts",
  },
}

/** One settings card on standard Card + CardFooter + FormField + submit-time validation. */
export function SettingsCardExample() {
  const { form, formRef } = useFormState<RetentionDraft>(SAVED, FIELDS)
  const [busy, setBusy] = useState(false)

  async function save(event: React.FormEvent) {
    event.preventDefault()
    if (!form.check()) return
    setBusy(true)
    await new Promise((resolve) => setTimeout(resolve, 700))
    form.saveAs(form.draft)
    setBusy(false)
    toast.add({ title: "Saved retention", type: "success" })
  }

  return (
    <form
      ref={formRef}
      // "dialog" sends nothing: before hydration, Enter would reload the page and lose the text.
      method="dialog"
      onSubmit={save}
      noValidate
      className="mx-auto w-full max-w-2xl"
    >
      <Card>
        <CardHeader>
          <CardTitle as="h2">Retention</CardTitle>
        </CardHeader>
        <CardContent>
          <FieldGroup>
            <FieldRow>
              <FormField
                form={form}
                name="keepDays"
                id="ex-keep-days"
                hint="Older records are pruned nightly (1–365 days)"
              >
                {({ id, value, onChange, invalid }) => (
                  <NumberField
                    id={id}
                    value={value}
                    onValueChange={onChange}
                    min={1}
                    max={365}
                    step={1}
                    unit="days"
                    invalid={invalid}
                  />
                )}
              </FormField>
              <FormField
                form={form}
                name="workers"
                id="ex-workers"
                hint="Maximum sync jobs running at once (1–64)"
              >
                {({ id, value, onChange, invalid }) => (
                  <NumberField
                    id={id}
                    value={value}
                    onValueChange={onChange}
                    min={1}
                    max={64}
                    step={1}
                    unit="slots"
                    invalid={invalid}
                  />
                )}
              </FormField>
            </FieldRow>

            <FormField
              form={form}
              name="alerts"
              id="ex-alerts"
              layout="switch"
              hint="Send a webhook notification when a sync fails"
            >
              {({ id, value, onChange }) => (
                <Switch id={id} checked={value} onCheckedChange={onChange} />
              )}
            </FormField>
          </FieldGroup>
        </CardContent>
        <CardFooter className="justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={!form.dirty || busy}
            onClick={form.discard}
          >
            Discard
          </Button>
          <ActionButton type="submit" busy={busy} disabled={!form.dirty}>
            Save retention
          </ActionButton>
        </CardFooter>
      </Card>
    </form>
  )
}
