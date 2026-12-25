/**
 * Deterministic in-memory Operations Fleet store for `/demo/*` multi-table,
 * multi-layer routes. Seeded from a fixed PRNG + DEMO_NOW so SSR and client
 * hydration always agree with zero flicker.
 */

import { DEMO_NOW, demoNow, ITEM_OWNERS } from "@/app/demo/_lib/store"
import {
  EXECUTION_SORT_FIELDS,
  FLEET_REGIONS,
  SERVICE_KINDS,
  SERVICE_TIERS,
  SYSTEM_AUDIT_SORT_FIELDS,
  SYSTEM_EVENTS_SORT_FIELDS,
  type AlertGroup,
  type AuditLogRow,
  type CheckMode,
  type DayHealthCell,
  type EngineEventRow,
  type ExecutionListResponse,
  type ExecutionShard,
  type ExecutionSource,
  type FiredCheck,
  type FleetCheck,
  type FleetExecution,
  type FleetLevel,
  type FleetPolicy,
  type FleetRegion,
  type FleetSchedule,
  type GroupStatus,
  type LiveTelemetryRow,
  type PolicyRuleEntry,
  type ReportGroupSummary,
  type ReportStream,
  type ScheduleHeatmapCell,
  type ServiceKind,
  type StreamSeverity,
} from "@/app/demo/_lib/fleet-types"
import { EXECUTION_FILTER_FIELDS } from "@/app/demo/_lib/execution-filters"
import { CHECK_MODE_MAP } from "@/app/demo/_lib/fleet-entities"
import { facet, picksOf } from "@/lib/facets"
import {
  filterRows,
  parseFilterRules,
  type FilterFieldSchema,
} from "@/lib/filter-engine"
import { num, plural, withUnit } from "@/lib/format"
import {
  DEFAULT_PAGE_SIZE,
  MAX_PAGE_SIZE,
  MIN_PAGE_SIZE,
} from "@/lib/page-size-prefs"
import { parsePageParam, resolveSortOrder } from "@/lib/sort-url"

export const MAX_TELEMETRY_ROWS = 200

const NOW_MS = Date.parse(DEMO_NOW)

function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function isoOffset(minutesAgo: number): string {
  return new Date(NOW_MS - minutesAgo * 60_000).toISOString()
}

function dateOffset(daysAgo: number): string {
  return new Date(NOW_MS - daysAgo * 86_400_000).toISOString().slice(0, 10)
}

const SERVICE_PREFIXES = [
  "ledger",
  "checkout",
  "inventory",
  "catalog",
  "pricing",
  "settlement",
  "invoice",
  "webhook",
  "dispatch",
  "metrics",
  "telemetry",
  "audit",
  "session",
  "identity",
  "search",
  "ranking",
  "archive",
  "notifier",
  "billing",
  "quota",
]

const SERVICE_SUFFIXES = ["core", "sync", "worker", "ingest", "edge", "stream"]

const CHANNELS = [
  "#ops-critical",
  "#platform-alerts",
  "#billing-oncall",
  "#data-pipelines",
  "#edge-reliability",
  "pagerduty-primary",
] as const

const BASE_CHECKS: Omit<FleetCheck, "policyCount">[] = [
  {
    slug: "error_rate",
    name: "Error rate",
    scope: "execution",
    outputUnit: "rate (%)",
    builtin: true,
    state: "published",
    description: "Share of failed records or non-2xx responses per execution.",
    sampleReading: "4.79%",
    code: `def evaluate(ctx):\n    total = max(ctx.records_total, 1)\n    rate = (ctx.records_failed / total) * 100.0\n    return Metric(value=round(rate, 2), unit="%")`,
  },
  {
    slug: "record_drop",
    name: "Record volume drop",
    scope: "execution",
    outputUnit: "delta (%)",
    builtin: true,
    state: "published",
    description:
      "Percentage drop compared against the 14-day rolling baseline.",
    sampleReading: "-38.4%",
    code: `def evaluate(ctx):\n    base = ctx.baseline.median_records\n    if not base:\n        return Metric.skip("no baseline")\n    delta = ((ctx.records_total - base) / base) * 100.0\n    return Metric(value=round(delta, 1), unit="%")`,
  },
  {
    slug: "p95_latency",
    name: "p95 latency",
    scope: "live",
    outputUnit: "duration (ms)",
    builtin: true,
    state: "published",
    description: "95th percentile end-to-end request latency across partitions.",
    sampleReading: "642 ms",
    code: `def evaluate(ctx):\n    return Metric(value=ctx.percentiles.p95_ms, unit="ms")`,
  },
  {
    slug: "http_5xx_rate",
    name: "HTTP 5xx rate",
    scope: "execution",
    outputUnit: "rate (%)",
    builtin: true,
    state: "published",
    description: "Upstream server error ratio during batch or edge processing.",
    sampleReading: "2.15%",
    code: `def evaluate(ctx):\n    req = max(ctx.http.total, 1)\n    return Metric(value=round(ctx.http.status_5xx / req * 100, 2), unit="%")`,
  },
  {
    slug: "start_delay",
    name: "Schedule start delay",
    scope: "schedule",
    outputUnit: "duration (min)",
    builtin: true,
    state: "published",
    description:
      "Minutes elapsed between expected cron slot and worker pickup.",
    sampleReading: "18 min",
    code: `def evaluate(ctx):\n    delay = (ctx.started_at - ctx.scheduled_at).total_seconds() / 60\n    return Metric(value=round(max(delay, 0), 1), unit="min")`,
  },
  {
    slug: "schema_reject_rate",
    name: "Schema reject rate",
    scope: "execution",
    outputUnit: "rate (%)",
    builtin: true,
    state: "published",
    description: "Records rejected by contract validation before landing.",
    sampleReading: "1.92%",
    code: `def evaluate(ctx):\n    return Metric(value=ctx.validation.reject_pct, unit="%")`,
  },
  {
    slug: "throughput_floor",
    name: "Throughput floor",
    scope: "live",
    outputUnit: "records/min",
    builtin: true,
    state: "published",
    description:
      "Minimum sustained processing throughput across active workers.",
    sampleReading: "840 rec/min",
    code: `def evaluate(ctx):\n    mins = max(ctx.duration_sec / 60.0, 0.1)\n    return Metric(value=round(ctx.records_total / mins), unit="rec/min")`,
  },
  {
    slug: "empty_partition",
    name: "Empty partition ratio",
    scope: "execution",
    outputUnit: "rate (%)",
    builtin: true,
    state: "published",
    description: "Partitions completing with zero emitted records.",
    sampleReading: "25.0%",
    code: `def evaluate(ctx):\n    empty = sum(1 for s in ctx.partitions if s.records == 0)\n    return Metric(value=round(empty / max(len(ctx.partitions), 1) * 100, 1), unit="%")`,
  },
  {
    slug: "duplicate_runs",
    name: "Duplicate schedule starts",
    scope: "schedule",
    outputUnit: "count (runs)",
    builtin: true,
    state: "published",
    description:
      "Overlapping executions triggered within the same schedule slot.",
    sampleReading: "2 runs",
    code: `def evaluate(ctx):\n    return Metric(value=ctx.slot.concurrent_runs, unit="runs")`,
  },
  {
    slug: "retry_storm",
    name: "Retry amplification",
    scope: "live",
    outputUnit: "ratio (x)",
    builtin: false,
    state: "published",
    description: "Custom multiplier comparing outbound retries to unique jobs.",
    sampleReading: "3.4x",
    code: `def evaluate(ctx):\n    ratio = ctx.attempts / max(ctx.unique_jobs, 1)\n    return Metric(value=round(ratio, 2), unit="x")`,
  },
  {
    slug: "dlq_growth",
    name: "Dead-letter queue growth",
    scope: "live",
    outputUnit: "count (msgs)",
    builtin: false,
    state: "published",
    description: "Net dead-letter messages accumulated in the last 60 minutes.",
    sampleReading: "148 msgs",
    code: `def evaluate(ctx):\n    return Metric(value=ctx.queue.dlq_delta_1h, unit="msgs")`,
  },
  {
    slug: "cold_start_skew",
    name: "Cold-start duration skew",
    scope: "execution",
    outputUnit: "ratio (x)",
    builtin: false,
    state: "draft",
    description:
      "Draft check flagging workers exceeding 2.5x median warmup time.",
    sampleReading: "2.9x",
    code: `def evaluate(ctx):\n    skew = ctx.warmup_ms / max(ctx.baseline.warmup_ms, 1)\n    return Metric(value=round(skew, 2), unit="x")`,
  },
]

