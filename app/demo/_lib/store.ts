/**
 * Deterministic in-memory store for the isolated Workspace demo (`/demo`).
 * Lives strictly under `app/demo/_lib/` so `lib/` stays 100% pure kit template.
 * Fixed reference clock (`DEMO_NOW`) guarantees SSR and client hydration agree.
 */

import {
  concurrencyIssue,
  DEFAULT_POLICY,
  itemNameIssue,
  policyIssue,
  SETTINGS_CHECKS,
  timeoutIssue,
} from "@/app/demo/_lib/field-checks"
import { parseDay } from "@/components/kit/date-field-days"
import { DEFAULT_OPERATOR_NAME } from "@/lib/ashy-meta"
import { activityScopes } from "@/app/demo/_lib/activity-scopes"
import { facet, picksOf } from "@/lib/facets"
import { plural, withUnit } from "@/lib/format"
import {
  DEFAULT_PAGE_SIZE,
  MAX_PAGE_SIZE,
  MIN_PAGE_SIZE,
} from "@/lib/page-size-prefs"
import { parsePageParam, resolveSortOrder } from "@/lib/sort-url"

export const DEMO_NOW = "2026-12-05T12:00:00.000Z"
const NOW_MS = Date.parse(DEMO_NOW)

/** When this server process started its demo clock (kept across hot reloads). */
const CLOCK_KEY = Symbol.for("noblephox.panel.demo-clock-start")

/**
 * The demo clock: DEMO_NOW plus the time since the server started. Writes
 * stamp this (never the real date, which is days past the seeded data) and
 * the panel layout seeds `AshyProvider now` with it, so a change made just
 * now reads "just now". Ids may still use Date.now() for uniqueness.
 */
export function demoNow(): string {
  const g = globalThis as Record<symbol, number | undefined>
  const start = (g[CLOCK_KEY] ??= Date.now())
  return new Date(NOW_MS + Math.max(0, Date.now() - start)).toISOString()
}

export type ItemStatus = "active" | "degraded" | "paused" | "failed"
export type ItemCategory = "billing" | "catalog" | "sync" | "webhook"
export type RuleStatus = "enabled" | "muted" | "draft"
export type RuleTrigger = "threshold" | "schedule" | "webhook" | "anomaly"
export type ActivitySeverity = "ok" | "info" | "warn" | "danger"

export const ITEM_CATEGORIES: readonly ItemCategory[] = [
  "billing",
  "catalog",
  "sync",
  "webhook",
]

export const ITEM_OWNERS = [
  "Elena Vance",
  "Marcus Chen",
  "Priya Nair",
  "Tomasz Kowalski",
  "Amina Okafor",
  "Soren Lindqvist",
  "Hana Takahashi",
  "Mateo Rivera",
  "Nadia Benali",
  "Liam Gallagher",
  "Mei-Ling Zhou",
  "David Osei",
] as const

export const OWNER_ROLES: Record<string, string> = {
  "Elena Vance": "Platform Lead · eu-west",
  "Marcus Chen": "Data Infra · us-east",
  "Priya Nair": "Billing Core · eu-central",
  "Tomasz Kowalski": "Reliability · eu-west",
  "Amina Okafor": "Integrations · us-west",
  "Soren Lindqvist": "Catalog Ops · eu-north",
  "Hana Takahashi": "Sync Pipelines · ap-northeast",
  "Mateo Rivera": "Webhook Edge · us-east",
  "Nadia Benali": "Observability · eu-west",
  "Liam Gallagher": "Storage Core · eu-west",
  "Mei-Ling Zhou": "Security Ops · ap-southeast",
  "David Osei": "Release Eng · us-west",
}

export const ITEM_TAGS = [
  "priority",
  "scheduled",
  "audited",
  "canary",
  "self-healing",
  "rate-limited",
] as const

export const RULE_TRIGGERS: readonly RuleTrigger[] = [
  "threshold",
  "schedule",
  "webhook",
  "anomaly",
]

export type ItemEvent = {
  id: string
  at: string
  kind: ActivitySeverity
  summary: string
  actor: string
}

export type WorkspaceItem = {
  id: string
  name: string
  status: ItemStatus
  category: ItemCategory
  owner: string
  throughput: number
  latencyMs: number
  errorRate: number
  cpuPct: number
  memPct: number
  concurrency: number
  timeoutMs: number
  sampleRate: number
  autoRetry: boolean
  maintenanceDate: string
  nextRunAt: string
  webhookSecret: string
  policyJson: string
  tags: string[]
  description: string
  updatedAt: string
  createdAt: string
  events: ItemEvent[]
}

export type RoutingRule = {
  id: string
  name: string
  status: RuleStatus
  trigger: RuleTrigger
  targetItemId: string
  targetItemName: string
  thresholdMs: number
  channel: string
  owner: string
  autoEscalate: boolean
  matches24h: number
  updatedAt: string
  expression: string
}

/** A rule as it is kept: the item's name and the number in the expression
 *  (`{threshold}`) come in when it is read (`ruleNow`). */
type StoredRule = Omit<RoutingRule, "targetItemName">

export type AuditEntry = {
  id: string
  at: string
  severity: ActivitySeverity
  action: string
  summary: string
  actor: string
  targetKind: "item" | "rule" | "settings"
  targetId: string
  targetLabel: string
  highImpact: boolean
  metadata: Record<string, string | number | boolean>
}

export type DemoNotification = {
  id: string
  title: string
  detail: string
  tone: ActivitySeverity
  at: string
  href?: string
  read: boolean
}

export type DemoSettings = {
  workspaceName: string
  refreshIntervalSec: number
  retentionDays: number
  exportBatchLimit: number
  samplingThresholdPct: number
  maintenanceDate: string
  scheduledFreezeAt: string
  alertWebhook: string
  signingKey: string
  digestEnabled: boolean
  strictValidation: boolean
  maintenanceMode: boolean
  defaultCategory: ItemCategory
}

export type SystemRuntimeStatus = {
  maintenanceMode: boolean
  lastCheckAt: string
  healthy: number
  degraded: number
  failed: number
  paused: number
}

export type OverviewPayload = {
  now: string
  runtime: SystemRuntimeStatus
  totals: {
    all: number
    active: number
    degraded: number
    paused: number
    failed: number
    attention: number
    rulesEnabled: number
    rulesMuted: number
    rulesDraft: number
    rulesTotal: number
  }
  capacity: {
    cpuPct: number
    memPct: number
    queuePct: number
    /** The busiest single item. */
    cpuMaxPct: number
    memMaxPct: number
  }
  byCategory: Array<{ category: ItemCategory; label: string; count: number }>
  attention: WorkspaceItem[]
  attentionTotal: number
  throughputSeries: Array<{ at: string; throughput: number; errors: number }>
  throughputSeries7d: Array<{ at: string; throughput: number; errors: number }>
  throughputSeries30d: Array<{ at: string; throughput: number; errors: number }>
  unreadNotifications: number
  unreadCritical: number
}

