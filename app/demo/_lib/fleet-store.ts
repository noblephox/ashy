/**
 * Deterministic in-memory Operations Fleet store for `/demo/*` multi-table,
 * multi-layer routes. Seeded from a fixed PRNG + DEMO_NOW so SSR and client
 * hydration always agree with zero flicker.
 */

import { DEMO_NOW, ITEM_OWNERS } from "@/app/demo/_lib/store"
import {
  FLEET_REGIONS,
  SERVICE_KINDS,
  SERVICE_TIERS,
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

const SERVICE_SUFFIXES = [
  "core",
  "sync",
  "worker",
  "ingest",
  "edge",
  "stream",
]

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
    description: "Percentage drop compared against the 14-day rolling baseline.",
    sampleReading: "-38.4%",
    code: `def evaluate(ctx):\n    base = ctx.baseline.median_records\n    if not base:\n        return Metric.skip("no baseline")\n    delta = ((ctx.records_total - base) / base) * 100.0\n    return Metric(value=round(delta, 1), unit="%")`,
  },
  {
    slug: "p95_latency",
    name: "P95 latency",
    scope: "live",
    outputUnit: "duration (ms)",
    builtin: true,
    state: "published",
    description: "95th percentile end-to-end request latency across shards.",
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
    description: "Minutes elapsed between expected cron slot and worker pickup.",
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
    description: "Minimum sustained processing throughput across active workers.",
    sampleReading: "840 rec/m",
    code: `def evaluate(ctx):\n    mins = max(ctx.duration_sec / 60.0, 0.1)\n    return Metric(value=round(ctx.records_total / mins), unit="rec/m")`,
  },
  {
    slug: "empty_partition",
    name: "Empty partition ratio",
    scope: "execution",
    outputUnit: "rate (%)",
    builtin: true,
    state: "published",
    description: "Shards completing with zero emitted records.",
    sampleReading: "25.0%",
    code: `def evaluate(ctx):\n    empty = sum(1 for s in ctx.shards if s.records == 0)\n    return Metric(value=round(empty / max(len(ctx.shards), 1) * 100, 1), unit="%")`,
  },
  {
    slug: "duplicate_runs",
    name: "Duplicate schedule starts",
    scope: "schedule",
    outputUnit: "count (runs)",
    builtin: true,
    state: "published",
    description: "Overlapping executions triggered within the same schedule slot.",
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
    description: "Draft check flagging workers exceeding 2.5x median warmup time.",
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
    description: "Stricter latency and schema validation thresholds for EU-WEST.",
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
    description: "Zero-tolerance error and duplicate-start guard for settlement.",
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
    description: "Warn-only canary slice inheriting EU Tier-1 Payments thresholds.",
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
    description: "Tuned for bursty US-EAST ingestion streams and partition balance.",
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
    description: "Relaxed start-delay tolerance for scheduled AP-SOUTH archives.",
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
    description: "Muted non-production policy for replay and load verification.",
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
    description: "Temporary heightened alerting for quarterly invoice close.",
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

type FleetState = {
  checks: FleetCheck[]
  policies: FleetPolicy[]
  groups: AlertGroup[]
  executions: FleetExecution[]
  streams: ReportStream[]
  schedules: FleetSchedule[]
  telemetry: LiveTelemetryRow[]
  engineEvents: EngineEventRow[]
  auditLogs: AuditLogRow[]
}

function buildInitialPolicies(): FleetPolicy[] {
  const defaultThresholds: Record<string, { mode: CheckMode; warn: number; crit: number }> = {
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

  const byId = new Map(POLICY_SPECS.map((p) => [p.id, p]))

  function resolveEntries(specId: string): PolicyRuleEntry[] {
    const chain: typeof POLICY_SPECS = []
    let cur = byId.get(specId)
    while (cur) {
      chain.unshift(cur)
      cur = cur.parentId ? byId.get(cur.parentId) : undefined
    }
    return BASE_CHECKS.map((chk) => {
      let mode = defaultThresholds[chk.slug].mode
      let warn = defaultThresholds[chk.slug].warn
      let crit = defaultThresholds[chk.slug].crit
      let sourceName: string | null = "BasePolicy"
      let overridden = specId === "pol-base"

      for (const node of chain) {
        const ov = node.overrides[chk.slug]
        if (ov) {
          mode = ov.mode
          warn = ov.warn
          crit = ov.crit
          if (node.id === specId) {
            overridden = true
            sourceName = null
          } else {
            sourceName = node.name
          }
        }
      }
      if (specId === "pol-base") {
        sourceName = null
      }
      return {
        checkSlug: chk.slug,
        checkLabel: chk.name,
        unit: chk.outputUnit,
        mode,
        warnThreshold: warn,
        criticalThreshold: crit,
        inheritedFrom: overridden ? null : sourceName,
        overridden,
      }
    })
  }

  return POLICY_SPECS.map((spec, idx) => {
    const entries = resolveEntries(spec.id)
    const attached = GROUP_SPECS.filter((g) => g.policyId === spec.id)
    const parent = spec.parentId ? byId.get(spec.parentId) : undefined
    return {
      id: spec.id,
      name: spec.name,
      description: spec.description,
      parentId: spec.parentId,
      parentName: parent?.name ?? null,
      depth: spec.depth,
      isDefault: spec.isDefault,
      ownOverrides: spec.isDefault
        ? entries.length
        : Object.keys(spec.overrides).length,
      enabledCount: entries.filter((e) => e.mode !== "disabled").length,
      groupIds: attached.map((g) => g.id),
      groupNames: attached.map((g) => g.name),
      updatedAt: isoOffset(40 + idx * 195),
      entries,
    }
  })
}

function buildInitialFleetState(): FleetState {
  const rand = mulberry32(20261205)
  const policies = buildInitialPolicies()
  const policyById = new Map(policies.map((p) => [p.id, p]))

  const checks: FleetCheck[] = BASE_CHECKS.map((chk) => ({
    ...chk,
    policyCount: policies.filter((p) =>
      p.entries.some((e) => e.checkSlug === chk.slug && e.overridden)
    ).length,
  }))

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
    matchedStreams: 3 + (i % 4),
    openIncidents:
      spec.status === "paused" || spec.status === "expired"
        ? 0
        : i < 4
          ? 2 + (i % 3)
          : i % 2,
    healthPct:
      spec.status === "paused"
        ? 100
        : Math.max(76, Math.round((99.2 - (i < 4 ? (4 - i) * 3.8 : i * 0.4)) * 10) / 10),
    updatedAt: isoOffset(18 + i * 74),
    reEvalJob: {
      id: `job-${spec.id}`,
      progress: spec.status === "evaluating" ? 64 : 100,
      status: spec.status === "evaluating" ? "running" : "idle",
      startedAt: spec.status === "evaluating" ? isoOffset(3) : null,
    },
  }))

  // 240 Executions across 3 regions
  const executions: FleetExecution[] = []
  for (let i = 0; i < 240; i++) {
    const region = FLEET_REGIONS[i % FLEET_REGIONS.length]
    const prefix = SERVICE_PREFIXES[i % SERVICE_PREFIXES.length]
    const suffix = SERVICE_SUFFIXES[Math.floor(i / SERVICE_PREFIXES.length) % SERVICE_SUFFIXES.length]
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
    const errorRate =
      level === "critical"
        ? Math.round((5.2 + rand() * 14) * 100) / 100
        : level === "warn"
          ? Math.round((1.6 + rand() * 3.1) * 100) / 100
          : Math.round(rand() * 0.65 * 100) / 100

    const matchingGroups = groups
      .filter((g) => g.region === "ALL" || g.region === region)
      .slice(i % 3, (i % 3) + 1 + (i % 3))
    const selectedGroups =
      matchingGroups.length > 0 ? matchingGroups : [groups[0]]

    const firedChecks: FiredCheck[] = []
    if (level === "critical" || level === "warn") {
      const checkCount = level === "critical" ? 1 + (i % 3) : 1 + (i % 2)
      for (let c = 0; c < checkCount; c++) {
        const chk = BASE_CHECKS[(i + c * 3) % 8]
        const reading =
          chk.slug === "error_rate"
            ? `${errorRate}%`
            : chk.slug === "record_drop"
              ? `-${Math.round(22 + rand() * 36)}%`
              : chk.slug === "p95_latency"
                ? `${Math.round(520 + rand() * 680)} ms`
                : chk.slug === "start_delay"
                  ? `${Math.round(14 + rand() * 48)} min`
                  : `${Math.round((2 + rand() * 9) * 10) / 10}%`
        firedChecks.push({
          slug: chk.slug,
          label: chk.name,
          level: c === 0 && level === "critical" ? "critical" : "warn",
          reading,
          threshold: c === 0 && level === "critical" ? "> 5.0% crit" : "> 2.0% warn",
          summary: `${chk.name} exceeded policy threshold (${reading}) on ${service} in ${region}.`,
          payloadJson: JSON.stringify(
            {
              check: chk.slug,
              service,
              region,
              observed: reading,
              baseline_14d: "1.12%",
              partitions_affected: Math.min(partitions, 1 + c),
              sample_trace_id: `tr_${region.toLowerCase()}_${String(9000 + i * 7 + c)}`,
            },
            null,
            2
          ),
        })
      }
    }

    const shards: ExecutionShard[] = Array.from({ length: partitions }, (_, p) => {
      const shardStatus: FleetLevel =
        level === "critical" && p === 0
          ? "critical"
          : level === "warn" && p === partitions - 1
            ? "warn"
            : "ok"
      return {
        id: `sh-${i + 1}-${p + 1}`,
        partition: p + 1,
        host: `${region.toLowerCase()}-node-${String((i + p) % 18 + 1).padStart(2, "0")}`,
        status: shardStatus,
        records: Math.max(0, Math.round(records / partitions + (rand() - 0.5) * 400)),
        errorRate:
          shardStatus === "critical"
            ? errorRate
            : Math.round(rand() * 1.1 * 100) / 100,
        durationSec: Math.max(12, Math.round(durationSec * (0.82 + rand() * 0.35))),
        p95Ms: Math.round(110 + rand() * (shardStatus === "critical" ? 780 : 240)),
      }
    })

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
      groupNames: selectedGroups.map((g) => g.name),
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
  const streams: ReportStream[] = []
  for (let i = 0; i < 36; i++) {
    const grp = groups[i % groups.length]
    const region: FleetRegion =
      grp.region === "ALL" ? FLEET_REGIONS[i % FLEET_REGIONS.length] : grp.region
    const service = `${SERVICE_PREFIXES[i % SERVICE_PREFIXES.length]}_${SERVICE_SUFFIXES[i % SERVICE_SUFFIXES.length]}`
    const kind = grp.serviceKinds[i % grp.serviceKinds.length] ?? "worker"
    const level: FleetLevel =
      i % 7 === 0 ? "critical" : i % 4 === 0 ? "warn" : "ok"

    const days: DayHealthCell[] = Array.from({ length: 30 }, (_, d) => {
      const daysAgo = 29 - d
      const r = rand()
      const crit =
        level === "critical" && daysAgo < 3
          ? 2 + Math.floor(r * 3)
          : r < 0.08
            ? 1
            : 0
      const warn = crit === 0 && r < 0.25 ? 1 + Math.floor(r * 3) : 0
      const total = 12 + Math.floor(r * 12)
      return {
        date: dateOffset(daysAgo),
        status: crit > 0 ? "danger" : warn > 0 ? "warn" : "ok",
        critical: crit,
        warn,
        total,
      }
    })

    const trend = Array.from({ length: 14 }, (_, d) => {
      const daysAgo = 13 - d
      const spike = level === "critical" && daysAgo <= 1
      return {
        day: dateOffset(daysAgo).slice(5),
        records: Math.round((spike ? 4200 : 12_500) + rand() * 5200),
        errorRate: Math.round((spike ? 6.4 + rand() * 4 : 0.4 + rand() * 1.4) * 100) / 100,
        latencyMs: Math.round((spike ? 580 : 185) + rand() * 160),
        threshold: 4.0,
      }
    })

    streams.push({
      id: `str-${String(i + 1).padStart(3, "0")}`,
      name: `${region} · ${service}`,
      service,
      region,
      kind,
      groupId: grp.id,
      groupName: grp.name,
      level,
      healthPct:
        level === "critical"
          ? Math.round((78 + rand() * 9) * 10) / 10
          : level === "warn"
            ? Math.round((90 + rand() * 5) * 10) / 10
            : Math.round((97.5 + rand() * 2.4) * 10) / 10,
      records24h: Math.round(45_000 + rand() * 290_000),
      errorRate24h:
        level === "critical"
          ? Math.round((5.8 + rand() * 6) * 100) / 100
          : level === "warn"
            ? Math.round((1.9 + rand() * 2) * 100) / 100
            : Math.round(rand() * 0.5 * 100) / 100,
      p95Ms: Math.round(140 + rand() * (level === "critical" ? 560 : 210)),
      baselineVersion: `v${12 + (i % 9)}`,
      baselineResetAt: isoOffset(1440 * (2 + (i % 10))),
      days,
      trend,
      topChecks: [
        { label: "Error rate", count: level === "critical" ? 9 : 2, level: "critical" },
        { label: "P95 latency", count: 4 + (i % 5), level: "warn" },
        { label: "Record volume drop", count: 1 + (i % 4), level: "warn" },
      ],
    })
  }

  // 72 Schedules (7x24 UTC heatmap)
  const schedules: FleetSchedule[] = Array.from({ length: 72 }, (_, i) => {
    const region = FLEET_REGIONS[i % FLEET_REGIONS.length]
    const service = `${SERVICE_PREFIXES[i % SERVICE_PREFIXES.length]}_${SERVICE_SUFFIXES[(i + 2) % SERVICE_SUFFIXES.length]}`
    const kind = SERVICE_KINDS[i % SERVICE_KINDS.length]
    const hourUtc = (i * 5 + (i % 3) * 2) % 24
    const minute = (i * 15) % 60
    const isWeekdayOnly = i % 3 === 0
    const dayOfWeek = isWeekdayOnly ? [1, 2, 3, 4, 5] : [0, 1, 2, 3, 4, 5, 6]
    const cron = isWeekdayOnly
      ? `${minute} ${hourUtc} * * 1-5`
      : i % 5 === 0
        ? `*/30 * * * *`
        : `${minute} ${hourUtc} * * *`

    return {
      id: `sch-${String(i + 1).padStart(3, "0")}`,
      name: `${service} (${isWeekdayOnly ? "weekdays" : "daily"})`,
      service,
      region,
      kind,
      cron,
      intervalLabel: i % 5 === 0 ? "Every 30m" : isWeekdayOnly ? "Mon–Fri" : "Daily",
      enabled: i % 11 !== 0,
      nextRunAt: new Date(NOW_MS + (15 + i * 22) * 60_000).toISOString(),
      lastStatus:
        i % 13 === 0 ? "critical" : i % 6 === 0 ? "warn" : "ok",
      avgDurationSec: Math.round(45 + rand() * 1400),
      dayOfWeek,
      hourUtc,
    }
  })

  // 1,200 Live Telemetry rows for the Live stream table
  const telemetryMessages = [
    "Partition checkpoint committed to object store",
    "Batch validation passed with zero schema rejects",
    "Upstream timeout on replica pool — switched to fallback",
    "Retry budget exceeded threshold; routed message to DLQ",
    "Watermark advanced cleanly across consumer group",
    "Rate limiter smoothed burst traffic on edge gateway",
    "Circuit breaker half-open probe succeeded",
    "Cold-start worker joined pool and warmed caches",
  ]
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
    const code =
      severity === "danger"
        ? i % 2 === 0
          ? 503
          : 500
        : severity === "warn"
          ? 429
          : 200
    return {
      id: `tel-${String(1200 - i).padStart(4, "0")}`,
      at: new Date(NOW_MS - i * 4_500).toISOString(),
      severity,
      region,
      service,
      traceId: `tr_${(0x100000 + i * 7919).toString(16).slice(0, 8)}`,
      latencyMs,
      code,
      message: telemetryMessages[i % telemetryMessages.length],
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
    const region = FLEET_REGIONS[i % FLEET_REGIONS.length]
    const severity: StreamSeverity =
      i % 15 === 0 ? "danger" : i % 5 === 0 ? "warn" : i % 2 === 0 ? "info" : "ok"
    const grp = groups[i % groups.length]
    return {
      id: `ev-${String(120 - i).padStart(3, "0")}`,
      at: isoOffset(4 + i * 11),
      kind,
      severity,
      region,
      target: grp.name,
      detail:
        kind === "evaluation"
          ? `Evaluated ${12 + (i % 20)} executions against ${grp.policyName}`
          : kind === "policy_sync"
            ? `Compiled inheritance tree for ${grp.policyName}`
            : kind === "baseline_reset"
              ? `Recomputed 14-day rolling baseline for ${grp.name}`
              : kind === "alert_sent"
                ? `Dispatched notification to ${grp.channels[0]}`
                : `Re-evaluation job completed (${grp.matchedStreams} streams)`,
      durationMs: Math.round(14 + rand() * 820),
    }
  })

  const auditActions: AuditLogRow["action"][] = [
    "update",
    "create",
    "pause",
    "resume",
    "reset_baseline",
    "delete",
  ]
  const auditResources: AuditLogRow["resourceType"][] = [
    "group",
    "policy",
    "execution",
    "schedule",
    "settings",
  ]
  const auditLogs: AuditLogRow[] = Array.from({ length: 60 }, (_, i) => {
    const action = auditActions[i % auditActions.length]
    const resourceType = auditResources[i % auditResources.length]
    const grp = groups[i % groups.length]
    const pol = policies[i % policies.length]
    return {
      id: `aud-${String(60 - i).padStart(3, "0")}`,
      at: isoOffset(9 + i * 27),
      actor: ITEM_OWNERS[i % ITEM_OWNERS.length],
      action,
      resourceType,
      resourceId: resourceType === "policy" ? pol.id : grp.id,
      summary:
        resourceType === "policy"
          ? `Adjusted check thresholds on ${pol.name}`
          : resourceType === "group"
            ? `${action === "pause" ? "Paused" : action === "resume" ? "Resumed" : "Updated"} alert group ${grp.name}`
            : resourceType === "schedule"
              ? `Updated cron slot for ${schedules[i % schedules.length].service}`
              : `Recorded ${action.replace("_", " ")} on ${resourceType}`,
    }
  })

  return {
    checks,
    policies,
    groups,
    executions,
    streams,
    schedules,
    telemetry,
    engineEvents,
    auditLogs,
  }
}