const POLICY_SPECS: {
  id: string
  name: string
  description: string
  parentId: string | null
  depth: number
  isDefault: boolean
  overrides: Record<string, { mode: CheckMode; warn: number; crit: number }>
}[] = [
  {
    id: "pol-base",
    name: "BasePolicy",
    description: "Default baseline rules for all 12 core platform checks.",
    parentId: null,
    depth: 0,
    isDefault: true,
    overrides: {},
  },
  {
    id: "pol-eu-core",
    name: "EU Core SLA",
    description:
      "Stricter latency and schema validation thresholds for EU-WEST.",
    parentId: "pol-base",
    depth: 1,
    isDefault: false,
    overrides: {
      p95_latency: { mode: "strict", warn: 320, crit: 520 },
      schema_reject_rate: { mode: "strict", warn: 0.8, crit: 2.0 },
      error_rate: { mode: "strict", warn: 1.5, crit: 4.0 },
    },
  },
  {
    id: "pol-eu-payments",
    name: "EU Tier-1 Payments",
    description:
      "Zero-tolerance error and duplicate-start guard for settlement.",
    parentId: "pol-eu-core",
    depth: 2,
    isDefault: false,
    overrides: {
      error_rate: { mode: "strict", warn: 0.4, crit: 1.0 },
      duplicate_runs: { mode: "strict", warn: 1, crit: 2 },
      dlq_growth: { mode: "strict", warn: 10, crit: 35 },
    },
  },
  {
    id: "pol-eu-payments-canary",
    name: "Payments Canary Shadow",
    description:
      "Warn-only canary slice inheriting EU Tier-1 Payments thresholds.",
    parentId: "pol-eu-payments",
    depth: 3,
    isDefault: false,
    overrides: {
      error_rate: { mode: "warn", warn: 0.6, crit: 2.0 },
      cold_start_skew: { mode: "warn", warn: 2.0, crit: 3.5 },
    },
  },
  {
    id: "pol-us-ingest",
    name: "US High-Volume Ingest",
    description:
      "Tuned for bursty US-EAST ingestion streams and partition balance.",
    parentId: "pol-base",
    depth: 1,
    isDefault: false,
    overrides: {
      record_drop: { mode: "strict", warn: 15, crit: 35 },
      empty_partition: { mode: "strict", warn: 10, crit: 25 },
      throughput_floor: { mode: "strict", warn: 1200, crit: 600 },
    },
  },
  {
    id: "pol-us-realtime",
    name: "US Realtime Edge",
    description: "Low-latency gateway policy with retry amplification checks.",
    parentId: "pol-us-ingest",
    depth: 2,
    isDefault: false,
    overrides: {
      p95_latency: { mode: "strict", warn: 220, crit: 400 },
      retry_storm: { mode: "strict", warn: 1.8, crit: 3.0 },
    },
  },
  {
    id: "pol-ap-batch",
    name: "AP Nightly Batch",
    description:
      "Relaxed start-delay tolerance for scheduled AP-SOUTH archives.",
    parentId: "pol-base",
    depth: 1,
    isDefault: false,
    overrides: {
      start_delay: { mode: "warn", warn: 20, crit: 60 },
      p95_latency: { mode: "disabled", warn: 800, crit: 1500 },
    },
  },
  {
    id: "pol-webhooks",
    name: "Outbound Webhooks",
    description: "Tracks 5xx spikes, retry storms, and dead-letter growth.",
    parentId: "pol-base",
    depth: 1,
    isDefault: false,
    overrides: {
      http_5xx_rate: { mode: "strict", warn: 1.0, crit: 3.0 },
      retry_storm: { mode: "strict", warn: 2.0, crit: 3.5 },
      dlq_growth: { mode: "strict", warn: 25, crit: 100 },
    },
  },
  {
    id: "pol-sandbox",
    name: "Sandbox & Replay",
    description:
      "Muted non-production policy for replay and load verification.",
    parentId: "pol-base",
    depth: 1,
    isDefault: false,
    overrides: {
      error_rate: { mode: "warn", warn: 5.0, crit: 12.0 },
      record_drop: { mode: "disabled", warn: 40, crit: 70 },
    },
  },
]

const GROUP_SPECS: {
  id: string
  name: string
  description: string
  status: GroupStatus
  region: FleetRegion | "ALL"
  policyId: string
  serviceKinds: ServiceKind[]
  expiresAt: string | null
  channels: string[]
}[] = [
  {
    id: "grp-eu-payments",
    name: "EU Tier-1 Payments",
    description: "Settlement, ledger, and checkout pipelines in EU-WEST.",
    status: "active",
    region: "EU-WEST",
    policyId: "pol-eu-payments",
    serviceKinds: ["api", "worker"],
    expiresAt: null,
    channels: ["#ops-critical", "pagerduty-primary"],
  },
  {
    id: "grp-us-ingest",
    name: "US Core Ingest",
    description: "High-throughput catalog and telemetry ingestion in US-EAST.",
    status: "active",
    region: "US-EAST",
    policyId: "pol-us-ingest",
    serviceKinds: ["ingest", "stream"],
    expiresAt: null,
    channels: ["#data-pipelines", "#platform-alerts"],
  },
  {
    id: "grp-edge-gateways",
    name: "Global Edge Gateways",
    description: "Public ingress and auth gateway shards across all regions.",
    status: "active",
    region: "ALL",
    policyId: "pol-us-realtime",
    serviceKinds: ["gateway", "api"],
    expiresAt: null,
    channels: ["#edge-reliability", "pagerduty-primary"],
  },
  {
    id: "grp-outbound-webhooks",
    name: "Partner Webhooks",
    description: "Customer event dispatch and retry queues.",
    status: "active",
    region: "ALL",
    policyId: "pol-webhooks",
    serviceKinds: ["worker", "stream"],
    expiresAt: null,
    channels: ["#platform-alerts"],
  },
  {
    id: "grp-eu-core",
    name: "EU Catalog & Search",
    description: "Search indexing and ranking jobs in EU-WEST.",
    status: "active",
    region: "EU-WEST",
    policyId: "pol-eu-core",
    serviceKinds: ["ingest", "cron"],
    expiresAt: null,
    channels: ["#data-pipelines"],
  },
  {
    id: "grp-ap-nightly",
    name: "AP-SOUTH Nightly Batch",
    description: "Archive compaction and billing rollups in AP-SOUTH.",
    status: "active",
    region: "AP-SOUTH",
    policyId: "pol-ap-batch",
    serviceKinds: ["cron", "worker"],
    expiresAt: null,
    channels: ["#billing-oncall"],
  },
  {
    id: "grp-billing-close",
    name: "Month-End Billing Close",
    description: "Temporary heightened alerting for the monthly invoice close.",
    status: "active",
    region: "US-EAST",
    policyId: "pol-eu-payments",
    serviceKinds: ["worker", "cron"],
    expiresAt: "2026-12-31T23:59:00.000Z",
    channels: ["#billing-oncall", "#ops-critical"],
  },
  {
    id: "grp-canary-shadow",
    name: "Payments Canary Shadow",
    description: "Shadow evaluation group comparing v4 worker builds.",
    status: "evaluating",
    region: "EU-WEST",
    policyId: "pol-eu-payments-canary",
    serviceKinds: ["api", "worker"],
    expiresAt: "2026-12-20T18:00:00.000Z",
    channels: ["#platform-alerts"],
  },
  {
    id: "grp-ap-gateways",
    name: "AP Edge Ingress",
    description: "Regional API gateway fleet in AP-SOUTH.",
    status: "active",
    region: "AP-SOUTH",
    policyId: "pol-us-realtime",
    serviceKinds: ["gateway"],
    expiresAt: null,
    channels: ["#edge-reliability"],
  },
  {
    id: "grp-legacy-replay",
    name: "Legacy Event Replay",
    description: "Paused backfill watchers kept for incident replays.",
    status: "paused",
    region: "US-EAST",
    policyId: "pol-sandbox",
    serviceKinds: ["stream"],
    expiresAt: null,
    channels: ["#data-pipelines"],
  },
  {
    id: "grp-black-friday",
    name: "Peak Load Watch (Nov)",
    description: "Expired seasonal burst watch retained for audit reference.",
    status: "expired",
    region: "ALL",
    policyId: "pol-us-ingest",
    serviceKinds: ["api", "gateway", "ingest"],
    expiresAt: "2026-12-01T00:00:00.000Z",
    channels: ["#ops-critical"],
  },
  {
    id: "grp-eu-audit",
    name: "EU Compliance Exports",
    description: "Daily ledger export verification and contract validation.",
    status: "active",
    region: "EU-WEST",
    policyId: "pol-base",
    serviceKinds: ["cron", "ingest"],
    expiresAt: null,
    channels: ["#billing-oncall"],
  },
]

type Limits = { mode: CheckMode; warn: number; crit: number }

/** A policy as it is kept: only what it sets itself. `policyNow` adds what it
 *  inherits, `runNow` and `streamNow` the names of the groups. */
