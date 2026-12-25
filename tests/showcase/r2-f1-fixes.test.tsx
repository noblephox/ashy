import * as React from "react"
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { listExecutions, resetFleetStore } from "@/app/demo/_lib/fleet-store"
import {
  listActivity,
  listItems,
  normalizeDayBounds,
  resetDemoStore,
} from "@/app/demo/_lib/store"
import {
  FilterBar,
  FilterField,
  FilterToggle,
} from "@/components/kit/filter-bar"
import { ListTable, type ListColumn } from "@/components/kit/list-table"
import {
  QueryFilters,
  type QueryFilterField,
} from "@/components/kit/query-filters"
import { SearchInput } from "@/components/kit/search-input"
import {
  computeFieldFacetCounts,
  filterRows,
  type FilterRule,
} from "@/lib/filter-engine"

const originalMatchMedia = window.matchMedia

function mockViewport(isDesktop: boolean) {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: query.includes("min-width: 640px") ? isDesktop : false,
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }))
}

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  window.matchMedia = originalMatchMedia
})

describe("r2 F1 fixes", () => {
  it("C1-2: clicking FilterBar Reset within the SearchInput debounce window clears text and cancels pending onChange", () => {
    vi.useFakeTimers()
    mockViewport(true)
    const onQueryChange = vi.fn()

    function Harness() {
      const [q, setQ] = React.useState("")
      const [status, setStatus] = React.useState("active")
      return (
        <FilterBar
          active={(q ? 1 : 0) + (status ? 1 : 0)}
          onClear={() => {
            setQ("")
            setStatus("")
          }}
          search={
            <SearchInput
              id="c1-2-search"
              aria-label="Search"
              value={q}
              onChange={(next) => {
                onQueryChange(next)
                setQ(next)
              }}
              debounceMs={250}
            />
          }
        >
          <FilterField
            id="c1-2-status"
            label="Status"
            active={Boolean(status)}
            onClear={() => setStatus("")}
          >
            <button type="button" id="c1-2-status">
              {status || "Status"}
            </button>
          </FilterField>
        </FilterBar>
      )
    }

    render(<Harness />)
    const input = screen.getByRole("searchbox", { name: "Search" })
    fireEvent.change(input, { target: { value: "zzz_race" } })
    expect(input).toHaveValue("zzz_race")

    // Click Reset before the 250ms debounce fires.
    act(() => {
      vi.advanceTimersByTime(100)
    })
    fireEvent.click(screen.getByRole("button", { name: "Reset filters" }))
    expect(input).toHaveValue("")

    // After the debounce window elapses, stale "zzz_race" must never be emitted.
    act(() => {
      vi.advanceTimersByTime(400)
    })
    expect(onQueryChange).not.toHaveBeenCalled()
    expect(input).toHaveValue("")
  })

  it("C2-2: SearchInput ignores whitespace-only queries and preserves trailing spaces while typing", () => {
    vi.useFakeTimers()
    const onChange = vi.fn()

    function Harness() {
      const [q, setQ] = React.useState("")
      return (
        <SearchInput
          id="c2-2-search"
          aria-label="Search rules"
          value={q}
          onChange={(next) => {
            onChange(next)
            setQ(next)
          }}
          debounceMs={250}
        />
      )
    }

    render(<Harness />)
    const input = screen.getByRole("searchbox", { name: "Search rules" })
    const clearBtn = document.querySelector<HTMLButtonElement>(
      '[data-slot="clear-button"]'
    )!

    // Whitespace-only input does not activate the input, show clear, or emit.
    fireEvent.change(input, { target: { value: "   " } })
    expect(input).not.toHaveAttribute("data-active")
    expect(clearBtn).toHaveAttribute("tabindex", "-1")

    act(() => {
      vi.advanceTimersByTime(400)
    })
    expect(onChange).not.toHaveBeenCalled()

    // Multi-word typing emits trimmed value without eating the trailing space.
    fireEvent.change(input, { target: { value: "foo " } })
    expect(input).toHaveAttribute("data-active", "true")
    expect(clearBtn).toHaveAttribute("tabindex", "0")

    act(() => {
      vi.advanceTimersByTime(300)
    })
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange).toHaveBeenCalledWith("foo")
    expect(input).toHaveValue("foo ")
  })

  it("C1-4 / C2-1: phone Filters drawer Reset clears drawer fields without clearing SearchInput outside the drawer", () => {
    mockViewport(false)
    const fullClear = vi.fn()

    function Harness() {
      const [q, setQ] = React.useState("EU")
      const [status, setStatus] = React.useState("active")
      const [impact, setImpact] = React.useState(true)
      return (
        <FilterBar
          active={(q ? 1 : 0) + (status ? 1 : 0) + (impact ? 1 : 0)}
          onClear={() => {
            fullClear()
            setQ("")
            setStatus("")
            setImpact(false)
          }}
          search={
            <SearchInput
              id="c2-1-search"
              aria-label="Search groups"
              value={q}
              onChange={setQ}
            />
          }
        >
          <FilterField
            id="c2-1-status"
            label="Status"
            active={Boolean(status)}
            onClear={() => setStatus("")}
          >
            <button type="button" id="c2-1-status">
              {status || "Status"}
            </button>
          </FilterField>
          <FilterToggle checked={impact} onCheckedChange={setImpact}>
            High impact
          </FilterToggle>
        </FilterBar>
      )
    }

    render(<Harness />)
    const trigger = screen.getByRole("button", { name: "Filters, 2 set" })
    fireEvent.click(trigger)

    const sheet = document.querySelector<HTMLElement>(
      '[data-slot="drawer-popup"]'
    )!
    const drawerReset = within(sheet).getByRole("button", { name: "Reset" })
    fireEvent.click(drawerReset)

    // Full-bar onClear was NOT called; close drawer and verify search stays "EU".
    fireEvent.click(within(sheet).getByRole("button", { name: "Done" }))
    expect(fullClear).not.toHaveBeenCalled()
    expect(screen.getByRole("searchbox", { name: "Search groups" })).toHaveValue(
      "EU"
    )
    expect(screen.getByRole("button", { name: "Filters" })).toBeInTheDocument()
  })

  it("C1-4 / C2-1 (QueryFilters): phone drawer Reset clears QueryFilters rules without clearing leading SearchInput", () => {
    mockViewport(false)
    const fullClear = vi.fn()
    type Row = { id: string; region: string }
    const fields: QueryFilterField<Row>[] = [
      {
        id: "region",
        label: "Region",
        kind: "select",
        options: [{ value: "US-EAST", label: "US-EAST" }],
      },
    ]

    function Harness() {
      const [q, setQ] = React.useState("us")
      const [rules, setRules] = React.useState<FilterRule[]>([
        { id: "r1", field: "region", operator: "is", values: ["US-EAST"] },
      ])
      return (
        <QueryFilters
          fields={fields}
          rules={rules}
          onChange={setRules}
          active={(q ? 1 : 0) + rules.length}
          onClear={() => {
            fullClear()
            setQ("")
            setRules([])
          }}
          leading={
            <SearchInput
              id="c1-4-qf-search"
              aria-label="Search executions"
              value={q}
              onChange={setQ}
            />
          }
        />
      )
    }

    render(<Harness />)
    fireEvent.click(screen.getByRole("button", { name: "Filters, 1 set" }))
    const sheet = document.querySelector<HTMLElement>(
      '[data-slot="drawer-popup"]'
    )!
    fireEvent.click(within(sheet).getByRole("button", { name: "Reset" }))
    fireEvent.click(within(sheet).getByRole("button", { name: "Done" }))

    expect(fullClear).not.toHaveBeenCalled()
    expect(
      screen.getByRole("searchbox", { name: "Search executions" })
    ).toHaveValue("us")
    expect(screen.getByRole("button", { name: "Filters" })).toBeInTheDocument()
  })

  it("C1-5: multiple QueryFilters rules on the same field reflect sibling rules in facet counts", () => {
    type Row = { id: string; region: string }
    const rows: Row[] = [
      { id: "1", region: "US-EAST" },
      { id: "2", region: "US-EAST" },
      { id: "3", region: "EU-WEST" },
      { id: "4", region: "AP-SOUTH" },
    ]
    const fields: QueryFilterField<Row>[] = [
      {
        id: "region",
        label: "Region",
        kind: "select",
        options: [
          { value: "US-EAST", label: "US-EAST" },
          { value: "EU-WEST", label: "EU-WEST" },
          { value: "AP-SOUTH", label: "AP-SOUTH" },
        ],
      },
    ]
    const rules: FilterRule[] = [
      { id: "r1", field: "region", operator: "is_not", values: ["US-EAST"] },
      { id: "r2", field: "region", operator: "is", values: ["US-EAST"] },
    ]

    const result = filterRows(rows, rules, fields)
    expect(result.rows).toHaveLength(0)
    // Chip 1 excludes itself -> only chip 2 (region is US-EAST) applies.
    expect(result.ruleCounts["r1"]).toEqual({ "US-EAST": 2 })
    // Chip 2 excludes itself -> chip 1 (region is not US-EAST) applies, so US-EAST is 0.
    expect(result.ruleCounts["r2"]).toEqual({ "EU-WEST": 1, "AP-SOUTH": 1 })
    expect(
      computeFieldFacetCounts(rows, rules, fields[0], fields, "r2")
    ).toEqual({ "EU-WEST": 1, "AP-SOUTH": 1 })

    // Verify backend listExecutions returns per-rule facets for the same-field case.
    resetFleetStore()
    const execRes = listExecutions({
      filter: "region:is_not:US-EAST;region:is:US-EAST",
    })
    expect(execRes.total).toBe(0)
    expect(execRes.ruleFacets?.[1]?.["US-EAST"] ?? 0).toBe(0)
    expect(execRes.ruleFacets?.[1]?.["EU-WEST"]).toBe(80)
    expect(execRes.ruleFacets?.[1]?.["AP-SOUTH"]).toBe(80)

    // Verify QueryFilters UI renders count 0 on the second chip's US-EAST option.
    render(
      <QueryFilters
        fields={fields}
        rules={rules}
        onChange={() => {}}
        rows={rows}
      />
    )
    const chips = document.querySelectorAll('[data-slot="filter-chip"]')
    fireEvent.click(
      within(chips[1] as HTMLElement).getByRole("button", {
        name: /^Region value:/,
      })
    )
    expect(
      screen.getByRole("option", { name: "US-EAST, 0" })
    ).toBeInTheDocument()
    expect(
      screen.getByRole("option", { name: "EU-WEST, 1" })
    ).toBeInTheDocument()
    expect(
      screen.getByRole("option", { name: "AP-SOUTH, 1" })
    ).toBeInTheDocument()
  })

  it("C1-6: MobileSort displays the column's derived sort label instead of Custom when active sort is omitted from sortOptions", () => {
    mockViewport(false)
    type Row = { id: string; name: string; status: string }
    const columns: ListColumn<Row>[] = [
      { id: "name", header: "Name", sort: "name", cell: (r) => r.name },
      { id: "status", header: "Status", sort: "status", cell: (r) => r.status },
    ]
    const { container } = render(
      <ListTable
        label="Items"
        columns={columns}
        rows={[
          { id: "1", name: "alpha", status: "active" },
          { id: "2", name: "beta", status: "active" },
        ]}
        getRowId={(r) => r.id}
        sort="status"
        sortOptions={[{ value: "name", label: "Name (A–Z)" }]}
        onSortChange={() => {}}
        empty="none"
      />
    )
    const combo = within(
      container.querySelector('[data-slot="table-mobile-controls"]') as HTMLElement
    ).getByRole("button", { name: /^Sort/ })
    expect(combo).toHaveTextContent("Status (A–Z)")
    expect(combo).not.toHaveTextContent("Custom")
  })

  it("C2-3: inverted date range bounds normalize identically to ordered bounds in store listActivity and listItems", () => {
    resetDemoStore()
    expect(normalizeDayBounds("2026-12-05", "2026-12-01")).toEqual([
      "2026-12-01",
      "2026-12-05",
    ])
    const orderedActivity = listActivity({
      from: "2026-12-01",
      to: "2026-12-05",
    })
    const invertedActivity = listActivity({
      from: "2026-12-05",
      to: "2026-12-01",
    })
    expect(orderedActivity.total).toBeGreaterThan(0)
    expect(invertedActivity.total).toBe(orderedActivity.total)

    const orderedItems = listItems({ from: "2026-12-01", to: "2026-12-05" })
    const invertedItems = listItems({ from: "2026-12-05", to: "2026-12-01" })
    expect(orderedItems.total).toBeGreaterThan(0)
    expect(invertedItems.total).toBe(orderedItems.total)
  })

  it("P3-10: FilterToggle width-locks label with an aria-hidden font-medium sizer without duplicating accessible name", () => {
    const { container } = render(
      <FilterToggle id="p3-10-toggle" checked={false} onCheckedChange={() => {}}>
        Attention
      </FilterToggle>
    )
    const label = container.querySelector('[data-slot="filter-toggle"]')!
    const grid = label.querySelector("span.inline-grid")
    expect(grid).not.toBeNull()
    const sizer = grid?.querySelector('[aria-hidden="true"]')
    expect(sizer).not.toBeNull()
    expect(sizer?.className).toContain("invisible")
    expect(sizer?.className).toContain("font-medium")
    expect(screen.getByRole("checkbox", { name: "Attention" })).toBeInTheDocument()
  })
})
