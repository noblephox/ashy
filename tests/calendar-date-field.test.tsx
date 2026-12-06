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
  it("shows placeholder when controlled value is empty and lets user select today", async () => {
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

    fireEvent.click(trigger)
    const todayCell = await waitFor(() => {
      const btn = document.querySelector<HTMLButtonElement>(
        'button[data-day="2026-11-18"]'
      )
      expect(btn).not.toBeNull()
      return btn!
    })
    fireEvent.click(todayCell)
    expect(onChange).toHaveBeenCalledWith("2026-11-18")
  })

  it("re-selecting the already-selected day still fires onChange (required=true)", async () => {
    const onChange = vi.fn()
    render(
      <DateField
        aria-label="Due"
        value="2026-11-18"
        today="2026-11-18"
        onChange={onChange}
      />
    )
    fireEvent.click(screen.getByRole("button", { name: /Due:/ }))
    const selectedCell = await waitFor(() => {
      const btn = document.querySelector<HTMLButtonElement>(
        'button[data-day="2026-11-18"]'
      )
      expect(btn).not.toBeNull()
      return btn!
    })
    fireEvent.click(selectedCell)
    expect(onChange).toHaveBeenCalledWith("2026-11-18")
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
})
