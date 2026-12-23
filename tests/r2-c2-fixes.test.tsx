import * as React from "react"
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

let currentPath = "/demo/activity"
let currentSearch = ""
const urlListeners = new Set<() => void>()

function setTestUrl(url: string) {
  const u = new URL(url, "http://127.0.0.1:9000")
  currentPath = u.pathname
  currentSearch = u.search.replace(/^\?/, "")
  window.history.replaceState(null, "", u.pathname + u.search)
  urlListeners.forEach((fn) => fn())
}

const origReplaceState = window.history.replaceState.bind(window.history)
function installReplaceStateSpy() {
  vi.spyOn(window.history, "replaceState").mockImplementation(
    (state, title, url) => {
      origReplaceState(state, title, url)
      if (typeof url === "string") {
        const u = new URL(url, "http://127.0.0.1:9000")
        currentPath = u.pathname
        currentSearch = u.search.replace(/^\?/, "")
        queueMicrotask(() => {
          urlListeners.forEach((fn) => fn())
        })
      }
    }
  )
}

vi.mock("next/navigation", () => ({
  usePathname: () =>
    React.useSyncExternalStore(
      (cb) => {
        urlListeners.add(cb)
        return () => urlListeners.delete(cb)
      },
      () => currentPath,
      () => currentPath
    ),
  useSearchParams: () => {
    const qs = React.useSyncExternalStore(
      (cb) => {
        urlListeners.add(cb)
        return () => urlListeners.delete(cb)
      },
      () => currentSearch,
      () => currentSearch
    )
    return React.useMemo(() => new URLSearchParams(qs), [qs])
  },
  useRouter: () => ({
    push: vi.fn((href: string) => setTestUrl(href)),
    replace: vi.fn((href: string) => setTestUrl(href)),
    refresh: vi.fn(),
    back: vi.fn(),
  }),
}))

import { ActivityScreen } from "@/app/demo/(ashy)/_components/activity-screen"
import { ExecutionsScreen } from "@/app/demo/(ashy)/_components/executions-screen"
import { GroupsScreen } from "@/app/demo/(ashy)/_components/groups-screen"
import { ItemsScreen } from "@/app/demo/(ashy)/_components/items-screen"
import { LiveStreamScreen } from "@/app/demo/(ashy)/_components/live-stream-screen"
import { PoliciesScreen } from "@/app/demo/(ashy)/_components/policies-screen"
import { RulesScreen } from "@/app/demo/(ashy)/_components/rules-screen"
import { SchedulesScreen } from "@/app/demo/(ashy)/_components/schedules-screen"
import { SystemScreen } from "@/app/demo/(ashy)/_components/system-screen"
import { demoApi } from "@/app/demo/_lib/api"
import { EXECUTION_FILTER_FIELDS } from "@/app/demo/_lib/execution-filters"
import { fleetApi } from "@/app/demo/_lib/fleet-api"
import {
  listExecutions,
  listGroups,
  listPolicies,
  listSchedules,
  listSystemAudit,
  listSystemEvents,
  listTelemetry,
  resetFleetStore,
} from "@/app/demo/_lib/fleet-store"
import {
  DEMO_NOW,
  listActivity,
  listItems,
  listRules,
  resetDemoStore,
  updateRule,
} from "@/app/demo/_lib/store"
import { AshyProvider } from "@/components/kit/ashy-context"
import { DateField } from "@/components/kit/date-field"
import { DateRangeField } from "@/components/kit/date-range-field"
import { FilterField } from "@/components/kit/filter-bar"
import { SearchInput } from "@/components/kit/search-input"
import { matchesFilterRule, parseFilterRules } from "@/lib/filter-engine"
import { getTrailSnapshot, recordTrailVisit } from "@/lib/nav-trail"
import {
  normalizeSortToken,
  parsePageParam,
  resolveSortOrder,
} from "@/lib/sort-url"

