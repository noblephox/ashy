"use client"

import { FormBar } from "@/components/kit/form-bar"
import { FormField } from "@/components/kit/form-layout"
import { useFormState } from "@/components/kit/form-state"
import { LeaveGuardDialog, useLeaveGuard } from "@/components/kit/leave-guard"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

/**
 * An editor: a `<form>` that the save bar ends (Enter and ⌘S submit), the
 * guard asks before leaving. The bar counts the form's changes and names the
 * fields to fix.
 */
export function FormBarExample() {
  const { form, formRef } = useFormState(
    { title: "Quarterly report" },
    {
      title: {
        label: "Title",
        check: (value) => (value.trim() ? null : "Enter a title"),
      },
    }
  )
  const guard = useLeaveGuard(form.dirty)
  return (
    <form
      ref={formRef}
      // "dialog" sends nothing: before hydration, Enter would reload the page and lose the text.
      method="dialog"
      noValidate
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        if (form.check()) form.saveAs(form.draft)
      }}
    >
      <FormField form={form} name="title" id="report-title">
        {({ id, value, onChange, invalid }) => (
          <Input
            id={id}
            value={value}
            onChange={(event) => onChange(event.target.value)}
            aria-invalid={invalid}
          />
        )}
      </FormField>
      <FormBar form={form}>
        <Button
          type="button"
          variant="outline"
          onClick={() => guard.leave("/")}
        >
          Cancel
        </Button>
        <Button type="submit" disabled={!form.dirty}>
          Save report
        </Button>
      </FormBar>
      <LeaveGuardDialog
        guard={guard}
        changes={form.changes.map((change) => change.label)}
      />
    </form>
  )
}
