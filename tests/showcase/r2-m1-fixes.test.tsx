import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { act, fireEvent, render, screen, within } from "@testing-library/react"
import { useState } from "react"
import { afterEach, describe, expect, it, vi } from "vitest"

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
}))

vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => undefined }),
}))

import ActivityLoading from "@/app/demo/(ashy)/activity/loading"
import DemoLiveStreamLoading from "@/app/demo/(ashy)/stream/loading"
import { BulkButton } from "@/components/kit/bulk-bar"
import { DataTable, type Columns } from "@/components/kit/data-table"
import { ListTable, type ListColumn } from "@/components/kit/list-table"
import { RelativeTime, Time } from "@/components/kit/time"
import { useColumnWidthsSeen } from "@/hooks/use-column-widths-seen"
import { useRowSelection } from "@/hooks/use-row-selection"

type Row = { id: string; name: string; count: number }

const ROWS: Row[] = [
  { id: "r1", name: "alpha-service", count: 10 },
  { id: "r2", name: "beta-service", count: 25 },
]

const COLUMNS: ListColumn<Row>[] = [
  {
    id: "name",
    header: "Name",
    hideable: false,
    wrap: "clamp-2",
    cell: (row) => row.name,
  },
  {
    id: "count",
    header: "Count",
    align: "end",
    width: "fit",
    cell: (row) => String(row.count),
  },
]

function asPhone() {
  vi.stubGlobal(
    "matchMedia",
    (query: string) =>
      ({
        matches: !query.includes("min-width"),
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
      }) as unknown as MediaQueryList
  )
}

afterEach(() => vi.unstubAllGlobals())