const g = globalThis as typeof globalThis & { __ashyFleetStore?: FleetState }

function getStore(): FleetState {
  if (!g.__ashyFleetStore) {
    g.__ashyFleetStore = buildInitialFleetState()
  }
  return g.__ashyFleetStore
}

export function resetFleetStore(): void {
  g.__ashyFleetStore = buildInitialFleetState()
}

export function listExecutions(params: {
  q?: string
  level?: string
  region?: string
  group?: string
  source?: string
  unjudged?: boolean
  sort?: string
  dir?: "asc" | "desc"
  page?: number
  pageSize?: number
}): ExecutionListResponse {
  const { executions } = getStore()
  const q = (params.q ?? "").trim().toLowerCase()
  const levels = (params.level ?? "").split(",").filter(Boolean)
  const regions = (params.region ?? "").split(",").filter(Boolean)
  const group = (params.group ?? "").trim()
  const source = (params.source ?? "").trim()

  // Everything but the level filter: the Level facet counts what each level
  // would add, so ticking one level does not zero (and disable) the others.
  const besidesLevel = executions.filter((ex) => {
    if (q) {
      const hay = `${ex.key} ${ex.service} ${ex.region} ${ex.groupNames.join(" ")}`.toLowerCase()
      if (!hay.includes(q)) return false
    }
    if (regions.length > 0 && !regions.includes(ex.region)) return false
    if (group && !ex.groupIds.includes(group)) return false
    if (source && ex.source !== source) return false
    if (params.unjudged && !ex.unjudged) return false
    return true
  })
  let filtered =
    levels.length > 0
      ? besidesLevel.filter((ex) => levels.includes(ex.level))
      : besidesLevel

  const totals = {
    critical: besidesLevel.filter((e) => e.level === "critical").length,
    warn: besidesLevel.filter((e) => e.level === "warn").length,
    ok: besidesLevel.filter((e) => e.level === "ok").length,
    pending: besidesLevel.filter((e) => e.level === "pending").length,
  }

  const dir = params.dir === "asc" ? 1 : -1
  const sort = params.sort ?? "firedAt"
  filtered = [...filtered].sort((a, b) => {
    if (sort === "service") return a.service.localeCompare(b.service) * dir
    if (sort === "level") return a.level.localeCompare(b.level) * dir
    if (sort === "records") return (a.records - b.records) * dir
    if (sort === "durationSec") return (a.durationSec - b.durationSec) * dir
    if (sort === "errorRate") return (a.errorRate - b.errorRate) * dir
    return a.firedAt.localeCompare(b.firedAt) * dir
  })

  const pageSize = Math.min(200, Math.max(10, Number(params.pageSize) || 20))
  const total = filtered.length
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const page = Math.min(totalPages, Math.max(1, Number(params.page) || 1))
  const start = (page - 1) * pageSize

  return {
    items: filtered.slice(start, start + pageSize),
    total,
    page,
    pageSize,
    totals,
  }
}

