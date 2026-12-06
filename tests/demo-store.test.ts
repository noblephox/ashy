import { beforeEach, describe, expect, it } from "vitest"

import {
  bulkActionItems,
  createItem,
  createRule,
  deleteRule,
  getItem,
  getOverview,
  getSettings,
  listActivity,
  listItems,
  listRules,
  markNotificationsRead,
  resetDemoStore,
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

  it("filters, sorts, and pages items", () => {
    const res = listItems({ status: "failed", pageSize: 10 })
    expect(res.total).toBeGreaterThan(0)
    expect(res.items.every((item) => item.status === "failed")).toBe(true)
  })

  it("validates create/update and rejects duplicate or malformed slugs", () => {
    const invalid = createItem({ name: "Bad Name!", category: "sync", owner: "Elena Vance" })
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

    const updated = updateItem(created.item.id, { description: "Updated summary" })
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

  it("validates settings and marks notifications read", () => {
    const bad = updateSettings({ refreshIntervalSec: 1, alertWebhook: "ftp://bad" })
    expect(bad.ok).toBe(false)

    const good = updateSettings({ workspaceName: "Acme Ops", retentionDays: 60 })
    expect(good.ok).toBe(true)
    expect(getSettings().workspaceName).toBe("Acme Ops")

    const afterRead = markNotificationsRead()
    expect(afterRead.every((n) => n.read)).toBe(true)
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
  })
})