type StoredPolicy = Pick<
  FleetPolicy,
  "id" | "name" | "description" | "parentId" | "depth" | "isDefault" | "updatedAt"
> & { overrides: Record<string, Limits> }
type StoredRun = Omit<FleetExecution, "groupNames">
type StoredStream = Omit<ReportStream, "groupName">

type FleetState = {
  policies: StoredPolicy[]
  groups: AlertGroup[]
  executions: StoredRun[]
  streams: StoredStream[]
  schedules: FleetSchedule[]
  telemetry: LiveTelemetryRow[]
  engineEvents: EngineEventRow[]
  auditLogs: AuditLogRow[]
  auditSeq: number
  eventSeq: number
  jobSeq: number
}

/** BasePolicy's limits, from which every other policy inherits. */
const DEFAULT_THRESHOLDS: Record<string, Limits> = {
  error_rate: { mode: "strict", warn: 2.0, crit: 5.0 },
  record_drop: { mode: "strict", warn: 20, crit: 40 },
  p95_latency: { mode: "strict", warn: 450, crit: 800 },
  http_5xx_rate: { mode: "strict", warn: 1.5, crit: 4.0 },
  start_delay: { mode: "warn", warn: 10, crit: 30 },
  schema_reject_rate: { mode: "strict", warn: 1.5, crit: 4.0 },
  throughput_floor: { mode: "strict", warn: 900, crit: 400 },
  empty_partition: { mode: "strict", warn: 15, crit: 35 },
  duplicate_runs: { mode: "strict", warn: 1, crit: 3 },
  retry_storm: { mode: "warn", warn: 2.2, crit: 4.0 },
  dlq_growth: { mode: "warn", warn: 40, crit: 120 },
  cold_start_skew: { mode: "disabled", warn: 2.5, crit: 4.0 },
}

function buildInitialPolicies(): StoredPolicy[] {
  return POLICY_SPECS.map(({ overrides, ...spec }, idx) => ({
    ...spec,
    overrides: { ...(spec.isDefault ? DEFAULT_THRESHOLDS : overrides) },
    updatedAt: isoOffset(40 + idx * 195),
  }))
}

/** A check's limits under a policy, and the policy that sets them: itself or
 *  the nearest one above it. */
function limitsOf(
  policies: readonly StoredPolicy[],
  policyId: string | null | undefined,
  slug: string
): { limits: Limits; from: StoredPolicy } {
  const policy =
    policies.find((p) => p.id === policyId) ?? policies.find((p) => p.isDefault)!
  const limits = policy.overrides[slug]
  return limits
    ? { limits, from: policy }
    : limitsOf(policies, policy.parentId, slug)
}

/** How a check's reading is printed. */
function withCheckUnit(slug: string, value: number): string {
  if (slug === "p95_latency") return withUnit(value, "ms")
  if (slug === "start_delay") return withUnit(value, "min")
  if (slug === "throughput_floor") return withUnit(value, "rec/min")
  if (slug === "record_drop") return `${num(-value)}%`
  return `${num(value)}%`
}

/** Sorted by level, the worst comes first (levels.tsx `levelRank`). */
const WORST_FIRST: readonly FleetLevel[] = ["critical", "warn", "ok", "pending"]

/** A reading past a check's limit at that level: `at` 0 is just over it. */
function readingOver(
  { warn, crit }: Limits,
  level: "critical" | "warn",
  at: number
): number {
  const value =
    level === "warn"
      ? warn + (crit - warn) * (0.1 + at * 0.8)
      : // A floor (throughput) is passed downward and stops at zero.
        crit < warn
        ? crit * (0.9 - at * 0.6)
        : crit * (1.1 + at * 0.8)
  return Math.round(value * (crit > 100 ? 1 : 10)) / (crit > 100 ? 1 : 10)
}

/** The side of its limit on which a check fires. */
function firingSide(slug: string, { warn, crit }: Limits): "above" | "below" {
  return crit < warn || slug === "record_drop" ? "below" : "above"
}

/** "critical above 5%": the limit a reading is compared with. */
function limitText(
  slug: string,
  limits: Limits,
  level: "critical" | "warn"
): string {
  const limit = level === "critical" ? limits.crit : limits.warn
  return `${level === "critical" ? "critical" : "warning"} ${firingSide(slug, limits)} ${withCheckUnit(slug, limit)}`
}

/** The next start of a schedule after DEMO_NOW, from its days and time. */
function nextStart(
  days: readonly number[],
  hour: number,
  minute: number
): string {
  const at = new Date(NOW_MS)
  at.setUTCHours(hour, minute, 0, 0)
  while (at.getTime() <= NOW_MS || !days.includes(at.getUTCDay())) {
    at.setUTCDate(at.getUTCDate() + 1)
  }
  return at.toISOString()
}

const average = (values: readonly number[]): number =>
  values.length === 0
    ? 100
    : Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 10) / 10

/**
 * A group's figures are its streams': how many, how many are not normal (its
 * open incidents) and their average health. Run after anything changes a
 * stream, so no screen can show a group that disagrees with its streams.
 */
function syncGroupFigures(
  groups: readonly AlertGroup[],
  streams: readonly StoredStream[]
): void {
  for (const group of groups) {
    const members = streams.filter((s) => s.groupId === group.id)
    group.matchedStreams = members.length
    group.openIncidents = members.filter((s) => s.level !== "ok").length
    group.criticalIncidents = members.filter(
      (s) => s.level === "critical"
    ).length
    group.healthPct = average(members.map((s) => s.healthPct))
  }
}

/** The error rate from which a group's policy calls a stream critical. */
function errorLimit(
  policies: readonly StoredPolicy[],
  policyId: string | undefined
): number {
  return limitsOf(policies, policyId, "error_rate").limits.crit
}

/** The error rates below are drawn for BasePolicy; under another limit they scale with it. */
function rateUnder(limit: number, rate: number): number {
  return Math.round(rate * (limit / DEFAULT_THRESHOLDS.error_rate.crit) * 100) / 100
}

/** A stream with its group's name and the limit the group's policy sets now. */
function streamNow(stream: StoredStream): ReportStream {
  const { groups, policies } = getStore()
  const group = groups.find((g) => g.id === stream.groupId)
  const threshold = errorLimit(policies, group?.policyId)
  return {
    ...stream,
    groupName: group?.name ?? stream.groupId,
    trend: stream.trend.map((point) => ({ ...point, threshold })),
  }
}

/** A run with its groups' names. What fired stays as it was judged that day. */
function runNow(run: StoredRun): FleetExecution {
  const { groups } = getStore()
  return {
    ...run,
    groupNames: run.groupIds.map(
      (id) => groups.find((g) => g.id === id)?.name ?? id
    ),
  }
}

/** The group's calendar: each day is the sum of its streams' days. */
function mergeDays(streams: readonly StoredStream[]): DayHealthCell[] {
  const [first, ...rest] = streams
  if (!first) return []
  return first.days.map((cell, i) => {
    const day = { ...cell }
    for (const stream of rest) {
      day.critical += stream.days[i].critical
      day.warn += stream.days[i].warn
      day.total += stream.days[i].total
    }
    day.status = day.critical > 0 ? "danger" : day.warn > 0 ? "warn" : "ok"
    return day
  })
}

/** What an engine event says, which follows from its level. */
function engineDetail(
  kind: EngineEventRow["kind"],
  severity: StreamSeverity,
  group: AlertGroup,
  executions: number
): string {
  const failed = severity === "danger"
  const warned = severity === "warn"
  switch (kind) {
    case "evaluation":
      return failed
        ? `Could not evaluate ${executions} executions against ${group.policyName}`
        : warned
          ? `Evaluated ${executions} executions against ${group.policyName}, 2 over a limit`
          : `Evaluated ${executions} executions against ${group.policyName}`
    case "policy_sync":
      return failed
        ? `Could not compile the inheritance tree for ${group.policyName}`
        : warned
          ? `Compiled inheritance tree for ${group.policyName}, 1 override has no effect`
          : `Compiled inheritance tree for ${group.policyName}`
    case "baseline_reset":
      return failed
        ? `Could not recompute the 14-day baseline for ${group.name}`
        : warned
          ? `Recomputed baseline for ${group.name} from only 9 days`
          : `Recomputed 14-day rolling baseline for ${group.name}`
    case "job_finish":
      return failed
        ? `Re-evaluation job failed (${group.matchedStreams} streams)`
        : warned
          ? `Re-evaluation job completed, 1 of ${group.matchedStreams} streams skipped`
          : `Re-evaluation job completed (${group.matchedStreams} streams)`
    case "alert_sent":
      return failed
        ? `Could not send a notification to ${group.channels[0]}`
        : warned
          ? `Sent a notification to ${group.channels[0]} on the second try`
          : `Sent a notification to ${group.channels[0]}`
  }
}

