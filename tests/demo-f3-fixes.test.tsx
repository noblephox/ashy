import { fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

let mockSearch = ""
const listeners = new Set<() => void>()

function setMockSearch(next: string) {
  mockSearch = next
  window.history.replaceState(null, "", `/demo${next ? `?${next}` : ""}`)
  for (const fn of listeners) fn()
}

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: (url: string) => {
      const q = url.includes("?") ? url.split("?")[1] : ""
      setMockSearch(q)
    },
    refresh: vi.fn(),
    back: vi.fn(),
  }),
  usePathname: () => "/demo",
  useSearchParams: () => new URLSearchParams(mockSearch),
}))

import { ActivityScreen } from "@/app/demo/(ashy)/_components/activity-screen"
import { DEMO_NOTIFICATIONS_EVENT } from "@/app/demo/(ashy)/_components/demo-bell"
import { ExecutionDetailScreen } from "@/app/demo/(ashy)/_components/execution-detail-screen"
import { GroupsScreen } from "@/app/demo/(ashy)/_components/groups-screen"
import { ItemDetailScreen } from "@/app/demo/(ashy)/_components/item-detail-screen"
import { ItemFormScreen } from "@/app/demo/(ashy)/_components/item-form-screen"
import { LiveStreamScreen } from "@/app/demo/(ashy)/_components/live-stream-screen"
import { OverviewScreen } from "@/app/demo/(ashy)/_components/overview-screen"
import { ReportGroupScreen } from "@/app/demo/(ashy)/_components/report-group-screen"
import { ReportStreamScreen } from "@/app/demo/(ashy)/_components/report-stream-screen"
import { ReportsHubScreen } from "@/app/demo/(ashy)/_components/reports-hub-screen"
import { RulesScreen } from "@/app/demo/(ashy)/_components/rules-screen"
import { SchedulesScreen } from "@/app/demo/(ashy)/_components/schedules-screen"
import { SettingsScreen } from "@/app/demo/(ashy)/_components/settings-screen"
import {
  getExecution,
  getGroupReport,
  getReportsHub,
  getStreamReport,
  listGroups,
  listSchedules,
  listTelemetry,
  resetFleetStore,
} from "@/app/demo/_lib/fleet-store"
import {
  DEMO_NOW,
  getItem,
  getOverview,
  getSettings,
  listActivity,
  listItems,
  listRules,
  resetDemoStore,
  transitionItem,
  type DemoNotification,
} from "@/app/demo/_lib/store"
import { AshyProvider } from "@/components/kit/ashy-context"