const NAMES = [
  "invoice-dispatcher",
  "tax-reconciler",
  "sku-indexer",
  "price-normalizer",
  "inventory-mirror",
  "order-webhook",
  "refund-ledger",
  "media-transcoder",
  "search-hydrator",
  "export-bundler",
  "quota-tracker",
  "audit-archiver",
  "billing-rollup",
  "catalog-diff",
  "partner-feed",
  "event-fanout",
  "metric-compactor",
  "alert-router",
  "token-rotator",
  "schema-validator",
  "batch-importer",
  "report-builder",
  "cache-warmer",
  "digest-mailer",
  "currency-sync",
  "locale-packer",
  "tag-classifier",
  "usage-aggregator",
  "webhook-retry",
  "settlement-check",
  "asset-pruner",
  "snapshot-runner",
  "feed-sanitizer",
  "session-sweeper",
  "rule-evaluator",
  "cost-estimator",
  "label-generator",
  "policy-checker",
  "archive-verifier",
  "delta-publisher",
  "queue-balancer",
  "receipt-signer",
  "index-rebuilder",
  "rate-limiter",
  "contract-sync",
  "health-sampler",
  "metric-exporter",
  "payload-router",
] as const

const STATUS_CYCLE: readonly ItemStatus[] = [
  "active",
  "active",
  "active",
  "active",
  "active",
  "degraded",
  "paused",
  "active",
  "active",
  "failed",
  "active",
  "degraded",
]

const CATEGORY_CYCLE: readonly ItemCategory[] = [
  "sync",
  "catalog",
  "billing",
  "sync",
  "catalog",
  "webhook",
  "sync",
  "billing",
  "catalog",
  "sync",
  "webhook",
  "billing",
]

function isoAgo(minutes: number): string {
  return new Date(NOW_MS - minutes * 60_000).toISOString()
}

function isoDayOffset(days: number): string {
  return new Date(NOW_MS + days * 86_400_000).toISOString().slice(0, 10)
}

function seedItems(): WorkspaceItem[] {
  return NAMES.map((name, i) => {
    const status = STATUS_CYCLE[i % STATUS_CYCLE.length]
    const category = CATEGORY_CYCLE[i % CATEGORY_CYCLE.length]
    const owner = ITEM_OWNERS[i % ITEM_OWNERS.length]
    const tags = [
      ITEM_TAGS[i % ITEM_TAGS.length],
      ...(i % 3 === 0 ? [ITEM_TAGS[(i + 2) % ITEM_TAGS.length]] : []),
    ]
    const latencyMs =
      status === "failed"
        ? 820 + (i % 7) * 45
        : status === "degraded"
          ? 340 + (i % 5) * 38
          : 42 + (i % 11) * 14
    const throughput = status === "paused" ? 0 : 120 + ((i * 73) % 1450)
    const errorRate =
      status === "failed"
        ? 14.2 + (i % 5)
        : status === "degraded"
          ? 2.4 + (i % 4) * 0.6
          : (i % 4) * 0.05
    const cpuPct =
      status === "paused"
        ? 2
        : status === "failed"
          ? 88 + (i % 10)
          : status === "degraded"
            ? 72 + (i % 14)
            : 24 + ((i * 11) % 44)
    const memPct =
      status === "paused"
        ? 9
        : status === "failed"
          ? 91 + (i % 7)
          : status === "degraded"
            ? 78 + (i % 11)
            : 32 + ((i * 13) % 42)
    const concurrency = 4 + ((i * 3) % 28)
    const timeoutMs = 1500 + (i % 6) * 1500
    const sampleRate = status === "active" ? 25 + (i % 4) * 25 : 100
    const autoRetry = status !== "paused"
    const maintenanceDate = i % 4 === 0 ? isoDayOffset(7 + (i % 14)) : ""
    const nextRunAt =
      status === "paused"
        ? ""
        : `${isoDayOffset(1 + (i % 3))}T${String(6 + (i % 12)).padStart(2, "0")}:00`
    const id = `item-${String(i + 1).padStart(3, "0")}`

    return {
      id,
      name,
      status,
      category,
      owner,
      throughput,
      latencyMs,
      errorRate: Number(errorRate.toFixed(2)),
      cpuPct,
      memPct,
      concurrency,
      timeoutMs,
      sampleRate,
      autoRetry,
      maintenanceDate,
      nextRunAt,
      webhookSecret: `whsec_demo_${String(i + 1).padStart(3, "0")}_9f4c2a8b7e1d`,
      policyJson: DEFAULT_POLICY,
      tags,
      description: `Managed ${category} pipeline owned by ${owner}. Processes scheduled and event-driven batches with automatic retries.`,
      updatedAt: isoAgo(8 + i * 17),
      createdAt: isoAgo(60 * 24 * (14 + (i % 45))),
      events: [
        {
          id: `ev-${i}-1`,
          at: isoAgo(8 + i * 17),
          kind:
            status === "failed"
              ? "danger"
              : status === "degraded"
                ? "warn"
                : status === "paused"
                  ? "info"
                  : "ok",
          summary:
            status === "failed"
              ? "Batch execution failed after 3 retries (upstream 503)."
              : status === "degraded"
                ? "p95 latency exceeded 300ms threshold for 10m."
                : status === "paused"
                  ? "Paused manually before maintenance window."
                  : "Completed scheduled checkpoint with zero dropped records.",
          actor: owner,
        },
        {
          id: `ev-${i}-2`,
          at: isoAgo(180 + i * 23),
          kind: "info",
          summary: "Configuration checksum verified.",
          actor: "system",
        },
        {
          id: `ev-${i}-3`,
          at: isoAgo(640 + i * 31),
          kind: "ok",
          summary: "Promoted revision v2.4 to active.",
          actor: ITEM_OWNERS[(i + 1) % ITEM_OWNERS.length],
        },
      ],
    }
  })
}

