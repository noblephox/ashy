import { fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { NumberField } from "@/components/kit/number-field"
import { ashyMeta } from "@/lib/ashy-meta"
import {
  bytes,
  compact,
  decimal,
  isNumericValue,
  money,
  num,
  percent,
  withUnit,
} from "@/lib/format"
import { readNumber } from "@/lib/read-number"

const LOCALES = [
  "en-US", "de-DE", "fr-FR", "sv-SE", "de-CH", "en-IN",
  "fa-IR", "ar-EG", "bn-BD", "my-MM", "mr-IN",
]
const before = ashyMeta.numbers
afterEach(() => {
  ashyMeta.numbers = before
})

const PRINT: [name: string, print: (value: number) => string][] = [
  ["num", num],
  ["compact", compact],
  ["compact, millions", (value) => compact(value * 1e6)],
  ["decimal", decimal],
  ["percent", percent],
  ["money", money],
  ["bytes", bytes],
  ["withUnit", (value) => withUnit(value, "ms")],
]

describe.each(LOCALES)("numbers in %s", (locale) => {
  const use = () => {
    ashyMeta.numbers = { locale, groupSeparator: null }
  }

  it.each(PRINT)("%s keeps the minus, and gives zero none", (_, print) => {
    use()
    for (const value of [-5, -1234, -10]) {
      expect(print(value)).toContain("−")
      expect(print(value)).not.toContain("-")
      expect(print(-value)).not.toMatch(/[-−]/)
      expect(isNumericValue(num(value))).toBe(true)
    }
    for (const zero of [0, -0, -1e-9]) expect(print(zero)).not.toMatch(/[-−]/)
  })

  it("reads back what is printed", () => {
    use()
    const read = (text: string, format?: Intl.NumberFormatOptions, unit?: string) => {
      const plain = readNumber(text, { locale, format, unit })
      return plain === null ? null : Number(plain.replace(/[^\d-]/, "."))
    }
    const currency = { style: "currency", currency: "EUR" } as const
    for (const value of [0, 7, 0.5, 1395, 12345678, 1234567.25])
      for (const n of value ? [value, -value] : [value]) {
        expect(read(num(n))).toBe(n)
        expect(read(decimal(n, 2))).toBe(n)
        expect(read(withUnit(n, "ms"), undefined, "ms")).toBe(n)
        expect(read(money(n), currency)).toBe(n)
        expect(read(percent(n / 100, 2), { style: "percent" })).toBe(n)
      }
  })

  it("a number field takes the locale's digits, and keeps them when it is only passed", () => {
    use()
    const onValueChange = vi.fn()
    render(<NumberField aria-label="Offset" defaultValue={-5} onValueChange={onValueChange} />)
    const field = screen.getByRole<HTMLInputElement>("textbox")
    const type = (text: string) => {
      fireEvent.focus(field)
      fireEvent.change(field, { target: { value: text } })
      fireEvent.blur(field)
    }
    const printed = (n: number) => new Intl.NumberFormat(locale).format(n)
    fireEvent.focus(field)
    fireEvent.blur(field)
    expect(field.value).toBe(printed(-5))
    type("abc")
    expect(field.value).toBe(printed(-5))
    type(num(-1395))
    expect(onValueChange).toHaveBeenLastCalledWith(-1395)
    expect(field.value).toBe(printed(-1395))
  })

  it("Enter shows the limit in the locale's digits", () => {
    use()
    const onValueChange = vi.fn()
    render(<NumberField aria-label="Limit" max={60_000} onValueChange={onValueChange} />)
    const field = screen.getByRole<HTMLInputElement>("textbox")
    const limit = new Intl.NumberFormat(locale).format(60_000)
    fireEvent.focus(field)
    fireEvent.change(field, { target: { value: "99999" } })
    fireEvent.keyDown(field, { key: "Enter" })
    expect(field.value).toBe(limit)
    fireEvent.blur(field)
    expect(field.value).toBe(limit)
    expect(onValueChange).toHaveBeenLastCalledWith(60_000)
  })
})