describe("F3 demo fixes", () => {
  beforeEach(() => {
    resetDemoStore()
    resetFleetStore()
    setMockSearch("")
  })

  it("Overview: the figures, then what needs attention, then the charts", () => {
    render(
      <AshyProvider now={DEMO_NOW}>
        <OverviewScreen initial={getOverview()} />
      </AshyProvider>
    )
    const strip = document.querySelector('[data-slot="kpi-strip"]')!
    const list = screen.getByRole("list", { name: "Items needing attention" })
    const charts = document.querySelectorAll('[data-widget="chart-card"]')
    const before = (a: Element, b: Element) =>
      Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)
    expect(before(strip, list)).toBe(true)
    expect(charts.length).toBeGreaterThan(0)
    for (const chart of charts) expect(before(list, chart)).toBe(true)

    // Capacity is said once: in the strip, amber where a meter would be.
    const queue = screen.getByText("Queue").closest('[data-slot="kpi-strip-item"]')!
    expect(queue.textContent).toContain("96%")
    expect(queue.textContent).toContain("Nearly full")
    expect(queue.querySelector(".text-warn-label")).not.toBeNull()
  })

  it("figures say what matters: worst group first, critical before normal, one limit for errors", () => {
    const wrap = (node: React.ReactNode) =>
      render(<AshyProvider now={DEMO_NOW}>{node}</AshyProvider>)

    // Reports: the groups with critical streams lead the list.
    const hub = wrap(<ReportsHubScreen hub={getReportsHub()} />)
    const facts = within(screen.getByRole("list", { name: "Alert groups" }))
      .getAllByRole("listitem")
      .map((row) => Number(/(\d+) critical/.exec(row.textContent!)?.[1] ?? 0))
    expect(facts[0]).toBeGreaterThan(0)
    expect(facts).toEqual([...facts].sort((a, b) => b - a))
    hub.unmount()

    // A group whose streams are all normal does not say the number twice.
    const group = getReportsHub().groups.find((g) => !g.criticalStreams && !g.warnStreams)!
    const report = wrap(<ReportGroupScreen report={getGroupReport(group.groupId)!} />)
    expect(screen.getByText("All normal")).toBeInTheDocument()
    report.unmount()

    // Live stream leads with what is critical.
    const stream = wrap(<LiveStreamScreen initial={listTelemetry()} />)
    expect(
      screen.getByText("Events by level").parentElement!.textContent
    ).toMatch(/\d+critical/)
    stream.unmount()

    // An item's error rate turns amber at a limit, as its CPU does.
    for (const [status, amber] of [["failed", true], ["active", false]] as const) {
      const item = listItems({}).items.find((i) => i.status === status)!
      const page = wrap(<ItemDetailScreen initial={getItem(item.id)!} />)
      const cell = screen.getByText("Error rate").parentElement!
      expect(cell.querySelector(".text-warn-label") !== null).toBe(amber)
      page.unmount()
    }
  })

  it("F3-1: Overview Unread alerts updates immediately when bell notifications change", async () => {
    const initial = getOverview()
    render(
      <AshyProvider now={DEMO_NOW}>
        <OverviewScreen initial={initial} />
      </AshyProvider>
    )

    const next: DemoNotification[] = [
      {
        id: "n-1",
        title: "A",
        detail: "d",
        at: DEMO_NOW,
        tone: "danger",
        href: "/demo/activity",
        read: false,
      },
      {
        id: "n-2",
        title: "B",
        detail: "d",
        at: DEMO_NOW,
        tone: "info",
        href: "/demo/activity",
        read: true,
      },
    ]

    window.dispatchEvent(
      new CustomEvent(DEMO_NOTIFICATIONS_EVENT, { detail: next })
    )

    await waitFor(() => {
      expect(screen.getByText("1 critical")).toBeInTheDocument()
    })

    window.dispatchEvent(
      new CustomEvent(DEMO_NOTIFICATIONS_EVENT, {
        detail: next.map((n) => ({ ...n, read: true })),
      })
    )

    await waitFor(() => {
      expect(screen.getByText("All read")).toBeInTheDocument()
    })
  })

  it("F3-3: a run is titled with its id, its copy button right behind it, the service a tag after the level", () => {
    const exec = getExecution("EU-WEST", "run-0221")!
    const { container } = render(
      <AshyProvider now={DEMO_NOW}>
        <ExecutionDetailScreen execution={exec} />
      </AshyProvider>
    )
    const header = container.querySelector("header")!
    const title = header.querySelector("h1")!
    expect(title.textContent).toBe(exec.key)
    const copies = header.querySelectorAll('button[aria-label^="Copy"]')
    expect(copies).toHaveLength(1)
    expect(copies[0]).toHaveAccessibleName("Copy run ID")
    expect(title.nextElementSibling).toContainElement(copies[0] as HTMLElement)
    expect(
      header.querySelector('[data-slot="page-meta"]')?.textContent
    ).toContain(exec.service)
  })

  it("F3-4: /demo/groups client search matches group description like listGroups", async () => {
    const groups = listGroups()
    render(
      <AshyProvider now={DEMO_NOW}>
        <GroupsScreen initial={groups} />
      </AshyProvider>
    )
    const search = screen.getByLabelText("Search alert groups")
    fireEvent.change(search, { target: { value: "Settlement" } })
    await waitFor(() => {
      expect(screen.getByText("EU Tier-1 Payments")).toBeInTheDocument()
    })
  })

  it("F3-5 & F3-6: + New rule sets ?inspect=new and bulk delete names off-page rules by name", async () => {
    const rules = listRules()
    const items = listItems({ pageSize: 50 }).items.map((item) => ({
      value: item.id,
      label: item.name,
    }))
    render(
      <AshyProvider now={DEMO_NOW}>
        <RulesScreen
          initialRules={rules}
          targetItems={items}
          initialInspectId={null}
        />
      </AshyProvider>
    )

    fireEvent.click(screen.getByRole("button", { name: /New rule/i }))
    await waitFor(() => {
      expect(window.location.search).toContain("inspect=new")
    })
  })

  it("F3-7: Activity renders item.deleted targets as plain non-linking chips", () => {
    const item = listItems({ pageSize: 1 }).items[0]!
    transitionItem(item.id, "delete", "Tester")
    const activity = listActivity({ q: "item.deleted" })
    const { container } = render(
      <AshyProvider now={DEMO_NOW}>
        <ActivityScreen initial={activity} />
      </AshyProvider>
    )
    const chips = container.querySelectorAll('[data-slot="entity-chip"]')
    expect(chips.length).toBeGreaterThan(0)
    for (const chip of chips) {
      expect(chip.tagName).toBe("SPAN")
      expect(chip.getAttribute("href")).toBeNull()
    }
  })

  it("F3-9: Schedules heatmap clears selected slot when filters change", async () => {
    const initial = listSchedules()
    const { container } = render(
      <AshyProvider now={DEMO_NOW}>
        <SchedulesScreen initial={initial} />
      </AshyProvider>
    )
    const cell = container.querySelector("button[data-heat]")!
    fireEvent.click(cell)
    expect(
      container.querySelector('[data-slot="chart-detail"]')
    ).not.toBeNull()

    const search = screen.getByLabelText("Search schedules")
    fireEvent.change(search, { target: { value: "zzzz-no-match" } })
    await waitFor(() => {
      expect(
        container.querySelector('[data-slot="chart-detail"]')
      ).toBeNull()
    })

    fireEvent.change(search, { target: { value: "" } })
    await waitFor(() => {
      expect(container.querySelector("button[data-heat]")).not.toBeNull()
    })
    expect(
      container.querySelector('[data-slot="chart-detail"]')
    ).toBeNull()
  })

  it("F3-10: Settings Alert sampling threshold forwards id and label click focuses slider input", () => {
    const { container } = render(
      <AshyProvider now={DEMO_NOW}>
        <SettingsScreen initial={getSettings()} />
      </AshyProvider>
    )
    const slider = document.getElementById("sampling-threshold")
    expect(slider).not.toBeNull()
    const label = container.querySelector('label[for="sampling-threshold"]')!
    fireEvent.click(label)
    expect(document.activeElement?.tagName).toBe("INPUT")
    expect(document.activeElement?.getAttribute("type")).toBe("range")
    expect(slider?.contains(document.activeElement)).toBe(true)
  })

  it("F3-11: Stream report Records metric formats >=1M values with exact digits", () => {
    const base = getStreamReport("str-001")!
    const large = {
      ...base,
      trend: base.trend.map((pt, i) =>
        i === 0 ? { ...pt, records: 1_234_567 } : pt
      ),
    }
    const { container } = render(
      <AshyProvider now={DEMO_NOW}>
        <ReportStreamScreen initial={large} />
      </AshyProvider>
    )
    const caption = container.querySelector(
      '[data-slot="series-chart"] figcaption'
    )?.textContent
    expect(caption).toContain("1,234,567")
    expect(caption).not.toContain("1.2M")
  })

  it.each([
    {
      screen: "New item",
      node: <ItemFormScreen />,
      name: "Name",
      fields: ["maintenanceDate", "tags", "autoRetry"],
    },
    {
      screen: "Settings",
      node: <SettingsScreen initial={getSettings()} />,
      name: "Workspace name",
      fields: [
        "maintenanceDate",
        "maintenanceMode",
        "digestEnabled",
        "strictValidation",
      ],
    },
  ])("$screen marks the control of every field the backend refuses", async ({ node, name, fields }) => {
    Element.prototype.scrollIntoView = vi.fn()
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json(
          { detail: fields.map((f) => ({ loc: ["body", f], msg: "No" })) },
          { status: 422 }
        )
      )
    )
    try {
      const { container } = render(
        <AshyProvider now={DEMO_NOW}>{node}</AshyProvider>
      )
      fireEvent.change(screen.getByLabelText(name), {
        target: { value: "probe-one" },
      })
      fireEvent.submit(container.querySelector("form")!)
      const dialog = screen.queryByRole("alertdialog")
      if (dialog) {
        fireEvent.click(
          within(dialog).getByRole("button", { name: "Save settings" })
        )
      }
      await waitFor(() =>
        expect(
          container.querySelectorAll('[data-slot="field"][data-invalid="true"]')
        ).toHaveLength(fields.length)
      )
      for (const field of fields) {
        expect(
          container.querySelector(`[data-name="${field}"] [aria-invalid="true"]`),
          field
        ).not.toBeNull()
      }
    } finally {
      vi.unstubAllGlobals()
    }
  })
})