function seedRules(items: WorkspaceItem[]): StoredRule[] {
  const specs: Array<{
    name: string
    status: RuleStatus
    trigger: RuleTrigger
    itemIdx: number
    thresholdMs: number
    channel: string
    autoEscalate: boolean
    matches24h: number
    expression: string
  }> = [
    {
      name: "p95-latency-guard",
      status: "enabled",
      trigger: "threshold",
      itemIdx: 5,
      thresholdMs: 350,
      channel: "#ops-latency",
      autoEscalate: true,
      matches24h: 14,
      expression: "p95_ms > {threshold} for 5m",
    },
    {
      name: "failed-batch-pager",
      status: "enabled",
      trigger: "anomaly",
      itemIdx: 9,
      thresholdMs: 800,
      channel: "#ops-critical",
      autoEscalate: true,
      matches24h: 9,
      expression: "error_rate_pct >= 5.0",
    },
    {
      name: "nightly-rollup-check",
      status: "enabled",
      trigger: "schedule",
      itemIdx: 12,
      thresholdMs: 2000,
      channel: "#billing-ops",
      autoEscalate: false,
      matches24h: 2,
      expression: "cron(0 2 * * *) && lag > 120s",
    },
    {
      name: "webhook-5xx-burst",
      status: "enabled",
      trigger: "webhook",
      itemIdx: 28,
      thresholdMs: 500,
      channel: "#integrations",
      autoEscalate: true,
      matches24h: 21,
      expression: "http_5xx_count >= 10 in 2m",
    },
    {
      name: "catalog-diff-drift",
      status: "muted",
      trigger: "anomaly",
      itemIdx: 13,
      thresholdMs: 600,
      channel: "#catalog",
      autoEscalate: false,
      matches24h: 4,
      expression: "delta_rows > 25000",
    },
    {
      name: "quota-saturation-warn",
      status: "enabled",
      trigger: "threshold",
      itemIdx: 10,
      thresholdMs: 250,
      channel: "#ops-capacity",
      autoEscalate: false,
      matches24h: 6,
      expression: "cpu_pct > 85 || mem_pct > 85",
    },
    {
      name: "token-expiry-reminder",
      status: "enabled",
      trigger: "schedule",
      itemIdx: 18,
      thresholdMs: 1000,
      channel: "#sec-ops",
      autoEscalate: true,
      matches24h: 1,
      expression: "days_until_expiry <= 14",
    },
    {
      name: "refund-ledger-audit",
      status: "enabled",
      trigger: "webhook",
      itemIdx: 6,
      thresholdMs: 400,
      channel: "#billing-ops",
      autoEscalate: true,
      matches24h: 5,
      expression: "unreconciled_count > 0",
    },
    {
      name: "partner-feed-stall",
      status: "muted",
      trigger: "threshold",
      itemIdx: 14,
      thresholdMs: 1200,
      channel: "#integrations",
      autoEscalate: false,
      matches24h: 0,
      expression: "throughput_rpm < 10 for 15m",
    },
    {
      name: "canary-regression-watch",
      status: "draft",
      trigger: "anomaly",
      itemIdx: 3,
      thresholdMs: 300,
      channel: "#release",
      autoEscalate: false,
      matches24h: 0,
      expression: "canary_p95 > baseline_p95 * 1.4",
    },
    {
      name: "media-queue-backpressure",
      status: "enabled",
      trigger: "threshold",
      itemIdx: 7,
      thresholdMs: 900,
      channel: "#ops-capacity",
      autoEscalate: true,
      matches24h: 11,
      expression: "queue_depth > 5000",
    },
    {
      name: "export-sla-breach",
      status: "enabled",
      trigger: "threshold",
      itemIdx: 9,
      thresholdMs: 750,
      channel: "#ops-critical",
      autoEscalate: true,
      matches24h: 7,
      expression: "job_duration_ms > {threshold}",
    },
    {
      name: "schema-drift-alert",
      status: "enabled",
      trigger: "webhook",
      itemIdx: 19,
      thresholdMs: 200,
      channel: "#data-eng",
      autoEscalate: false,
      matches24h: 3,
      expression: "schema_mismatch == true",
    },
    {
      name: "archive-checksum-verify",
      status: "draft",
      trigger: "schedule",
      itemIdx: 11,
      thresholdMs: 1500,
      channel: "#compliance",
      autoEscalate: false,
      matches24h: 0,
      expression: "cron(0 4 * * 0) && sha_ok == false",
    },
  ]
  return specs.map((s, idx) => {
    const target = items[s.itemIdx % items.length]
    return {
      id: `rule-${String(idx + 1).padStart(3, "0")}`,
      name: s.name,
      status: s.status,
      trigger: s.trigger,
      targetItemId: target.id,
      thresholdMs: s.thresholdMs,
      channel: s.channel,
      owner: ITEM_OWNERS[idx % ITEM_OWNERS.length],
      autoEscalate: s.autoEscalate,
      matches24h: s.matches24h,
      updatedAt: isoAgo(15 + idx * 52),
      expression: s.expression,
    }
  })
}

function seedActivity(
  items: WorkspaceItem[],
  rules: StoredRule[]
): AuditEntry[] {
  const entries: AuditEntry[] = []
  // Only a rule that is on can match.
  const live = rules.filter((rule) => rule.status === "enabled")
  for (let i = 0; i < 36; i++) {
    const item = items[(i + 3) % items.length]
    const rule = live[i % live.length]
    const isRule = i % 4 === 1
    const isSettings = i % 9 === 0 && i > 0
    // The level follows from the item's own status, so the log never says
    // that a healthy item failed.
    const subject = isRule
      ? items.find((each) => each.id === rule.targetItemId)
      : item
    const severity: ActivitySeverity = isSettings
      ? "info"
      : subject?.status === "failed"
        ? "danger"
        : isRule || subject?.status === "degraded"
          ? "warn"
          : subject?.status === "paused" || i % 3 === 0
            ? "info"
            : "ok"
    const actor =
      (isRule && !isSettings) || (i % 5 === 2 && !isSettings)
        ? "system"
        : ITEM_OWNERS[i % ITEM_OWNERS.length]
    const action = isSettings
      ? "settings.updated"
      : isRule
        ? "rule.triggered"
        : severity === "danger"
          ? "item.failed"
          : severity === "warn"
            ? "item.degraded"
            : severity === "info"
              ? "item.config_updated"
              : "item.checkpoint_ok"
    const summary = isSettings
      ? "Workspace retention and sampling policy updated."
      : isRule
        ? `${rule.name} matched on ${subject?.name} (${rule.channel}).`
        : severity === "danger"
          ? `${item.name} failed after 3 retries (HTTP 503).`
          : severity === "warn"
            ? `${item.name} p95 latency spiked to ${withUnit(item.latencyMs, "ms")}.`
            : severity === "info"
              ? `Updated runtime policy on ${item.name} (concurrency ${item.concurrency}).`
              : `${item.name} completed checkpoint cleanly.`

    entries.push({
      id: `act-${String(i + 1).padStart(3, "0")}`,
      at: isoAgo(6 + i * 95),
      severity,
      action,
      summary,
      actor,
      targetKind: isSettings ? "settings" : isRule ? "rule" : "item",
      targetId: isSettings ? "settings" : isRule ? rule.id : item.id,
      targetLabel: isSettings
        ? "Workspace settings"
        : isRule
          ? rule.name
          : item.name,
      highImpact: severity === "danger" || severity === "warn" || isSettings,
      metadata: {
        requestId: `req_20261205_${String(9000 + i * 17)}`,
        region: i % 2 === 0 ? "eu-west-1" : "us-east-1",
        latencyMs: item.latencyMs,
        retries: severity === "danger" ? 3 : 0,
        verified: severity !== "danger",
        signature: `t=1796472000,v1=7a9c4e2b8f10d35c6a18f2b4e901d7a3c5f8b2e4d109a6c3${String(i).padStart(2, "0")}`,
      },
    })
  }
  return entries
}

function seedNotifications(items: WorkspaceItem[]): DemoNotification[] {
  const failed = items.find((item) => item.status === "failed")
  const degraded = items.find((item) => item.status === "degraded")
  return [
    {
      id: "n-1",
      title: `${failed?.name ?? "export-bundler"} failed 3 consecutive runs`,
      detail: "Upstream returned 503 during scheduled batch sync.",
      tone: "danger",
      at: isoAgo(12),
      href: failed ? `/demo/items/${failed.id}` : "/demo/items",
      read: false,
    },
    {
      id: "n-2",
      title: `Elevated latency on ${degraded?.name ?? "order-webhook"}`,
      detail: `p95 response time crossed ${withUnit(300, "ms")} over the last 15 minutes.`,
      tone: "warn",
      at: isoAgo(44),
      href: degraded ? `/demo/items/${degraded.id}` : "/demo/items",
      read: false,
    },
    {
      id: "n-3",
      title: "Weekly retention archive verified",
      detail: "All 30-day audit logs passed integrity checks.",
      tone: "ok",
      at: isoAgo(210),
      href: "/demo/settings",
      read: true,
    },
  ]
}

/** Each notice's event in the activity log, at the notice's own time. */
function noticeActivity(
  notices: DemoNotification[],
  items: WorkspaceItem[]
): AuditEntry[] {
  return notices.map((notice) => {
    const item = items.find((each) => notice.href === `/demo/items/${each.id}`)
    return {
      id: `act-${notice.id}`,
      at: notice.at,
      severity: notice.tone,
      action:
        notice.tone === "danger"
          ? "item.failed"
          : notice.tone === "warn"
            ? "item.degraded"
            : "retention.verified",
      summary: `${notice.title}. ${notice.detail}`,
      actor: "system",
      targetKind: item ? "item" : "settings",
      targetId: item?.id ?? "settings",
      targetLabel: item?.name ?? "Workspace settings",
      highImpact: notice.tone === "danger" || notice.tone === "warn",
      metadata: { notification: notice.id },
    }
  })
}

