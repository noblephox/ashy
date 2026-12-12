import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { DateField, DateTimeField } from "@/components/kit/date-field"
import { Calendar } from "@/components/ui/calendar"

afterEach(cleanup)

describe("Calendar double-arrow caption & accessibility", () => {
  it("preserves status live region and custom formatCaption", () => {
    render(
      <Calendar
        mode="single"
        defaultMonth={new Date(2026, 10, 1)}
        formatters={{
          formatCaption: (date) => `M${date.getMonth() + 1}/${date.getFullYear()}`,
        }}
      />
    )
    const status = screen.getByRole("status")
    expect(status).toHaveAttribute("aria-live", "polite")
    expect(status).toHaveTextContent("M11/2026")
  })

  it("honors disableNavigation and hideNavigation", () => {
    const { rerender } = render(
      <Calendar
        mode="single"
        defaultMonth={new Date(2026, 10, 1)}
        disableNavigation
      />
    )
    expect(screen.getByRole("button", { name: "Previous year" })).toBeDisabled()
    expect(
      screen.getByRole("button", { name: "Previous month" })
    ).toBeDisabled()
    expect(screen.getByRole("button", { name: "Next month" })).toBeDisabled()
    expect(screen.getByRole("button", { name: "Next year" })).toBeDisabled()

    rerender(
      <Calendar
        mode="single"
        defaultMonth={new Date(2026, 10, 1)}
        hideNavigation
      />
    )
    expect(
      screen.queryByRole("button", { name: "Previous year" })
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole("button", { name: "Next year" })
    ).not.toBeInTheDocument()
  })

  it("renders a single pair of outer arrows and shifts by 12 months for numberOfMonths=2", () => {
    render(
      <Calendar
        mode="single"
        defaultMonth={new Date(2026, 10, 1)}
        numberOfMonths={2}
      />
    )
    expect(screen.getAllByRole("button", { name: "Previous year" })).toHaveLength(
      1
    )
    expect(screen.getAllByRole("button", { name: "Next year" })).toHaveLength(1)
    const statuses = screen.getAllByRole("status")
    expect(statuses.map((s) => s.textContent)).toEqual([
      "November 2026",
      "December 2026",
    ])

    fireEvent.click(screen.getByRole("button", { name: "Next year" }))
    expect(
      screen.getAllByRole("status").map((s) => s.textContent)
    ).toEqual(["November 2027", "December 2027"])
  })

  it("applies RTL nav button classes to double-arrow buttons", () => {
    render(<Calendar mode="single" defaultMonth={new Date(2026, 10, 1)} />)
    expect(screen.getByRole("button", { name: "Previous year" })).toHaveClass(
      "rdp-button_previous"
    )
    expect(screen.getByRole("button", { name: "Previous month" })).toHaveClass(
      "rdp-button_previous"
    )
    expect(screen.getByRole("button", { name: "Next month" })).toHaveClass(
      "rdp-button_next"
    )
    expect(screen.getByRole("button", { name: "Next year" })).toHaveClass(
      "rdp-button_next"
    )
  })
})