function buildInitialFleetState(): FleetState {
  const rand = mulberry32(20261205)
  const policies = buildInitialPolicies()
  const policyById = new Map(policies.map((p) => [p.id, p]))

  const groups: AlertGroup[] = GROUP_SPECS.map((spec, i) => ({
    id: spec.id,
    name: spec.name,
    description: spec.description,
    status: spec.status,
    region: spec.region,
    policyId: spec.policyId,
    policyName: policyById.get(spec.policyId)?.name ?? "BasePolicy",
    owner: ITEM_OWNERS[i % ITEM_OWNERS.length],
    channels: spec.channels,
    serviceKinds: spec.serviceKinds,
    excludedServices: i % 3 === 0 ? [`${SERVICE_PREFIXES[i]}_legacy`] : [],
    expiresAt: spec.expiresAt,
    // From the group's streams, once they exist (`syncGroupFigures`).
    matchedStreams: 0,
    openIncidents: 0,
    criticalIncidents: 0,
    healthPct: 100,
    updatedAt: isoOffset(18 + i * 74),
    reEvalJob: {
      id: `job-${spec.id}`,
      progress: spec.status === "evaluating" ? 64 : 100,
      status: spec.status === "evaluating" ? "running" : "idle",
      startedAt: spec.status === "evaluating" ? isoOffset(3) : null,
    },
  }))

  // 240 Executions across 3 regions
  const executions: StoredRun[] = []
  for (let i = 0; i < 240; i++) {
    const region = FLEET_REGIONS[i % FLEET_REGIONS.length]
    const prefix = SERVICE_PREFIXES[i % SERVICE_PREFIXES.length]
    const suffix =
      SERVICE_SUFFIXES[
        Math.floor(i / SERVICE_PREFIXES.length) % SERVICE_SUFFIXES.length
      ]
    const service = `${prefix}_${suffix}`
    const kind = SERVICE_KINDS[i % SERVICE_KINDS.length]
    const tier = SERVICE_TIERS[i % SERVICE_TIERS.length]
    const partitions = 1 + (i % 5)
    const source: ExecutionSource =
      i % 17 === 0
        ? "manual"
        : i % 13 === 0
          ? "webhook"
          : i % 23 === 0
            ? "replay"
            : "scheduled"

    const roll = rand()
    const level: FleetLevel =
      i === 0 || i === 3 || i === 7 || roll < 0.08
        ? "critical"
        : i === 1 || i === 5 || roll < 0.24
          ? "warn"
          : roll < 0.94
            ? "ok"
            : "pending"

    const records = Math.round(850 + rand() * 44_000)
    const durationSec = Math.round(24 + rand() * 3400)
    const calm = rand() * 0.65
    const matchingGroups = groups
      .filter((g) => g.region === "ALL" || g.region === region)
      .slice(i % 3, (i % 3) + 1 + (i % 3))
    const selectedGroups =
      matchingGroups.length > 0 ? matchingGroups : [groups[0]]
    // In several groups, the last one's policy judges the run, as the last
    // override counts within a policy.
    const { policyId } = selectedGroups[selectedGroups.length - 1]
    const limitsFor = (slug: string) => limitsOf(policies, policyId, slug).limits

    const firedChecks: FiredCheck[] = []
    // The error rate is high only when the Error rate check is what fired.
    const calmRate = rateUnder(limitsFor("error_rate").crit, calm)
    let errorRate = calmRate
    let slowP95: number | null = null
    if (level === "critical" || level === "warn") {
      const checkCount = level === "critical" ? 1 + (i % 3) : 1 + (i % 2)
      for (let c = 0; c < checkCount; c++) {
        const checkLevel = c === 0 && level === "critical" ? "critical" : "warn"
        // A disabled check fires nothing and "Warn only" is never critical:
        // the next one that can fire takes its place.
        const chk = [...BASE_CHECKS.slice(0, 8), ...BASE_CHECKS.slice(0, 8)]
          .slice((i + c * 3) % 8)
          .find(({ slug }) => {
            const { mode } = limitsFor(slug)
            return (
              (mode === "strict" || (mode === "warn" && checkLevel === "warn")) &&
              !firedChecks.some((fired) => fired.slug === slug)
            )
          })!
        const limits = limitsFor(chk.slug)
        const value = readingOver(limits, checkLevel, rand())
        if (chk.slug === "error_rate") errorRate = value
        if (chk.slug === "p95_latency") slowP95 = value
        const reading = withCheckUnit(chk.slug, value)
        firedChecks.push({
          slug: chk.slug,
          label: chk.name,
          level: checkLevel,
          reading,
          threshold: limitText(chk.slug, limits, checkLevel),
          summary: `${chk.name} went ${firingSide(chk.slug, limits)} its limit (${reading}) on ${service} in ${region}.`,
          payloadJson: JSON.stringify(
            {
              check: chk.slug,
              service,
              region,
              observed: reading,
              limit: limitText(chk.slug, limits, checkLevel),
              partitions_affected: Math.min(partitions, 1 + c),
              sample_trace_id: `tr_${region.toLowerCase()}_${String(9000 + i * 7 + c)}`,
            },
            null,
            2
          ),
        })
      }
    }

    // One shard carries the trouble. The shards add up to the execution:
    // their records to its records, their error rates to its error rate.
    const badShard =
      level === "critical" ? 0 : level === "warn" ? partitions - 1 : -1
    const errorsFired = errorRate !== calmRate
    const shards: ExecutionShard[] = Array.from(
      { length: partitions },
      (_, p) => {
        const bad = p === badShard
        const share = Math.floor(records / partitions)
        const shardRate = !errorsFired
          ? errorRate
          : bad
            ? errorRate * (1 + (partitions - 1) * 0.9)
            : errorRate * 0.1
        return {
          id: `sh-${i + 1}-${p + 1}`,
          partition: p + 1,
          host: `${region.toLowerCase()}-node-${String(((i + p) % 18) + 1).padStart(2, "0")}`,
          status: bad ? level : "ok",
          records: p === 0 ? records - share * (partitions - 1) : share,
          errorRate: Math.round(shardRate * 100) / 100,
          // Shards run side by side: the slowest is the execution's duration.
          durationSec:
            p === Math.max(0, badShard)
              ? durationSec
              : Math.max(12, Math.round(durationSec * (0.62 + rand() * 0.35))),
          p95Ms:
            bad && slowP95 !== null ? slowP95 : Math.round(110 + rand() * 240),
        }
      }
    )

    const key = `run-${String(240 - i).padStart(4, "0")}`
    executions.push({
      key,
      region,
      service,
      kind,
      tier,
      partitions,
      level,
      source,
      records,
      errorRate,
      durationSec,
      firedAt: isoOffset(6 + i * 19),
      unjudged: level === "pending" || (i % 19 === 0 && level === "warn"),
      groupIds: selectedGroups.map((g) => g.id),
      firedChecks,
      shards,
      metricsJson: JSON.stringify(
        {
          execution_key: key,
          region,
          service,
          tier,
          source,
          records_emitted: records,
          error_rate_pct: errorRate,
          duration_sec: durationSec,
          partitions,
          cpu_avg_pct: Math.round(28 + rand() * 54),
          mem_peak_mb: Math.round(420 + rand() * 1800),
          policy_eval_ms: Math.round(18 + rand() * 95),
        },
        null,
        2
      ),
    })
  }

  // 36 Streams for multi-layer Reports (Group -> Stream)
  const streams: StoredStream[] = []
  for (let i = 0; i < 36; i++) {
    const grp = groups[i % groups.length]
    const region: FleetRegion =
      grp.region === "ALL"
        ? FLEET_REGIONS[i % FLEET_REGIONS.length]
        : grp.region
    const service = `${SERVICE_PREFIXES[i % SERVICE_PREFIXES.length]}_${SERVICE_SUFFIXES[i % SERVICE_SUFFIXES.length]}`
    const kind = grp.serviceKinds[i % grp.serviceKinds.length] ?? "worker"
    const level: FleetLevel =
      i % 7 === 0 ? "critical" : i % 4 === 0 ? "warn" : "ok"

    const days: DayHealthCell[] = Array.from({ length: 30 }, (_, d) => {
      const daysAgo = 29 - d
      const r = rand()
      // Today's day is the stream's level now.
      const now = daysAgo === 0
      const crit =
        level === "critical" && daysAgo < 3
          ? 2 + Math.floor(r * 3)
          : !now && r < 0.08
            ? 1
            : 0
      const warn =
        crit === 0 && (now ? level === "warn" : r < 0.25)
          ? 1 + Math.floor(r * 3)
          : 0
      const total = 12 + Math.floor(r * 12)
      return {
        date: dateOffset(daysAgo),
        status: crit > 0 ? "danger" : warn > 0 ? "warn" : "ok",
        critical: crit,
        warn,
        total,
      }
    })

    const limit = errorLimit(policies, grp.policyId)
    const records24h = Math.round(45_000 + rand() * 290_000)
    const errorRate24h = rateUnder(
      limit,
      level === "critical"
        ? 5.8 + rand() * 6
        : level === "warn"
          ? 2.1 + rand() * 1.8
          : rand() * 0.5
    )
    const p95Ms = Math.round(140 + rand() * (level === "critical" ? 560 : 210))

    // The last day of the trend is the last 24 hours: the same three figures.
    const trend = Array.from({ length: 14 }, (_, d) => {
      const daysAgo = 13 - d
      const base = {
        day: dateOffset(daysAgo),
        threshold: limit,
      }
      if (daysAgo === 0)
        return {
          ...base,
          records: records24h,
          errorRate: errorRate24h,
          latencyMs: p95Ms,
        }
      const spike = level === "critical" && daysAgo === 1
      return {
        ...base,
        records: Math.round(
          records24h *
            (level === "critical" && !spike
              ? 2.1 + rand() * 0.5
              : 0.86 + rand() * 0.24)
        ),
        errorRate: spike
          ? Math.round(errorRate24h * 88) / 100
          : rateUnder(limit, 0.4 + rand() * 1.4),
        latencyMs: spike
          ? Math.round(p95Ms * 0.92)
          : Math.round(Math.min(p95Ms, 320) * (0.8 + rand() * 0.25)),
      }
    })

    // What fired is what the calendar shows.
    const criticalFires = days.reduce((sum, cell) => sum + cell.critical, 0)
    const warnFires = days.reduce((sum, cell) => sum + cell.warn, 0)
    const latencyFires = Math.ceil(warnFires * 0.6)
    // Only what the group's policy lets fire, and critical only what is not
    // "Warn only" there.
    const modeOf = (slug: string) => limitsOf(policies, grp.policyId, slug).limits.mode
    const strict = ["error_rate", "http_5xx_rate"].find(
      (slug) => modeOf(slug) === "strict"
    )
    const [slow, other] = [
      "p95_latency",
      "record_drop",
      "schema_reject_rate",
    ].filter((slug) => modeOf(slug) !== "disabled")
    const nameOf = (slug: string | undefined) =>
      BASE_CHECKS.find((chk) => chk.slug === slug)!.name

    streams.push({
      id: `str-${String(i + 1).padStart(3, "0")}`,
      name: `${region} · ${service}`,
      service,
      region,
      kind,
      groupId: grp.id,
      level,
      healthPct:
        level === "critical"
          ? Math.round((78 + rand() * 9) * 10) / 10
          : level === "warn"
            ? Math.round((90 + rand() * 5) * 10) / 10
            : Math.round((97.5 + rand() * 2.4) * 10) / 10,
      records24h,
      errorRate24h,
      p95Ms,
      baselineVersion: `v${12 + (i % 9)}`,
      baselineResetAt: isoOffset(1440 * (2 + (i % 10))),
      days,
      trend,
      topChecks: (
        [
          { label: nameOf(strict), count: criticalFires, level: "critical" },
          { label: nameOf(slow), count: latencyFires, level: "warn" },
          {
            label: nameOf(other),
            count: warnFires - latencyFires,
            level: "warn",
          },
        ] satisfies ReportStream["topChecks"]
      ).filter((check) => check.count > 0),
    })
  }

  syncGroupFigures(groups, streams)

  // 72 Schedules (7x24 UTC heatmap)
  const schedules: FleetSchedule[] = Array.from({ length: 72 }, (_, i) => {
    const region = FLEET_REGIONS[i % FLEET_REGIONS.length]
    const service = `${SERVICE_PREFIXES[i % SERVICE_PREFIXES.length]}_${SERVICE_SUFFIXES[(i + 2) % SERVICE_SUFFIXES.length]}`
    const kind = SERVICE_KINDS[i % SERVICE_KINDS.length]
    const hourUtc = (i * 5 + (i % 3) * 2) % 24
    const minute = (i * 15) % 60
    const [dayOfWeek, cronDays, rhythm, intervalLabel] =
      i % 3 === 0
        ? ([[1, 2, 3, 4, 5], "1-5", "weekdays", "Mon–Fri"] as const)
        : i % 5 === 0
          ? ([[1], "1", "weekly", "Mondays"] as const)
          : ([[0, 1, 2, 3, 4, 5, 6], "*", "daily", "Daily"] as const)

    return {
      id: `sch-${String(i + 1).padStart(3, "0")}`,
      name: `${service} (${rhythm})`,
      service,
      region,
      kind,
      cron: `${minute} ${hourUtc} * * ${cronDays}`,
      intervalLabel,
      enabled: i % 11 !== 0,
      nextRunAt: nextStart(dayOfWeek, hourUtc, minute),
      lastStatus: i % 13 === 0 ? "critical" : i % 6 === 0 ? "warn" : "ok",
      avgDurationSec: Math.round(45 + rand() * 1400),
      dayOfWeek: [...dayOfWeek],
      hourUtc,
    }
  })

  // 1,200 Live Telemetry rows for the Live stream table
  // What happened decides the level: a message always has the same one.
  const telemetryMessages: Record<
    StreamSeverity,
    { message: string; code: number }[]
  > = {
    ok: [
      { message: "Partition checkpoint committed to object store", code: 200 },
      {
        message: "Batch validation passed with zero schema rejects",
        code: 200,
      },
      {
        message: "Watermark advanced cleanly across consumer group",
        code: 200,
      },
      { message: "Cold-start worker joined pool and warmed caches", code: 200 },
    ],
    info: [
      {
        message: "Rate limiter smoothed burst traffic on edge gateway",
        code: 200,
      },
      { message: "Circuit breaker half-open probe succeeded", code: 200 },
    ],
    warn: [
      {
        message: "Upstream timeout on replica pool, switched to fallback",
        code: 504,
      },
      {
        message: "Retry budget exceeded threshold; routed message to DLQ",
        code: 429,
      },
    ],
    danger: [
      { message: "All replicas unreachable, batch abandoned", code: 503 },
      { message: "Partition write failed after 3 retries", code: 500 },
    ],
  }
  const telemetry: LiveTelemetryRow[] = Array.from({ length: 1200 }, (_, i) => {
    const r = rand()
    const severity: StreamSeverity =
      r < 0.07 ? "danger" : r < 0.21 ? "warn" : r < 0.45 ? "info" : "ok"
    const region = FLEET_REGIONS[i % FLEET_REGIONS.length]
    const service = `${SERVICE_PREFIXES[i % SERVICE_PREFIXES.length]}_${SERVICE_SUFFIXES[(i + 1) % SERVICE_SUFFIXES.length]}`
    const latencyMs = Math.round(
      severity === "danger"
        ? 620 + rand() * 1800
        : severity === "warn"
          ? 280 + rand() * 480
          : 18 + rand() * 190
    )
    const pool = telemetryMessages[severity]
    const { message, code } = pool[i % pool.length]
    return {
      id: `tel-${String(1200 - i).padStart(4, "0")}`,
      at: new Date(NOW_MS - i * 4_500).toISOString(),
      severity,
      region,
      service,
      traceId: `tr_${(0x100000 + i * 7919).toString(16).slice(0, 8)}`,
      latencyMs,
      code,
      message,
      payload: JSON.stringify(
        {
          trace_id: `tr_${(0x100000 + i * 7919).toString(16).slice(0, 8)}`,
          region,
          service,
          http_status: code,
          latency_ms: latencyMs,
          worker_id: `${region.toLowerCase()}-w${(i % 24) + 1}`,
          queue_depth: Math.floor(rand() * 180),
        },
        null,
        2
      ),
    }
  })

  // 120 Engine Events + 60 Operator Audit logs for /demo/system multi-table screen
  const eventKinds: EngineEventRow["kind"][] = [
    "evaluation",
    "policy_sync",
    "baseline_reset",
    "job_finish",
    "alert_sent",
  ]
  const engineEvents: EngineEventRow[] = Array.from({ length: 120 }, (_, i) => {
    const kind = eventKinds[i % eventKinds.length]
    const grp = groups[i % groups.length]
    // Most engine events are routine; some warn and a few fail. The detail
    // below says which.
    const severity: StreamSeverity =
      i % 13 === 0
        ? "danger"
        : i % 6 === 0
          ? "warn"
          : kind === "baseline_reset" || kind === "alert_sent"
            ? "info"
            : "ok"
    const region =
      grp.region === "ALL"
        ? FLEET_REGIONS[i % FLEET_REGIONS.length]
        : grp.region
    return {
      id: `ev-${String(120 - i).padStart(3, "0")}`,
      at: isoOffset(4 + i * 11),
      kind,
      severity,
      region,
      target: grp.name,
      detail: engineDetail(kind, severity, grp, 12 + (i % 20)),
      durationMs: Math.round(14 + rand() * 820),
    }
  })

  const auditResources: AuditLogRow["resourceType"][] = [
    "group",
    "policy",
    "execution",
    "schedule",
    "settings",
  ]
  const auditActions: AuditLogRow["action"][] = [
    "update",
    "pause",
    "resume",
    "create",
  ]
  const auditLogs: AuditLogRow[] = Array.from({ length: 60 }, (_, i) => {
    const resourceType = auditResources[i % auditResources.length]
    const turn = Math.floor(i / auditResources.length)
    const grp = groups[i % groups.length]
    const pol = policies[i % policies.length]
    const stream = streams[i % streams.length]
    const schedule = schedules[i % schedules.length]
    const action = auditActions[turn % auditActions.length]
    const verb = {
      update: "Updated",
      pause: "Paused",
      resume: "Resumed",
      create: "Created",
      delete: "Deleted",
      reset_baseline: "Reset",
    }[action]
    // The action, the ID and the sentence are about the same thing.
    const what: Pick<AuditLogRow, "action" | "resourceId" | "summary"> =
      resourceType === "group"
        ? {
            action,
            resourceId: grp.id,
            summary: `${verb} alert group ${grp.name}`,
          }
        : resourceType === "policy"
          ? {
              action: "update",
              resourceId: pol.id,
              summary: `Adjusted check thresholds on ${pol.name}`,
            }
          : resourceType === "execution"
            ? {
                action: "reset_baseline",
                resourceId: stream.id,
                summary: `Reset rolling baseline for ${stream.name} to ${stream.baselineVersion}`,
              }
            : resourceType === "schedule"
              ? {
                  action: action === "create" ? "create" : "update",
                  resourceId: schedule.id,
                  summary:
                    action === "create"
                      ? `Created schedule ${schedule.name}`
                      : `Updated cron slot for ${schedule.name}`,
                }
              : {
                  action: "update",
                  resourceId: "workspace",
                  summary: "Updated workspace settings",
                }
    return {
      id: `aud-${String(60 - i).padStart(3, "0")}`,
      at: isoOffset(9 + i * 27),
      actor: ITEM_OWNERS[i % ITEM_OWNERS.length],
      resourceType,
      ...what,
    }
  })

  return {
    policies,
    groups,
    executions,
    streams,
    schedules,
    telemetry,
    engineEvents,
    auditLogs,
    auditSeq: auditLogs.length,
    eventSeq: engineEvents.length,
    jobSeq: 0,
  }
}