/** What the log knows of an item after its newest event is its newest event. */
function addNewerEvents(items: WorkspaceItem[], activity: AuditEntry[]) {
  // Oldest first, so the newest ends up on top.
  for (const entry of [...activity].reverse()) {
    if (entry.targetKind !== "item") continue
    const item = items.find((each) => each.id === entry.targetId)
    if (!item || entry.at <= item.updatedAt) continue
    item.updatedAt = entry.at
    item.events.unshift({
      id: `ev-${entry.id}`,
      at: entry.at,
      kind: entry.severity,
      summary: entry.summary,
      actor: entry.actor,
    })
  }
}

const DEFAULT_SETTINGS: DemoSettings = {
  workspaceName: "Workspace",
  refreshIntervalSec: 30,
  retentionDays: 90,
  exportBatchLimit: 5000,
  samplingThresholdPct: 75,
  maintenanceDate: isoDayOffset(10),
  scheduledFreezeAt: `${isoDayOffset(14)}T02:00`,
  alertWebhook: "https://hooks.example.internal/ops-alerts",
  signingKey: "wk_live_8c4e19f0a3b7d2654e9012f8a6c3d5e1",
  digestEnabled: true,
  strictValidation: true,
  maintenanceMode: false,
  defaultCategory: "sync",
}

type ThroughputPoint = { at: string; throughput: number; errors: number }

/**
 * Single deterministic signal for every overview throughput/error chart preset
 * and custom range, so the same timestamp always plots identical values.
 */
function sampleThroughputAt(ms: number, refMs: number): ThroughputPoint {
  const hours = (ms - refMs) / 3_600_000
  const idx = 23 + hours
  const rounded = Math.round(idx)
  const mod3 = ((rounded % 3) + 3) % 3
  const mod5 = ((rounded % 5) + 5) % 5
  const wave = Math.sin(idx * 0.45) * 420 + Math.cos(idx * 0.9) * 180
  return {
    at: new Date(ms).toISOString(),
    throughput: Math.round(1650 + wave + mod3 * 65),
    errors: Math.max(
      4,
      Math.round(28 + Math.sin(idx * 0.8) * 18 + mod5 * 4)
    ),
  }
}

export const DEMO_THROUGHPUT_SERIES: ReadonlyArray<ThroughputPoint> =
  Array.from({ length: 24 }, (_, idx) =>
    sampleThroughputAt(NOW_MS - (23 - idx) * 3_600_000, NOW_MS)
  )

export const DEMO_THROUGHPUT_SERIES_7D: ReadonlyArray<ThroughputPoint> =
  Array.from({ length: 14 }, (_, idx) =>
    sampleThroughputAt(NOW_MS - (13 - idx) * 12 * 3_600_000, NOW_MS)
  )

export const DEMO_THROUGHPUT_SERIES_30D: ReadonlyArray<ThroughputPoint> =
  Array.from({ length: 15 }, (_, idx) =>
    sampleThroughputAt(NOW_MS - (14 - idx) * 2 * 86_400_000, NOW_MS)
  )

/**
 * Throughput points covering the picked `[from, to]` calendar dates (UTC).
 * An unset range uses the 24h hourly series; "Today" slices today's hours
 * from it; "Last 7d" uses the 7d series; every other preset or custom range
 * plots deterministic points strictly inside `[from, to]`. All ranges sample the same underlying series so shared
 * timestamps always agree.
 */
export function throughputSeriesForRange(
  data: Pick<
    OverviewPayload,
    "now" | "throughputSeries" | "throughputSeries7d" | "throughputSeries30d"
  >,
  range: { from: string; to: string }
): ThroughputPoint[] {
  const refMs = Date.parse(data.now)
  if (!Number.isFinite(refMs)) return data.throughputSeries
  const HOUR = 3_600_000
  const DAY = 86_400_000
  const todayDay = data.now.slice(0, 10)
  const [normFrom, normTo] = normalizeDayBounds(range.from, range.to, {
    maxDay: todayDay,
  })
  if (!normFrom && !normTo) return data.throughputSeries
  const startDay = normFrom ?? normTo!
  const endDay = normTo ?? normFrom!
  const sevenDaysStart = new Date(refMs - 6 * DAY).toISOString().slice(0, 10)

  if (startDay === todayDay && endDay === todayDay) {
    const todayPoints = data.throughputSeries.filter(
      (point) => point.at.slice(0, 10) === todayDay
    )
    if (todayPoints.length >= 2) return todayPoints
  }

  if (startDay === sevenDaysStart && endDay === todayDay) {
    return data.throughputSeries7d
  }

  const startMs = Date.parse(`${startDay}T00:00:00.000Z`)
  const endDayMs = Date.parse(`${endDay}T00:00:00.000Z`)
  if (!Number.isFinite(startMs) || !Number.isFinite(endDayMs)) {
    return data.throughputSeries
  }

  const known = new Map(data.throughputSeries.map((point) => [point.at, point]))
  const pointAt = (ms: number): ThroughputPoint => {
    const iso = new Date(ms).toISOString()
    return known.get(iso) ?? sampleThroughputAt(ms, refMs)
  }

  const rangeDays = Math.round((endDayMs - startMs) / DAY) + 1

  if (rangeDays <= 2) {
    const stepMs = rangeDays === 1 ? HOUR : 2 * HOUR
    const endCap =
      endDay === todayDay
        ? refMs
        : endDayMs + (rangeDays === 1 ? 23 * HOUR : 22 * HOUR)
    const points: ThroughputPoint[] = []
    for (let t = startMs; t <= endCap; t += stepMs) {
      points.push(pointAt(t))
    }
    return points
  }

  if (rangeDays <= 7) {
    const stepMs = 12 * HOUR
    const endCap = endDay === todayDay ? refMs : endDayMs + 12 * HOUR
    const points: ThroughputPoint[] = []
    for (let t = startMs; t <= endCap; t += stepMs) {
      points.push(pointAt(t))
    }
    return points
  }

  const stepDays = rangeDays <= 31 ? 1 : Math.ceil(rangeDays / 30)
  const stepMs = stepDays * DAY
  const anchorOffset = endDay === todayDay ? refMs - endDayMs : 12 * HOUR
  const endCap = endDayMs + anchorOffset
  const firstAt = startMs + anchorOffset
  const points: ThroughputPoint[] = []
  for (let t = firstAt; t <= endCap; t += stepMs) {
    points.push(pointAt(t))
  }
  const endIso = new Date(endCap).toISOString()
  if (points.length === 0 || points[points.length - 1].at !== endIso) {
    points.push(pointAt(endCap))
  }
  return points
}

type DemoStoreState = {
  items: WorkspaceItem[]
  rules: StoredRule[]
  activity: AuditEntry[]
  deleted: Map<string, WorkspaceItem>
  deletedRules: Map<string, StoredRule>
  /** Every id in the order of the list, the deleted ones too: where Undo puts them. */
  itemOrder: string[]
  ruleOrder: string[]
  notifications: DemoNotification[]
  settings: DemoSettings
  lastHealthCheckAt: string
  seq: number
  ruleSeq: number
  actSeq: number
}

const MAX_ITEMS = 200
// As many as a list holds: "Select all", Delete, then Undo brings back all of them.
const MAX_DELETED = MAX_ITEMS
const MAX_EVENTS = 50