describe("DateField & DateTimeField", () => {
  it("stages draft selection until Apply and discards uncommitted drafts on Escape (no Clear/Cancel buttons)", async () => {
    const onChange = vi.fn()
    render(
      <DateField
        aria-label="Due"
        value=""
        today="2026-11-18"
        onChange={onChange}
      />
    )
    const trigger = screen.getByRole("button", { name: "Due: Pick a date" })
    expect(trigger).toHaveTextContent("Pick a date")

    // Clicking a day stages a draft without firing onChange until Apply.
    fireEvent.click(trigger)
    const todayCell = await waitFor(() => {
      const btn = document.querySelector<HTMLButtonElement>(
        'button[data-day="2026-11-18"]'
      )
      expect(btn).not.toBeNull()
      return btn!
    })
    expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull()
    expect(screen.queryByRole("button", { name: "Clear" })).toBeNull()
    fireEvent.click(todayCell)
    expect(onChange).not.toHaveBeenCalled()

    // Closing the popover (clicking trigger) discards the uncommitted draft.
    fireEvent.click(trigger)
    expect(trigger).toHaveAttribute("aria-expanded", "false")
    expect(onChange).not.toHaveBeenCalled()

    // Re-open and click Tomorrow preset: commits and closes in 1 click.
    fireEvent.click(trigger)
    const tomorrowBtn = await waitFor(() =>
      screen.getByRole("button", { name: "Tomorrow" })
    )
    fireEvent.click(tomorrowBtn)
    expect(onChange).toHaveBeenCalledWith("2026-11-19")
  })

  it("re-selecting the already-selected day and clicking Apply commits it, and pads single-digit days", async () => {
    const onChange = vi.fn()
    render(
      <DateField
        aria-label="Due"
        value="2026-11-04"
        today="2026-11-18"
        onChange={onChange}
      />
    )
    expect(
      screen.getByRole("button", { name: "Due: 04 Nov 2026" })
    ).toHaveTextContent("04 Nov 2026")
    fireEvent.click(screen.getByRole("button", { name: /Due:/ }))
    const selectedCell = await waitFor(() => {
      const btn = document.querySelector<HTMLButtonElement>(
        'button[data-day="2026-11-04"]'
      )
      expect(btn).not.toBeNull()
      return btn!
    })
    fireEvent.click(selectedCell)
    fireEvent.click(screen.getByRole("button", { name: "Apply" }))
    expect(onChange).toHaveBeenCalledWith("2026-11-04")
  })

  it("enforces direction='future' and direction='past' date limits", async () => {
    const { rerender } = render(
      <DateField
        aria-label="Schedule"
        value="2026-11-18"
        today="2026-11-18"
        direction="future"
      />
    )
    fireEvent.click(screen.getByRole("button", { name: /Schedule:/ }))
    await waitFor(() =>
      expect(
        document.querySelector('button[data-day="2026-11-17"]')
      ).not.toBeNull()
    )
    expect(
      document.querySelector('button[data-day="2026-11-17"]')
    ).toBeDisabled()
    expect(
      document.querySelector('button[data-day="2026-11-18"]')
    ).not.toBeDisabled()
    expect(
      document.querySelector('button[data-day="2026-11-19"]')
    ).not.toBeDisabled()
    fireEvent.click(screen.getByRole("button", { name: /Schedule:/ }))

    rerender(
      <DateField
        aria-label="Schedule"
        value="2026-11-18"
        today="2026-11-18"
        direction="past"
      />
    )
    fireEvent.click(screen.getByRole("button", { name: /Schedule:/ }))
    await waitFor(() =>
      expect(
        document.querySelector('button[data-day="2026-11-19"]')
      ).not.toBeNull()
    )
    expect(
      document.querySelector('button[data-day="2026-11-19"]')
    ).toBeDisabled()
    expect(
      document.querySelector('button[data-day="2026-11-17"]')
    ).not.toBeDisabled()
  })

  it("seeds today in DateTimeField when typing a valid time on an empty value", () => {
    const onChange = vi.fn()
    render(
      <DateTimeField
        id="from"
        label="From (UTC)"
        value=""
        today="2026-11-18"
        onChange={onChange}
      />
    )
    expect(
      screen.getByRole("button", { name: "From (UTC) day: Pick a date" })
    ).toHaveTextContent("Pick a date")
    const timeInput = screen.getByRole("textbox", {
      name: "From (UTC) time, HH:MM",
    })
    fireEvent.change(timeInput, { target: { value: "09:30" } })
    expect(onChange).toHaveBeenCalledWith("2026-11-18T09:30")
  })

  it("GEN-96: DateTimeField is clearable by default and honors clearable={false}", () => {
    const onChange = vi.fn()
    const { rerender } = render(
      <DateTimeField
        id="from"
        label="From (UTC)"
        value="2026-11-18T09:30"
        today="2026-11-18"
        onChange={onChange}
      />
    )
    const clearBtn = screen.getByRole("button", {
      name: "Clear From (UTC) day",
    })
    fireEvent.click(clearBtn)
    expect(onChange).toHaveBeenCalledWith("")

    rerender(
      <DateTimeField
        id="from"
        label="From (UTC)"
        value="2026-11-18T09:30"
        today="2026-11-18"
        clearable={false}
        onChange={onChange}
      />
    )
    expect(
      screen.queryByRole("button", { name: "Clear From (UTC) day" })
    ).toBeNull()
  })

  it("reports an invalid time on an empty DateTimeField without claiming defaultTime is still set", () => {
    const onTimeErrorChange = vi.fn()
    render(
      <DateTimeField
        id="freeze"
        label="Freeze (UTC)"
        value=""
        today="2026-11-18"
        onChange={() => {}}
        onTimeErrorChange={onTimeErrorChange}
      />
    )
    const timeInput = screen.getByRole("textbox", {
      name: "Freeze (UTC) time, HH:MM",
    })
    fireEvent.change(timeInput, { target: { value: "99:99" } })
    fireEvent.blur(timeInput)
    expect(onTimeErrorChange).toHaveBeenLastCalledWith(
      "Enter a time from 00:00 to 23:59."
    )
  })
})
