import { readFileSync, readdirSync } from "node:fs"
import path from "node:path"

import { beforeEach, describe, expect, it } from "vitest"

import {
  getGroupReport,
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
  getItem,
  listActivity,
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
      "../app/demo/(ashy)/_components"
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