const g = globalThis as typeof globalThis & { __ashyFleetStore2?: FleetState }

function getStore(): FleetState {
  if (!g.__ashyFleetStore2) {
    g.__ashyFleetStore2 = buildInitialFleetState()
  }
  return g.__ashyFleetStore2
}

export function resetFleetStore(): void {
  g.__ashyFleetStore2 = buildInitialFleetState()
}

export function listExecutions(params: {
  q?: string
  /** Query rules (`serializeFilterRules`, fields in execution-filters.ts). */
  filter?: string
  sort?: string
  dir?: "asc" | "desc"
  page?: number
  pageSize?: number
}): ExecutionListResponse {
  const executions = getStore().executions.map(runNow)
  const q = (params.q ?? "").trim().toLowerCase()

  const found = q
    ? executions.filter((ex) =>
        `${ex.key} ${ex.service} ${ex.region} ${ex.groupNames.join(" ")}`
          .toLowerCase()
          .includes(q)
      )
    : executions
  const fields: readonly FilterFieldSchema<FleetExecution>[] =
    EXECUTION_FILTER_FIELDS
  const parsedRules = parseFilterRules(params.filter, fields)
  const { rows, counts, ruleCounts, matchedCounts } = filterRows(
    found,
    parsedRules,
    fields
  )
  const ruleFacets = parsedRules.map(
    (rule) => ruleCounts[rule.id] ?? matchedCounts[rule.field] ?? {}
  )
  const totals = { critical: 0, warn: 0, ok: 0, pending: 0, ...counts.level }

  const { field: sort, dir } = resolveSortOrder(
    params.sort,
    EXECUTION_SORT_FIELDS,
    "-firedAt",
    params.dir
  )
  const filtered = [...rows].sort((a, b) => {
    if (sort === "service") return a.service.localeCompare(b.service) * dir
    if (sort === "level")
      return (WORST_FIRST.indexOf(a.level) - WORST_FIRST.indexOf(b.level)) * dir
    if (sort === "records") return (a.records - b.records) * dir
    if (sort === "durationSec") return (a.durationSec - b.durationSec) * dir
    return a.firedAt.localeCompare(b.firedAt) * dir
  })

  const pageSize = Math.min(
    MAX_PAGE_SIZE,
    Math.max(MIN_PAGE_SIZE, Number(params.pageSize) || DEFAULT_PAGE_SIZE)
  )
  const total = filtered.length
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const page = Math.min(totalPages, parsePageParam(params.page))
  const start = (page - 1) * pageSize

  return {
    items: filtered.slice(start, start + pageSize),
    total,
    page,
    pageSize,
    totals,
    facets: counts,
    ruleFacets,
    matchedFacets: matchedCounts,
  }
}

