import { useState } from "react"
import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import { NumberField } from "@/components/kit/number-field"
import { QueryFilters } from "@/components/kit/query-filters"
import type { FilterRule } from "@/lib/filter-engine"
import { formatNumber } from "@/lib/format"
import { readNumber } from "@/lib/read-number"

const NBSP = "\u00a0"
const NARROW = "\u202f"
const THIN = "\u2009"

/** What is typed or pasted, and the number it is (null: refused). */
const CASES: [text: string, value: number | null][] = [
  ["2500", 2500],
  ["2 500", 2500],
  [`2${NBSP}500`, 2500],
  [`2${NARROW}500`, 2500],
  [`2${THIN}500`, 2500],
  ["1 234 567", 1234567],
  ["  2500 ", 2500],
  ["2500\r\n", 2500],
  ["2 500 ms", 2500],
  ["2,500ms", 2500],
  ["2500 MS", 2500],
  ["+2500", 2500],
  ["-300", -300],
  ["\u2212300", -300],
  ["\u2212 2 500 ms", -2500],
  ["1,395", 1395],
  ["1,234,567", 1234567],
  ["1,395.5", 1395.5],
  ["0.5", 0.5],
  [".5", 0.5],
  ["0,5", 0.5],
  ["12,50", 12.5],
  ["2500,75", 2500.75],
  ["0,125", 0.125],
  ["1 234,567", 1234.567],
  ["1.500,75", 1500.75],
  ["1.500.000", 1500000],
  ["2'500", 2500],
  ["007", 7],
  ["12 34", null],
  ["1,2,3", null],
  ["1,395,5", null],
  ["1.2.3", null],
  ["1-2", null],
  ["1e3", null],
  ["2.5k", null],
  ["3 s", null],
  ["$900", null],
  ["42%", null],
  ["10:30", null],
  ["abc", null],
  ["-", null],
]

const valueOf = (read: string | null) => (read === null ? null : Number(read))

describe("readNumber", () => {
  it.each(CASES)("%j", (text, value) => {
    expect(valueOf(readNumber(text, { locale: "en-US", unit: "ms" }))).toBe(value)
  })

  it("reads what a locale prints, and takes the field's own groups wherever they stand", () => {
    for (const locale of ["en-US", "en-IN", "de-DE", "de-CH", "fr-FR", "sv-SE"])
      for (const value of [0.5, 1395, 12345678, -1234567.25]) {
        const read = readNumber(formatNumber(value, {}, { locale, groupSeparator: null }), { locale })
        expect(read?.replace(",", "."), `${locale} ${value}`).toBe(String(value))
      }
    expect(readNumber("1,395", { locale: "de-DE" })).toBe("1,395")
    expect(readNumber("25,00", { locale: "en-US", ownGroups: true })).toBe("2500")
    expect(readNumber("2 870", { locale: "en-US" })).toBe("2870")
  })
})

const field = () => screen.getByRole<HTMLInputElement>("textbox")
const paste = (input: HTMLInputElement, text: string) => {
  input.focus()
  input.setSelectionRange(0, input.value.length)
  fireEvent.paste(input, { clipboardData: { getData: () => text } })
}
const type = (input: HTMLInputElement, text: string) => {
  input.focus()
  fireEvent.change(input, { target: { value: "" } })
  for (let end = 1; end <= text.length; end++)
    fireEvent.change(input, { target: { value: text.slice(0, end) } })
}