describe("r2 M1 & P6-4 table mode-switch guards", () => {
  it("P6-4: Escape defers to an open Tooltip before exiting Select Mode", () => {
    function Harness() {
      const selection = useRowSelection()
      return (
        <ListTable
          label="Services"
          columns={COLUMNS}
          rows={ROWS}
          getRowId={(r) => r.id}
          selection={selection}
          bulkActions={() => <BulkButton onClick={() => {}}>Pause</BulkButton>}
          empty="No rows."
        />
      )
    }

    const { container } = render(<Harness />)
    fireEvent.contextMenu(container.querySelector("tbody tr")!)
    expect(
      screen.getByRole("table", { name: "Services" })
    ).toHaveAttribute("data-select-mode", "true")
    expect(
      screen.getByRole("checkbox", { name: "Select alpha-service" })
    ).toHaveAttribute("aria-checked", "true")

    const tooltip = document.createElement("div")
    tooltip.setAttribute("data-slot", "tooltip-content")
    tooltip.setAttribute("data-open", "")
    document.body.appendChild(tooltip)
    try {
      // First Escape while a tooltip is open must keep Select Mode and selection intact.
      fireEvent.keyDown(document.body, { key: "Escape" })
      expect(
        screen.getByRole("table", { name: "Services" })
      ).toHaveAttribute("data-select-mode", "true")
      expect(
        screen.getByRole("checkbox", { name: "Select alpha-service" })
      ).toHaveAttribute("aria-checked", "true")

      // Once the tooltip closes (data-open removed), Escape exits Select Mode.
      tooltip.removeAttribute("data-open")
      fireEvent.keyDown(document.body, { key: "Escape" })
      expect(screen.queryAllByRole("checkbox")).toHaveLength(0)
    } finally {
      tooltip.remove()
    }
  })

  it("M1-3: mobile in-table loading skeleton matches SkeletonTable rows, hairlines, and line count", () => {
    asPhone()
    const { container, rerender } = render(
      <ListTable
        label="Services"
        columns={COLUMNS}
        rows={[]}
        getRowId={(r) => r.id}
        loading
        empty="No rows."
      />
    )
    const defaultRows = container.querySelectorAll(
      '[data-slot="skeleton-phone-row"]'
    )
    expect(defaultRows).toHaveLength(6)
    expect(defaultRows[0].parentElement).toHaveClass("divide-y")
    expect(defaultRows[0].parentElement).not.toHaveClass("p-3")
    expect(defaultRows[0].querySelectorAll('[data-slot="skeleton"]')).toHaveLength(
      2
    )

    rerender(
      <ListTable
        label="Activity"
        columns={COLUMNS}
        rows={[]}
        getRowId={(r) => r.id}
        loading
        mobileSkeletonLines={3}
        empty="No rows."
      />
    )
    const threeLineRows = container.querySelectorAll(
      '[data-slot="skeleton-phone-row"]'
    )
    expect(threeLineRows).toHaveLength(6)
    // Still two quiet bars; the row itself is the real one, with a longer name.
    expect(
      threeLineRows[0].querySelectorAll('[data-slot="skeleton"]')
    ).toHaveLength(2)
    expect(
      threeLineRows[0].querySelector('[data-slot="phone-row"]')!.textContent!
        .length
    ).toBeGreaterThan(40)
  })

  it("M1-4: useColumnWidthsSeen locks wrappable/flexible columns after first measurement while allowing uncuttable columns to grow", () => {
    let current: Readonly<Record<string, number>> = {}
    let setNow: (next: Record<string, number>) => void = () => {}
    const locked = new Set(["service", "actor"])

    function Probe() {
      const [now, update] = useState<Record<string, number>>({})
      setNow = update
      current = useColumnWidthsSeen(now, locked)
      return null
    }

    render(<Probe />)
    // Empty start -> first real page initializes all columns.
    act(() => setNow({ service: 220, actor: 140, records: 88 }))
    expect(current).toEqual({ service: 220, actor: 140, records: 88 })

    // Subsequent sorted page with wider strings must not ratchet locked columns,
    // while uncuttable columns may still grow and newly shown columns initialize.
    act(() =>
      setNow({ service: 260, actor: 168, records: 104, target: 152 })
    )
    expect(current).toEqual({
      service: 220,
      actor: 140,
      records: 104,
      target: 152,
    })
  })

  it("M1-1 & M1-5: app/kit.css keeps EntityChip overflow:visible unlayered and scopes Select Mode clamp to data-select-clamp", () => {
    const css = readFileSync(resolve(process.cwd(), "app/kit.css"), "utf8")
    const baseEnd = css.indexOf("@utility cell-line")
    const chipRule =
      '[data-slot="table-cell"]\n  > [data-cell-wrap="truncate"]:has(\n    > :is([data-slot="entity-chip"], [data-slot="overflow-wrap"])\n  )'
    const chipAt = css.indexOf(chipRule)
    expect(chipAt).toBeGreaterThan(baseEnd)
    expect(css).toMatch(/^\[data-cell-wrap\]\[data-select-clamp="1"\] \{/m)
    // Starting from the table's state, such a rule restyles every cell.
    expect(css).not.toMatch(/\[data-select-mode="true"\]\s+\[data-cell-wrap/)
  })

  it("M1-7: Shift+F10/ContextMenu hands focus to [data-row-select] and clicking row body never focuses aria-hidden RowAction", () => {
    function RowHrefHarness() {
      const selection = useRowSelection()
      return (
        <ListTable
          label="Href services"
          columns={COLUMNS}
          rows={ROWS}
          getRowId={(r) => r.id}
          rowHref={(r) => `/services/${r.id}`}
          rowLabel={(r) => `Open ${r.name}`}
          selection={selection}
          bulkActions={() => <BulkButton onClick={() => {}}>Pause</BulkButton>}
          empty="No rows."
        />
      )
    }

    const { container, unmount } = render(<RowHrefHarness />)
    const firstLink = screen.getByRole("link", { name: "Open alpha-service" })
    firstLink.focus()
    expect(document.activeElement).toBe(firstLink)

    // Entering Select Mode via Shift+F10 moves focus to that row's checkbox, not document.body.
    fireEvent.keyDown(firstLink, { key: "F10", shiftKey: true })
    const cb1 = screen.getByRole("checkbox", { name: "Select alpha-service" })
    const cb2 = screen.getByRole("checkbox", { name: "Select beta-service" })
    expect(document.activeElement).toBe(cb1)

    // ArrowDown moves along the [data-row-select] checkbox track.
    fireEvent.keyDown(cb1, { key: "ArrowDown" })
    expect(document.activeElement).toBe(cb2)

    // Clicking the row body in Select Mode never focuses the aria-hidden overlay button;
    // mousedown prevents default focus and click hands focus to the row's checkbox.
    const row1 = container.querySelectorAll("tbody tr")[0]!
    const row1Overlay = row1.querySelector<HTMLButtonElement>("[data-row-link]")!
    expect(row1Overlay).toHaveAttribute("aria-hidden", "true")
    expect(fireEvent.mouseDown(row1Overlay)).toBe(false)
    fireEvent.click(row1Overlay)
    expect(document.activeElement).toBe(cb1)
    expect(document.activeElement).not.toHaveAttribute("aria-hidden", "true")

    // Pressing ArrowDown after clicking row body still navigates checkboxes.
    fireEvent.keyDown(document.activeElement!, { key: "ArrowDown" })
    expect(document.activeElement).toBe(cb2)
    unmount()

    // onRowOpen table without RowMenu: entering via ContextMenu key replaces the
    // opener button cleanly and focuses [data-row-select] instead of stranding
    // focus on an aria-hidden button.
    function RowOpenHarness() {
      const selection = useRowSelection()
      return (
        <ListTable
          label="Open services"
          columns={COLUMNS}
          rows={ROWS}
          getRowId={(r) => r.id}
          onRowOpen={() => {}}
          rowLabel={(r) => `Inspect ${r.name}`}
          selection={selection}
          bulkActions={() => <BulkButton onClick={() => {}}>Pause</BulkButton>}
          empty="No rows."
        />
      )
    }

    render(<RowOpenHarness />)
    const openBtn = screen.getByRole("button", { name: "Inspect alpha-service" })
    openBtn.focus()
    fireEvent.keyDown(openBtn, { key: "ContextMenu" })
    const openCb1 = screen.getByRole("checkbox", {
      name: "Select alpha-service",
    })
    expect(document.activeElement).toBe(openCb1)
    expect(document.activeElement).not.toHaveAttribute("aria-hidden", "true")
  })

  it("M1-8: DataTable does not override TableCore timestamp auto-detection for right-aligned Time columns", () => {
    asPhone()
    type EventRow = {
      id: string
      latencyMs: number
      at: string
      updatedAt: string
    }
    const eventRows: EventRow[] = [
      {
        id: "e1",
        latencyMs: 42,
        at: "2026-12-05T10:00:00Z",
        updatedAt: "2026-12-05T09:50:00Z",
      },
      {
        id: "e2",
        latencyMs: 118,
        at: "2026-12-05T11:00:00Z",
        updatedAt: "2026-12-05T10:50:00Z",
      },
    ]
    const cols: Columns<EventRow> = [
      {
        accessorKey: "latencyMs",
        header: "Latency",
        meta: { align: "end" },
        cell: ({ row }) => `${row.original.latencyMs}ms`,
      },
      {
        accessorKey: "at",
        header: "Time",
        meta: { align: "end" },
        cell: ({ row }) => <Time iso={row.original.at} mode="slot" />,
      },
      {
        accessorKey: "updatedAt",
        header: "Updated",
        meta: { align: "end" },
        cell: ({ row }) => <RelativeTime iso={row.original.updatedAt} />,
      },
    ]

    const { container } = render(
      <DataTable
        label="Events"
        columns={cols}
        data={eventRows}
        getRowId={(r) => r.id}
        empty="No events."
      />
    )
    const strip = container.querySelector(
      '[data-slot="table-mobile-controls"]'
    ) as HTMLElement
    fireEvent.click(within(strip).getByRole("button", { name: /^Sort/ }))

    expect(
      screen.getByRole("option", { name: "Latency (highest)" })
    ).toBeInTheDocument()
    expect(
      screen.getByRole("option", { name: "Latency (lowest)" })
    ).toBeInTheDocument()
    expect(
      screen.getByRole("option", { name: "Time (newest)" })
    ).toBeInTheDocument()
    expect(
      screen.getByRole("option", { name: "Time (oldest)" })
    ).toBeInTheDocument()
    expect(
      screen.getByRole("option", { name: "Updated (newest)" })
    ).toBeInTheDocument()
    expect(
      screen.getByRole("option", { name: "Updated (oldest)" })
    ).toBeInTheDocument()
    expect(screen.queryByRole("option", { name: "Time (highest)" })).toBeNull()
    expect(screen.queryByRole("option", { name: "Updated (highest)" })).toBeNull()
  })

  it("M1-9: /demo/stream route skeleton renders calm 2-line phone rows without fake Sort dropdown", async () => {
    const ui = await DemoLiveStreamLoading()
    const { container } = render(ui)
    expect(
      container.querySelector('[data-slot="skeleton-phone-sort"]')
    ).toBeNull()
    const phoneRows = container.querySelectorAll(
      '[data-slot="skeleton-phone-row"]'
    )
    expect(phoneRows).toHaveLength(20)
    expect(
      phoneRows[0].querySelectorAll('[data-slot="skeleton"]')
    ).toHaveLength(2)

    const streamScreenSrc = readFileSync(
      resolve(
        process.cwd(),
        "app/demo/(ashy)/_components/live-stream-screen.tsx"
      ),
      "utf8"
    )
    // A service with its message: two lines, the default.
    expect(streamScreenSrc).not.toContain("mobileSkeletonLines")
  })

  it("M1-10: Select Mode clamp minHeight re-measures on container resize and sidebar settle without column-visibility changes", () => {
    const observers: { cb: ResizeObserverCallback; targets: Set<Element> }[] =
      []
    class MockResizeObserver {
      cb: ResizeObserverCallback
      targets = new Set<Element>()
      constructor(cb: ResizeObserverCallback) {
        this.cb = cb
        observers.push(this)
      }
      observe(target: Element) {
        this.targets.add(target)
      }
      unobserve(target: Element) {
        this.targets.delete(target)
      }
      disconnect() {
        this.targets.clear()
      }
    }
    vi.stubGlobal("ResizeObserver", MockResizeObserver)

    const clampCols: ListColumn<Row>[] = [
      {
        id: "name",
        header: "Rule",
        hideable: false,
        wrap: "clamp-2",
        cell: (row) => (
          <div data-slot="name-line" className="cell-line">
            <span className="title-text">{row.name}</span>
            <span data-slot="tag">threshold</span>
          </div>
        ),
      },
      {
        id: "count",
        header: "Count",
        align: "end",
        width: "fit",
        cell: (row) => String(row.count),
      },
    ]

    function Harness() {
      const selection = useRowSelection()
      return (
        <div id="sidebar-wrap">
          <ListTable
            label="Rules"
            columns={clampCols}
            rows={ROWS}
            getRowId={(r) => r.id}
            selection={selection}
            bulkActions={() => <BulkButton onClick={() => {}}>Pause</BulkButton>}
            empty="No rules."
          />
        </div>
      )
    }

    const { container } = render(<Harness />)
    const sidebarWrap = container.querySelector<HTMLElement>("#sidebar-wrap")!
    const surface = container.querySelector<HTMLElement>(
      '[data-table-budget], .\\@container\\/table'
    )!
    let surfaceWidth = 860
    Object.defineProperty(surface, "clientWidth", {
      configurable: true,
      get: () => surfaceWidth,
    })

    const firstWrap = container.querySelector<HTMLElement>(
      '[data-cell-wrap="clamp-2"]'
    )!
    const firstTitle = firstWrap.querySelector<HTMLElement>(".title-text")!
    firstTitle.style.fontSize = "14px"
    firstTitle.style.lineHeight = "20px"
    firstTitle.style.paddingTop = "4px"
    firstTitle.style.paddingBottom = "4px"
    vi.spyOn(firstTitle, "getBoundingClientRect").mockImplementation(() => {
      const h = surfaceWidth < 1000 ? 49.27 : 28
      return {
        x: 0,
        y: 0,
        top: 0,
        left: 0,
        right: 200,
        bottom: h,
        width: 200,
        height: h,
        toJSON: () => ({}),
      }
    })

    const notifyResize = () => {
      for (const obs of observers) {
        if (obs.targets.has(surface)) {
          obs.cb([], obs as unknown as ResizeObserver)
        }
      }
    }

    // Enter Select Mode at 860px: 2-line title pins minHeight=49.27px, not clamped to 1 line.
    fireEvent.contextMenu(container.querySelector("tbody tr")!)
    expect(firstTitle.style.minHeight).toBe("49.27px")
    expect(firstWrap).not.toHaveAttribute("data-select-clamp", "1")

    // Widen container (860 -> 1070) without changing hidden columns: stale minHeight clears and 1-line clamp applies.
    act(() => {
      surfaceWidth = 1070
      notifyResize()
    })
    expect(firstTitle.style.minHeight).toBe("")
    expect(firstWrap).toHaveAttribute("data-select-clamp", "1")

    // Narrow during sidebar transition: deferred while transitioning, re-measured on ashy:sidebar-settled.
    act(() => {
      sidebarWrap.dataset.sidebarTransitioning = "true"
      surfaceWidth = 860
      notifyResize()
    })
    expect(firstTitle.style.minHeight).toBe("")
    expect(firstWrap).toHaveAttribute("data-select-clamp", "1")

    act(() => {
      delete sidebarWrap.dataset.sidebarTransitioning
      window.dispatchEvent(new Event("ashy:sidebar-settled"))
    })
    expect(firstTitle.style.minHeight).toBe("49.27px")
    expect(firstWrap).not.toHaveAttribute("data-select-clamp", "1")
  })

  it("M1-11: exiting Select Mode keeps focus on still-mounted controls and only moves to table-home when focus vanishes", () => {
    vi.useFakeTimers()
    try {
      function Harness({ rows }: { rows: Row[] }) {
        const selection = useRowSelection()
        return (
          <ListTable
            label="Services"
            columns={COLUMNS}
            rows={rows}
            getRowId={(r) => r.id}
            selection={selection}
            filters={
              <button type="button" data-testid="filter-pill">
                Status
              </button>
            }
            bulkActions={() => <BulkButton onClick={() => {}}>Pause</BulkButton>}
            empty="No rows."
          />
        )
      }

      const visibleRect = [
        {
          x: 0,
          y: 0,
          top: 0,
          left: 0,
          right: 600,
          bottom: 200,
          width: 600,
          height: 200,
          toJSON: () => ({}),
        },
      ] as unknown as DOMRectList

      // 1. Desktop footer Select/Done toggle stays focused when toggled off with rows present.
      const { container, rerender, unmount } = render(<Harness rows={ROWS} />)
      const tableHomeEl = container.querySelector<HTMLElement>(
        "table[data-table-home]"
      )!
      vi.spyOn(tableHomeEl, "getClientRects").mockReturnValue(visibleRect)
      const footSelect = container.querySelector<HTMLButtonElement>(
        '[data-slot="table-foot-select"]'
      )!
      footSelect.focus()
      fireEvent.click(footSelect)
      expect(footSelect).toHaveAttribute("aria-pressed", "true")
      fireEvent.click(footSelect)
      act(() => {
        vi.runAllTimers()
      })
      expect(footSelect).toHaveAttribute("aria-pressed", "false")
      expect(document.activeElement).toBe(footSelect)

      // 2. Pressing Escape while focused on a still-mounted FilterBar control keeps focus there.
      fireEvent.click(footSelect)
      const filterPill = screen.getByTestId("filter-pill")
      filterPill.focus()
      fireEvent.keyDown(filterPill, { key: "Escape" })
      act(() => {
        vi.runAllTimers()
      })
      expect(screen.queryAllByRole("checkbox")).toHaveLength(0)
      expect(document.activeElement).toBe(filterPill)

      // 3. Pressing Escape while focused on a vanishing row checkbox moves focus to table[data-table-home].
      fireEvent.contextMenu(container.querySelector("tbody tr")!)
      const cb = screen.getByRole("checkbox", { name: "Select alpha-service" })
      cb.focus()
      fireEvent.keyDown(cb, { key: "Escape" })
      act(() => {
        vi.runAllTimers()
      })
      expect(document.activeElement).toBe(tableHomeEl)

      // 3b. Clicking BulkBar's vanishing Done button moves focus to table[data-table-home].
      fireEvent.contextMenu(container.querySelector("tbody tr")!)
      const bulkDone = document.querySelector<HTMLButtonElement>(
        '[data-slot="select-mode-done"]'
      )!
      bulkDone.focus()
      fireEvent.click(bulkDone)
      act(() => {
        vi.runAllTimers()
      })
      expect(document.activeElement).toBe(tableHomeEl)

      // 4. Footer Done toggle on an empty table unmounts on exit -> moves focus to table[data-table-home].
      fireEvent.contextMenu(container.querySelector("tbody tr")!)
      rerender(<Harness rows={[]} />)
      const emptyDone = container.querySelector<HTMLButtonElement>(
        '[data-slot="table-foot-select"]'
      )!
      emptyDone.focus()
      fireEvent.click(emptyDone)
      act(() => {
        vi.runAllTimers()
      })
      expect(
        container.querySelector('[data-slot="table-foot-select"]')
      ).toBeNull()
      expect(document.activeElement).toBe(tableHomeEl)
      unmount()

      // 5. Phone mobile Select/Done toggle stays focused when toggled off with rows present,
      //    while Escape on a vanishing phone row checkbox moves focus to ul[data-table-home].
      asPhone()
      const phone = render(<Harness rows={ROWS} />)
      const listHomeEl = phone.container.querySelector<HTMLElement>(
        "ul[data-table-home]"
      )!
      vi.spyOn(listHomeEl, "getClientRects").mockReturnValue(visibleRect)
      const mobileSelect = phone.container.querySelector<HTMLButtonElement>(
        '[data-slot="table-mobile-select"]'
      )!
      mobileSelect.focus()
      fireEvent.click(mobileSelect)
      expect(mobileSelect).toHaveAttribute("aria-pressed", "true")
      fireEvent.click(mobileSelect)
      act(() => {
        vi.runAllTimers()
      })
      expect(mobileSelect).toHaveAttribute("aria-pressed", "false")
      expect(document.activeElement).toBe(mobileSelect)

      fireEvent.click(mobileSelect)
      const phoneCb = within(listHomeEl).getByRole("checkbox", {
        name: "Select alpha-service",
      })
      phoneCb.focus()
      fireEvent.keyDown(phoneCb, { key: "Escape" })
      act(() => {
        vi.runAllTimers()
      })
      expect(document.activeElement).toBe(listHomeEl)
    } finally {
      vi.useRealTimers()
    }
  })

  it("M1-12: /demo/activity route loading skeleton renders calm toolbar and 2-line phone rows", async () => {
    const ui = await ActivityLoading()
    const { container } = render(ui)
    const pills = container.querySelectorAll(
      '[data-slot="skeleton-filter-pill"]'
    )
    expect(pills).toHaveLength(1)
    expect(
      container.querySelector('[data-slot="skeleton-phone-sort"]')
    ).toBeNull()
    const phoneRows = container.querySelectorAll(
      '[data-slot="skeleton-phone-row"]'
    )
    expect(phoneRows).toHaveLength(20)
    expect(
      phoneRows[0].querySelectorAll('[data-slot="skeleton"]')
    ).toHaveLength(2)
  })
})