export function getExecution(
  region: string,
  key: string
): FleetExecution | undefined {
  const run = getStore().executions.find(
    (e) => e.region.toLowerCase() === region.toLowerCase() && e.key === key
  )
  return run && runNow(run)
}

export function bulkMarkExecutions(
  keys: string[],
  action: "ack" | "replay",
  actor: string
): { updated: number; failed: { key: string; reason: string }[] } {
  const store = getStore()
  const keySet = new Set(keys)
  const known = new Set(store.executions.map((ex) => ex.key))
  const changed: StoredRun[] = []
  for (const ex of store.executions) {
    if (!keySet.has(ex.key)) continue
    if (action === "ack") {
      ex.unjudged = false
      if (ex.level === "pending") ex.level = "ok"
    } else {
      ex.source = "replay"
      ex.firedAt = demoNow()
    }
    changed.push(ex)
  }
  const updated = changed.length
  if (updated > 0) {
    store.auditLogs.unshift({
      id: `aud-${++store.auditSeq}`,
      at: demoNow(),
      actor,
      action: "update",
      resourceType: "execution",
      resourceId: changed[0].key,
      summary: `${action === "ack" ? "Acknowledged" : "Queued replay for"} ${updated === 1 ? `execution ${changed[0].key}` : plural(updated, "execution")}`,
    })
  }
  return {
    updated,
    failed: [...keySet]
      .filter((key) => !known.has(key))
      .map((key) => ({ key, reason: "Execution no longer exists." })),
  }
}

export function listGroups(params?: {
  q?: string
  status?: string
  region?: string
}): AlertGroup[] {
  const { groups } = getStore()
  const q = (params?.q ?? "").trim().toLowerCase()
  const statuses = picksOf(params?.status)
  const regions = picksOf(params?.region)
  return groups.filter((g) => {
    if (q) {
      const hay =
        `${g.name} ${g.description} ${g.policyName} ${g.owner}`.toLowerCase()
      if (!hay.includes(q)) return false
    }
    if (statuses.length > 0 && !statuses.includes(g.status)) return false
    if (regions.length > 0 && !regions.includes(g.region)) return false
    return true
  })
}

export function getGroup(id: string): AlertGroup | undefined {
  return getStore().groups.find((g) => g.id === id)
}

export function createGroup(
  body: Record<string, unknown>,
  actor: string
): { ok: true; group: AlertGroup } | { ok: false; detail: string } {
  const name = typeof body.name === "string" ? body.name.trim() : ""
  if (name.length < 2) {
    return { ok: false, detail: "Group name must be at least 2 characters" }
  }
  const store = getStore()
  const policyId =
    typeof body.policyId === "string" &&
    store.policies.some((p) => p.id === body.policyId)
      ? body.policyId
      : "pol-base"
  const policy = store.policies.find((p) => p.id === policyId)!
  const id = `grp-${name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 24)}-${store.groups.length + 1}`
  const group: AlertGroup = {
    id,
    name,
    description:
      typeof body.description === "string" ? body.description.trim() : "",
    status:
      body.status === "paused" || body.status === "active"
        ? body.status
        : "active",
    region:
      body.region === "US-EAST" ||
      body.region === "EU-WEST" ||
      body.region === "AP-SOUTH"
        ? body.region
        : "ALL",
    policyId,
    policyName: policy.name,
    owner: typeof body.owner === "string" && body.owner ? body.owner : actor,
    channels: Array.isArray(body.channels)
      ? body.channels.filter((c): c is string => typeof c === "string")
      : ["#platform-alerts"],
    serviceKinds: Array.isArray(body.serviceKinds)
      ? body.serviceKinds.filter((k): k is ServiceKind =>
          (SERVICE_KINDS as readonly string[]).includes(String(k))
        )
      : ["api", "worker"],
    excludedServices: Array.isArray(body.excludedServices)
      ? body.excludedServices.filter((s): s is string => typeof s === "string")
      : [],
    expiresAt:
      typeof body.expiresAt === "string" && body.expiresAt
        ? body.expiresAt
        : null,
    // No stream has been matched to a new group yet.
    matchedStreams: 0,
    openIncidents: 0,
    criticalIncidents: 0,
    healthPct: 100,
    updatedAt: demoNow(),
    reEvalJob: {
      id: `job-${id}`,
      progress: 100,
      status: "idle",
      startedAt: null,
    },
  }
  store.groups.unshift(group)
  store.auditLogs.unshift({
    id: `aud-${++store.auditSeq}`,
    at: demoNow(),
    actor,
    action: "create",
    resourceType: "group",
    resourceId: group.id,
    summary: `Created alert group ${group.name}`,
  })
  return { ok: true, group }
}