const STORE_KEY = Symbol.for("noblephox.panel.demo-store.v7")

function getStore(): DemoStoreState {
  const g = globalThis as Record<symbol, DemoStoreState | undefined>
  if (!g[STORE_KEY]) {
    const items = seedItems()
    const rules = seedRules(items)
    const notifications = seedNotifications(items)
    // The bell's notices are events too: Activity lists them, newest first.
    const activity = [
      ...noticeActivity(notifications, items),
      ...seedActivity(items, rules),
    ].sort((a, b) => b.at.localeCompare(a.at))
    addNewerEvents(items, activity)
    g[STORE_KEY] = {
      items,
      rules,
      activity,
      deleted: new Map(),
      deletedRules: new Map(),
      itemOrder: items.map(({ id }) => id),
      ruleOrder: rules.map(({ id }) => id),
      notifications,
      settings: { ...DEFAULT_SETTINGS },
      lastHealthCheckAt: DEMO_NOW,
      seq: items.length + 1,
      ruleSeq: rules.length + 1,
      actSeq: activity.length + 1,
    }
  }
  return g[STORE_KEY]
}

/** Deletes the row at `at` and remembers it. */
function takeRow<T extends { id: string }>(
  rows: T[],
  deleted: Map<string, T>,
  at: number
): T {
  const [row] = rows.splice(at, 1)
  deleted.delete(row.id)
  deleted.set(row.id, row)
  if (deleted.size > MAX_DELETED) {
    const oldest = deleted.keys().next().value
    if (oldest !== undefined) deleted.delete(oldest)
  }
  return row
}

/**
 * Puts a row back where it stood in `order`, whichever others are missing. A
 * row `order` does not know is newer and stays before it.
 */
export function putInPlace<T extends { id: string }>(
  rows: T[],
  row: T,
  order: readonly string[]
) {
  const place = order.indexOf(row.id)
  const next = rows.findIndex(({ id }) => order.indexOf(id) > place)
  rows.splice(next < 0 ? rows.length : next, 0, row)
}

/** Restores a deleted row. One that is there already is what was asked for. */
function restoreRow<T extends { id: string }>(
  rows: T[],
  deleted: Map<string, T>,
  order: readonly string[],
  id: string
): T | undefined {
  const there = rows.find((row) => row.id === id)
  if (there) return there
  const row = deleted.get(id)
  if (!row) return undefined
  deleted.delete(id)
  putInPlace(rows, row, order)
  return row
}

export function resetDemoStore() {
  const g = globalThis as Record<symbol, DemoStoreState | undefined>
  delete g[STORE_KEY]
}

function recordActivity(
  store: DemoStoreState,
  entry: Omit<AuditEntry, "id" | "at">
) {
  const id = `act-${String(store.actSeq++).padStart(3, "0")}`
  store.activity.unshift({
    id,
    at: demoNow(),
    ...entry,
  })
  if (store.activity.length > 200) store.activity.length = 200
}

export function getRuntimeStatus(): SystemRuntimeStatus {
  const store = getStore()
  let healthy = 0
  let degraded = 0
  let failed = 0
  let paused = 0
  for (const item of store.items) {
    if (item.status === "active") healthy += 1
    else if (item.status === "degraded") degraded += 1
    else if (item.status === "failed") failed += 1
    else paused += 1
  }
  return {
    maintenanceMode: store.settings.maintenanceMode,
    lastCheckAt: store.lastHealthCheckAt,
    healthy,
    degraded,
    failed,
    paused,
  }
}

export function triggerRuntimeAction(
  action: "toggle-maintenance" | "health-check",
  actor: string = DEFAULT_OPERATOR_NAME
): SystemRuntimeStatus {
  const store = getStore()
  if (action === "toggle-maintenance") {
    store.settings.maintenanceMode = !store.settings.maintenanceMode
    recordActivity(store, {
      severity: store.settings.maintenanceMode ? "warn" : "ok",
      action: "runtime.maintenance_toggled",
      summary: store.settings.maintenanceMode
        ? "Enabled workspace maintenance mode."
        : "Disabled workspace maintenance mode.",
      actor,
      targetKind: "settings",
      targetId: "settings",
      targetLabel: "Workspace settings",
      highImpact: true,
      metadata: { maintenanceMode: store.settings.maintenanceMode },
    })
  } else {
    store.lastHealthCheckAt = demoNow()
    recordActivity(store, {
      severity: "info",
      action: "runtime.health_check",
      summary: `Completed runtime health probe across ${plural(store.items.length, "item")}.`,
      actor,
      targetKind: "settings",
      targetId: "settings",
      targetLabel: "Workspace settings",
      highImpact: false,
      metadata: { checkedItems: store.items.length },
    })
  }
  return getRuntimeStatus()
}

export const OVERVIEW_ATTENTION_CAP = 6

export function getOverview(): OverviewPayload {
  const store = getStore()
  const counts = { active: 0, degraded: 0, paused: 0, failed: 0 }
  const catMap = new Map<ItemCategory, number>(
    ITEM_CATEGORIES.map((c) => [c, 0])
  )
  let cpuSum = 0
  let memSum = 0
  for (const item of store.items) {
    counts[item.status] += 1
    catMap.set(item.category, (catMap.get(item.category) ?? 0) + 1)
    cpuSum += item.cpuPct
    memSum += item.memPct
  }
  const n = Math.max(1, store.items.length)
  const allAttention = store.items
    .filter((i) => i.status === "failed" || i.status === "degraded")
    .sort((a, b) =>
      a.status === "failed" ? -1 : b.status === "failed" ? 1 : 0
    )
  const attention = allAttention.slice(0, OVERVIEW_ATTENTION_CAP)

  return {
    now: DEMO_NOW,
    runtime: getRuntimeStatus(),
    totals: {
      all: store.items.length,
      ...counts,
      attention: counts.failed + counts.degraded,
      rulesEnabled: store.rules.filter((r) => r.status === "enabled").length,
      rulesMuted: store.rules.filter((r) => r.status === "muted").length,
      rulesDraft: store.rules.filter((r) => r.status === "draft").length,
      rulesTotal: store.rules.length,
    },
    capacity: {
      cpuPct: Math.round(cpuSum / n),
      memPct: Math.round(memSum / n),
      queuePct: Math.min(
        96,
        Math.round(28 + (counts.failed * 9 + counts.degraded * 4))
      ),
      cpuMaxPct: Math.max(0, ...store.items.map((i) => i.cpuPct)),
      memMaxPct: Math.max(0, ...store.items.map((i) => i.memPct)),
    },
    byCategory: ITEM_CATEGORIES.map((category) => ({
      category,
      label: category[0].toUpperCase() + category.slice(1),
      count: catMap.get(category) ?? 0,
    })),
    attention,
    attentionTotal: allAttention.length,
    throughputSeries: [...DEMO_THROUGHPUT_SERIES],
    throughputSeries7d: [...DEMO_THROUGHPUT_SERIES_7D],
    throughputSeries30d: [...DEMO_THROUGHPUT_SERIES_30D],
    unreadNotifications: store.notifications.filter((n) => !n.read).length,
    unreadCritical: store.notifications.filter(
      (n) => !n.read && n.tone === "danger"
    ).length,
  }
}

export const ITEM_SORT_FIELDS = [
  "name",
  "status",
  "throughput",
  "updatedAt",
] as const

export const ACTIVITY_SORT_FIELDS = ["at", "actor", "target"] as const