export function getExecution(
  region: string,
  key: string
): FleetExecution | undefined {
  return getStore().executions.find(
    (e) => e.region.toLowerCase() === region.toLowerCase() && e.key === key
  )
}

export function bulkMarkExecutions(
  keys: string[],
  action: "ack" | "replay",
  actor: string
): { updated: number } {
  const store = getStore()
  const keySet = new Set(keys)
  let updated = 0
  for (const ex of store.executions) {
    if (!keySet.has(ex.key)) continue
    if (action === "ack") {
      ex.unjudged = false
      if (ex.level === "pending") ex.level = "ok"
    } else {
      ex.source = "replay"
      ex.firedAt = DEMO_NOW
    }
    updated++
  }
  if (updated > 0) {
    store.auditLogs.unshift({
      id: `aud-${Date.now()}`,
      at: DEMO_NOW,
      actor,
      action: "update",
      resourceType: "execution",
      resourceId: keys[0] ?? "batch",
      summary: `${action === "ack" ? "Acknowledged" : "Queued replay for"} ${updated} executions`,
    })
  }
  return { updated }
}

export function listGroups(params?: {
  q?: string
  status?: string
  region?: string
}): AlertGroup[] {
  const { groups } = getStore()
  const q = (params?.q ?? "").trim().toLowerCase()
  const statuses = (params?.status ?? "").split(",").filter(Boolean)
  const region = (params?.region ?? "").trim()
  return groups.filter((g) => {
    if (q) {
      const hay = `${g.name} ${g.description} ${g.policyName} ${g.owner}`.toLowerCase()
      if (!hay.includes(q)) return false
    }
    if (statuses.length > 0 && !statuses.includes(g.status)) return false
    if (region && g.region !== region) return false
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
    return { ok: false, detail: "Group name must be at least 2 characters." }
  }
  const store = getStore()
  const policyId =
    typeof body.policyId === "string" && store.policies.some((p) => p.id === body.policyId)
      ? body.policyId
      : "pol-base"
  const policy = store.policies.find((p) => p.id === policyId)!
  const id = `grp-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 24)}-${store.groups.length + 1}`
  const group: AlertGroup = {
    id,
    name,
    description: typeof body.description === "string" ? body.description.trim() : "",
    status:
      body.status === "paused" || body.status === "active" ? body.status : "active",
    region:
      body.region === "US-EAST" || body.region === "EU-WEST" || body.region === "AP-SOUTH"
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
    expiresAt: typeof body.expiresAt === "string" && body.expiresAt ? body.expiresAt : null,
    matchedStreams: 4,
    openIncidents: 0,
    healthPct: 100,
    updatedAt: DEMO_NOW,
    reEvalJob: { id: `job-${id}`, progress: 100, status: "idle", startedAt: null },
  }
  store.groups.unshift(group)
  policy.groupIds.push(group.id)
  policy.groupNames.push(group.name)
  store.auditLogs.unshift({
    id: `aud-${Date.now()}`,
    at: DEMO_NOW,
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
): { ok: true; group: AlertGroup } | { ok: false; status: number; detail: string } {
  const store = getStore()
  const group = store.groups.find((g) => g.id === id)
  if (!group) return { ok: false, status: 404, detail: "Group not found." }
  if (typeof body.name === "string") {
    const trimmed = body.name.trim()
    if (trimmed.length < 2) {
      return { ok: false, status: 422, detail: "Group name must be at least 2 characters." }
    }
    group.name = trimmed
  }
  if (typeof body.description === "string") group.description = body.description.trim()
  if (body.status === "active" || body.status === "paused") group.status = body.status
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
  if (typeof body.owner === "string" && body.owner.trim()) group.owner = body.owner.trim()
  if (Array.isArray(body.channels)) {
    group.channels = body.channels.filter((c): c is string => typeof c === "string")
  }
  if (Array.isArray(body.serviceKinds)) {
    group.serviceKinds = body.serviceKinds.filter((k): k is ServiceKind =>
      (SERVICE_KINDS as readonly string[]).includes(String(k))
    )
  }
  if (body.expiresAt === null || typeof body.expiresAt === "string") {
    group.expiresAt = body.expiresAt || null
  }
  group.updatedAt = DEMO_NOW
  store.auditLogs.unshift({
    id: `aud-${Date.now()}`,
    at: DEMO_NOW,
    actor,
    action: "update",
    resourceType: "group",
    resourceId: group.id,
    summary: `Updated alert group ${group.name}`,
  })
  return { ok: true, group }
}

export function triggerGroupReEval(id: string, actor: string): AlertGroup | null {
  const store = getStore()
  const group = store.groups.find((g) => g.id === id)
  if (!group) return null
  group.status = "active"
  group.reEvalJob = {
    id: `job-${id}-${Date.now()}`,
    progress: 100,
    status: "done",
    startedAt: DEMO_NOW,
  }
  group.updatedAt = DEMO_NOW
  store.engineEvents.unshift({
    id: `ev-${Date.now()}`,
    at: DEMO_NOW,
    kind: "job_finish",
    severity: "ok",
    region: group.region === "ALL" ? "US-EAST" : group.region,
    target: group.name,
    detail: `Re-evaluated ${group.matchedStreams} streams under ${group.policyName}`,
    durationMs: 312,
  })
  store.auditLogs.unshift({
    id: `aud-${Date.now()}`,
    at: DEMO_NOW,
    actor,
    action: "update",
    resourceType: "group",
    resourceId: group.id,
    summary: `Triggered re-evaluation for ${group.name}`,
  })
  return group
}

export function bulkGroupStatus(
  ids: string[],
  action: "active" | "paused",
  actor: string
): { updated: number } {
  const store = getStore()
  const set = new Set(ids)
  let updated = 0
  for (const g of store.groups) {
    if (!set.has(g.id) || g.status === "expired") continue
    g.status = action
    g.updatedAt = DEMO_NOW
    updated++
  }
  if (updated > 0) {
    store.auditLogs.unshift({
      id: `aud-${Date.now()}`,
      at: DEMO_NOW,
      actor,
      action: action === "paused" ? "pause" : "resume",
      resourceType: "group",
      resourceId: ids[0] ?? "batch",
      summary: `${action === "paused" ? "Paused" : "Activated"} ${updated} alert groups`,
    })
  }
  return { updated }
}

export function listPolicies(): FleetPolicy[] {
  return getStore().policies
}

export function getPolicy(id: string): FleetPolicy | undefined {
  return getStore().policies.find((p) => p.id === id)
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
  const entry = policy.entries.find((e) => e.checkSlug === checkSlug)
  if (!entry) return null
  if (body.mode === "strict" || body.mode === "warn" || body.mode === "disabled") {
    entry.mode = body.mode
  }
  if (typeof body.warnThreshold === "number" && Number.isFinite(body.warnThreshold)) {
    entry.warnThreshold = body.warnThreshold
  }
  if (typeof body.criticalThreshold === "number" && Number.isFinite(body.criticalThreshold)) {
    entry.criticalThreshold = body.criticalThreshold
  }
  entry.overridden = true
  entry.inheritedFrom = null
  policy.ownOverrides = policy.entries.filter((e) => e.overridden).length
  policy.enabledCount = policy.entries.filter((e) => e.mode !== "disabled").length
  policy.updatedAt = DEMO_NOW
  store.auditLogs.unshift({
    id: `aud-${Date.now()}`,
    at: DEMO_NOW,
    actor,
    action: "update",
    resourceType: "policy",
    resourceId: policy.id,
    summary: `Overrode ${entry.checkLabel} on ${policy.name} (${entry.mode})`,
  })
  return policy
}

export function listChecks(): FleetCheck[] {
  return getStore().checks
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
    const criticalStreams = memberStreams.filter((s) => s.level === "critical").length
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
      days: memberStreams[0]?.days.slice(-14) ?? [],
    }
  })

  const counts = new Map<string, { label: string; count: number; level: "critical" | "warn" }>()
  for (const s of streams) {
    for (const c of s.topChecks) {
      const prev = counts.get(c.label)
      if (prev) prev.count += c.count
      else counts.set(c.label, { ...c })
    }
  }
  const topChecks = [...counts.values()].sort((a, b) => b.count - a.count)

  const avgHealthPct =
    streams.length > 0
      ? Math.round(
          (streams.reduce((sum, s) => sum + s.healthPct, 0) / streams.length) * 10
        ) / 10
      : 100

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
  const streams = store.streams.filter((s) => s.groupId === groupId)
  return {
    group,
    streams,
    days: streams[0]?.days ?? [],
  }
}