export function updateGroup(
  id: string,
  body: Record<string, unknown>,
  actor: string
):
  | { ok: true; group: AlertGroup }
  | { ok: false; status: number; detail: string } {
  const store = getStore()
  const group = store.groups.find((g) => g.id === id)
  if (!group) return { ok: false, status: 404, detail: "Group not found." }
  if (typeof body.name === "string") {
    const trimmed = body.name.trim()
    if (trimmed.length < 2) {
      return {
        ok: false,
        status: 422,
        detail: "Group name must be at least 2 characters",
      }
    }
    group.name = trimmed
  }
  if (typeof body.description === "string")
    group.description = body.description.trim()
  if (body.status === "active" || body.status === "paused")
    group.status = body.status
  if (
    body.region === "ALL" ||
    body.region === "US-EAST" ||
    body.region === "EU-WEST" ||
    body.region === "AP-SOUTH"
  ) {
    group.region = body.region
  }
  if (typeof body.policyId === "string") {
    const policy = store.policies.find((p) => p.id === body.policyId)
    if (policy) {
      group.policyId = policy.id
      group.policyName = policy.name
    }
  }
  if (typeof body.owner === "string" && body.owner.trim())
    group.owner = body.owner.trim()
  if (Array.isArray(body.channels)) {
    group.channels = body.channels.filter(
      (c): c is string => typeof c === "string"
    )
  }
  if (Array.isArray(body.serviceKinds)) {
    group.serviceKinds = body.serviceKinds.filter((k): k is ServiceKind =>
      (SERVICE_KINDS as readonly string[]).includes(String(k))
    )
  }
  if (Array.isArray(body.excludedServices)) {
    group.excludedServices = body.excludedServices.filter(
      (s): s is string => typeof s === "string" && s.trim().length > 0
    )
  }
  if (body.expiresAt === null || typeof body.expiresAt === "string") {
    group.expiresAt = body.expiresAt || null
  }
  group.updatedAt = demoNow()
  store.auditLogs.unshift({
    id: `aud-${++store.auditSeq}`,
    at: demoNow(),
    actor,
    action: "update",
    resourceType: "group",
    resourceId: group.id,
    summary: `Updated alert group ${group.name}`,
  })
  return { ok: true, group }
}

export function triggerGroupReEval(
  id: string,
  actor: string
):
  | { ok: true; group: AlertGroup }
  | { ok: false; status: number; detail: string } {
  const store = getStore()
  const group = store.groups.find((g) => g.id === id)
  if (!group) return { ok: false, status: 404, detail: "Group not found." }
  if (group.status === "expired") {
    return {
      ok: false,
      status: 409,
      detail: "Expired alert groups cannot be re-evaluated.",
    }
  }
  if (group.status === "evaluating") group.status = "active"
  group.reEvalJob = {
    id: `job-${++store.jobSeq}`,
    progress: 100,
    status: "done",
    startedAt: demoNow(),
  }
  group.updatedAt = demoNow()
  store.engineEvents.unshift({
    id: `ev-${++store.eventSeq}`,
    at: demoNow(),
    kind: "job_finish",
    severity: "ok",
    region: group.region === "ALL" ? "US-EAST" : group.region,
    target: group.name,
    detail: `Re-evaluated ${plural(group.matchedStreams, "stream")} under ${group.policyName}`,
    durationMs: 312,
  })
  store.auditLogs.unshift({
    id: `aud-${++store.auditSeq}`,
    at: demoNow(),
    actor,
    action: "update",
    resourceType: "group",
    resourceId: group.id,
    summary: `Triggered re-evaluation for ${group.name}`,
  })
  return { ok: true, group }
}

export function bulkGroupStatus(
  ids: string[],
  action: "active" | "paused",
  actor: string
): { updated: number } {
  const store = getStore()
  const set = new Set(ids)
  const changed: AlertGroup[] = []
  for (const g of store.groups) {
    if (!set.has(g.id) || g.status === "expired") continue
    g.status = action
    g.updatedAt = demoNow()
    changed.push(g)
  }
  const updated = changed.length
  if (updated > 0) {
    store.auditLogs.unshift({
      id: `aud-${++store.auditSeq}`,
      at: demoNow(),
      actor,
      action: action === "paused" ? "pause" : "resume",
      resourceType: "group",
      resourceId: changed[0].id,
      summary: `${action === "paused" ? "Paused" : "Resumed"} ${updated === 1 ? `alert group ${changed[0].name}` : plural(updated, "alert group")}`,
    })
  }
  return { updated }
}

/** A policy with its groups and with every check's limits, its own or
 *  inherited: groups move and get renamed, and so do the policies above it. */
function policyNow(policy: StoredPolicy): FleetPolicy {
  const { groups, policies } = getStore()
  const { overrides, ...own } = policy
  const attached = groups.filter((g) => g.policyId === policy.id)
  const entries = BASE_CHECKS.map((chk): PolicyRuleEntry => {
    const { limits, from } = limitsOf(policies, policy.id, chk.slug)
    const overridden = from === policy
    return {
      checkSlug: chk.slug,
      checkLabel: chk.name,
      unit: chk.outputUnit,
      mode: limits.mode,
      warnThreshold: limits.warn,
      criticalThreshold: limits.crit,
      inheritedFrom: overridden ? null : from.name,
      overridden,
    }
  })
  return {
    ...own,
    parentName: policies.find((p) => p.id === policy.parentId)?.name ?? null,
    ownOverrides: Object.keys(overrides).length,
    enabledCount: entries.filter((e) => e.mode !== "disabled").length,
    groupIds: attached.map((g) => g.id),
    groupNames: attached.map((g) => g.name),
    entries,
  }
}

export function listPolicies(): FleetPolicy[] {
  return getStore().policies.map(policyNow)
}

export function getPolicy(id: string): FleetPolicy | undefined {
  const policy = getStore().policies.find((p) => p.id === id)
  return policy && policyNow(policy)
}

export function updatePolicyEntry(
  policyId: string,
  checkSlug: string,
  body: Record<string, unknown>,
  actor: string
): FleetPolicy | null {
  const store = getStore()
  const policy = store.policies.find((p) => p.id === policyId)
  if (!policy) return null
  const check = BASE_CHECKS.find((chk) => chk.slug === checkSlug)
  if (!check) return null
  const limits = { ...limitsOf(store.policies, policyId, checkSlug).limits }
  if (
    body.mode === "strict" ||
    body.mode === "warn" ||
    body.mode === "disabled"
  ) {
    limits.mode = body.mode
  }
  if (
    typeof body.warnThreshold === "number" &&
    Number.isFinite(body.warnThreshold)
  ) {
    limits.warn = body.warnThreshold
  }
  if (
    typeof body.criticalThreshold === "number" &&
    Number.isFinite(body.criticalThreshold)
  ) {
    limits.crit = body.criticalThreshold
  }
  policy.overrides[checkSlug] = limits
  policy.updatedAt = demoNow()
  store.auditLogs.unshift({
    id: `aud-${++store.auditSeq}`,
    at: demoNow(),
    actor,
    action: "update",
    resourceType: "policy",
    resourceId: policy.id,
    summary: `Overrode ${check.name} on ${policy.name} (${CHECK_MODE_MAP[limits.mode].label})`,
  })
  return policyNow(policy)
}

export function listChecks(): FleetCheck[] {
  const { policies } = getStore()
  return BASE_CHECKS.map((chk) => ({
    ...chk,
    policyCount: policies.filter((p) => p.overrides[chk.slug]).length,
  }))
}