export type ListItemsQuery = {
  q?: string
  status?: string
  category?: string
  owner?: string
  tags?: string
  from?: string
  to?: string
  attention?: boolean
  sort?: string
  dir?: "asc" | "desc"
  page?: number
  pageSize?: number
}

export type ListItemsResponse = {
  items: WorkspaceItem[]
  total: number
  page: number
  pageSize: number
  facets: {
    status: Record<ItemStatus, number>
    category: Record<ItemCategory, number>
    owner: Record<string, number>
    tags: Record<string, number>
  }
}

const ATTENTION: readonly ItemStatus[] = ["failed", "degraded"]

/**
 * Validates (`parseDay`) and orders a `[from, to]` YYYY-MM-DD pair so inverted
 * or malformed URL params match `DateRangeField` / `dayRange()`. When `maxDay`
 * is set (e.g. `direction="past"`), ranges outside `maxDay` are dropped and
 * upper bounds past `maxDay` are clamped to it.
 */
export function normalizeDayBounds(
  from?: string,
  to?: string,
  bounds?: { maxDay?: string }
): [string | undefined, string | undefined] {
  let f = from && parseDay(from) ? from.slice(0, 10) : undefined
  let t = to && parseDay(to) ? to.slice(0, 10) : undefined
  if (f && t && f > t) [f, t] = [t, f]
  const maxDay =
    bounds?.maxDay && parseDay(bounds.maxDay)
      ? bounds.maxDay.slice(0, 10)
      : undefined
  if (maxDay) {
    if (f && f > maxDay) return [undefined, undefined]
    if (t && t > maxDay) {
      if (!f) return [undefined, undefined]
      t = maxDay
    }
  }
  return [f, t]
}

export function listItems(query: ListItemsQuery = {}): ListItemsResponse {
  const store = getStore()
  const q = query.q?.trim().toLowerCase() ?? ""
  const statuses = picksOf(query.status)
  const [fromDay, toDay] = normalizeDayBounds(query.from, query.to)

  const found = store.items.filter((item) => {
    if (query.attention && !ATTENTION.includes(item.status)) {
      return false
    }
    const day = item.updatedAt.slice(0, 10)
    if (fromDay && day < fromDay) return false
    if (toDay && day > toDay) return false
    if (q) {
      const hay =
        `${item.name} ${item.id} ${item.owner} ${item.category} ${item.tags.join(" ")}`.toLowerCase()
      if (!hay.includes(q)) return false
    }
    return true
  })

  const { rows: filtered, counts } = facet(found, {
    status: { picked: statuses, of: (item) => item.status },
    category: { picked: picksOf(query.category), of: (item) => item.category },
    owner: { picked: picksOf(query.owner), of: (item) => item.owner },
    tags: { picked: picksOf(query.tags), of: (item) => item.tags },
  })

  const { field: sortField, dir } = resolveSortOrder(
    query.sort,
    ITEM_SORT_FIELDS,
    "name",
    query.dir
  )
  const sorted = [...filtered].sort((a, b) => {
    let cmp = 0
    switch (sortField) {
      case "throughput":
        cmp = (a.throughput - b.throughput) * dir
        break
      case "status":
        cmp = a.status.localeCompare(b.status) * dir
        break
      case "updatedAt":
        cmp = a.updatedAt.localeCompare(b.updatedAt) * dir
        break
      case "name":
      default:
        cmp = a.name.localeCompare(b.name) * dir
        break
    }
    return cmp || a.id.localeCompare(b.id)
  })

  const pageSize = Math.min(
    Math.max(query.pageSize ?? DEFAULT_PAGE_SIZE, MIN_PAGE_SIZE),
    MAX_PAGE_SIZE
  )
  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize))
  const page = Math.min(parsePageParam(query.page), totalPages)
  const start = (page - 1) * pageSize
  return {
    items: sorted.slice(start, start + pageSize),
    total: sorted.length,
    page,
    pageSize,
    facets: {
      status: {
        active: 0,
        degraded: 0,
        paused: 0,
        failed: 0,
        ...counts.status,
      },
      category: {
        billing: 0,
        catalog: 0,
        sync: 0,
        webhook: 0,
        ...counts.category,
      },
      owner: counts.owner,
      tags: counts.tags,
    },
  }
}

export function getItem(id: string): WorkspaceItem | undefined {
  return getStore().items.find((item) => item.id === id || item.name === id)
}

export type ValidationIssue = { field: string; message: string }

function validateItemInput(
  input: Partial<WorkspaceItem>,
  excludeId?: string
): ValidationIssue[] {
  const store = getStore()
  const issues: ValidationIssue[] = []
  const name = input.name?.trim() ?? ""
  const nameIssue = itemNameIssue(name)
  if (nameIssue) {
    issues.push({ field: "name", message: nameIssue })
  } else if (
    store.items.some((item) => item.name === name && item.id !== excludeId)
  ) {
    issues.push({
      field: "name",
      message: `An item named "${name}" already exists`,
    })
  }

  if (
    !input.category ||
    !ITEM_CATEGORIES.includes(input.category as ItemCategory)
  ) {
    issues.push({ field: "category", message: "Select a valid category" })
  }
  if (!input.owner?.trim()) {
    issues.push({ field: "owner", message: "Owner is required" })
  }
  const rest = {
    concurrency:
      input.concurrency === undefined ? null : concurrencyIssue(input.concurrency),
    timeoutMs:
      input.timeoutMs === undefined ? null : timeoutIssue(input.timeoutMs),
    policyJson:
      input.policyJson === undefined ? null : policyIssue(input.policyJson),
  }
  for (const [field, message] of Object.entries(rest))
    if (message) issues.push({ field, message })
  return issues
}

export function createItem(
  input: Partial<WorkspaceItem>,
  actor: string = DEFAULT_OPERATOR_NAME
):
  { ok: true; item: WorkspaceItem } | { ok: false; issues: ValidationIssue[] } {
  const issues = validateItemInput(input)
  if (issues.length) return { ok: false, issues }

  const store = getStore()
  const id = `item-${String(store.seq++).padStart(3, "0")}`
  const now = demoNow()
  const concurrency = input.concurrency ?? 8
  const timeoutMs = input.timeoutMs ?? 3000
  const sampleRate = input.sampleRate ?? 50
  const autoRetry = input.autoRetry ?? true
  const policyJson = input.policyJson?.trim() || DEFAULT_POLICY

  const item: WorkspaceItem = {
    id,
    name: input.name!.trim(),
    status: "active",
    category: input.category as ItemCategory,
    owner: input.owner!.trim(),
    throughput: 250,
    latencyMs: 64,
    errorRate: 0,
    cpuPct: 28,
    memPct: 36,
    concurrency,
    timeoutMs,
    sampleRate,
    autoRetry,
    maintenanceDate: input.maintenanceDate ?? "",
    nextRunAt: input.nextRunAt ?? "",
    webhookSecret:
      input.webhookSecret?.trim() || `whsec_demo_${id}_a4d9f201e7c3`,
    policyJson,
    tags: Array.isArray(input.tags) ? input.tags.filter(Boolean) : [],
    description: input.description?.trim() ?? "",
    createdAt: now,
    updatedAt: now,
    events: [
      {
        id: `ev-${id}-init`,
        at: now,
        kind: "ok",
        summary: "Item created and activated.",
        actor,
      },
    ],
  }
  store.items.unshift(item)
  store.itemOrder.unshift(item.id)
  if (store.items.length > MAX_ITEMS) store.items.length = MAX_ITEMS
  recordActivity(store, {
    severity: "ok",
    action: "item.created",
    summary: `Created item ${item.name} (${item.category}).`,
    actor,
    targetKind: "item",
    targetId: item.id,
    targetLabel: item.name,
    highImpact: false,
    metadata: { category: item.category, concurrency: item.concurrency },
  })
  return { ok: true, item }
}

