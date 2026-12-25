import { useState } from "react"
import { act, fireEvent, render } from "@testing-library/react"
import { beforeAll, describe, expect, it } from "vitest"

import { FormBar } from "@/components/kit/form-bar"
import { FormField } from "@/components/kit/form-layout"
import { useFormState } from "@/components/kit/form-state"
import { NumberField } from "@/components/kit/number-field"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"

/**
 * Save sends the number in the box, or it says why not. Twice in a row it
 * never says no to a number that stands in the box.
 */
let sent: (number | null)[] = []
const LIMITS = { min: 100, max: 60_000, step: 100, unit: "ms" }

function Plain() {
  const [value, setValue] = useState<number | null>(1500)
  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        sent.push(value)
      }}
    >
      <NumberField aria-label="Timeout" {...LIMITS} value={value} onValueChange={setValue} />
      <button type="submit">Save</button>
    </form>
  )
}

function Kit() {
  const { form, formRef } = useFormState<{ timeoutMs: number | null }>(
    { timeoutMs: 1500 },
    {
      timeoutMs: {
        label: "Timeout",
        check: (value) => (value === null ? "Enter a timeout" : null),
      },
    }
  )
  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        if (form.check()) sent.push(form.draft.timeoutMs)
      }}
    >
      <FormField form={form} name="timeoutMs" id="timeout">
        {({ id, value, onChange, invalid }) => (
          <NumberField id={id} {...LIMITS} value={value} onValueChange={onChange} invalid={invalid} />
        )}
      </FormField>
      <FormBar form={form}>
        <Button type="submit">Save</Button>
      </FormBar>
    </form>
  )
}

const InDialog = ({ children }: { children: React.ReactNode }) => (
  <Dialog open>
    <DialogContent>
      <DialogTitle>Edit</DialogTitle>
      {children}
    </DialogContent>
  </Dialog>
)

const FORMS = {
  "a plain form": <Plain />,
  "a kit form": <Kit />,
  "a plain form in a dialog": <InDialog><Plain /></InDialog>,
  "a kit form in a dialog": <InDialog><Kit /></InDialog>,
}
const TEXTS = {
  refused: "1,2,3",
  limited: "99999",
  rounded: "1500.5",
  empty: "",
  fine: "2 500",
}

// Not by role: thousands of these would take a minute.
const find = <T extends Element>(selector: string) =>
  document.querySelector<T>(selector)!
const box = () => find<HTMLInputElement>("[data-slot=number-field-input]")
const alert = () => find("[role=alert]")
const leave = () => act(() => box().blur())
const press = (element: Element) => {
  fireEvent.pointerDown(element)
  leave()
  fireEvent.click(element)
}
const write = (text: string) => {
  box().focus()
  for (let end = 0; end <= text.length; end++)
    fireEvent.change(box(), { target: { value: text.slice(0, end) } })
}
const ENTER = {
  typed: write,
  pasted: (text: string) => {
    box().focus()
    box().setSelectionRange(0, box().value.length)
    fireEvent.paste(box(), { clipboardData: { getData: () => text } })
  },
}
const undo = () => find("[data-slot=field-undo]")
/** Each says whether another number stands in the box for it. */
const CORRECT: Record<string, () => boolean> = {
  nothing: () => false,
  "leaving it": () => {
    leave()
    return false
  },
  "a stepper": () => {
    press(find("[data-slot=number-field-decrement]"))
    return true
  },
  "a stepper after leaving it": () => {
    leave()
    press(find("[data-slot=number-field-decrement]"))
    return true
  },
  "an arrow": () => {
    fireEvent.keyDown(box(), { key: "ArrowDown" })
    return true
  },
  undo: () => {
    leave()
    if (!undo()) return false
    fireEvent.click(undo())
    return true
  },
  typing: () => {
    write("2000")
    return true
  },
  Escape: () => {
    fireEvent.keyDown(box(), { key: "Escape" })
    return false
  },
}
const SEND: Record<string, () => void> = {
  click: () => press(find("button[type=submit]")),
  Enter: () => {
    box().focus()
    if (fireEvent.keyDown(box(), { key: "Enter" }))
      act(() => box().form!.requestSubmit())
  },
  "Ctrl+S": () => {
    box().focus()
    fireEvent.keyDown(box(), { key: "s", ctrlKey: true })
  },
}
const number = () => {
  const text = box().value.replace(/[, ]/g, "")
  return text === "" ? null : Number(text)
}

beforeAll(() => {
  // jsdom has none.
  Element.prototype.scrollIntoView ??= () => {}
})

describe("Save after a number was typed or pasted", () => {
  for (const [where, form] of Object.entries(FORMS))
    for (const by of ["click", "Enter", "Ctrl+S"])
      // Only a page's bar listens to it.
      if (by !== "Ctrl+S" || where === "a kit form")
        it(`${where}, by ${by}`, () => {
          for (const [how, enter] of Object.entries(ENTER))
            for (const [kind, text] of Object.entries(TEXTS))
              for (const [fix, correct] of Object.entries(CORRECT)) {
                if (where.includes("dialog") && fix === "Escape") continue
                const name = `${kind}, ${how}, then ${fix}`
                sent = []
                const { unmount } = render(form)
                enter(text)
                const corrected = correct()
                SEND[by]()
                const held = kind === "refused" && !corrected
                if (held) {
                  expect(sent, name).toEqual([])
                  expect(alert(), name).toHaveTextContent(
                    "is not a number; 1,500 is still set"
                  )
                  expect(box(), name).toHaveFocus()
                  SEND[by]()
                }
                if (number() === null && where.includes("kit")) {
                  expect(sent, name).toEqual([])
                  expect(alert(), name).toHaveTextContent("Enter a timeout")
                } else expect(sent, name).toEqual([number()])
                unmount()
              }
        }, 30_000)
})
