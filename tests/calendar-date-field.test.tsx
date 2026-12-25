import { useState } from "react"
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { DateField, DateTimeField } from "@/components/kit/date-field"
import { dayToFocus } from "@/components/kit/date-field-days"
import { DateRangeField } from "@/components/kit/date-range-field"
import { FilterField } from "@/components/kit/filter-bar"
import { FilterFieldContext } from "@/components/kit/filter-context"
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

  describe("reads a time typed without its colon or zero", () => {
    function setup() {
      const onChange = vi.fn()
      const onSubmit = vi.fn()
      function Due() {
        const [value, setValue] = useState("2026-11-18T06:00")
        return (
          <form onSubmit={onSubmit}>
            <DateTimeField
              id="due"
              label="Due"
              value={value}
              today="2026-11-18"
              onChange={(next) => {
                onChange(next)
                setValue(next)
              }}
            />
          </form>
        )
      }
      render(<Due />)
      const time = screen.getByRole<HTMLInputElement>("textbox", {
        name: "Due time, HH:MM",
      })
      time.focus()
      const type = (text: string) =>
        fireEvent.change(time, { target: { value: text } })
      return { time, type, onChange }
    }

    it.each(["0930", "930", "9:30", "9.30", "09.30"])(
      "%s on leaving, on Enter and on Cmd+S, not while typing",
      (text) => {
        const { time, type, onChange } = setup()
        for (const commit of [
          () => fireEvent.blur(time),
          () => fireEvent.keyDown(time, { key: "Enter" }),
          () => fireEvent.keyDown(time, { key: "s", metaKey: true }),
          () => fireEvent.keyDown(time, { key: "s", ctrlKey: true }),
        ]) {
          type(text)
          expect(time).toHaveValue(text)
          expect(onChange).not.toHaveBeenCalled()
          commit()
          expect(time).toHaveValue("09:30")
          expect(time).not.toHaveAttribute("aria-invalid")
          expect(onChange.mock.calls).toEqual([["2026-11-18T09:30"]])
          type("06:00")
          onChange.mockClear()
        }
      }
    )

    it.each(["9", "09", "12:5", "2400", "2599", "0960", "9-30"])(
      "%s stays wrong",
      (text) => {
        const { time, type, onChange } = setup()
        type(text)
        fireEvent.blur(time)
        expect(time).toHaveValue(text)
        expect(time).toHaveAttribute("aria-invalid", "true")
        expect(onChange).not.toHaveBeenCalled()
      }
    )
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
      "Enter a time from 00:00 to 23:59"
    )
  })

  it("keeps the trigger lit while its ClearButton is hovered, which takes a step more", () => {
    const { container } = render(
      <>
        <DateField
          aria-label="Maintenance"
          value="2026-11-18"
          today="2026-11-18"
        />
        <DateRangeField
          aria-label="Window"
          value={{ from: "2026-11-10", to: "2026-11-18" }}
          today="2026-11-18"
        />
      </>
    )

    const dateWrapper = container.querySelector<HTMLElement>(
      '[data-slot="date-field"]'
    )
    expect(dateWrapper).not.toBeNull()
    const dateTrigger = screen.getByRole("button", {
      name: "Maintenance: 18 Nov 2026",
    })
    const dateClear = screen.getByRole("button", { name: "Clear Maintenance" })
    expect(dateClear).toHaveClass("hover:bg-press")
    expect(dateWrapper).toContainElement(dateTrigger)
    expect(dateWrapper).toContainElement(dateClear)
    expect(dateTrigger.className).toContain("group-hover/date-field:bg-control-hover")

    const rangeWrapper = container.querySelector<HTMLElement>(
      '[data-slot="date-range-field"]'
    )
    expect(rangeWrapper).not.toBeNull()
    const rangeTrigger = screen.getByRole("button", {
      name: /Window: 10.*Nov 2026/,
    })
    const rangeClear = screen.getByRole("button", { name: "Clear Window" })
    expect(rangeWrapper).toContainElement(rangeTrigger)
    expect(rangeWrapper).toContainElement(rangeClear)
    expect(rangeTrigger.className).toContain(
      "group-hover/date-range-field:bg-control-hover"
    )
  })

  it("P1-1: opens DateField and DateRangeField popovers on ArrowDown from a focused trigger", async () => {
    render(
      <>
        <DateField aria-label="Due" value="2026-11-18" today="2026-11-18" />
        <DateRangeField
          aria-label="Window"
          value={{ from: "2026-11-10", to: "2026-11-18" }}
          today="2026-11-18"
        />
      </>
    )

    const dueTrigger = screen.getByRole("button", { name: "Due: 18 Nov 2026" })
    dueTrigger.focus()
    fireEvent.keyDown(dueTrigger, { key: "ArrowDown" })
    await waitFor(() =>
      expect(dueTrigger).toHaveAttribute("aria-expanded", "true")
    )
    fireEvent.click(dueTrigger)
    expect(dueTrigger).toHaveAttribute("aria-expanded", "false")

    const rangeTrigger = screen.getByRole("button", {
      name: /Window: 10.*Nov 2026/,
    })
    rangeTrigger.focus()
    fireEvent.keyDown(rangeTrigger, { key: "ArrowDown" })
    await waitFor(() =>
      expect(rangeTrigger).toHaveAttribute("aria-expanded", "true")
    )
  })

  it("P1-4 & P1-5: prefers explicit aria-label over FilterField placeholder and supports valueOnly mode", () => {
    const { rerender } = render(
      <FilterFieldContext
        value={{
          label: "pick a date",
          active: true,
          clearable: false,
          valueOnly: true,
        }}
      >
        <DateRangeField
          aria-label="Fired value"
          value={{ from: "2026-12-01", to: "2026-12-05" }}
          today="2026-12-05"
        />
      </FilterFieldContext>
    )
    const rangeBtn = screen.getByRole("button", {
      name: /Fired value: 01.*05 Dec 2026/,
    })
    expect(rangeBtn.querySelectorAll("svg")).toHaveLength(0)
    expect(rangeBtn).toHaveClass("px-2.5")

    rerender(
      <FilterFieldContext
        value={{
          label: "pick a date",
          active: false,
          clearable: false,
          valueOnly: true,
        }}
      >
        <DateField aria-label="Fired value" value="" today="2026-12-05" />
      </FilterFieldContext>
    )
    const singleBtn = screen.getByRole("button", {
      name: "Fired value: pick a date",
    })
    expect(singleBtn.querySelectorAll("svg")).toHaveLength(0)
    expect(singleBtn.querySelector("span")).toHaveClass("text-muted-foreground")
  })

  it("P1-6: re-applying the same date in DateTimeField clears an invalid time draft and error", async () => {
    const onChange = vi.fn()
    const onTimeError = vi.fn()
    render(
      <DateTimeField
        id="freeze"
        label="Freeze (UTC)"
        value="2026-12-19T02:00"
        today="2026-12-05"
        onChange={onChange}
        onTimeErrorChange={onTimeError}
      />
    )
    const timeInput = screen.getByRole("textbox", {
      name: "Freeze (UTC) time, HH:MM",
    })
    fireEvent.change(timeInput, { target: { value: "25:99" } })
    fireEvent.blur(timeInput)
    expect(timeInput).toHaveAttribute("aria-invalid", "true")
    expect(onTimeError).toHaveBeenLastCalledWith(
      "A time from 00:00 to 23:59; 02:00 is still set"
    )

    fireEvent.click(
      screen.getByRole("button", { name: "Freeze (UTC) day: 19 Dec 2026" })
    )
    const applyBtn = await waitFor(() =>
      screen.getByRole("button", { name: "Apply" })
    )
    fireEvent.click(applyBtn)

    expect(onChange).toHaveBeenCalledWith("2026-12-19T02:00")
    expect(timeInput).toHaveValue("02:00")
    expect(timeInput).not.toHaveAttribute("aria-invalid")
    expect(onTimeError).toHaveBeenLastCalledWith(null)
  })

  it("P1-8: CalendarIcon and its trigger take the colour of the FilterField, which alone fades (muted/foreground), and brightens standalone when open or set", async () => {
    const { rerender } = render(
      <FilterField id="updated" label="Updated" active={false}>
        <DateRangeField
          id="updated"
          value={{ from: "", to: "" }}
          today="2026-12-05"
        />
      </FilterField>
    )
    const pill = document.querySelector<HTMLElement>('[data-slot="filter-field"]')!
    const btn = document.getElementById("updated")!
    const inherits = () => {
      expect(btn).toHaveClass("text-inherit", "transition-none")
      expect(btn.querySelector("svg")!.getAttribute("class")).not.toMatch(
        /(^| )(text-|transition-colors)/
      )
    }
    inherits()
    expect(pill).toHaveClass("text-muted-foreground")
    expect(pill.className).toContain("hover:text-foreground")
    expect(pill.className).toContain("has-[[aria-expanded=true]]:text-foreground")

    // Open while unset keeps icon inheriting pill color while trigger sets aria-expanded
    fireEvent.click(btn)
    await waitFor(() => expect(btn).toHaveAttribute("aria-expanded", "true"))
    inherits()
    fireEvent.click(btn)

    // Active FilterField switches pill foreground to text-foreground; the icon inherits it
    rerender(
      <FilterField id="updated" label="Updated" active={true} onClear={() => {}}>
        <DateRangeField
          id="updated"
          value={{ from: "2026-11-29", to: "2026-12-05" }}
          today="2026-12-05"
        />
      </FilterField>
    )
    expect(pill).toHaveClass("text-foreground")
    inherits()

    // Standalone DateRangeField (outside FilterField) directly brightens CalendarIcon when open or set
    rerender(
      <DateRangeField
        id="standalone-updated"
        value={{ from: "", to: "" }}
        today="2026-12-05"
      />
    )
    const standaloneBtn = document.getElementById("standalone-updated")!
    expect(standaloneBtn.querySelector("svg")).toHaveClass("text-muted-foreground")
    expect(standaloneBtn.querySelector("svg")).not.toHaveClass("text-foreground")
    fireEvent.click(standaloneBtn)
    await waitFor(() => expect(standaloneBtn).toHaveAttribute("aria-expanded", "true"))
    expect(standaloneBtn.querySelector("svg")).toHaveClass("text-foreground")
  })

  it("P1-9 & P1-13: selected/range-endpoint day buttons out-specify ghost hover and selected today keeps primary edge", async () => {
    const { rerender } = render(
      <Calendar
        mode="single"
        defaultMonth={new Date(2026, 10, 1)}
        today={new Date(2026, 10, 18)}
        selected={new Date(2026, 10, 18)}
        onSelect={() => {}}
      />
    )
    const selectedToday = document.querySelector<HTMLButtonElement>(
      'button[data-day="2026-11-18"]'
    )!
    expect(selectedToday).toHaveAttribute("data-today", "true")
    expect(selectedToday).toHaveAttribute("data-selected-single", "true")
    expect(selectedToday).toHaveClass(
      "data-[selected-single=true]:not-disabled:not-aria-disabled:hover:bg-primary-hover",
      "data-[selected-single=true]:not-disabled:not-aria-disabled:hover:text-primary-foreground",
      "data-[range-start=true]:not-disabled:not-aria-disabled:hover:bg-primary-hover",
      "data-[range-start=true]:not-disabled:not-aria-disabled:hover:text-primary-foreground",
      "data-[range-end=true]:not-disabled:not-aria-disabled:hover:bg-primary-hover",
      "data-[range-end=true]:not-disabled:not-aria-disabled:hover:text-primary-foreground"
    )
    expect(selectedToday).not.toHaveClass("border-muted-foreground")

    // When today is not selected, it keeps the muted-foreground today marker.
    rerender(
      <Calendar
        mode="single"
        defaultMonth={new Date(2026, 10, 1)}
        today={new Date(2026, 10, 18)}
        selected={new Date(2026, 10, 19)}
        onSelect={() => {}}
      />
    )
    const unselectedToday = document.querySelector<HTMLButtonElement>(
      'button[data-day="2026-11-18"]'
    )!
    expect(unselectedToday).toHaveAttribute("data-today", "true")
    expect(unselectedToday).toHaveClass("border-control-set-line")

    // Range endpoint that is also today keeps primary edge; active preset out-specifies ghost hover.
    rerender(
      <Calendar
        mode="range"
        defaultMonth={new Date(2026, 10, 1)}
        today={new Date(2026, 10, 18)}
        selected={{ from: new Date(2026, 10, 10), to: new Date(2026, 10, 18) }}
        onSelect={() => {}}
      />
    )
    const rangeEndToday = document.querySelector<HTMLButtonElement>(
      'button[data-day="2026-11-18"]'
    )!
    expect(rangeEndToday).toHaveAttribute("data-today", "true")
    expect(rangeEndToday).toHaveAttribute("data-range-end", "true")
    expect(rangeEndToday).not.toHaveClass("border-muted-foreground")

    render(
      <DateRangeField
        aria-label="Window"
        value={{ from: "2026-11-18", to: "2026-11-18" }}
        today="2026-11-18"
      />
    )
    fireEvent.click(screen.getByRole("button", { name: "Window: 18 Nov 2026" }))
    const todayPreset = await waitFor(() =>
      screen.getByRole("button", { name: "Today" })
    )
    expect(todayPreset).toHaveAttribute("aria-pressed", "true")
    expect(todayPreset).toHaveClass(
      // Ghost's pressed fills (one selected step, kept on hover).
      "not-disabled:not-aria-disabled:aria-pressed:bg-selected",
      "not-disabled:not-aria-disabled:aria-pressed:hover:bg-selected"
    )
  })

  it("P1-10: standalone DateField and DateRangeField named via labelledBy expose their picked value via aria-describedby", () => {
    render(
      <>
        <span id="due-lbl">Due</span>
        <DateField
          labelledBy="due-lbl"
          value="2026-11-18"
          today="2026-11-18"
        />
        <span id="win-lbl">Window</span>
        <DateRangeField
          labelledBy="win-lbl"
          value={{ from: "2026-11-10", to: "2026-11-18" }}
          today="2026-11-18"
        />
      </>
    )

    const dueBtn = screen.getByRole("button", { name: "Due" })
    expect(dueBtn).toHaveAccessibleDescription("18 Nov 2026")

    const windowBtn = screen.getByRole("button", { name: "Window" })
    expect(windowBtn).toHaveAccessibleDescription("10–18 Nov 2026")
  })

  it("P1-14: dayToFocus skips disabled selected/today buttons and focuses an enabled day on out-of-bounds pre-existing ranges", async () => {
    render(
      <DateRangeField
        aria-label="Updated"
        direction="past"
        today="2026-12-05"
        value={{ from: "2026-12-10", to: "2026-12-15" }}
      />
    )
    const trigger = screen.getByRole("button", { name: /Updated:/ })
    trigger.focus()
    fireEvent.keyDown(trigger, { key: "ArrowDown" })
    const popup = await waitFor(() => {
      const el = document.querySelector<HTMLElement>(
        '[data-slot="popover-content"]'
      )
      expect(el).not.toBeNull()
      expect(el!.querySelector('button[data-day="2026-12-10"]')).not.toBeNull()
      return el!
    })

    const disabledStart = popup.querySelector<HTMLButtonElement>(
      'button[data-day="2026-12-10"]'
    )!
    expect(disabledStart).toBeDisabled()
    expect(disabledStart).toHaveAttribute("data-range-start", "true")

    const target = dayToFocus(popup)
    expect(target).not.toBeNull()
    expect(target).toHaveAttribute("data-day", "2026-12-05")
    expect(target).not.toBeDisabled()
    await waitFor(() =>
      expect(document.activeElement).toHaveAttribute("data-day", "2026-12-05")
    )
    // Arrow-key navigation works immediately from the focused enabled day.
    fireEvent.keyDown(document.activeElement!, { key: "ArrowLeft" })
    await waitFor(() =>
      expect(document.activeElement).toHaveAttribute("data-day", "2026-12-04")
    )

    // When both selected and today are disabled, falls back to the first enabled in-month day.
    cleanup()
    render(
      <DateField
        aria-label="Schedule"
        today="2026-12-05"
        min="2026-12-10"
        value="2026-12-01"
      />
    )
    fireEvent.click(screen.getByRole("button", { name: /Schedule:/ }))
    const popup2 = await waitFor(() => {
      const el = document.querySelector<HTMLElement>(
        '[data-slot="popover-content"]'
      )
      expect(el?.querySelector('button[data-day="2026-12-10"]')).not.toBeNull()
      return el!
    })
    expect(dayToFocus(popup2)).toHaveAttribute("data-day", "2026-12-10")
  })

  it("P1-15: end-only DateRangeField highlights and focuses the set day, enters range-completion mode, and completes in one click", async () => {
    const onChange = vi.fn()
    render(
      <DateRangeField
        aria-label="Updated"
        direction="past"
        today="2026-12-05"
        value={{ from: "", to: "2026-12-04" }}
        onChange={onChange}
      />
    )
    const trigger = screen.getByRole("button", {
      name: "Updated: ... – 04 Dec 2026",
    })
    expect(trigger).toHaveTextContent("... – 04 Dec 2026")

    fireEvent.click(trigger)
    await waitFor(() => {
      const day04 = document.querySelector<HTMLButtonElement>(
        'button[data-day="2026-12-04"]'
      )
      expect(day04).not.toBeNull()
      expect(day04).toHaveAttribute("data-selected-single", "true")
    })
    expect(document.querySelector('[data-picking-end="true"]')).not.toBeNull()
    await waitFor(() =>
      expect(document.activeElement).toHaveAttribute("data-day", "2026-12-04")
    )

    // Clicking an earlier day completes the range and enables Apply.
    fireEvent.click(
      document.querySelector<HTMLButtonElement>(
        'button[data-day="2026-12-01"]'
      )!
    )
    expect(document.querySelector('[data-picking-end="true"]')).toBeNull()
    expect(
      document.querySelector<HTMLButtonElement>('button[data-day="2026-12-01"]')
    ).toHaveAttribute("data-range-start", "true")
    expect(
      document.querySelector<HTMLButtonElement>('button[data-day="2026-12-04"]')
    ).toHaveAttribute("data-range-end", "true")
    const applyBtn = screen.getByRole("button", { name: "Apply" })
    expect(applyBtn).not.toBeDisabled()
    fireEvent.click(applyBtn)
    expect(onChange).toHaveBeenCalledWith({
      from: "2026-12-01",
      to: "2026-12-04",
    })

    // Previous-month end-only range focuses 2026-11-15, not outside-month today 2026-12-05.
    cleanup()
    render(
      <DateRangeField
        aria-label="Updated"
        direction="past"
        today="2026-12-05"
        value={{ from: "", to: "2026-11-15" }}
        onChange={onChange}
      />
    )
    const novTrigger = screen.getByRole("button", {
      name: "Updated: ... – 15 Nov 2026",
    })
    novTrigger.focus()
    fireEvent.click(novTrigger)
    await waitFor(() => {
      const day15 = document.querySelector<HTMLButtonElement>(
        'button[data-day="2026-11-15"]'
      )
      expect(day15).not.toBeNull()
      expect(day15).toHaveAttribute("data-selected-single", "true")
    })
    await waitFor(() =>
      expect(document.activeElement).toHaveAttribute("data-day", "2026-11-15")
    )
  })

  it("P1-17: DateRangeField auto-closes its popover via useDatePopoverLayout when resize pushes its trigger off-screen", () => {
    const origInnerHeight = window.innerHeight
    Object.defineProperty(window, "innerHeight", {
      configurable: true,
      writable: true,
      value: 844,
    })
    let triggerRect = {
      top: 320,
      bottom: 360,
      left: 32,
      right: 226,
      width: 194,
      height: 40,
      x: 32,
      y: 320,
      toJSON: () => ({}),
    }
    const rafCallbacks: FrameRequestCallback[] = []
    const rafSpy = vi
      .spyOn(window, "requestAnimationFrame")
      .mockImplementation((cb) => {
        rafCallbacks.push(cb)
        return rafCallbacks.length
      })
    const cancelSpy = vi
      .spyOn(window, "cancelAnimationFrame")
      .mockImplementation(() => {})

    try {
      render(
        <div data-slot="main-scroll">
          <DateRangeField
            aria-label="Window"
            value={{ from: "2026-11-10", to: "2026-11-18" }}
            today="2026-11-18"
          />
        </div>
      )
      const trigger = screen.getByRole("button", {
        name: /Window: 10.*18 Nov 2026/,
      })
      const main = document.querySelector<HTMLElement>(
        '[data-slot="main-scroll"]'
      )!
      vi.spyOn(trigger, "getBoundingClientRect").mockImplementation(
        () => triggerRect
      )
      vi.spyOn(main, "getBoundingClientRect").mockReturnValue({
        top: 48,
        bottom: 844,
        left: 0,
        right: 390,
        width: 390,
        height: 796,
        x: 0,
        y: 48,
        toJSON: () => ({}),
      })

      fireEvent.click(trigger)
      expect(trigger).toHaveAttribute("aria-expanded", "true")

      // Resize keeps trigger visible -> popover stays open.
      act(() => {
        window.dispatchEvent(new Event("resize"))
        while (rafCallbacks.length) rafCallbacks.shift()!(0)
      })
      expect(trigger).toHaveAttribute("aria-expanded", "true")

      // Resize pushes trigger below viewport (top=1021 >= clipBottom=844) -> closes cleanly.
      triggerRect = {
        ...triggerRect,
        top: 1021,
        bottom: 1061,
        y: 1021,
      }
      act(() => {
        window.dispatchEvent(new Event("resize"))
        while (rafCallbacks.length) rafCallbacks.shift()!(0)
      })
      expect(trigger).toHaveAttribute("aria-expanded", "false")
    } finally {
      rafSpy.mockRestore()
      cancelSpy.mockRestore()
      Object.defineProperty(window, "innerHeight", {
        configurable: true,
        writable: true,
        value: origInnerHeight,
      })
    }
  })
})

it.each([
  ["DateField", <DateField key="1" aria-label="Due" value="2026-11-18" today="2026-11-18" />],
  [
    "DateTimeField",
    <DateTimeField key="2" id="due" label="Due" value="2026-11-18T09:00" today="2026-11-18" onChange={() => {}} />,
  ],
  [
    "DateRangeField",
    <DateRangeField key="3" aria-label="Due" value={{ from: "2026-11-17", to: "2026-11-18" }} today="2026-11-18" />,
  ],
])("%s: presets, days, Apply in the order of Tab", async (_, field) => {
  render(field)
  fireEvent.click(screen.getByRole("button", { name: /^Due( day)?:/ }))
  await waitFor(() =>
    expect(document.activeElement).toHaveAttribute("data-day")
  )
  const stops = [
    ...document.querySelectorAll<HTMLButtonElement>(
      "[data-slot=unified-calendar] button:not(:disabled,[tabindex='-1'])"
    ),
  ]
  const day = stops.indexOf(document.activeElement as HTMLButtonElement)
  expect(stops[day + 1]).toHaveTextContent("Apply")
  expect(stops[0].closest("[data-slot=calendar-presets]")).not.toBeNull()
})