export function updateItem(
  id: string,
  input: Partial<WorkspaceItem>,
  actor: string = DEFAULT_OPERATOR_NAME
):
  | { ok: true; item: WorkspaceItem }
  | { ok: false; notFound?: true; issues?: ValidationIssue[] } {
  const store = getStore()
  const idx = store.items.findIndex((item) => item.id === id)
  if (idx === -1) return { ok: false, notFound: true }
  const existing = store.items[idx]
  const merged = { ...existing, ...input }
  const issues = validateItemInput(merged, id)
  if (issues.length) return { ok: false, issues }

  const now = demoNow()
  const updated: WorkspaceItem = {
    ...existing,
    name: merged.name.trim(),
    category: merged.category,
    owner: merged.owner.trim(),
    concurrency: merged.concurrency,
    timeoutMs: merged.timeoutMs,
    sampleRate: merged.sampleRate,
    autoRetry: merged.autoRetry,
    maintenanceDate: merged.maintenanceDate ?? "",
    nextRunAt: merged.nextRunAt ?? "",
    webhookSecret: merged.webhookSecret?.trim() || existing.webhookSecret,
    policyJson: merged.policyJson ?? existing.policyJson,
    tags: Array.isArray(merged.tags)
      ? merged.tags.filter(Boolean)
      : existing.tags,
    description: merged.description?.trim() ?? "",
    updatedAt: now,
    events: [
      {
        id: `ev-${id}-${Date.now()}`,
        at: now,
        kind: "info" as const,
        summary: "Configuration updated.",
        actor,
      },
      ...existing.events,
    ].slice(0, MAX_EVENTS),
  }
  store.items[idx] = updated
  recordActivity(store, {
    severity: "info",
    action: "item.config_updated",
    summary: `Updated configuration on ${updated.name}.`,
    actor,
    targetKind: "item",
    targetId: updated.id,
    targetLabel: updated.name,
    highImpact: false,
    metadata: {
      concurrency: updated.concurrency,
      timeoutMs: updated.timeoutMs,
    },
  })
  return { ok: true, item: updated }
}

export function transitionItem(
  id: string,
  action: "pause" | "resume" | "delete" | "restore",
  actor: string = DEFAULT_OPERATOR_NAME
):
  | { ok: true; item: WorkspaceItem }
  | { ok: false; status: number; message: string } {
  const store = getStore()
  if (action === "restore") {
    const restored = restoreRow(
      store.items,
      store.deleted,
      store.itemOrder,
      id
    )
    if (!restored) {
      return {
        ok: false,
        status: 404,
        message: "Item is no longer recoverable.",
      }
    }
    return { ok: true, item: restored }
  }

  const idx = store.items.findIndex((item) => item.id === id)
  if (idx === -1) return { ok: false, status: 404, message: "Item not found." }
  const item = store.items[idx]

  if (action === "delete") {
    takeRow(store.items, store.deleted, idx)
    recordActivity(store, {
      severity: "warn",
      action: "item.deleted",
      summary: `Deleted item ${item.name}.`,
      actor,
      targetKind: "item",
      targetId: item.id,
      targetLabel: item.name,
      highImpact: true,
      metadata: { category: item.category },
    })
    return { ok: true, item }
  }

  const nextStatus: ItemStatus = action === "pause" ? "paused" : "active"
  const now = demoNow()
  // One line, on the item's page and in Activity.
  const line = {
    summary: `${nextStatus === "paused" ? "Paused" : "Resumed"} ${item.name}.`,
    actor,
  }
  const kind: ActivitySeverity = nextStatus === "active" ? "ok" : "info"
  const updated: WorkspaceItem = {
    ...item,
    status: nextStatus,
    throughput: nextStatus === "paused" ? 0 : Math.max(item.throughput, 280),
    updatedAt: now,
    events: [
      {
        id: `ev-${id}-${Date.now()}`,
        at: now,
        kind,
        ...line,
      },
      ...item.events,
    ].slice(0, MAX_EVENTS),
  }
  store.items[idx] = updated
  recordActivity(store, {
    severity: kind,
    action: nextStatus === "paused" ? "item.paused" : "item.resumed",
    ...line,
    targetKind: "item",
    targetId: item.id,
    targetLabel: item.name,
    highImpact: false,
    metadata: { category: item.category },
  })
  return { ok: true, item: updated }
}

export function bulkActionItems(
  ids: string[],
  action: "pause" | "resume" | "delete" | "restore",
  actor: string = DEFAULT_OPERATOR_NAME
): {
  succeeded: string[]
  failed: Array<{ id: string; reason: string }>
} {
  const succeeded: string[] = []
  const failed: Array<{ id: string; reason: string }> = []
  for (const id of ids) {
    const existing = getItem(id)
    if (!existing && action !== "restore") {
      // Already gone is what a delete asked for.
      if (action === "delete") succeeded.push(id)
      else failed.push({ id, reason: "Item no longer exists." })
      continue
    }
    if (action === "pause" && existing?.status === "paused") {
      failed.push({ id, reason: "Already paused." })
      continue
    }
    // Resume ends a pause; it mends nothing that failed.
    if (action === "resume" && existing?.status !== "paused") {
      failed.push({ id, reason: "Not paused." })
      continue
    }
    const res = transitionItem(id, action, actor)
    if (res.ok) succeeded.push(id)
    else failed.push({ id, reason: res.message })
  }
  return { succeeded, failed }
}

/* ---------- Routing Rules (simple entities for /demo/rules) ---------- */

/** A rule with its item's name as it is now, and its threshold in its expression. */
function ruleNow(rule: StoredRule): RoutingRule {
  const { items, deleted } = getStore()
  const id = rule.targetItemId
  const item = items.find((each) => each.id === id) ?? deleted.get(id)
  return {
    ...rule,
    targetItemName: item?.name ?? id,
    expression: rule.expression.replace("{threshold}", `${rule.thresholdMs}`),
  }
}

export function listRules(): RoutingRule[] {
  return getStore().rules.map(ruleNow)
}

export function createRule(
  input: Partial<RoutingRule>,
  actor: string = DEFAULT_OPERATOR_NAME
): { ok: true; rule: RoutingRule } | { ok: false; issues: ValidationIssue[] } {
  const store = getStore()
  const issues: ValidationIssue[] = []
  const name = input.name?.trim() ?? ""
  const nameIssue = itemNameIssue(name)
  if (nameIssue) issues.push({ field: "name", message: nameIssue })
  const target =
    store.items.find((i) => i.id === input.targetItemId) ?? store.items[0]
  if (!target) {
    issues.push({ field: "targetItemId", message: "Select a target item" })
  }
  if (
    input.thresholdMs !== undefined &&
    (!Number.isFinite(input.thresholdMs) ||
      input.thresholdMs < 50 ||
      input.thresholdMs > 30_000)
  ) {
    issues.push({
      field: "thresholdMs",
      message: "Threshold must be between 50 and 30,000 ms",
    })
  }
  if (issues.length) return { ok: false, issues }

  const rule: StoredRule = {
    id: `rule-${String(store.ruleSeq++).padStart(3, "0")}`,
    name,
    status: input.status ?? "enabled",
    trigger: input.trigger ?? "threshold",
    targetItemId: target.id,
    thresholdMs: input.thresholdMs ?? 350,
    channel: input.channel?.trim() || "#ops-alerts",
    owner: input.owner?.trim() || actor,
    autoEscalate: Boolean(input.autoEscalate),
    matches24h: 0,
    updatedAt: demoNow(),
    expression: "p95_ms > {threshold} for 5m",
  }
  store.rules.unshift(rule)
  store.ruleOrder.unshift(rule.id)
  recordActivity(store, {
    severity: "ok",
    action: "rule.created",
    summary: `Created rule ${rule.name} targeting ${target.name}.`,
    actor,
    targetKind: "rule",
    targetId: rule.id,
    targetLabel: rule.name,
    highImpact: false,
    metadata: { trigger: rule.trigger, channel: rule.channel },
  })
  return { ok: true, rule: ruleNow(rule) }
}

