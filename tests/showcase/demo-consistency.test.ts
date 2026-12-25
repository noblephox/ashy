import { readFileSync, readdirSync } from "node:fs"
import path from "node:path"

import { beforeEach, describe, expect, it } from "vitest"

import {
  getGroup,
  getGroupReport,
  getPolicy,
  getReportsHub,
  getStreamReport,
  listExecutions,
  listGroups,
  listSchedules,
  listSystemEvents,
  listTelemetry,
  resetFleetStore,
  resetStreamBaseline,
} from "@/app/demo/_lib/fleet-store"
import { LEVELS, levelOptions, levelRank } from "@/app/demo/_lib/levels"
import {
  DEMO_NOW,
  bulkActionItems,
  getItem,
  getOverview,
  listActivity,
  listItems,
  resetDemoStore,
} from "@/app/demo/_lib/store"

/** The demo's figures must agree with each other on every screen. */

beforeEach(() => {
  resetFleetStore()
  resetDemoStore()
})

const mean = (values: number[]) =>
  Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 10) / 10

function expectGroupsAgree() {
  const hub = getReportsHub()
  for (const group of listGroups()) {
    const { streams, days } = getGroupReport(group.id)!
    const card = hub.groups.find((g) => g.groupId === group.id)!
    const at = (level: string) =>
      streams.filter((s) => s.level === level).length
    expect(group.healthPct, group.id).toBe(
      mean(streams.map((s) => s.healthPct))
    )
    expect(card.healthPct, group.id).toBe(group.healthPct)
    expect(group.matchedStreams, group.id).toBe(streams.length)
    expect(card.streamsTotal, group.id).toBe(streams.length)
    expect(
      [card.okStreams, card.warnStreams, card.criticalStreams],
      group.id
    ).toEqual([at("ok"), at("warn"), at("critical")])
    expect(group.openIncidents, group.id).toBe(at("warn") + at("critical"))
    expect(group.criticalIncidents, group.id).toBe(at("critical"))
    expect(days.at(-1)!.critical, group.id).toBe(
      streams.reduce((sum, s) => sum + s.days.at(-1)!.critical, 0)
    )
  }
  const { totals } = hub
  expect(totals.ok + totals.warn + totals.critical).toBe(totals.streams)
}