const originalMatchMedia = window.matchMedia
function mockViewport(isDesktop: boolean) {
  Object.defineProperty(HTMLElement.prototype, "clientWidth", {
    configurable: true,
    get: () => (isDesktop ? 1400 : 390),
  })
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

function wrap(ui: React.ReactElement) {
  return render(<AshyProvider now={DEMO_NOW}>{ui}</AshyProvider>)
}

beforeEach(() => {
  installReplaceStateSpy()
  resetDemoStore()
  resetFleetStore()
  vi.spyOn(demoApi, "activity").mockImplementation(async (params) =>
    listActivity(params)
  )
  vi.spyOn(demoApi, "items").mockImplementation(async (params) =>
    listItems(params)
  )
  vi.spyOn(demoApi, "updateRule").mockImplementation(async (id, payload) => {
    const res = updateRule(id, payload)
    if (!res.ok) throw new Error(res.message)
    return res.rule
  })
  vi.spyOn(fleetApi, "executions").mockImplementation(async (params) =>
    listExecutions(params)
  )
  vi.spyOn(fleetApi, "systemEvents").mockImplementation(async (params) =>
    listSystemEvents(params)
  )
  vi.spyOn(fleetApi, "systemAudit").mockImplementation(async (params) =>
    listSystemAudit(params)
  )
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  window.matchMedia = originalMatchMedia
})

describe("r2 C2 pass-2 regression guards", () => {
  it("C2-6: DateRangeField normalizes inverted ranges in the calendar popover and matches presets", async () => {
    mockViewport(true)
    const onChange = vi.fn()
    const { unmount } = wrap(
      <FilterField id="c2-6-win" label="Date" active onClear={() => {}}>
        <DateRangeField
          id="c2-6-win"
          labelledBy="c2-6-win-label"
          direction="past"
          today="2026-12-05"
          value={{ from: "2026-12-05", to: "2026-12-01" }}
          onChange={onChange}
        />
      </FilterField>
    )

    const trigger = document.getElementById("c2-6-win")!
    expect(trigger.textContent).toContain("01–05 Dec 2026")
    expect(trigger.getAttribute("aria-label")).toBe("Date: 01–05 Dec 2026")

    fireEvent.click(trigger)
    // The calendar is its own chunk: a busy machine needs more than a second.
    const applyBtn = await screen.findByRole(
      "button",
      { name: "Apply" },
      { timeout: 4000 }
    )
    const startCell = document.querySelector('[data-range-start="true"]')
    const endCell = document.querySelector('[data-range-end="true"]')
    const middleCells = document.querySelectorAll('[data-range-middle="true"]')
    expect(startCell?.textContent?.trim()).toBe("1")
    expect(endCell?.textContent?.trim()).toBe("5")
    expect(middleCells.length).toBe(3)

    fireEvent.click(applyBtn)
    expect(onChange).toHaveBeenCalledWith({
      from: "2026-12-01",
      to: "2026-12-05",
    })
    unmount()

    // Inverted "Last 24h" window highlights the preset as active.
    wrap(
      <FilterField id="c2-6-preset" label="Date" active onClear={() => {}}>
        <DateRangeField
          id="c2-6-preset"
          labelledBy="c2-6-preset-label"
          direction="past"
          today="2026-12-05"
          value={{ from: "2026-12-05", to: "2026-12-04" }}
          onChange={() => {}}
        />
      </FilterField>
    )
    fireEvent.click(document.getElementById("c2-6-preset")!)
    await screen.findByRole("button", { name: "Apply" })
    const last24 = screen.getByRole("button", { name: "Last 24h" })
    expect(last24).toHaveAttribute("aria-pressed", "true")
  })

  it("C2-7: malformed or impossible date URL params are ignored as if absent on Activity, Items, QueryFilters, and DateField", () => {
    mockViewport(true)

    // Activity with ?from=not-a-date
    setTestUrl("/demo/activity?from=not-a-date")
    const actBadFrom = listActivity({ from: "not-a-date" })
    wrap(<ActivityScreen initial={actBadFrom} />)
    const actBtn = document.getElementById("activity-window")!
    const actField = actBtn.closest('[data-slot="filter-field"]')!
    expect(actBtn.textContent).toBe("Date")
    expect(actBtn.getAttribute("aria-label")).toBeNull()
    expect(actField.getAttribute("data-active")).toBeNull()
    expect(actField.querySelector('[data-slot="clear-button"]')).toBeNull()
    expect(
      document.querySelector('[data-slot="filter-reset"][data-state="open"]')
    ).toBeNull()
    cleanup()

    // Activity at phone viewport with ?to=2026-02-31
    mockViewport(false)
    setTestUrl("/demo/activity?to=2026-02-31")
    wrap(<ActivityScreen initial={listActivity({ to: "2026-02-31" })} />)
    expect(screen.getByRole("button", { name: "Filters" })).toBeInTheDocument()
    cleanup()

    // Activity with one malformed bound and one valid bound keeps the valid bound active
    mockViewport(true)
    setTestUrl("/demo/activity?from=2026-02-31&to=2026-12-04")
    wrap(
      <ActivityScreen
        initial={listActivity({ from: "2026-02-31", to: "2026-12-04" })}
      />
    )
    const halfBtn = document.getElementById("activity-window")!
    expect(halfBtn.textContent).toContain("... – 04 Dec 2026")
    expect(
      halfBtn.closest('[data-slot="filter-field"]')?.getAttribute("data-active")
    ).toBe("true")
    cleanup()

    // Items with ?to=2026-02-31
    setTestUrl("/demo/items?to=2026-02-31")
    wrap(<ItemsScreen initial={listItems({ to: "2026-02-31" })} />)
    const itemBtn = document.getElementById("demo-items-updated")!
    const itemField = itemBtn.closest('[data-slot="filter-field"]')!
    expect(itemBtn.textContent).toBe("Updated")
    expect(itemField.getAttribute("data-active")).toBeNull()
    expect(itemField.querySelector('[data-slot="clear-button"]')).toBeNull()
    expect(
      document.querySelector('[data-slot="filter-reset"][data-state="open"]')
    ).toBeNull()
    cleanup()

    // QueryFilters filter-engine ignores malformed & impossible date URL rules
    expect(
      parseFilterRules("firedAt:is:not-a-date", EXECUTION_FILTER_FIELDS)
    ).toEqual([])
    expect(
      parseFilterRules("firedAt:is:2026-02-31", EXECUTION_FILTER_FIELDS)
    ).toEqual([])
    expect(
      parseFilterRules(
        "firedAt:between:2026-02-31|2026-12-05",
        EXECUTION_FILTER_FIELDS
      )
    ).toEqual([])
    expect(
      parseFilterRules("firedAt:is:2026-12-05", EXECUTION_FILTER_FIELDS)
    ).toHaveLength(1)
    expect(
      parseFilterRules("d:empty", [{ id: "d", label: "Date", kind: "date" }])
    ).toHaveLength(1)
    // Executions screen ignores malformed date filter rule in URL
    setTestUrl("/demo/executions?filter=firedAt%3Ais%3A2026-02-31")
    wrap(
      <ExecutionsScreen
        initial={listExecutions({ filter: "firedAt:is:2026-02-31" })}
        groupOptions={[]}
        checkOptions={[]}
      />
    )
    expect(document.querySelector('[data-slot="filter-chip"]')).toBeNull()
    expect(
      document.querySelector('[data-slot="filter-reset"][data-state="open"]')
    ).toBeNull()
    cleanup()
    expect(
      matchesFilterRule(
        { id: "r1", field: "firedAt", operator: "is", values: ["2026-02-31"] },
        "2026-12-05T10:00:00Z",
        "date"
      )
    ).toBe(true)

    // Standalone DateField with malformed value does not render clear button
    wrap(<DateField id="c2-7-single" value="not-a-date" onChange={() => {}} />)
    expect(document.querySelector('[data-slot="clear-button"]')).toBeNull()
  })

  it("C2-9: timestamp columns sort newest-first on first click and bogus sort falls back to default direction", async () => {
    mockViewport(true)

    // /demo/rules Updated column sorts descending (newest first) on first click
    setTestUrl("/demo/rules")
    const rules = listRules()
    const targetItems = listItems({ pageSize: 100 }).items.map((i) => ({
      value: i.id,
      label: i.name,
    }))
    wrap(
      <RulesScreen
        initialRules={rules}
        targetItems={targetItems}
        initialInspectId={null}
      />
    )
    const updatedBtn = screen.getByRole("button", { name: "Updated" })
    const rulesCycle: string[] = []
    for (let i = 0; i < 3; i++) {
      fireEvent.click(updatedBtn)
      await waitFor(() =>
        expect(updatedBtn.closest("th")?.getAttribute("aria-sort")).toBe(
          ["descending", "ascending", null][i]
        )
      )
      rulesCycle.push(currentSearch || "(clean)")
    }
    expect(rulesCycle).toEqual(["sort=-updatedAt", "sort=updatedAt", "(clean)"])
    cleanup()

    // /demo/stream Time column sorts descending (newest first) on first click
    setTestUrl("/demo/stream")
    const telemetry = listTelemetry()
    wrap(<LiveStreamScreen initial={telemetry} />)
    const timeBtn = screen.getByRole("button", { name: "Time" })
    const streamCycle: string[] = []
    for (let i = 0; i < 3; i++) {
      fireEvent.click(timeBtn)
      await waitFor(() =>
        expect(timeBtn.closest("th")?.getAttribute("aria-sort")).toBe(
          ["descending", "ascending", null][i]
        )
      )
      streamCycle.push(currentSearch || "(clean)")
    }
    expect(streamCycle).toEqual(["sort=-at", "sort=at", "(clean)"])
    cleanup()

    // Unrecognized ?sort=bogus falls back to default direction across stores
    const actDefault = listActivity({ sort: "-at" }).entries.map((e) => e.id)
    const actAsc = listActivity({ sort: "at" }).entries.map((e) => e.id)
    expect(actDefault).not.toEqual(actAsc)
    expect(listActivity({ sort: "bogus" }).entries.map((e) => e.id)).toEqual(
      actDefault
    )
    expect(listItems({ sort: "-bogus" }).items.map((i) => i.id)).toEqual(
      listItems({ sort: "name" }).items.map((i) => i.id)
    )
    const execDefault = listExecutions({ sort: "-firedAt" }).items.map(
      (e) => e.key
    )
    const execAsc = listExecutions({ sort: "firedAt" }).items.map((e) => e.key)
    expect(execDefault).not.toEqual(execAsc)
    expect(listExecutions({ sort: "bogus" }).items.map((e) => e.key)).toEqual(
      execDefault
    )
    expect(
      listSystemEvents({ sort: "bogus" }).items.map((e) => e.id)
    ).toEqual(listSystemEvents({ sort: "-at" }).items.map((e) => e.id))
    expect(
      listSystemAudit({ sort: "bogus" }).items.map((e) => e.id)
    ).toEqual(listSystemAudit({ sort: "-at" }).items.map((e) => e.id))
  })

  it("C2-11: direct whitespace-only ?q=+++ counts as no search on SearchInput and every demo screen", () => {
    mockViewport(true)

    // SearchInput treats whitespace-only controlled value as empty
    wrap(
      <SearchInput
        id="c2-11-search"
        aria-label="Search"
        value="   "
        onChange={() => {}}
      />
    )
    const standalone = document.getElementById(
      "c2-11-search"
    ) as HTMLInputElement
    expect(standalone.value).toBe("")
    expect(standalone.getAttribute("data-active")).toBeNull()
    cleanup()

    const assertNoSearch = (inputId: string) => {
      const input = document.getElementById(inputId) as HTMLInputElement
      expect(input.value).toBe("")
      expect(input.getAttribute("data-active")).toBeNull()
      expect(
        document.querySelector('[data-slot="filter-reset"][data-state="open"]')
      ).toBeNull()
    }

    // 1. Groups
    setTestUrl("/demo/groups?q=+++")
    wrap(<GroupsScreen initial={listGroups()} />)
    assertNoSearch("groups-search")
    cleanup()

    // 2. Policies
    setTestUrl("/demo/policies?q=+++")
    wrap(<PoliciesScreen initial={listPolicies()} />)
    assertNoSearch("policies-search")
    cleanup()

    // 3. Rules
    setTestUrl("/demo/rules?q=+++")
    const targetItems = listItems({ pageSize: 100 }).items.map((i) => ({
      value: i.id,
      label: i.name,
    }))
    wrap(
      <RulesScreen
        initialRules={listRules()}
        targetItems={targetItems}
        initialInspectId={null}
      />
    )
    assertNoSearch("rules-search")
    cleanup()

    // 4. Activity
    setTestUrl("/demo/activity?q=+++")
    wrap(<ActivityScreen initial={listActivity({ q: "   " })} />)
    assertNoSearch("activity-search")
    cleanup()

    // 5. Items
    setTestUrl("/demo/items?q=+++")
    wrap(<ItemsScreen initial={listItems({ q: "   " })} />)
    assertNoSearch("demo-items-search")
    cleanup()

    // 6. Executions
    setTestUrl("/demo/executions?q=+++")
    wrap(
      <ExecutionsScreen
        initial={listExecutions({ q: "   " })}
        groupOptions={[]}
        checkOptions={[]}
      />
    )
    assertNoSearch("fleet-executions-search")
    cleanup()

    // 7. Schedules
    setTestUrl("/demo/schedules?q=+++")
    wrap(<SchedulesScreen initial={listSchedules()} />)
    assertNoSearch("demo-schedules-search")
    cleanup()

    // 8. Live stream
    setTestUrl("/demo/stream?q=+++")
    wrap(<LiveStreamScreen initial={listTelemetry()} />)
    assertNoSearch("fleet-stream-search")
    cleanup()

    // 9. System (both Engine events and Operator audit)
    setTestUrl("/demo/system?ev_q=+++&aud_q=+++")
    const evRes = listSystemEvents({ q: "   " })
    const audRes = listSystemAudit({ q: "   " })
    wrap(
      <SystemScreen
        initialEvents={evRes}
        initialAudit={audRes}
        board={{
          latest: evRes.items.slice(0, 5),
          levels: { ok: 1, info: 1, warn: 1, danger: 1 },
        }}
        summary={{
          evaluatedStreams: 10,
          activePolicies: 5,
          totalAuditEntries: audRes.total,
        }}
      />
    )
    assertNoSearch("demo-system-events-search")
    cleanup()

    // 9b. System Operator audit tab
    setTestUrl("/demo/system?log=audit&aud_q=+++")
    wrap(
      <SystemScreen
        initialEvents={evRes}
        initialAudit={audRes}
        board={{
          latest: evRes.items.slice(0, 5),
          levels: { ok: 1, info: 1, warn: 1, danger: 1 },
        }}
        summary={{
          evaluatedStreams: 10,
          activePolicies: 5,
          totalAuditEntries: audRes.total,
        }}
      />
    )
    assertNoSearch("demo-system-audit-search")
    cleanup()
  })
})

describe("r2 C2 pass-3 regression guards", () => {
  it("C2-12: PoliciesScreen preserves folded branch state across a 0-match search and reset", async () => {
    mockViewport(true)
    setTestUrl("/demo/policies")
    wrap(<PoliciesScreen initial={listPolicies()} />)

    const foldBtn = screen.getByRole("button", { name: "Fold BasePolicy" })
    fireEvent.click(foldBtn)
    expect(
      screen.getByRole("button", { name: "Unfold BasePolicy" })
    ).toHaveAttribute("aria-expanded", "false")

    const search = document.getElementById(
      "policies-search"
    ) as HTMLInputElement
    fireEvent.change(search, { target: { value: "zzzznomatch" } })
    fireEvent.keyDown(search, { key: "Enter" })
    await waitFor(() => expect(currentSearch).toBe("q=zzzznomatch"))
    expect(screen.getByText(/No policies match/i)).toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: "Reset filters" }))
    await waitFor(() => expect(currentSearch).toBe(""))
    expect(
      screen.getByRole("button", { name: "Unfold BasePolicy" })
    ).toHaveAttribute("aria-expanded", "false")
  })

  it("C2-13: RulesScreen bulk Mute emptying selection does not falsely announce 'Selection cleared: filter changed' on Reset", async () => {
    mockViewport(true)
    setTestUrl("/demo/rules?status=enabled")
    const targetItems = listItems({ pageSize: 100 }).items.map((i) => ({
      value: i.id,
      label: i.name,
    }))
    wrap(
      <RulesScreen
        initialRules={listRules()}
        targetItems={targetItems}
        initialInspectId={null}
      />
    )

    fireEvent.click(
      document.querySelector(
        '[data-slot="table-foot-select"]'
      ) as HTMLButtonElement
    )
    fireEvent.click(document.querySelector("[data-row-select]") as HTMLElement)
    await waitFor(() =>
      expect(screen.getAllByText(/1 rule selected/).length).toBeGreaterThan(0)
    )

    fireEvent.click(screen.getByRole("button", { name: "Mute" }))
    await waitFor(() =>
      expect(screen.getByText("Select rules")).toBeInTheDocument()
    )

    const statusEl = document.querySelector('[role="status"]')
    expect(statusEl?.textContent).toBe("")

    fireEvent.click(screen.getByRole("button", { name: "Reset filters" }))
    await waitFor(() => expect(currentSearch).toBe(""))
    expect(statusEl?.textContent).toBe("")
  })

  it("C2-14: PageSizeSelect stripping ?pageSize on page 1 syncs nav trail across Activity, Items, Executions, and System", async () => {
    mockViewport(true)
    const cases: Array<{
      url: string
      expectedSearch: string
      expectedTrail: string
      renderScreen: () => void
      optionLabel: string
    }> = [
      {
        url: "/demo/activity?pageSize=5&scope=errors",
        expectedSearch: "?scope=errors",
        expectedTrail: "/demo/activity?scope=errors",
        optionLabel: "20 / page",
        renderScreen: () => {
          const initial = listActivity({ scope: "errors", pageSize: 5 })
          wrap(
            <ActivityScreen
              initial={initial}
              initialQueryKey={`|||errors||||-at|1|${initial.pageSize}`}
              urlPageSize={5}
            />
          )
        },
      },
      {
        url: "/demo/items?pageSize=5&status=active",
        expectedSearch: "?status=active",
        expectedTrail: "/demo/items?status=active",
        optionLabel: "20 / page",
        renderScreen: () => {
          const initial = listItems({ status: "active", pageSize: 5 })
          wrap(
            <ItemsScreen
              initial={initial}
              initialQueryKey={`|active|||||||name|1|${initial.pageSize}`}
              urlPageSize={5}
            />
          )
        },
      },
      {
        url: "/demo/executions?pageSize=10&q=core",
        expectedSearch: "?q=core",
        expectedTrail: "/demo/executions?q=core",
        optionLabel: "20 / page",
        renderScreen: () => {
          const initial = listExecutions({ q: "core", pageSize: 10 })
          wrap(
            <ExecutionsScreen
              initial={initial}
              groupOptions={[]}
              checkOptions={[]}
              initialQueryKey={`core||-firedAt|1|${initial.pageSize}`}
              urlPageSize={10}
            />
          )
        },
      },
      {
        url: "/demo/system?ev_pageSize=10&ev_q=sync",
        expectedSearch: "?ev_q=sync",
        expectedTrail: "/demo/system?ev_q=sync",
        optionLabel: "20 / page",
        renderScreen: () => {
          const evRes = listSystemEvents({ q: "sync", pageSize: 10 })
          const audRes = listSystemAudit({})
          wrap(
            <SystemScreen
              initialEvents={evRes}
              initialAudit={audRes}
              initialEventsQueryKey={`sync|||-at|1|${evRes.pageSize}`}
              eventsUrlPageSize={10}
              board={{
                latest: evRes.items.slice(0, 5),
                levels: { ok: 1, info: 1, warn: 1, danger: 1 },
              }}
              summary={{
                evaluatedStreams: 10,
                activePolicies: 5,
                totalAuditEntries: audRes.total,
              }}
            />
          )
        },
      },
    ]

    for (const c of cases) {
      sessionStorage.clear()
      setTestUrl(c.url)
      recordTrailVisit(new URL(c.url, "http://127.0.0.1:9000").pathname, c.url)
      c.renderScreen()
      const trigger = document.querySelector(
        '[data-slot="page-size-select"]'
      ) as HTMLElement
      fireEvent.click(trigger)
      const opt = await screen.findByRole("option", { name: c.optionLabel })
      fireEvent.pointerDown(opt)
      fireEvent.click(opt)
      await waitFor(() => expect(window.location.search).toBe(c.expectedSearch))
      expect(getTrailSnapshot().at(-1)?.url).toBe(c.expectedTrail)
      cleanup()
    }
  })

  it("C2-15: parsePageParam, stores, and list screens truncate fractional/invalid page params to integers and normalize URLs", async () => {
    expect(parsePageParam("1.5")).toBe(1)
    expect(parsePageParam(2.9)).toBe(2)
    expect(parsePageParam("0")).toBe(1)
    expect(parsePageParam("-3")).toBe(1)
    expect(parsePageParam("abc")).toBe(1)
    expect(parsePageParam(Infinity)).toBe(1)

    const act1 = listActivity({ page: 1 })
    const actFrac = listActivity({ page: 1.5 })
    expect(actFrac.page).toBe(1)
    expect(actFrac.entries.map((e) => e.id)).toEqual(
      act1.entries.map((e) => e.id)
    )
    expect(listItems({ page: 1.5 }).page).toBe(1)
    expect(listExecutions({ page: 1.5 }).page).toBe(1)
    expect(listSystemEvents({ page: 1.5 }).page).toBe(1)
    expect(listSystemAudit({ page: 1.5 }).page).toBe(1)

    mockViewport(true)
    setTestUrl("/demo/activity?page=1.5")
    wrap(
      <ActivityScreen
        initial={actFrac}
        initialQueryKey={`|||all||||-at|1|${actFrac.pageSize}`}
      />
    )
    await waitFor(() => expect(currentSearch).toBe(""))
    expect(
      document
        .querySelector("[data-pager-jump]")
        ?.getAttribute("aria-label")
    ).toContain("1–20 of 39, page 1 of 2")
    cleanup()

    setTestUrl("/demo/items?page=2.5")
    const itemsP2 = listItems({ page: 2.5 })
    wrap(
      <ItemsScreen
        initial={itemsP2}
        initialQueryKey={`||||||||name|2|${itemsP2.pageSize}`}
      />
    )
    await waitFor(() => expect(currentSearch).toBe("page=2"))
    cleanup()

    setTestUrl("/demo/rules?page=0")
    wrap(
      <RulesScreen
        initialRules={listRules()}
        targetItems={[]}
        initialInspectId={null}
      />
    )
    await waitFor(() => expect(currentSearch).toBe(""))
    cleanup()
  })

  it("C2-16: normalizeSortToken & ListTable screens fall back to default sort on ?sort=bogus while preserving ?sort=none", async () => {
    expect(normalizeSortToken("bogus", ["at", "actor", "target"], "-at")).toBe(
      "-at"
    )
    expect(normalizeSortToken("-bogus", ["at", "actor", "target"], "-at")).toBe(
      "-at"
    )
    expect(normalizeSortToken("none", ["at", "actor", "target"], "-at")).toBe(
      "none"
    )
    expect(
      resolveSortOrder("bogus", ["at", "actor", "target"], "-at")
    ).toEqual({ field: "at", dir: -1, token: "-at" })
    expect(resolveSortOrder("none", ["at", "actor", "target"], "-at")).toEqual({
      field: "at",
      dir: -1,
      token: "none",
    })

    // Activity desktop + phone
    mockViewport(true)
    setTestUrl("/demo/activity?sort=bogus")
    wrap(<ActivityScreen initial={listActivity({ sort: "bogus" })} />)
    expect(
      screen.getByRole("button", { name: "When" }).closest("th")
    ).toHaveAttribute("aria-sort", "descending")
    await waitFor(() => expect(currentSearch).toBe(""))
    cleanup()

    mockViewport(false)
    setTestUrl("/demo/activity?sort=bogus")
    wrap(<ActivityScreen initial={listActivity({ sort: "bogus" })} />)
    expect(screen.getByRole("button", { name: /^Sort/ }).textContent).toContain(
      "When (newest)"
    )
    cleanup()

    // Items desktop + phone
    mockViewport(true)
    setTestUrl("/demo/items?sort=bogus")
    wrap(<ItemsScreen initial={listItems({ sort: "bogus" })} />)
    expect(
      screen.getByRole("button", { name: "Name" }).closest("th")
    ).toHaveAttribute("aria-sort", "ascending")
    await waitFor(() => expect(currentSearch).toBe(""))
    cleanup()

    // Executions desktop + phone
    mockViewport(true)
    setTestUrl("/demo/executions?sort=bogus")
    wrap(
      <ExecutionsScreen
        initial={listExecutions({ sort: "bogus" })}
        groupOptions={[]}
        checkOptions={[]}
      />
    )
    expect(
      screen.getByRole("button", { name: "Fired" }).closest("th")
    ).toHaveAttribute("aria-sort", "descending")
    await waitFor(() => expect(currentSearch).toBe(""))
    cleanup()

    // System events + audit
    mockViewport(true)
    setTestUrl("/demo/system?ev_sort=bogus&aud_sort=bogus")
    const evRes = listSystemEvents({ sort: "bogus" })
    const audRes = listSystemAudit({ sort: "bogus" })
    wrap(
      <SystemScreen
        initialEvents={evRes}
        initialAudit={audRes}
        board={{
          latest: evRes.items.slice(0, 5),
          levels: { ok: 1, info: 1, warn: 1, danger: 1 },
        }}
        summary={{
          evaluatedStreams: 10,
          activePolicies: 5,
          totalAuditEntries: audRes.total,
        }}
      />
    )
    expect(
      screen.getByRole("button", { name: "Time" }).closest("th")
    ).toHaveAttribute("aria-sort", "descending")
    await waitFor(() => expect(currentSearch).toBe(""))
    cleanup()

    // Explicit ?sort=none stays preserved for the 3-state sort cycle
    mockViewport(true)
    setTestUrl("/demo/activity?sort=none")
    wrap(<ActivityScreen initial={listActivity({ sort: "none" })} />)
    expect(
      screen.getByRole("button", { name: "When" }).closest("th")
    ).not.toHaveAttribute("aria-sort")
    expect(currentSearch).toBe("sort=none")
    cleanup()
  })

  it("C2-17: duplicate comma-separated and QueryFilters URL tokens are deduplicated", () => {
    mockViewport(true)
    setTestUrl("/demo/groups?status=active,active")
    wrap(<GroupsScreen initial={listGroups()} />)
    const groupsTrigger = document.getElementById("groups-status")!
    expect(groupsTrigger.textContent).toBe("Active")
    expect(groupsTrigger.getAttribute("aria-label")).toBe("Status: Active")
    cleanup()

    setTestUrl("/demo/rules?status=enabled,enabled")
    wrap(
      <RulesScreen
        initialRules={listRules()}
        targetItems={[]}
        initialInspectId={null}
      />
    )
    const rulesTrigger = document.getElementById("rules-status")!
    expect(rulesTrigger.textContent).toBe("Enabled")
    expect(rulesTrigger.getAttribute("aria-label")).toBe("Status: Enabled")
    cleanup()

    setTestUrl("/demo/activity?severity=danger,danger")
    wrap(<ActivityScreen initial={listActivity({ severity: "danger,danger" })} />)
    const actTrigger = document.getElementById("activity-severity")!
    expect(actTrigger.textContent).toBe("Critical")
    expect(actTrigger.getAttribute("aria-label")).toBe("Level: Critical")
    cleanup()

    // QueryFilters multi-arity deduplication
    const parsed = parseFilterRules(
      "region:any_of:US-EAST|US-EAST",
      EXECUTION_FILTER_FIELDS
    )
    expect(parsed).toHaveLength(1)
    expect(parsed[0].values).toEqual(["US-EAST"])
  })
})