export function getStreamReport(streamId: string): ReportStream | undefined {
  return getStore().streams.find((s) => s.id === streamId)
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
  stream.baselineResetAt = DEMO_NOW
  if (stream.level === "critical") stream.level = "warn"
  store.auditLogs.unshift({
    id: `aud-${Date.now()}`,
    at: DEMO_NOW,
    actor,
    action: "reset_baseline",
    resourceType: "execution",
    resourceId: stream.id,
    summary: `Reset rolling baseline for ${stream.name} to ${stream.baselineVersion}`,
  })
  return stream
}

export function listSchedules(params?: {
  q?: string
  region?: string
  kind?: string
}): { items: FleetSchedule[]; heatmap: ScheduleHeatmapCell[] } {
  const { schedules } = getStore()
  const q = (params?.q ?? "").trim().toLowerCase()
  const region = (params?.region ?? "").trim()
  const kind = (params?.kind ?? "").trim()

  const items = schedules.filter((s) => {
    if (q && !`${s.name} ${s.service} ${s.cron}`.toLowerCase().includes(q)) {
      return false
    }
    if (region && s.region !== region) return false
    if (kind && s.kind !== kind) return false
    return true
  })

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
  const severities = (params?.severity ?? "").split(",").filter(Boolean)
  const region = (params?.region ?? "").trim()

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
    if (region && row.region !== region) return false
    return true
  })
  return { items, total: items.length }
}

