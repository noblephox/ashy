import { useSyncExternalStore } from "react"
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

let mockPath = "/demo"
let mockSearch = ""
const listeners = new Set<() => void>()

function emitSearch() {
  for (const fn of listeners) fn()
}

function setMockLocation(path: string, search = "") {
  mockPath = path
  mockSearch = search.replace(/^\?/, "")
  window.history.replaceState(
    null,
    "",
    `${path}${mockSearch ? `?${mockSearch}` : ""}`
  )
  emitSearch()
}

const origReplaceState = window.history.replaceState.bind(window.history)

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: (url: string) => {
      const [path, qs = ""] = url.split("?")
      setMockLocation(path || mockPath, qs)
    },
    refresh: vi.fn(),
    back: vi.fn(),
  }),
  usePathname: () =>
    useSyncExternalStore(
      (cb) => {
        listeners.add(cb)
        return () => listeners.delete(cb)
      },
      () => mockPath,
      () => mockPath
    ),
  useSearchParams: () => {
    const raw = useSyncExternalStore(
      (cb) => {
        listeners.add(cb)
        return () => listeners.delete(cb)
      },
      () => mockSearch,
      () => mockSearch
    )
    return new URLSearchParams(raw)
  },
}))

import { LiveStreamScreen } from "@/app/demo/(ashy)/_components/live-stream-screen"
import { OverviewScreen } from "@/app/demo/(ashy)/_components/overview-screen"
import { DayStrip } from "@/app/demo/(ashy)/_components/report-group-screen"
import { ReportStreamScreen } from "@/app/demo/(ashy)/_components/report-stream-screen"
import { SchedulesScreen } from "@/app/demo/(ashy)/_components/schedules-screen"
import {
  getGroupReport,
  getStreamReport,
  listSchedules,
  listTelemetry,
  resetFleetStore,
} from "@/app/demo/_lib/fleet-store"
import { DEMO_NOW, getOverview, resetDemoStore } from "@/app/demo/_lib/store"
import { AshyProvider } from "@/components/kit/ashy-context"
import { DateRangeField } from "@/components/kit/date-range-field"

