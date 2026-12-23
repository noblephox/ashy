import { createElement as h } from "react"
import { act } from "@testing-library/react"
import { hydrateRoot } from "react-dom/client"
import { renderToString } from "react-dom/server"
import { afterEach, describe, expect, it, vi } from "vitest"

import {
  FilterBar,
  FilterField,
  FilterToggle,
} from "@/components/kit/filter-bar"
import { QueryFilters } from "@/components/kit/query-filters"
import {
  filterOrderBeforePaintScript,
  orderFilterBar,
} from "@/lib/filter-order"

/**
 * jsdom has no layout: give each element a fixed width and the bar a gap, the
 * way the browser would measure them.
 */
function sized<T extends HTMLElement>(el: T, width: number): T {
  el.getBoundingClientRect = () =>
    ({
      width,
      height: 32,
      top: 0,
      left: 0,
      right: width,
      bottom: 32,
      x: 0,
      y: 0,
      toJSON() {},
    }) as DOMRect
  return el
}

function makeBar(barWidth: number, pillWidths: number[], resetWidth = 80) {
  const bar = sized(document.createElement("div"), barWidth)
  bar.setAttribute("data-slot", "filter-bar")
  bar.style.columnGap = "8px"
  bar.style.display = "flex"
  const search = sized(document.createElement("div"), 312)
  search.setAttribute("data-slot", "filter-search")
  bar.appendChild(search)
  const pills = document.createElement("div")
  pills.setAttribute("data-slot", "filter-pills")
  for (const w of pillWidths)
    pills.appendChild(sized(document.createElement("div"), w))
  bar.appendChild(pills)
  const slot = sized(document.createElement("div"), resetWidth)
  slot.setAttribute("data-slot", "filter-reset-slot")
  bar.appendChild(slot)
  document.body.appendChild(bar)
  const orders = () => [
    search.style.order,
    ...Array.from(pills.children).map((p) => (p as HTMLElement).style.order),
  ]
  return { bar, slot, orders }
}

afterEach(() => {
  document.body.innerHTML = ""
})

describe("orderFilterBar", () => {
  it("keeps the pills that fit beside Reset on row 1 and wraps the rest below it", () => {
    // Room beside Reset: 1000 - 80 - 8 = 912. Search + 120 + 120 + 300 with
    // gaps is 876 and fits; the 200 pill would make it 1084.
    const { bar, slot, orders } = makeBar(1000, [120, 120, 300, 200, 90])
    orderFilterBar(bar, true)
    expect(orders()).toEqual(["0", "0", "0", "0", "2", "2"])
    expect(slot.style.order).toBe("1")
  })

  it("reorders nothing when everything fits on one row", () => {
    const { bar, slot, orders } = makeBar(1400, [120, 120, 120])
    orderFilterBar(bar, true)
    expect(orders()).toEqual(["", "", "", ""])
    expect(slot.style.order).toBe("")
  })

  it("adds sub-pixel widths exactly, so a row that rounds to fit but doesn't stays honest", () => {
    // offsetWidth would round each 100.4 down to 100 and find room for all four.
    const { bar, slot, orders } = makeBar(
      312 + 8 + 4 * 100.4 + 3 * 8 + 8 + 80 + 1,
      [100.4, 100.4, 100.4, 100.4, 50]
    )
    orderFilterBar(bar, true)
    expect(slot.style.order).toBe("1")
    expect(orders().filter((o) => o === "0")).toHaveLength(5)
    // Shrink the bar by 2px: the fourth pill no longer fits beside Reset.
    sized(bar, 312 + 8 + 4 * 100.4 + 3 * 8 + 8 + 80 - 1)
    orderFilterBar(bar, true)
    expect(orders()).toEqual(["0", "0", "0", "0", "2", "2"])
  })

  it("clears every order when inactive (phone) or when Reset's slot is hidden", () => {
    const { bar, slot, orders } = makeBar(1000, [120, 120, 300, 200, 90])
    orderFilterBar(bar, true)
    orderFilterBar(bar, false)
    expect(orders().every((o) => o === "")).toBe(true)
    expect(slot.style.order).toBe("")

    orderFilterBar(bar, true)
    slot.style.display = "none"
    orderFilterBar(bar, true)
    expect(orders().every((o) => o === "")).toBe(true)
  })
})

describe("filterOrderBeforePaintScript", () => {
  it("stands alone: the inline script orders a server-rendered bar before React runs", async () => {
    const { slot, orders } = makeBar(1000, [120, 120, 300, 200, 90])
    // Run the exact string the root layout inlines, in the page's scope.
    new Function(filterOrderBeforePaintScript())()
    await new Promise((resolve) => requestAnimationFrame(() => resolve(null)))
    expect(slot.style.order).toBe("1")
    expect(orders()).toEqual(["0", "0", "0", "0", "2", "2"])
    window.dispatchEvent(new Event("load"))
  })

  it("still orders a bar React reveals after the load event (streamed, busy machine)", async () => {
    // In React's hidden streaming holder: not laid out yet.
    const { bar, slot, orders } = makeBar(1000, [120, 120, 300, 200, 90])
    sized(bar, 0)
    new Function(filterOrderBeforePaintScript())()
    window.dispatchEvent(new Event("load"))
    expect(slot.style.order).toBe("")
    // The reveal: laid out now, and a DOM change for the watcher to see.
    sized(bar, 1000)
    document.body.appendChild(document.createElement("span"))
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(slot.style.order).toBe("1")
    expect(orders()).toEqual(["0", "0", "0", "0", "2", "2"])
  })
})

describe("hydration after the first-paint script", () => {
  const noop = () => {}
  const pills = h(
    FilterBar,
    { active: 0, onClear: noop, search: h("input"), children: null },
    h(FilterField, {
      id: "status",
      label: "Status",
      active: false,
      onClear: noop,
      children: h("button", { id: "status" }),
    }),
    h(FilterToggle, {
      checked: false,
      onCheckedChange: noop,
      children: "Attention",
    })
  )
  const rules = h(QueryFilters, {
    fields: [
      {
        id: "level",
        label: "Level",
        kind: "select",
        options: [{ value: "ok", label: "Ok" }],
      },
    ],
    rules: [{ id: "r1", field: "level", operator: "is", values: ["ok"] }],
    onChange: noop,
  })

  it.each([
    ["FilterBar", pills, 4],
    ["QueryFilters", rules, 3],
  ])(
    "%s: the order it sets is no hydration mismatch",
    async (_, element, count) => {
      const box = document.createElement("div")
      box.innerHTML = renderToString(element)
      document.body.appendChild(box)
      const bar = box.querySelector('[data-slot="filter-bar"]')!
      const ordered = Array.from(
        bar.querySelectorAll<HTMLElement>(
          ':scope > [data-slot="filter-search"], :scope > [data-slot="filter-pills"] > *, :scope > [data-slot="filter-reset-slot"]'
        )
      )
      expect(ordered).toHaveLength(count)
      for (const el of ordered) el.style.order = "2"
      const errors = vi.spyOn(console, "error").mockImplementation(noop)
      const root = await act(async () => hydrateRoot(box, element))
      const said = errors.mock.calls.map((call) => String(call[0]))
      errors.mockRestore()
      await act(async () => root.unmount())
      expect(said.filter((text) => /hydrat/i.test(text))).toEqual([])
    }
  )
})
