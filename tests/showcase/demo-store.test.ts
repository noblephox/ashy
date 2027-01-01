import { beforeEach, describe, expect, it } from "vitest"

import {
  bulkMarkExecutions,
  createGroup,
  listExecutions,
  listGroups,
  updateGroup,
} from "@/app/demo/_lib/fleet-store"

import {
  bulkActionItems,
  createItem,
  createRule,
  DEMO_NOW,
  deleteRule,
  demoNow,
  getItem,
  getOverview,
  getSettings,
  listActivity,
  listItems,
  listRules,
  markNotificationsRead,
  normalizeDayBounds,
  resetDemoStore,
  restoreRule,
  throughputSeriesForRange,
  transitionItem,
  triggerRuntimeAction,
  updateItem,
  updateRule,
  updateSettings,
} from "@/app/demo/_lib/store"

beforeEach(() => {
  resetDemoStore()
})

describe("generic workspace demo store", () => {
  it("returns deterministic overview totals and category breakdown", () => {
    const overview = getOverview()
    expect(overview.totals.all).toBe(48)
    expect(overview.totals.attention).toBe(
      overview.totals.failed + overview.totals.degraded
    )
    expect(overview.byCategory).toHaveLength(4)
    expect(overview.throughputSeries).toHaveLength(24)
  })

  it("plots throughput points matching preset and custom date ranges", () => {
    const overview = getOverview()
    const days = (pts: { at: string }[]) => pts.map((p) => p.at.slice(0, 10))

    // Unset plots the 24h hourly series, Last 2d both whole days up to now.
    expect(throughputSeriesForRange(overview, { from: "", to: "" })).toEqual(
      overview.throughputSeries
    )
    const last2 = throughputSeriesForRange(overview, {
      from: "2026-12-04",
      to: "2026-12-05",
    })
    expect(last2[0]?.at).toBe("2026-12-04T00:00:00.000Z")
    expect(last2.at(-1)?.at).toBe(overview.now)

    // Today plots only 2026-12-05 points.
    const todayPts = throughputSeriesForRange(overview, {
      from: "2026-12-05",
      to: "2026-12-05",
    })
    expect(todayPts.length).toBeGreaterThanOrEqual(2)
    expect(days(todayPts).every((d) => d === "2026-12-05")).toBe(true)

    // Last 14d starts on 22 Nov and ends on 05 Dec.
    const last14 = throughputSeriesForRange(overview, {
      from: "2026-11-22",
      to: "2026-12-05",
    })
    expect(last14[0]?.at.slice(0, 10)).toBe("2026-11-22")
    expect(last14.at(-1)?.at.slice(0, 10)).toBe("2026-12-05")

    // This month stays in December (no November points).
    const thisMonth = throughputSeriesForRange(overview, {
      from: "2026-12-01",
      to: "2026-12-05",
    })
    expect(
      days(thisMonth).every((d) => d >= "2026-12-01" && d <= "2026-12-05")
    ).toBe(true)

    // Custom past range stays strictly inside 04-06 Nov 2026.
    const customNov = throughputSeriesForRange(overview, {
      from: "2026-11-04",
      to: "2026-11-06",
    })
    expect(customNov.length).toBeGreaterThanOrEqual(2)
    expect(
      days(customNov).every((d) => d >= "2026-11-04" && d <= "2026-11-06")
    ).toBe(true)

    // Every preset ending at DEMO_NOW reports the exact same point at DEMO_NOW
    // (agreeing with the Overview headline KPIs) and agrees on shared timestamps.
    const nowPoint = overview.throughputSeries.at(-1)!
    const presets = [
      { from: "", to: "" },
      { from: "2026-12-05", to: "2026-12-05" },
      { from: "2026-12-04", to: "2026-12-05" },
      { from: "2026-11-29", to: "2026-12-05" },
      { from: "2026-11-22", to: "2026-12-05" },
      { from: "2026-11-06", to: "2026-12-05" },
      { from: "2026-12-01", to: "2026-12-05" },
    ]
    const seen = new Map<string, { throughput: number; errors: number }>()
    for (const range of presets) {
      const pts = throughputSeriesForRange(overview, range)
      expect(pts.at(-1)).toEqual(nowPoint)
      for (const pt of pts) {
        const prev = seen.get(pt.at)
        if (prev) {
          expect({ throughput: pt.throughput, errors: pt.errors }).toEqual(prev)
        } else {
          seen.set(pt.at, { throughput: pt.throughput, errors: pt.errors })
        }
      }
    }

    // C3-8 & C3-9: to-only, malformed, and future dates normalize cleanly.
    expect(normalizeDayBounds("invalid", "also-invalid")).toEqual([
      undefined,
      undefined,
    ])
    expect(
      normalizeDayBounds("2027-01-01", "2027-01-05", { maxDay: "2026-12-05" })
    ).toEqual([undefined, undefined])
    expect(
      normalizeDayBounds("2026-12-01", "2027-01-05", { maxDay: "2026-12-05" })
    ).toEqual(["2026-12-01", "2026-12-05"])
    expect(
      normalizeDayBounds("", "2026-12-05", { maxDay: "2026-12-05" })
    ).toEqual([undefined, "2026-12-05"])

    const toOnlyToday = throughputSeriesForRange(overview, {
      from: "",
      to: "2026-12-05",
    })
    expect(toOnlyToday).toEqual(todayPts)
    const toOnlyPast = throughputSeriesForRange(overview, {
      from: "",
      to: "2026-12-02",
    })
    expect(toOnlyPast.length).toBeGreaterThanOrEqual(2)
    expect(days(toOnlyPast).every((d) => d === "2026-12-02")).toBe(true)
    expect(
      throughputSeriesForRange(overview, {
        from: "invalid",
        to: "also-invalid",
      })
    ).toEqual(overview.throughputSeries)
    expect(
      throughputSeriesForRange(overview, {
        from: "2027-01-01",
        to: "2027-01-05",
      })
    ).toEqual(overview.throughputSeries)
    expect(
      throughputSeriesForRange(overview, {
        from: "2026-12-01",
        to: "2027-01-05",
      })
    ).toEqual(thisMonth)
  })

  it("filters, sorts, and pages items", () => {
    const res = listItems({ status: "failed", pageSize: 10 })
    expect(res.total).toBeGreaterThan(0)
    expect(res.items.every((item) => item.status === "failed")).toBe(true)
  })

  it("validates create/update and rejects duplicate or malformed slugs", () => {
    const invalid = createItem({
      name: "Bad Name!",
      category: "sync",
      owner: "Elena Vance",
    })
    expect(invalid.ok).toBe(false)

    const created = createItem({
      name: "custom-pipeline",
      category: "catalog",
      owner: "Elena Vance",
      tags: ["priority"],
    })
    expect(created.ok).toBe(true)
    if (!created.ok) return

    const dup = createItem({
      name: "custom-pipeline",
      category: "catalog",
      owner: "Elena Vance",
    })
    expect(dup.ok).toBe(false)

    const updated = updateItem(created.item.id, {
      description: "Updated summary",
    })
    expect(updated.ok).toBe(true)
    expect(getItem(created.item.id)?.description).toBe("Updated summary")
  })

  it("supports delete + restore undo and bulk partial failures", () => {
    const paused = listItems({ status: "paused", pageSize: 1 }).items[0]
    const active = listItems({ status: "active", pageSize: 1 }).items[0]
    expect(paused).toBeDefined()
    expect(active).toBeDefined()

    const bulk = bulkActionItems([paused.id, active.id], "pause")
    expect(bulk.succeeded).toEqual([active.id])
    expect(bulk.failed).toEqual([{ id: paused.id, reason: "Already paused." }])

    const del = transitionItem(active.id, "delete")
    expect(del.ok).toBe(true)
    expect(getItem(active.id)).toBeUndefined()

    const restored = transitionItem(active.id, "restore")
    expect(restored.ok).toBe(true)
    expect(getItem(active.id)?.id).toBe(active.id)
  })

  it("undoing a bulk delete puts every row back as it was, where it stood", () => {
    // More than one page, and more than the 50 deleted items once kept.
    for (let i = 0; i < 12; i++)
      expect(
        createItem({
          name: `undo-row-${i}`,
          category: "sync",
          owner: "Elena Vance",
          tags: ["canary"],
        }).ok
      ).toBe(true)
    const items = () => listItems({ pageSize: 200 }).items
    const before = items()
    const ids = before.map(({ id }) => id)
    expect(ids.length).toBeGreaterThan(50)
    const some = [ids[7], ids[2], ids[3], ids[30]]
    for (const gone of [some, ids]) {
      expect(bulkActionItems(gone, "delete").succeeded).toEqual(gone)
      expect(items().some(({ id }) => gone.includes(id))).toBe(false)
      expect(bulkActionItems(gone, "restore").failed).toEqual([])
      expect(items()).toEqual(before)
    }
    // One refused and tried again later still finds its place.
    bulkActionItems(some, "delete")
    bulkActionItems(some.slice(1), "restore")
    bulkActionItems(some.slice(0, 1), "restore")
    expect(items()).toEqual(before)
    expect(bulkActionItems(["nope"], "restore").failed).toEqual([
      { id: "nope", reason: "Item is no longer recoverable." },
    ])

    const rules = listRules()
    const gone = [rules[4].id, rules[0].id, rules[1].id]
    for (const id of gone) expect(deleteRule(id).ok).toBe(true)
    expect(listRules()).toHaveLength(rules.length - 3)
    // Whatever the order, as after a refused one was tried again.
    for (const id of gone) expect(restoreRule(id).ok).toBe(true)
    expect(listRules()).toEqual(rules)
  })

  it("an item's JSON never doubles a value that has a field", () => {
    const keys = (json: string) => Object.keys(JSON.parse(json))
    for (const item of listItems({ pageSize: 100 }).items)
      expect(keys(getItem(item.id)!.policyJson)).toEqual(["retries"])
    const bad = updateItem("item-001", {
      policyJson: JSON.stringify({ concurrency: 4 }),
    })
    expect(bad).toMatchObject({ ok: false, issues: [{ field: "policyJson" }] })
  })

  it("validates settings and marks notifications read", () => {
    const bad = updateSettings({
      refreshIntervalSec: 1,
      alertWebhook: "ftp://bad",
    })
    expect(bad.ok).toBe(false)

    const good = updateSettings({
      workspaceName: "Acme Ops",
      retentionDays: 60,
    })
    expect(good.ok).toBe(true)
    expect(getSettings().workspaceName).toBe("Acme Ops")

    const afterRead = markNotificationsRead()
    expect(afterRead.every((n) => n.read)).toBe(true)
  })

  it("errors under a field end without a full stop", () => {
    const wrong = { concurrency: 0, timeoutMs: 0, policyJson: "{" }
    const results = [
      createItem({ ...wrong, name: "" }),
      createItem({ ...wrong, name: "No Slug" }),
      createItem({ name: listItems({}).items[0].name }),
      createRule({ thresholdMs: 1 }),
      createRule({ name: "No Slug" }),
      updateSettings({
        workspaceName: "",
        refreshIntervalSec: 0,
        retentionDays: 0,
        exportBatchLimit: 0,
        alertWebhook: "x",
      }),
      createGroup({}, "Elena Vance"),
      updateGroup(listGroups({})[0].id, { name: "" }, "Elena Vance"),
    ]
    const said = results.flatMap((result) => {
      if (result.ok) throw new Error("accepted")
      return "issues" in result
        ? result.issues.map((issue) => issue.message)
        : [result.detail]
    })
    expect(new Set(said).size).toBeGreaterThan(10)
    expect(said.filter((text) => text.endsWith("."))).toEqual([])
  })

  it("a filter's count is what picking it gives", () => {
    const base = { status: "failed,paused" }
    const { facets } = listItems(base)
    for (const [category, count] of Object.entries(facets.category))
      expect(listItems({ ...base, category }).total).toBe(count)
    const one = listItems({ tags: "canary" })
    for (const [tag, count] of Object.entries(one.facets.tags))
      expect(listItems({ tags: tag }).total).toBe(count)
    // Tags are OR: two picks give at least as many as either.
    expect(
      listItems({ tags: "canary,rate-limited" }).total
    ).toBeGreaterThanOrEqual(listItems({ tags: "canary" }).total)
  })

  it("attention and status combine (AND) with truthful status facet counts", () => {
    const att = listItems({ attention: true, pageSize: 100 })
    expect(att.total).toBeGreaterThan(0)
    expect(
      att.items.every((i) => i.status === "failed" || i.status === "degraded")
    ).toBe(true)
    // Status counts under attention reflect what picking each status gives.
    for (const [status, count] of Object.entries(att.facets.status)) {
      expect(listItems({ attention: true, status }).total).toBe(count)
    }
    expect(att.facets.status.active).toBe(0)
    expect(att.facets.status.paused).toBe(0)
    // Combining attention + status intersects them and keeps status counts stable.
    const attFailed = listItems({
      attention: true,
      status: "failed",
      pageSize: 100,
    })
    expect(attFailed.total).toBe(att.facets.status.failed)
    expect(attFailed.items.every((i) => i.status === "failed")).toBe(true)
    expect(attFailed.facets.status).toEqual(att.facets.status)
    // Combining attention + non-attention status yields 0 matches.
    const attActive = listItems({ attention: true, status: "active" })
    expect(attActive.total).toBe(0)
    expect(attActive.facets.status).toEqual(att.facets.status)
  })

  it("executions: query rules filter on the server, counts leave out their own field", () => {
    const all = listExecutions({ pageSize: 200 })
    const rules = "level:any_of:critical|warn;records:gt:20000"
    const res = listExecutions({ filter: rules, pageSize: 200 })
    expect(res.total).toBeGreaterThan(0)
    expect(res.total).toBeLessThan(all.total)
    for (const ex of res.items) {
      expect(["critical", "warn"]).toContain(ex.level)
      expect(ex.records).toBeGreaterThan(20000)
    }
    // A level's count is what picking it alone (with the other rules) gives.
    for (const [level, count] of Object.entries(res.facets.level))
      expect(
        listExecutions({ filter: `level:is:${level};records:gt:20000` }).total
      ).toBe(count)
    // "is empty" and "is not" on fields a row has several of.
    const quiet = listExecutions({ filter: "check:empty", pageSize: 200 })
    expect(quiet.items.every((ex) => ex.firedChecks.length === 0)).toBe(true)
    const notOk = listExecutions({ filter: "level:is_not:ok", pageSize: 200 })
    expect(notOk.items.some((ex) => ex.level === "ok")).toBe(false)
    // Old links: unknown params are not even read; a bad rule is dropped.
    expect(listExecutions({ filter: "nope:is:x;level:bogus:1" }).total).toBe(
      all.total
    )
  })

  it("supports Rules CRUD, Activity filtering, and Runtime maintenance toggle", () => {
    const initialRules = listRules()
    expect(initialRules.length).toBeGreaterThanOrEqual(10)

    const created = createRule({
      name: "demo-test-rule",
      trigger: "threshold",
      thresholdMs: 500,
      channel: "#ops-test",
    })
    expect(created.ok).toBe(true)
    if (!created.ok) return

    const muted = updateRule(created.rule.id, { status: "muted" })
    expect(muted.ok).toBe(true)
    if (muted.ok) expect(muted.rule.status).toBe("muted")

    const deleted = deleteRule(created.rule.id)
    expect(deleted.ok).toBe(true)

    const runtimeAfter = triggerRuntimeAction("toggle-maintenance")
    expect(runtimeAfter.maintenanceMode).toBe(true)

    const errorsOnly = listActivity({ scope: "errors", pageSize: 10 })
    expect(errorsOnly.entries.length).toBeGreaterThan(0)
    expect(
      errorsOnly.entries.every(
        (e) => e.severity === "danger" || e.severity === "warn"
      )
    ).toBe(true)
    // Several picks mean any of them, and an unknown one means nothing.
    const total = (scope?: string) => listActivity({ scope }).total
    expect(total("errors,changes")).toBeGreaterThanOrEqual(
      Math.max(total("errors"), total("changes"))
    )
    for (const odd of ["all", "__proto__", "toString"])
      expect(total(odd), odd).toBe(total())
    expect(total("errors,changes")).toBeLessThanOrEqual(
      total("errors") + total("changes")
    )
  })
  it("writes stamp the demo clock, so a fresh change reads 'just now'", () => {
    const at = Date.parse(demoNow())
    // The demo clock runs from DEMO_NOW, never from the real date.
    expect(at).toBeGreaterThanOrEqual(Date.parse(DEMO_NOW))
    expect(at - Date.parse(DEMO_NOW)).toBeLessThan(86_400_000)
    const id = listItems({ pageSize: 1 }).items[0]!.id
    const paused = transitionItem(id, "pause")
    expect(paused.ok).toBe(true)
    if (!paused.ok) return
    const stamped = Date.parse(paused.item.updatedAt)
    expect(Math.abs(stamped - Date.parse(demoNow()))).toBeLessThan(5_000)
    const key = listExecutions({}).items[0]!.key
    expect(bulkMarkExecutions([key, "gone"], "replay", "Test")).toEqual({
      updated: 1,
      failed: [{ key: "gone", reason: "Execution no longer exists." }],
    })
    const fired = listExecutions({}).items.find((e) => e.key === key)!
    expect(
      Math.abs(Date.parse(fired.firedAt) - Date.parse(demoNow()))
    ).toBeLessThan(5_000)
  })
})