describe("C3 fixes", () => {
  beforeEach(() => {
    resetDemoStore()
    resetFleetStore()
    vi.spyOn(window.history, "replaceState").mockImplementation(
      (state, title, url) => {
        origReplaceState(state, title, url)
        const nextSearch = window.location.search.replace(/^\?/, "")
        if (nextSearch !== mockSearch) {
          mockSearch = nextSearch
          emitSearch()
        }
      }
    )
    setMockLocation("/demo", "")
  })

  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
  })

  it("C3-1: LiveStreamScreen inspector tracks first visible sorted row and never resurrects excluded selection", async () => {
    const telemetry = listTelemetry()

    // Scenario A: fresh load of ?sort=-latencyMs selects & highlights first sorted row.
    setMockLocation("/demo/stream", "sort=-latencyMs")
    const { container, unmount } = render(
      <AshyProvider now={DEMO_NOW}>
        <LiveStreamScreen initial={telemetry} />
      </AshyProvider>
    )

    const firstRow = container.querySelector("tbody tr")!
    const highestLatency = [...telemetry.items].sort(
      (a, b) => b.latencyMs - a.latencyMs
    )[0]!
    await waitFor(() => {
      expect(firstRow).toHaveTextContent(highestLatency.traceId)
      expect(firstRow).toHaveAttribute("data-active", "true")
      expect(container.querySelector("aside")).toHaveTextContent(
        highestLatency.traceId
      )
    })
    unmount()

    // Scenario B + C: click EU-WEST row -> sort -latencyMs -> filter Region=US-EAST -> clear Region.
    setMockLocation("/demo/stream", "")
    const euRow = telemetry.items.find((r) => r.region === "EU-WEST")!
    const view = render(
      <AshyProvider now={DEMO_NOW}>
        <LiveStreamScreen initial={telemetry} />
      </AshyProvider>
    )
    const openEuBtn = screen.getByRole("button", {
      name: `Inspect ${euRow.service} ${euRow.traceId}`,
    })
    fireEvent.click(openEuBtn)
    expect(view.container.querySelector("aside")).toHaveTextContent(
      euRow.traceId
    )

    // Sort by latency descending: explicit pick survives while still in filtered rows.
    setMockLocation("/demo/stream", "sort=-latencyMs")
    await waitFor(() => {
      expect(view.container.querySelector("aside")).toHaveTextContent(
        euRow.traceId
      )
    })

    // Filter to US-EAST (excludes euRow): falls back to first visible US-EAST sorted row.
    setMockLocation("/demo/stream", "sort=-latencyMs&region=US-EAST")
    const topUsEast = telemetry.items
      .filter((r) => r.region === "US-EAST")
      .sort((a, b) => b.latencyMs - a.latencyMs)[0]!
    await waitFor(() => {
      const row1 = view.container.querySelector("tbody tr")!
      expect(row1).toHaveTextContent(topUsEast.traceId)
      expect(row1).toHaveAttribute("data-active", "true")
      expect(view.container.querySelector("aside")).toHaveTextContent(
        topUsEast.traceId
      )
    })

    // Clear Region filter: must NOT resurrect stale euRow; stays on first visible sorted row.
    setMockLocation("/demo/stream", "sort=-latencyMs")
    await waitFor(() => {
      const aside = view.container.querySelector("aside")!
      expect(aside).not.toHaveTextContent(euRow.traceId)
      expect(aside).toHaveTextContent(highestLatency.traceId)
      expect(view.container.querySelector("tbody tr")).toHaveAttribute(
        "data-active",
        "true"
      )
    })
  })

  it("C3-2: LiveStreamScreen Level column sorts by severity rank (Critical -> Warning -> Info -> Normal)", async () => {
    const telemetry = listTelemetry()
    setMockLocation("/demo/stream", "q=sync&sort=severity")

    const { container } = render(
      <AshyProvider now={DEMO_NOW}>
        <LiveStreamScreen initial={telemetry} />
      </AshyProvider>
    )

    // Collect all visible level badges on page 1 (20 rows from the 200-row client buffer).
    const ascLevels = Array.from(
      container.querySelectorAll("tbody tr td:first-child")
    ).map((td) => td.textContent?.trim())
    const ascTransitions = ascLevels.filter(
      (v, i) => i === 0 || v !== ascLevels[i - 1]
    )
    expect(ascTransitions).toEqual(["Critical", "Warning", "Info", "Normal"])

    // Descending puts Normal first.
    setMockLocation("/demo/stream", "q=sync&sort=-severity")
    await waitFor(() => {
      const descFirst = container
        .querySelector("tbody tr td:first-child")
        ?.textContent?.trim()
      expect(descFirst).toBe("Normal")
    })
  })

  it("C3-3: SchedulesScreen List Last level column sorts by severity rank (Critical -> Warning -> Normal)", () => {
    const schedules = listSchedules()
    setMockLocation("/demo/schedules", "tab=list&sort=lastStatus")

    const { container } = render(
      <AshyProvider now={DEMO_NOW}>
        <SchedulesScreen initial={schedules} initialPageSize={100} />
      </AshyProvider>
    )

    const levels = Array.from(container.querySelectorAll("tbody tr")).map(
      (tr) => tr.querySelectorAll("td")[5]?.textContent?.trim()
    )
    const transitions = levels.filter((v, i) => i === 0 || v !== levels[i - 1])
    expect(transitions).toEqual(["Critical", "Warning", "Normal"])
  })

  it("C3-4: SchedulesScreen clears stale ?page=2 when filtering on Week/Upcoming tab", async () => {
    const schedules = listSchedules()
    setMockLocation("/demo/schedules", "sort=name&page=2")

    render(
      <AshyProvider now={DEMO_NOW}>
        <SchedulesScreen initial={schedules} initialPageSize={20} />
      </AshyProvider>
    )

    // On Week tab (default), changing search clears page=2 from the URL.
    const search = screen.getByLabelText("Search schedules")
    fireEvent.change(search, { target: { value: "worker" } })
    await waitFor(() => {
      expect(window.location.search).toContain("q=worker")
      expect(window.location.search).not.toContain("page=")
    })
  })

  it("C3-6: SchedulesScreen Week heatmap closes slot detail on Escape", () => {
    const schedules = listSchedules()
    setMockLocation("/demo/schedules", "")

    const { container } = render(
      <AshyProvider now={DEMO_NOW}>
        <SchedulesScreen initial={schedules} />
      </AshyProvider>
    )

    const cell = container.querySelector<HTMLButtonElement>("button[data-heat]")!
    fireEvent.click(cell)
    expect(
      container.querySelector('[data-slot="chart-detail"]')
    ).not.toBeNull()

    fireEvent.keyDown(cell, { key: "Escape" })
    expect(
      container.querySelector('[data-slot="chart-detail"]')
    ).toBeNull()
  })

  it("the week on Schedules starts on Monday: rows, labels, counts and arrows agree", () => {
    const schedules = listSchedules()
    setMockLocation("/demo/schedules", "")
    const { container } = render(
      <AshyProvider now={DEMO_NOW}>
        <SchedulesScreen initial={schedules} />
      </AshyProvider>
    )
    const rows = [...container.querySelectorAll('[role="row"]')].slice(1)
    expect(
      rows.map((row) => row.querySelector('[role="rowheader"]')!.textContent)
    ).toEqual(["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"])

    // Every row holds the runs of its own day (0 is Sunday in the data).
    const names = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
    rows.forEach((row, index) => {
      const day = (index + 1) % 7
      const cells = [...row.querySelectorAll<HTMLElement>("button[data-heat]")]
      const runs = cells.reduce((sum, cell) => sum + Number(cell.textContent), 0)
      expect(runs).toBe(
        schedules.heatmap
          .filter((cell) => cell.day === day)
          .reduce((sum, cell) => sum + cell.count, 0)
      )
      for (const cell of cells) {
        expect(cell.dataset.heat).toMatch(new RegExp(`^${day}:`))
        expect(cell.title).toMatch(new RegExp(`^${names[index]} `))
      }
    })

    // Tab lands on Monday; down from Saturday is Sunday, and Sunday is the end.
    const stop = () =>
      container.querySelector<HTMLElement>('[data-heat][tabindex="0"]')!
    expect(stop().dataset.heat).toMatch(/^1:/)
    const hour = schedules.heatmap.find(
      (cell) =>
        cell.day === 6 &&
        cell.count > 0 &&
        container.querySelector(`button[data-heat="0:${cell.hour}"]`)
    )!.hour
    const at = (day: number) =>
      container.querySelector<HTMLElement>(`button[data-heat="${day}:${hour}"]`)!
    act(() => at(6).focus())
    fireEvent.keyDown(at(6), { key: "ArrowDown" })
    expect(document.activeElement).toBe(at(0))
    fireEvent.keyDown(at(0), { key: "ArrowDown" })
    expect(document.activeElement).toBe(at(0))
  })

  it("C3-7: OverviewScreen date range and ReportStreamScreen metric are URL-backed", async () => {
    // Overview reads ?from=&to= from URL on mount and writes on clear.
    setMockLocation("/demo", "from=2026-11-29&to=2026-12-05")
    const overview = getOverview()
    const overviewView = render(
      <AshyProvider now={DEMO_NOW}>
        <OverviewScreen initial={overview} />
      </AshyProvider>
    )
    expect(overviewView.container.querySelector("#overview-range")).toHaveTextContent(
      /29 Nov.*05 Dec/
    )
    const clearBtn = screen.getByRole("button", { name: "Clear Date filter" })
    fireEvent.click(clearBtn)
    await waitFor(() => {
      expect(window.location.search).toBe("")
      expect(
        overviewView.container.querySelector("#overview-range")
      ).toHaveTextContent("Date")
    })
    overviewView.unmount()

    // ReportStreamScreen reads ?metric= from URL on mount.
    setMockLocation("/demo/reports/streams/str-013", "metric=errorRate")
    const stream = getStreamReport("str-013")!
    const streamView = render(
      <AshyProvider now={DEMO_NOW}>
        <ReportStreamScreen initial={stream} />
      </AshyProvider>
    )
    expect(
      streamView.container.querySelector("#stream-trend-metric")
    ).toHaveTextContent("Error rate")
    expect(
      streamView.container.querySelector('[data-slot="series-chart"] figcaption')
    ).toHaveTextContent("Error rate vs policy threshold")
  })

  it("C3-8: OverviewScreen validates ?to=-only and malformed ?from=/?to= consistently across pill, clear button, heading, and chart", async () => {
    const overview = getOverview()

    // Scenario A: ?to=2026-12-05 activates filter pill, clear button, heading, and chart.
    setMockLocation("/demo", "to=2026-12-05")
    const toOnlyView = render(
      <AshyProvider now={DEMO_NOW}>
        <OverviewScreen initial={overview} />
      </AshyProvider>
    )
    expect(toOnlyView.container.querySelector("#overview-range")).toHaveTextContent(
      "... – 05 Dec 2026"
    )
    expect(
      toOnlyView.container.querySelector("#overview-range")
    ).toHaveAttribute("aria-label", "Date: ... – 05 Dec 2026")
    expect(
      screen.getByRole("button", { name: "Clear Date filter" })
    ).toBeInTheDocument()
    expect(toOnlyView.container).toHaveTextContent("Request throughput")
    expect(toOnlyView.container).not.toHaveTextContent(
      "Request throughput (24h)"
    )
    expect(
      toOnlyView.container.querySelector("figcaption")
    ).toHaveTextContent(/over the picked dates.*2026-12-05 00:00Z to 2026-12-05 12:00Z/)
    toOnlyView.unmount()

    // Scenario B: malformed ?from=invalid&to=also-invalid falls back cleanly to inactive 24h state.
    setMockLocation("/demo", "from=invalid&to=also-invalid")
    const invalidView = render(
      <AshyProvider now={DEMO_NOW}>
        <OverviewScreen initial={overview} />
      </AshyProvider>
    )
    expect(
      invalidView.container.querySelector("#overview-range")
    ).toHaveTextContent("Date")
    expect(
      screen.queryByRole("button", { name: "Clear Date filter" })
    ).toBeNull()
    expect(invalidView.container).toHaveTextContent("Request throughput (24h)")
    expect(
      invalidView.container.querySelector("figcaption")
    ).toHaveTextContent(/over the last 24 hours/)
    invalidView.unmount()
  })

  it("C3-9: OverviewScreen ignores/clamps future URL dates past direction='past' and DateRangeField disables Apply when an endpoint is out of bounds", async () => {
    const overview = getOverview()

    // Future range on /demo falls back to default 24h instead of plotting synthetic 2027 telemetry.
    setMockLocation("/demo", "from=2027-01-01&to=2027-01-05")
    const futureView = render(
      <AshyProvider now={DEMO_NOW}>
        <OverviewScreen initial={overview} />
      </AshyProvider>
    )
    expect(
      futureView.container.querySelector("#overview-range")
    ).toHaveTextContent("Date")
    expect(
      screen.queryByRole("button", { name: "Clear Date filter" })
    ).toBeNull()
    expect(
      futureView.container.querySelector("figcaption")
    ).not.toHaveTextContent("2027-01")
    futureView.unmount()

    // Straddling range clamps upper bound to DEMO_NOW (2026-12-05).
    setMockLocation("/demo", "from=2026-12-01&to=2027-01-05")
    const straddleView = render(
      <AshyProvider now={DEMO_NOW}>
        <OverviewScreen initial={overview} />
      </AshyProvider>
    )
    expect(
      straddleView.container.querySelector("#overview-range")
    ).toHaveTextContent("01–05 Dec 2026")
    expect(
      straddleView.container.querySelector("figcaption")
    ).not.toHaveTextContent("2027-01")
    straddleView.unmount()

    // Standalone DateRangeField keeps Apply disabled whenever an endpoint is out of [minDate, maxDate].
    const { rerender } = render(
      <DateRangeField
        aria-label="Window"
        direction="past"
        today="2026-12-05"
        value={{ from: "2027-01-01", to: "2027-01-05" }}
      />
    )
    fireEvent.click(screen.getByRole("button", { name: /Window:/ }))
    const applyFuture = await waitFor(() =>
      screen.getByRole("button", { name: "Apply" })
    )
    expect(applyFuture).toBeDisabled()
    fireEvent.click(screen.getByRole("button", { name: /Window:/ }))

    // Only one endpoint out of bounds (past min or past max) also keeps Apply disabled.
    rerender(
      <DateRangeField
        aria-label="Window"
        min="2026-12-02"
        max="2026-12-05"
        today="2026-12-05"
        value={{ from: "2026-12-01", to: "2026-12-04" }}
      />
    )
    fireEvent.click(screen.getByRole("button", { name: /Window:/ }))
    const applyMinOut = await waitFor(() =>
      screen.getByRole("button", { name: "Apply" })
    )
    expect(applyMinOut).toBeDisabled()
  })

  it("C3-10: SchedulesScreen Clear selected slot and Escape inside detail return focus to the active heatmap cell (matching DayStrip)", () => {
    const schedules = listSchedules()
    setMockLocation("/demo/schedules", "")

    const { container, unmount } = render(
      <AshyProvider now={DEMO_NOW}>
        <SchedulesScreen initial={schedules} />
      </AshyProvider>
    )

    const cell = container.querySelector<HTMLButtonElement>("button[data-heat]")!
    const heatKey = cell.getAttribute("data-heat")!
    cell.focus()
    fireEvent.click(cell)
    expect(
      container.querySelector('[data-slot="chart-detail"]')
    ).not.toBeNull()

    const clearBtn = screen.getByRole("button", { name: "Clear selected slot" })
    clearBtn.focus()
    fireEvent.click(clearBtn)
    expect(
      container.querySelector('[data-slot="chart-detail"]')
    ).toBeNull()
    expect(document.activeElement).toBe(cell)
    expect(document.activeElement?.getAttribute("data-heat")).toBe(heatKey)

    // Escape while focus is on Clear selected slot also dismisses and returns focus.
    fireEvent.click(cell)
    const clearBtnAgain = screen.getByRole("button", {
      name: "Clear selected slot",
    })
    clearBtnAgain.focus()
    fireEvent.keyDown(clearBtnAgain, { key: "Escape" })
    expect(
      container.querySelector('[data-slot="chart-detail"]')
    ).toBeNull()
    expect(document.activeElement).toBe(cell)
    unmount()

    // DayStrip detail panel also handles Escape and returns focus to the active day button.
    const report = getGroupReport("grp-eu-payments")!
    const dayView = render(
      <AshyProvider now={DEMO_NOW}>
        <DayStrip days={report.days} />
      </AshyProvider>
    )
    const dayCell =
      dayView.container.querySelector<HTMLButtonElement>("button[data-day]")!
    dayCell.focus()
    fireEvent.click(dayCell)
    const clearDayBtn = screen.getByRole("button", {
      name: "Clear selected day",
    })
    clearDayBtn.focus()
    fireEvent.keyDown(clearDayBtn, { key: "Escape" })
    expect(
      dayView.container.querySelector('[data-slot="chart-detail"]')
    ).toBeNull()
    expect(document.activeElement).toBe(dayCell)
  })
})