export function listSystemEvents(params: {
  q?: string
  region?: string
  severity?: string
  page?: number
  pageSize?: number
}): { items: EngineEventRow[]; total: number; page: number; pageSize: number } {
  const { engineEvents } = getStore()
  const q = (params.q ?? "").trim().toLowerCase()
  const region = (params.region ?? "").trim()
  const severity = (params.severity ?? "").trim()

  const filtered = engineEvents.filter((ev) => {
    if (q && !`${ev.target} ${ev.detail} ${ev.kind}`.toLowerCase().includes(q)) {
      return false
    }
    if (region && ev.region !== region) return false
    if (severity && ev.severity !== severity) return false
    return true
  })
  const pageSize = Math.min(200, Math.max(10, Number(params.pageSize) || 10))
  const total = filtered.length
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const page = Math.min(totalPages, Math.max(1, Number(params.page) || 1))
  const start = (page - 1) * pageSize
  return { items: filtered.slice(start, start + pageSize), total, page, pageSize }
}

export function listSystemAudit(params: {
  q?: string
  resourceType?: string
  page?: number
  pageSize?: number
}): { items: AuditLogRow[]; total: number; page: number; pageSize: number } {
  const { auditLogs } = getStore()
  const q = (params.q ?? "").trim().toLowerCase()
  const resourceType = (params.resourceType ?? "").trim()

  const filtered = auditLogs.filter((row) => {
    if (
      q &&
      !`${row.actor} ${row.summary} ${row.resourceId} ${row.action}`
        .toLowerCase()
        .includes(q)
    ) {
      return false
    }
    if (resourceType && row.resourceType !== resourceType) return false
    return true
  })
  const pageSize = Math.min(200, Math.max(10, Number(params.pageSize) || 10))
  const total = filtered.length
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const page = Math.min(totalPages, Math.max(1, Number(params.page) || 1))
  const start = (page - 1) * pageSize
  return { items: filtered.slice(start, start + pageSize), total, page, pageSize }
}

export { CHANNELS as FLEET_CHANNELS }