export function updateRule(
  id: string,
  input: Partial<RoutingRule>,
  actor: string = DEFAULT_OPERATOR_NAME
):
  | { ok: true; rule: RoutingRule }
  | { ok: false; status: number; message: string } {
  const store = getStore()
  const idx = store.rules.findIndex((r) => r.id === id)
  if (idx === -1) return { ok: false, status: 404, message: "Rule not found." }
  const existing = store.rules[idx]
  const target = input.targetItemId
    ? store.items.find((i) => i.id === input.targetItemId)
    : undefined
  const updated: StoredRule = {
    ...existing,
    ...input,
    expression: existing.expression,
    targetItemId: target?.id ?? existing.targetItemId,
    updatedAt: demoNow(),
  }
  store.rules[idx] = updated
  recordActivity(store, {
    severity: "info",
    action: "rule.updated",
    summary: `Updated rule ${updated.name} (${updated.status}).`,
    actor,
    targetKind: "rule",
    targetId: updated.id,
    targetLabel: updated.name,
    highImpact: false,
    metadata: { status: updated.status, thresholdMs: updated.thresholdMs },
  })
  return { ok: true, rule: ruleNow(updated) }
}

export function deleteRule(
  id: string,
  actor: string = DEFAULT_OPERATOR_NAME
):
  | { ok: true; rule: RoutingRule }
  | { ok: false; status: number; message: string } {
  const store = getStore()
  const idx = store.rules.findIndex((r) => r.id === id)
  if (idx === -1) return { ok: false, status: 404, message: "Rule not found." }
  const removed = takeRow(store.rules, store.deletedRules, idx)
  recordActivity(store, {
    severity: "warn",
    action: "rule.deleted",
    summary: `Deleted rule ${removed.name}.`,
    actor,
    targetKind: "rule",
    targetId: removed.id,
    targetLabel: removed.name,
    highImpact: true,
    metadata: { trigger: removed.trigger },
  })
  return { ok: true, rule: ruleNow(removed) }
}

export function restoreRule(
  id: string
):
  | { ok: true; rule: RoutingRule }
  | { ok: false; status: number; message: string } {
  const store = getStore()
  const rule = restoreRow(
    store.rules,
    store.deletedRules,
    store.ruleOrder,
    id
  )
  return rule
    ? { ok: true, rule: ruleNow(rule) }
    : { ok: false, status: 404, message: "Rule is no longer recoverable." }
}

/* ---------- Activity & Audit Log (/demo/activity) ---------- */

export type ListActivityQuery = {
  q?: string
  severity?: string
  actor?: string
  /** "errors", "changes" or both: any of them. */
  scope?: string
  from?: string
  to?: string
  highImpact?: boolean
  sort?: string
  page?: number
  pageSize?: number
}

export type ListActivityResponse = {
  entries: AuditEntry[]
  total: number
  page: number
  pageSize: number
  actors: string[]
  facets: Record<ActivitySeverity, number>
  actorFacets: Record<string, number>
}

export function listActivity(
  query: ListActivityQuery = {}
): ListActivityResponse {
  const store = getStore()
  const q = query.q?.trim().toLowerCase() ?? ""
  const [fromDay, toDay] = normalizeDayBounds(query.from, query.to)
  const inScope: Record<string, (entry: AuditEntry) => boolean> = {
    errors: (entry) => entry.severity === "danger" || entry.severity === "warn",
    changes: (entry) =>
      /updated|created|deleted|paused|resumed/.test(entry.action),
  }
  const scopes = activityScopes(query.scope)

  const found = store.activity.filter((entry) => {
    if (scopes.length && !scopes.some((scope) => inScope[scope]?.(entry)))
      return false
    if (query.highImpact && !entry.highImpact) return false
    const day = entry.at.slice(0, 10)
    if (fromDay && day < fromDay) return false
    if (toDay && day > toDay) return false
    if (q) {
      const hay =
        `${entry.action} ${entry.summary} ${entry.actor} ${entry.targetLabel}`.toLowerCase()
      if (!hay.includes(q)) return false
    }
    return true
  })

  const { rows: filtered, counts } = facet(found, {
    severity: {
      picked: picksOf(query.severity),
      of: (entry) => entry.severity,
    },
    actor: { picked: picksOf(query.actor), of: (entry) => entry.actor },
  })
  // Every actor there is, so the list never changes under a search.
  const actors = new Set(store.activity.map((entry) => entry.actor))

  const { field, dir } = resolveSortOrder(
    query.sort,
    ACTIVITY_SORT_FIELDS,
    "-at"
  )
  const sorted = [...filtered].sort((a, b) => {
    let cmp = 0
    if (field === "actor") cmp = a.actor.localeCompare(b.actor) * dir
    else if (field === "target")
      cmp = a.targetLabel.localeCompare(b.targetLabel) * dir
    else cmp = a.at.localeCompare(b.at) * dir
    return cmp || a.id.localeCompare(b.id)
  })

  const pageSize = Math.min(
    Math.max(query.pageSize ?? DEFAULT_PAGE_SIZE, MIN_PAGE_SIZE),
    MAX_PAGE_SIZE
  )
  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize))
  const page = Math.min(parsePageParam(query.page), totalPages)
  const start = (page - 1) * pageSize
  return {
    entries: sorted.slice(start, start + pageSize),
    total: sorted.length,
    page,
    pageSize,
    actors: [...actors].sort(),
    facets: { ok: 0, info: 0, warn: 0, danger: 0, ...counts.severity },
    actorFacets: counts.actor,
  }
}

/* ---------- Notifications & Settings ---------- */

export function listNotifications(): DemoNotification[] {
  return [...getStore().notifications]
}

export function markNotificationsRead(
  id?: string,
  read = true
): DemoNotification[] {
  const store = getStore()
  store.notifications = store.notifications.map((n) =>
    !id || n.id === id ? { ...n, read } : n
  )
  return [...store.notifications]
}

export function getSettings(): DemoSettings {
  return { ...getStore().settings }
}

export function updateSettings(
  input: Partial<DemoSettings>
):
  | { ok: true; settings: DemoSettings }
  | { ok: false; issues: ValidationIssue[] } {
  const store = getStore()
  const next = { ...store.settings, ...input }
  const issues: ValidationIssue[] = []

  for (const [field, check] of Object.entries(SETTINGS_CHECKS)) {
    const message = check(next[field as keyof typeof SETTINGS_CHECKS] as never)
    if (message) issues.push({ field, message })
  }

  if (issues.length) return { ok: false, issues }
  store.settings = {
    ...next,
    workspaceName: next.workspaceName.trim(),
    alertWebhook: next.alertWebhook.trim(),
    signingKey: next.signingKey.trim() || store.settings.signingKey,
  }
  return { ok: true, settings: { ...store.settings } }
}
