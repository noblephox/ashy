import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { useState } from "react"
import { beforeAll, describe, expect, it, vi } from "vitest"

import { FormBar } from "@/components/kit/form-bar"
import { useFormErrors } from "@/components/kit/form-errors"
import { FormField } from "@/components/kit/form-layout"
import { useFormState } from "@/components/kit/form-state"
import { MultiSelect } from "@/components/kit/multi-select"
import { Field, FieldError } from "@/components/ui/field"
import { ApiError, describeError } from "@/lib/api"

const scrolled = vi.fn()
beforeAll(() => {
  Element.prototype.scrollIntoView = scrolled
})

function Editor({ error }: { error?: unknown }) {
  const { formRef, errors, otherErrors, refuse, fail, clears } = useFormErrors([
    "name",
    "owner",
  ])
  const [name, setName] = useState("")
  const edit = clears("name", setName)
  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        if (error) fail(error)
        else refuse({ name: "Name is required." })
      }}
    >
      <Field>
        <input aria-label="Title" />
      </Field>
      <Field data-invalid={Boolean(errors.name) || undefined}>
        <input
          aria-label="Name"
          value={name}
          aria-invalid={Boolean(errors.name) || undefined}
          onChange={(event) => edit(event.target.value)}
        />
        {errors.name ? <FieldError>{errors.name}</FieldError> : null}
      </Field>
      <FormBar status="Unsaved changes" errors={otherErrors}>
        <button type="submit">Save</button>
      </FormBar>
    </form>
  )
}

describe("useFormErrors", () => {
  it("a refused save puts the cursor in the first wrong field, its message shown once, until it is edited", async () => {
    render(<Editor />)
    fireEvent.click(screen.getByRole("button", { name: "Save" }))
    const name = screen.getByLabelText("Name")
    await waitFor(() => expect(name).toHaveFocus())
    expect(scrolled).toHaveBeenCalled()
    expect(screen.getAllByText("Name is required.")).toHaveLength(1)

    fireEvent.change(name, { target: { value: "x" } })
    expect(screen.queryByText("Name is required.")).toBeNull()
    expect(name).not.toHaveAttribute("aria-invalid")

    // Refused again: the cursor comes back.
    name.blur()
    fireEvent.click(screen.getByRole("button", { name: "Save" }))
    await waitFor(() => expect(name).toHaveFocus())
  })

  it("an error that is not a 422 is said in the bar", () => {
    const error = new ApiError(500, "The database is down.")
    render(<Editor error={error} />)
    fireEvent.click(screen.getByRole("button", { name: "Save" }))
    expect(screen.getByRole("alert")).toHaveTextContent(describeError(error))
  })
})

describe("MultiSelect in a form", () => {
  it("shows every pick", () => {
    render(
      <MultiSelect
        id="tags"
        aria-label="Tags"
        value={["a", "b", "c"]}
        onChange={() => {}}
        options={["a", "b", "c"].map((value) => ({
          value,
          label: `tag ${value}`,
        }))}
      />
    )
    const trigger = document.getElementById("tags")!
    for (const text of ["tag a", "tag b", "tag c"])
      expect(trigger).toHaveTextContent(text)
  })
})

function Page({
  isNew,
  onSave,
}: {
  isNew?: boolean
  onSave?: (changes: unknown) => void
}) {
  const { form, formRef } = useFormState(
    { name: "alpha", tags: ["a", "b"], size: 4 as number | null },
    {
      name: { label: "Name", check: (v) => (v ? null : "Enter a name") },
      tags: { label: "Tags" },
      size: {
        label: "Size",
        show: (v) => `${v} GB`,
        check: (v) => (v === null ? "Enter a size" : null),
      },
    },
    { isNew }
  )
  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        if (form.check()) onSave?.(form.changes)
      }}
    >
      <FormField form={form} name="size" id="size" hint="In gigabytes">
        {({ id, value, onChange, invalid }) => (
          <input
            id={id}
            value={value ?? ""}
            aria-invalid={invalid}
            onChange={(e) => onChange(Number(e.target.value) || null)}
          />
        )}
      </FormField>
      <FormField form={form} name="name" id="name">
        {({ id, value, onChange, invalid }) => (
          <input
            id={id}
            value={value}
            aria-invalid={invalid}
            onChange={(e) => onChange(e.target.value)}
          />
        )}
      </FormField>
      <FormField form={form} name="tags" id="tags-b" optional>
        {({ id, value, onChange }) => (
          <button
            type="button"
            id={id}
            onClick={() => onChange([...value].reverse())}
          >
            Reorder
          </button>
        )}
      </FormField>
      <FormBar form={form}>
        <button type="submit">Save</button>
      </FormBar>
    </form>
  )
}

describe("useFormState", () => {
  const bar = () =>
    document.querySelector("[data-slot=form-bar-status]")!.textContent
  const type = (id: string, value: string) =>
    fireEvent.change(document.getElementById(id)!, { target: { value } })

  it("one press marks every wrong field; the bar names each in page order and leads to it", async () => {
    render(<Page />)
    type("size", "")
    type("name", "")
    fireEvent.click(screen.getByRole("button", { name: "Save" }))
    expect(screen.getByText("Enter a name")).toBeVisible()
    expect(screen.getByText("Enter a size")).toBeVisible()
    // The error takes the hint's place.
    expect(screen.queryByText("In gigabytes")).toBeNull()
    expect(bar()).toBe("2 fields to fix: Name, Size")
    await waitFor(() =>
      expect(document.getElementById("size")).toHaveFocus()
    )
    fireEvent.click(screen.getByRole("button", { name: "Name" }))
    expect(document.getElementById("name")).toHaveFocus()

    type("name", "beta")
    expect(bar()).toBe("1 field to fix: Size")
  })

  it("an edited field says what it was, in its hint's place, and undoes itself", () => {
    const onSave = vi.fn()
    render(<Page onSave={onSave} />)
    expect(bar()).toBe("No changes yet")
    // The same tags in another order: no change.
    fireEvent.click(screen.getByText("Reorder"))
    expect(bar()).toBe("No changes yet")

    type("size", "16")
    type("name", "beta")
    expect(bar()).toBe("2 changes")
    expect(screen.getByText("Was 4 GB")).toBeVisible()
    expect(screen.queryByText("In gigabytes")).toBeNull()

    fireEvent.click(screen.getByRole("button", { name: "Undo Size" }))
    expect(document.getElementById("size")).toHaveValue("4")
    expect(document.getElementById("size")).toHaveFocus()
    expect(screen.getByText("In gigabytes")).toBeVisible()
    expect(bar()).toBe("1 change")

    fireEvent.click(screen.getByRole("button", { name: "Save" }))
    expect(onSave).toHaveBeenCalledWith([
      { name: "name", label: "Name", from: "alpha", to: "beta" },
    ])
  })

  it("a New page has nothing to compare with", () => {
    render(<Page isNew />)
    type("name", "beta")
    expect(screen.queryByText(/^Was /)).toBeNull()
    expect(bar()).toBe("Not created yet")
  })
})