export function getReportsHub(): {
  groups: ReportGroupSummary[]
  topChecks: { label: string; count: number; level: "critical" | "warn" }[]
  totals: {
    streams: number
    critical: number
    warn: number
    ok: number
    avgHealthPct: number
  }
} {
  const { groups, streams } = getStore()
  const summaries: ReportGroupSummary[] = groups.map((g) => {
    const memberStreams = streams.filter((s) => s.groupId === g.id)
    const criticalStreams = memberStreams.filter(
      (s) => s.level === "critical"
    ).length
    const warnStreams = memberStreams.filter((s) => s.level === "warn").length
    const okStreams = memberStreams.filter((s) => s.level === "ok").length
    return {
      groupId: g.id,
      groupName: g.name,
      status: g.status,
      region: g.region,
      policyName: g.policyName,
      streamsTotal: memberStreams.length,
      criticalStreams,
      warnStreams,
      okStreams,
      healthPct: g.healthPct,
      days: mergeDays(memberStreams).slice(-14),
    }
  })

  const counts = new Map<
    string,
    { label: string; count: number; level: "critical" | "warn" }
  >()
  for (const s of streams) {
    for (const c of s.topChecks) {
      const prev = counts.get(c.label)
      if (prev) prev.count += c.count
      else counts.set(c.label, { ...c })
    }
  }
  const topChecks = [...counts.values()].sort((a, b) => b.count - a.count)

  const avgHealthPct = average(streams.map((s) => s.healthPct))

  return {
    groups: summaries,
    topChecks,
    totals: {
      streams: streams.length,
      critical: streams.filter((s) => s.level === "critical").length,
      warn: streams.filter((s) => s.level === "warn").length,
      ok: streams.filter((s) => s.level === "ok").length,
      avgHealthPct,
    },
  }
}

export function getGroupReport(groupId: string): {
  group: AlertGroup
  streams: ReportStream[]
  days: DayHealthCell[]
} | null {
  const store = getStore()
  const group = store.groups.find((g) => g.id === groupId)
  if (!group) return null
  const streams = store.streams
    .filter((s) => s.groupId === groupId)
    .map(streamNow)
  return {
    group,
    streams,
    days: mergeDays(streams),
  }
}

export function getStreamReport(streamId: string): ReportStream | undefined {
  const stream = getStore().streams.find((s) => s.id === streamId)
  return stream && streamNow(stream)
}

export function resetStreamBaseline(
  streamId: string,
  actor: string
): ReportStream | null {
  const store = getStore()
  const stream = store.streams.find((s) => s.id === streamId)
  if (!stream) return null
  const nextNum = Number(stream.baselineVersion.replace(/\D+/g, "") || "1") + 1
  stream.baselineVersion = `v${nextNum}`
  stream.baselineResetAt = demoNow()
  // A critical stream is measured anew: its figures ease with its level.
  if (stream.level === "critical") {
    stream.level = "warn"
    stream.healthPct = Math.max(stream.healthPct, 90.4)
    const group = store.groups.find((g) => g.id === stream.groupId)
    stream.errorRate24h = Math.min(
      stream.errorRate24h,
      rateUnder(errorLimit(store.policies, group?.policyId), 3.9)
    )
    syncGroupFigures(store.groups, store.streams)
  }
  const latestTrend = stream.trend.at(-1)
  if (latestTrend && latestTrend.errorRate !== stream.errorRate24h) {
    stream.trend = [
      ...stream.trend.slice(0, -1),
      { ...latestTrend, errorRate: stream.errorRate24h },
    ]
  }
  store.auditLogs.unshift({
    id: `aud-${++store.auditSeq}`,
    at: demoNow(),
    actor,
    action: "reset_baseline",
    resourceType: "execution",
    resourceId: stream.id,
    summary: `Reset rolling baseline for ${stream.name} to ${stream.baselineVersion}`,
  })
  return streamNow(stream)
}

export function listSchedules(params?: {
  q?: string
  region?: string
  kind?: string
}): { items: FleetSchedule[]; heatmap: ScheduleHeatmapCell[] } {
  const { schedules } = getStore()
  const q = (params?.q ?? "").trim().toLowerCase()
  const { rows: items } = facet(
    schedules.filter(
      (s) => !q || `${s.name} ${s.service} ${s.cron}`.toLowerCase().includes(q)
    ),
    {
      region: { picked: picksOf(params?.region), of: (s) => s.region },
      kind: { picked: picksOf(params?.kind), of: (s) => s.kind },
    }
  )

  const grid = new Map<string, number>()
  for (const s of items) {
    if (!s.enabled) continue
    for (const d of s.dayOfWeek) {
      const k = `${d}:${s.hourUtc}`
      grid.set(k, (grid.get(k) ?? 0) + 1)
    }
  }
  const heatmap: ScheduleHeatmapCell[] = []
  for (let day = 0; day < 7; day++) {
    for (let hour = 0; hour < 24; hour++) {
      heatmap.push({ day, hour, count: grid.get(`${day}:${hour}`) ?? 0 })
    }
  }
  return { items, heatmap }
}

export function listTelemetry(params?: {
  q?: string
  severity?: string
  region?: string
}): { items: LiveTelemetryRow[]; total: number } {
  const { telemetry } = getStore()
  const q = (params?.q ?? "").trim().toLowerCase()
  const severities = picksOf(params?.severity)
  const regions = picksOf(params?.region)

  const items = telemetry.filter((row) => {
    if (
      q &&
      !`${row.service} ${row.traceId} ${row.message} ${row.code}`
        .toLowerCase()
        .includes(q)
    ) {
      return false
    }
    if (severities.length > 0 && !severities.includes(row.severity)) {
      return false
    }
    if (regions.length > 0 && !regions.includes(row.region)) return false
    return true
  })
  const capped = items.slice(0, MAX_TELEMETRY_ROWS)
  return { items: capped, total: capped.length }
}

export function listSystemEvents(params: {
  q?: string
  region?: string
  severity?: string
  sort?: string
  page?: number
  pageSize?: number
}): {
  items: EngineEventRow[]
  total: number
  page: number
  pageSize: number
  facets: Record<"region" | "severity", Record<string, number>>
} {
  const { engineEvents } = getStore()
  const q = (params.q ?? "").trim().toLowerCase()

  const { rows: filtered, counts: facets } = facet(
    engineEvents.filter(
      (ev) =>
        !q || `${ev.target} ${ev.detail} ${ev.kind}`.toLowerCase().includes(q)
    ),
    {
      region: { picked: picksOf(params.region), of: (ev) => ev.region },
      severity: { picked: picksOf(params.severity), of: (ev) => ev.severity },
    }
  )
  const { field, dir } = resolveSortOrder(
    params.sort,
    SYSTEM_EVENTS_SORT_FIELDS,
    "-at"
  )
  const sorted = [...filtered].sort((a, b) => {
    if (field === "durationMs") return (a.durationMs - b.durationMs) * dir
    if (field === "target") return a.target.localeCompare(b.target) * dir
    return a.at.localeCompare(b.at) * dir
  })
  const pageSize = Math.min(
    MAX_PAGE_SIZE,
    Math.max(MIN_PAGE_SIZE, Number(params.pageSize) || DEFAULT_PAGE_SIZE)
  )
  const total = sorted.length
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const page = Math.min(totalPages, parsePageParam(params.page))
  const start = (page - 1) * pageSize
  return {
    items: sorted.slice(start, start + pageSize),
    total,
    page,
    pageSize,
    facets,
  }
}

export function listSystemAudit(params: {
  q?: string
  resourceType?: string
  sort?: string
  page?: number
  pageSize?: number
}): {
  items: AuditLogRow[]
  total: number
  page: number
  pageSize: number
  facets: Record<"resourceType", Record<string, number>>
} {
  const { auditLogs } = getStore()
  const q = (params.q ?? "").trim().toLowerCase()

  const { rows: filtered, counts: facets } = facet(
    auditLogs.filter(
      (row) =>
        !q ||
        `${row.actor} ${row.summary} ${row.resourceId} ${row.action}`
          .toLowerCase()
          .includes(q)
    ),
    {
      resourceType: {
        picked: picksOf(params.resourceType),
        of: (row) => row.resourceType,
      },
    }
  )
  const { field, dir } = resolveSortOrder(
    params.sort,
    SYSTEM_AUDIT_SORT_FIELDS,
    "-at"
  )
  const sorted = [...filtered].sort((a, b) => {
    if (field === "actor") return a.actor.localeCompare(b.actor) * dir
    if (field === "action") return a.action.localeCompare(b.action) * dir
    return a.at.localeCompare(b.at) * dir
  })
  const pageSize = Math.min(
    MAX_PAGE_SIZE,
    Math.max(MIN_PAGE_SIZE, Number(params.pageSize) || DEFAULT_PAGE_SIZE)
  )
  const total = sorted.length
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const page = Math.min(totalPages, parsePageParam(params.page))
  const start = (page - 1) * pageSize
  return {
    items: sorted.slice(start, start + pageSize),
    total,
    page,
    pageSize,
    facets,
  }
}

export { CHANNELS as FLEET_CHANNELS }
