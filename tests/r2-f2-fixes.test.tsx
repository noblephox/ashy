import { readFileSync } from "node:fs"
import { join } from "node:path"
import * as React from "react"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { listExecutions, resetFleetStore } from "@/app/demo/_lib/fleet-store"
import { DateRangeField } from "@/components/kit/date-range-field"
import { FilterBar, FilterField } from "@/components/kit/filter-bar"
import {
  QueryFilters,
  type QueryFilterField,
} from "@/components/kit/query-filters"
import { defaultSortOptions } from "@/components/kit/table-core"
import { Time } from "@/components/kit/time"
import type { FilterRule } from "@/lib/filter-engine"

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
  resetFleetStore()
  window.matchMedia = originalMatchMedia
})

describe("r2 F2 fixes", () => {
  it("P1-4: QueryFilters date value segments use valueOnly (no duplicate icon/chevron, muted placeholder, tone-matched hover/open bg)", () => {
    mockViewport(true)
    type Row = { id: string; firedAt: string }
    const fields: QueryFilterField<Row>[] = [
      { id: "firedAt", label: "Fired", kind: "date" },
    ]
    const rules: FilterRule[] = [
      { id: "r1", field: "firedAt", operator: "is", values: [] },
      {
        id: "r2",
        field: "firedAt",
        operator: "between",
        values: ["2026-12-01", "2026-12-05"],
      },
    ]

    const { container } = render(
      <QueryFilters fields={fields} rules={rules} onChange={() => {}} />
    )

    const values = container.querySelectorAll<HTMLElement>(
      '[data-slot="filter-value"]'
    )
    expect(values).toHaveLength(2)

    // Unset single date segment
    const unsetVal = values[0]!
    expect(unsetVal.querySelectorAll("svg")).toHaveLength(0)
    expect(unsetVal.className).toContain("hover:bg-control-hover")
    expect(unsetVal.className).toContain(
      "has-[[aria-expanded=true]]:bg-control-hover"
    )
    expect(unsetVal.querySelector("span")?.className).toContain(
      "text-muted-foreground"
    )

    // Active range date segment
    const activeVal = values[1]!
    expect(activeVal.querySelectorAll("svg")).toHaveLength(0)
    expect(activeVal.className).toContain("hover:bg-control-set-hover")
    expect(activeVal.className).toContain(
      "has-[[aria-expanded=true]]:bg-control-set-hover"
    )
    expect(activeVal.textContent).toContain("01–05 Dec 2026")
  })

  it("C2-4: DateRangeField displays end-only ?to= ranges symmetrically with start-only ?from= ranges", () => {
    mockViewport(true)
    const { rerender } = render(
      <FilterField id="act-date" label="Date" active onClear={() => {}}>
        <DateRangeField
          id="act-date"
          labelledBy="act-date-label"
          today="2026-12-05"
          value={{ from: "", to: "2026-12-04" }}
          onChange={() => {}}
        />
      </FilterField>
    )

    const btn = document.getElementById("act-date")!
    expect(btn.textContent).toContain("... – 04 Dec 2026")
    expect(btn).toHaveAttribute("aria-label", "Date: ... – 04 Dec 2026")

    rerender(
      <FilterField id="act-date" label="Date" active onClear={() => {}}>
        <DateRangeField
          id="act-date"
          labelledBy="act-date-label"
          today="2026-12-05"
          value={{ from: "2026-12-04", to: "" }}
          onChange={() => {}}
        />
      </FilterField>
    )
    expect(btn.textContent).toContain("04 Dec 2026 – ...")
    expect(btn).toHaveAttribute("aria-label", "Date: 04 Dec 2026 – ...")

    // Malformed end-only date falls back cleanly to unset label
    rerender(
      <FilterField id="act-date" label="Date" active onClear={() => {}}>
        <DateRangeField
          id="act-date"
          labelledBy="act-date-label"
          today="2026-12-05"
          value={{ from: "", to: "not-a-date" }}
          onChange={() => {}}
        />
      </FilterField>
    )
    expect(btn.textContent).toContain("Date")
    expect(btn).not.toHaveAttribute("aria-label")
  })

  it("P6-8 / S3-4B: phone FilterBar drawer separates DrawerHeader, scrollable fields, and bottom-pinned DrawerFooter cleanly", () => {
    mockViewport(false)
    render(
      <FilterBar active={0} onClear={() => {}}>
        <FilterField id="f-status" label="Status" active={false}>
          <button type="button" id="f-status">
            Status
          </button>
        </FilterField>
      </FilterBar>
    )

    fireEvent.click(screen.getByRole("button", { name: "Filters" }))
    const popup = document.querySelector<HTMLElement>(
      '[data-slot="drawer-popup"]'
    )!
    const header = popup.querySelector<HTMLElement>(
      '[data-slot="drawer-header"]'
    )!
    const body = header.nextElementSibling as HTMLElement
    const footer = popup.querySelector<HTMLElement>(
      '[data-slot="drawer-footer"]'
    )!

    expect(header.className).toContain("py-3")
    expect(header.className).toContain("border-b")
    expect(body.className).toContain("py-4")
    expect(body.nextElementSibling).toBe(footer)
    expect(footer.className).toContain("border-t")
    expect(footer.className).toContain("mt-auto")
    expect(footer.className).not.toContain("border-b")
  })

  it("T1-8: executions signed sort works without dir and matches /demo/items encoding", () => {
    const asc = listExecutions({ sort: "service" })
    const desc = listExecutions({ sort: "-service" })
    const def = listExecutions({ sort: "-firedAt" })
    const none = listExecutions({ sort: "none" })

    expect(
      asc.items[0]!.service.localeCompare(desc.items[0]!.service)
    ).toBeLessThan(0)
    expect(none.items.map((e) => e.key)).toEqual(def.items.map((e) => e.key))

    const screenSrc = readFileSync(
      join(process.cwd(), "app/demo/(ashy)/_components/executions-screen.tsx"),
      "utf8"
    )
    expect(screenSrc).toContain('sort: "-firedAt"')
    expect(screenSrc).toContain("defaultSort={EXECUTION_FILTER_DEFAULTS.sort}")
    expect(screenSrc).not.toContain('dir: "desc"')

    const routeSrc = readFileSync(
      join(process.cwd(), "app/mock-backend/[...path]/route.ts"),
      "utf8"
    )
    expect(routeSrc).not.toContain(
      'dir: sp.get("dir") === "asc" ? "asc" : "desc"'
    )
  })

  it("M1-6: defaultSortOptions labels right-aligned timestamp columns (desc)/(asc) instead of (high)/(low)", () => {
    type Row = { at: string; count: number }
    const rows: Row[] = [{ at: "2026-12-05T10:00:00Z", count: 42 }]

    // Auto-detected from <Time> cell even without explicit numeric: false
    const detected = defaultSortOptions(
      [
        {
          id: "count",
          header: "Count",
          align: "end",
          sortable: true,
          sort: "count",
          cell: (r) => String(r.count),
        },
        {
          id: "at",
          header: "When",
          align: "end",
          sortable: true,
          sort: "at",
          sortFirst: "desc",
          cell: (r) => <Time iso={r.at} mode="ago" />,
        },
      ],
      { rows }
    )
    expect(detected).toEqual([
      { value: "-count", label: "Count (highest)" },
      { value: "count", label: "Count (lowest)" },
      { value: "-at", label: "When (newest)" },
      { value: "at", label: "When (oldest)" },
    ])

    // Explicit numeric: false holds even when rows is empty
    const emptyRows = defaultSortOptions(
      [
        {
          id: "at",
          header: "When",
          align: "end",
          numeric: false,
          sortable: true,
          sort: "at",
          sortFirst: "desc",
          cell: (r: Row) => <Time iso={r.at} mode="ago" />,
        },
      ],
      { rows: [] }
    )
    expect(emptyRows).toEqual([
      { value: "-at", label: "When (newest)" },
      { value: "at", label: "When (oldest)" },
    ])
  })
})