describe("demo data agrees with itself", () => {
  it("a group's figures are its streams', also after a baseline reset", () => {
    expectGroupsAgree()
    const critical = listGroups()
      .flatMap((g) => getGroupReport(g.id)!.streams)
      .find((s) => s.level === "critical")!
    resetStreamBaseline(critical.id, "Elena Vance")
    const after = getStreamReport(critical.id)!
    expect(after.level).toBe("warn")
    expect(after.trend.at(-1)!.errorRate).toBe(after.errorRate24h)
    expectGroupsAgree()
  })

  it("a stream's chart and calendar end at its figures for now", () => {
    for (const group of listGroups()) {
      for (const s of getGroupReport(group.id)!.streams) {
        const last = s.trend.at(-1)!
        expect([last.records, last.errorRate, last.latencyMs], s.id).toEqual([
          s.records24h,
          s.errorRate24h,
          s.p95Ms,
        ])
        expect(
          { ok: "ok", warn: "warn", critical: "danger" }[s.level as "ok"]
        ).toBe(s.days.at(-1)!.status)
        expect(s.errorRate24h >= last.threshold, s.id).toBe(
          s.level === "critical"
        )
      }
    }
  })

  it("a stream's limits are its group's policy's", () => {
    const check = () => {
      for (const group of listGroups()) {
        const entry = getPolicy(group.policyId)!.entries.find(
          (e) => e.checkSlug === "error_rate"
        )!
        for (const s of getGroupReport(group.id)!.streams) {
          expect(getStreamReport(s.id)!.trend.at(-1)!.threshold, s.id).toBe(
            entry.criticalThreshold
          )
          const level =
            s.errorRate24h >= entry.criticalThreshold
              ? "critical"
              : s.errorRate24h >= entry.warnThreshold
                ? "warn"
                : "ok"
          expect(level, s.id).toBe(s.level)
          // No day before yesterday was critical by this check.
          for (const point of s.trend.slice(0, -2))
            expect(point.errorRate, s.id).toBeLessThan(point.threshold)
        }
      }
    }
    check()
    for (const s of listGroups().flatMap((g) => getGroupReport(g.id)!.streams))
      if (s.level === "critical") resetStreamBaseline(s.id, "Elena Vance")
    check()
  })

  it("the sums of Overview, Reports, groups and streams agree", () => {
    const check = () => {
      const { items } = listItems({ pageSize: 200 })
      const of = (status: string) =>
        items.filter((i) => i.status === status).length
      const { totals, byCategory, attentionTotal } = getOverview()
      expect(totals.all).toBe(items.length)
      expect([
        totals.active,
        totals.degraded,
        totals.paused,
        totals.failed,
      ]).toEqual([of("active"), of("degraded"), of("paused"), of("failed")])
      expect(totals.attention).toBe(of("failed") + of("degraded"))
      expect(attentionTotal ?? totals.attention).toBe(totals.attention)
      expect(byCategory.reduce((sum, c) => sum + c.count, 0)).toBe(totals.all)

      const hub = getReportsHub()
      const groups = listGroups()
      const streams = groups.flatMap((g) => getGroupReport(g.id)!.streams)
      const sum = (key: "openIncidents" | "criticalIncidents") =>
        groups.reduce((all, g) => all + g[key], 0)
      expect(streams).toHaveLength(hub.totals.streams)
      expect(sum("openIncidents")).toBe(hub.totals.critical + hub.totals.warn)
      expect(sum("criticalIncidents")).toBe(hub.totals.critical)
      // What fired is what the calendars show.
      for (const s of streams) {
        const fired = (level: string) =>
          s.topChecks
            .filter((c) => c.level === level)
            .reduce((all, c) => all + c.count, 0)
        expect([fired("critical"), fired("warn")], s.id).toEqual([
          s.days.reduce((all, d) => all + d.critical, 0),
          s.days.reduce((all, d) => all + d.warn, 0),
        ])
      }
      expectGroupsAgree()
    }
    check()
    const { attention, paused } = getOverview().totals
    const ids = listItems({ pageSize: 200 }).items.map((i) => i.id)
    expect(bulkActionItems(ids, "resume").succeeded).toHaveLength(paused)
    expect(getOverview().totals.attention).toBe(attention)
    check()
  })

  it("a run and a stream's triggers go by the policy of their group", () => {
    const modes = new Map<string, string>()
    const runs = [1, 2, 3].flatMap(
      (page) => listExecutions({ page, pageSize: 100 }).items
    )
    expect(runs).toHaveLength(240)
    for (const run of runs) {
      const { policyId } = getGroup(run.groupIds.at(-1)!)!
      const { entries } = getPolicy(policyId)!
      for (const fired of run.firedChecks) {
        const entry = entries.find((e) => e.checkSlug === fired.slug)!
        expect(entry.mode, run.key).not.toBe("disabled")
        const number = (text: string) =>
          Math.abs(Number(text.replace(/[^\d.]/g, "")))
        const limit =
          fired.level === "critical"
            ? entry.criticalThreshold
            : entry.warnThreshold
        expect(number(fired.threshold), run.key).toBe(limit)
        if (fired.level === "critical")
          expect(entry.mode, run.key).toBe("strict")
        const value = number(fired.reading)
        const floor = entry.criticalThreshold < entry.warnThreshold
        expect(floor ? value <= limit : value >= limit, run.key).toBe(true)
        if (fired.level === "warn")
          expect(
            floor
              ? value > entry.criticalThreshold
              : value < entry.criticalThreshold,
            run.key
          ).toBe(true)
        modes.set(fired.slug, entry.mode)
      }
      if (!run.firedChecks.some((c) => c.slug === "error_rate"))
        expect(run.errorRate, run.key).toBeLessThan(
          entries.find((e) => e.checkSlug === "error_rate")!.warnThreshold
        )
    }
    expect(modes.size).toBe(8)
    for (const group of listGroups()) {
      const { entries } = getPolicy(group.policyId)!
      for (const s of getGroupReport(group.id)!.streams)
        for (const check of s.topChecks) {
          const { mode } = entries.find((e) => e.checkLabel === check.label)!
          expect(mode, `${s.id} ${check.label}`).not.toBe("disabled")
          if (check.level === "critical") expect(mode, s.id).toBe("strict")
        }
    }
  })

  it("an item knows what Activity says of it", () => {
    for (const entry of listActivity({ pageSize: 200 }).entries) {
      if (entry.targetKind !== "item") continue
      const item = getItem(entry.targetId)!
      expect(item.updatedAt >= entry.at, entry.summary).toBe(true)
      expect(item.events[0].at, item.name).toBe(item.updatedAt)
    }
  })

  it("an event's level follows from what it says", () => {
    const levelOf = new Map<string, string>()
    for (const row of listTelemetry().items) {
      const seen = levelOf.get(row.message) ?? row.severity
      expect(row.severity, row.message).toBe(seen)
      levelOf.set(row.message, seen)
      expect(row.code >= 500, row.id).toBe(
        row.severity === "danger" || row.code === 504
      )
    }
    for (const ev of listSystemEvents({ pageSize: 200 }).items) {
      expect(/could not|failed/i.test(ev.detail), ev.detail).toBe(
        ev.severity === "danger"
      )
    }
    for (const entry of listActivity({ pageSize: 200 }).entries) {
      if (!entry.action.startsWith("item.")) continue
      const status = getItem(entry.targetId)!.status
      expect(entry.action === "item.failed", entry.summary).toBe(
        status === "failed"
      )
    }
  })

  it("an execution's shards and checks add up to it", () => {
    for (const ex of listExecutions({ pageSize: 200 }).items) {
      const sum = ex.shards.reduce((total, s) => total + s.records, 0)
      expect(sum, ex.key).toBe(ex.records)
      expect(Math.max(...ex.shards.map((s) => s.durationSec)), ex.key).toBe(
        ex.durationSec
      )
      const worst = ex.firedChecks.some((c) => c.level === "critical")
        ? "critical"
        : ex.firedChecks.length > 0
          ? "warn"
          : null
      expect(worst, ex.key).toBe(
        ex.level === "critical" || ex.level === "warn" ? ex.level : null
      )
    }
  })

  it("a schedule's next run is one of its cron's", () => {
    for (const s of listSchedules().items) {
      const next = new Date(s.nextRunAt)
      const [minute, hour] = s.cron.split(" ").map(Number)
      expect(next.getTime(), s.id).toBeGreaterThan(Date.parse(DEMO_NOW))
      expect([next.getUTCMinutes(), next.getUTCHours()], s.id).toEqual([
        minute,
        hour,
      ])
      expect(s.dayOfWeek, s.id).toContain(next.getUTCDay())
    }
  })
})

describe("one word for each level", () => {
  it("both spellings of the worst level read the same", () => {
    expect(LEVELS.danger).toEqual(LEVELS.critical)
    expect(
      levelOptions(["danger", "warn", "info", "ok"]).map((o) => o.text)
    ).toEqual(["Critical", "Warning", "Info", "Normal"])
    expect(levelRank("critical")).toBe(levelRank("danger"))
    expect(
      [...(["ok", "pending", "warn", "info", "critical"] as const)].sort(
        (a, b) => levelRank(a) - levelRank(b)
      )
    ).toEqual(["critical", "warn", "info", "ok", "pending"])
  })

  it("no demo screen has level words of its own", () => {
    const dir = path.resolve(
      import.meta.dirname,
      "../../app/demo/(ashy)/_components"
    )
    for (const file of readdirSync(dir)) {
      const text = readFileSync(path.join(dir, file), "utf8")
      const own = text.match(
        /(label|header|text)[:=] ?"(OK|Warn|Error|Severity)"/
      )
      expect(own?.[0], file).toBeUndefined()
    }
  })
})