describe("NumberField", () => {
  for (const [how, enter] of [["pasted", paste], ["typed", type]] as const)
    it.each(CASES)(`${how} %j`, (text, value) => {
      const onValueChange = vi.fn()
      render(
        <NumberField aria-label="Timeout" unit="ms" defaultValue={42} onValueChange={onValueChange} />
      )
      enter(field(), text)
      fireEvent.blur(field())
      expect(field().value).toBe(new Intl.NumberFormat("en-US").format(value ?? 42))
      if (value === null) {
        expect(screen.getByRole("alert")).toHaveTextContent("is not a number; 42 is still set")
        if (how === "pasted") expect(onValueChange).not.toHaveBeenCalled()
        else expect(onValueChange).toHaveBeenLastCalledWith(42)
      } else {
        expect(screen.queryByRole("alert")).toBeNull()
        expect(onValueChange).toHaveBeenLastCalledWith(value)
      }
    })

  it("keeps its own group signs as such while digits are edited", () => {
    render(<NumberField aria-label="Records" defaultValue={25000} />)
    expect(field().value).toBe("25,000")
    fireEvent.change(field(), { target: { value: "25,00" } })
    fireEvent.blur(field())
    expect(field().value).toBe("2,500")
    fireEvent.change(field(), { target: { value: "2,5007" } })
    fireEvent.blur(field())
    expect(field().value).toBe("25,007")
  })

  it("pastes at the cursor, and refuses a negative where none fits", () => {
    render(<NumberField aria-label="Timeout" defaultValue={12} min={0} />)
    field().focus()
    field().setSelectionRange(2, 2)
    fireEvent.paste(field(), { clipboardData: { getData: () => "2 500" } })
    expect(field().selectionStart).toBe(6)
    fireEvent.blur(field())
    expect(field().value).toBe("122,500")
    paste(field(), "\u22125")
    expect(field().value).toBe("122,500")
    expect(screen.getByRole("alert")).toHaveTextContent("At least 0; 122,500 is still set")
    // The next edit takes the message away.
    fireEvent.change(field(), { target: { value: "7" } })
    expect(screen.queryByRole("alert")).toBeNull()
  })

  it.each([
    ["99999", "60,000", "At most 60,000"],
    ["0,5", "100", "At least 100"],
    ["4500,5", "4,501", "Whole numbers only"],
    ["2 500", "2,500", null],
  ])("says what became of %j, typed and pasted", (text, value, said) => {
    for (const enter of [paste, type]) {
      const { unmount } = render(
        <NumberField aria-label="Timeout" unit="ms" defaultValue={3000} min={100} max={60_000} step={100} />
      )
      enter(field(), text)
      // Not while it is being written: "5" is the start of "500".
      expect(screen.queryByRole("alert")).toBeNull()
      fireEvent.blur(field())
      expect(field().value).toBe(value)
      // The value is right: a quiet note, not an error.
      expect(screen.queryByRole("alert")).toBeNull()
      expect(document.querySelector("[data-slot=field-description]")?.textContent).toBe(said ?? undefined)
      expect(document.querySelector("[aria-live=polite]")?.textContent).toBe(said ?? "")
      unmount()
    }
  })

  it("the steppers and the arrows say nothing at a limit", () => {
    render(<NumberField aria-label="Workers" defaultValue={3} max={3} step={1} />)
    fireEvent.click(screen.getByRole("button", { name: "Increase" }))
    fireEvent.keyDown(field(), { key: "ArrowUp" })
    fireEvent.blur(field())
    expect(screen.queryByRole("alert")).toBeNull()
  })

  it("speaks only once the press that left it has arrived, and gives way to a newer mistake", () => {
    const { rerender } = render(<NumberField aria-label="Workers" defaultValue={3} max={5} />)
    type(field(), "9")
    fireEvent.pointerDown(document.body)
    fireEvent.blur(field())
    expect(screen.queryAllByText("At most 5")).toHaveLength(0)
    fireEvent.click(document.body)
    expect(screen.getAllByText("At most 5")).toHaveLength(2)
    rerender(<NumberField aria-label="Workers" defaultValue={3} max={5} invalid />)
    expect(screen.queryAllByText("At most 5")).toHaveLength(0)
  })

  it("typed groups go on grouping while digits are edited, a typed decimal sign does not", () => {
    render(<NumberField aria-label="Records" defaultValue={1} />)
    const edit = (text: string) => fireEvent.change(field(), { target: { value: text } })
    type(field(), "12,500")
    edit("12,50")
    fireEvent.blur(field())
    expect(field().value).toBe("1,250")
    type(field(), "12,50")
    edit("12,5")
    fireEvent.blur(field())
    expect(field().value).toBe("12.5")
  })

  it("a refused text holds any form once, and says why", () => {
    const onSubmit = vi.fn((event: React.FormEvent) => event.preventDefault())
    render(
      <form noValidate onSubmit={onSubmit}>
        <NumberField aria-label="Threshold" defaultValue={350} />
        <button>Create</button>
      </form>
    )
    for (const enter of [type, paste]) {
      onSubmit.mockClear()
      enter(field(), "1,2,3")
      fireEvent.blur(field())
      fireEvent.click(screen.getByRole("button", { name: "Create" }))
      expect(onSubmit).not.toHaveBeenCalled()
      expect(screen.getByRole("alert")).toHaveTextContent("350 is still set")
      expect(field()).toHaveFocus()
      // Said and seen: now it sends what the box shows.
      fireEvent.click(screen.getByRole("button", { name: "Create" }))
      expect(onSubmit).toHaveBeenCalledOnce()
    }
  })

  it("Home and End leave the value alone, with Shift too", () => {
    const onValueChange = vi.fn()
    render(<NumberField aria-label="Timeout" defaultValue={3000} min={100} max={60_000} onValueChange={onValueChange} />)
    field().focus()
    for (const key of ["Home", "End"])
      for (const shiftKey of [false, true])
        expect(fireEvent.keyDown(field(), { key, shiftKey })).toBe(true)
    expect(onValueChange).not.toHaveBeenCalled()
    expect(field().value).toBe("3,000")
  })

  it.each([["Enter", {}], ["s", { ctrlKey: true }]])("%s puts the limited number into the box and says so", (key, held) => {
    const onValueChange = vi.fn()
    render(
      <form>
        <NumberField aria-label="Timeout" defaultValue={3000} max={60_000} onValueChange={onValueChange} />
      </form>
    )
    type(field(), "99999")
    expect(field().value).toBe("99999")
    fireEvent.keyDown(field(), { key, ...held })
    expect(field().value).toBe("60,000")
    expect(onValueChange).toHaveBeenLastCalledWith(60_000)
    expect(screen.getAllByText("At most 60,000")).toHaveLength(2)
  })

  it("steps from what was typed, and Enter sends no text that is not a number", () => {
    const onSubmit = vi.fn((event: React.FormEvent) => event.preventDefault())
    render(
      <form onSubmit={onSubmit}>
        <NumberField aria-label="Rate" defaultValue={3} />
      </form>
    )
    type(field(), "0,5")
    fireEvent.keyDown(field(), { key: "ArrowUp" })
    expect(field().value).toBe("1.5")
    type(field(), "1,2,3")
    expect(fireEvent.keyDown(field(), { key: "Enter" })).toBe(false)
    expect(field().value).toBe("1.5")
    expect(screen.getByRole("alert")).toHaveTextContent('"1,2,3" is not a number; 1.5 is still set')
  })
})

it("a filter's number reads the same text", () => {
  let latest: FilterRule[] = []
  function Harness() {
    const [rules, setRules] = useState<FilterRule[]>([
      { id: "r1", field: "rate", operator: "gt", values: [] },
    ])
    latest = rules
    return (
      <QueryFilters
        fields={[{ id: "rate", label: "Rate", kind: "number", unit: "%" }]}
        rules={rules}
        onChange={setRules}
      />
    )
  }
  render(<Harness />)
  fireEvent.click(screen.getByRole("button", { name: /^Rate value:/ }))
  const input = document.querySelector<HTMLInputElement>("[data-slot=number-field-input]")!
  paste(input, "abc")
  expect(screen.getByRole("alert")).toHaveTextContent('"abc" is not a number')
  paste(input, "5\u202f000,5 %")
  fireEvent.click(screen.getByRole("button", { name: "Apply" }))
  expect(latest[0].values).toEqual(["5000.5"])
})
