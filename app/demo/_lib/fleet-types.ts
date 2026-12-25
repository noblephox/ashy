/**
 * Domain-neutral Operations Fleet types for the expanded Ashy `/demo` showcase.
 * Zero domain/brand leaks — models generic cloud service pipelines, executions,
 * inheritance policies, alert groups, schedules, multi-layer reports, and live
 * telemetry streams.
 */

export type FleetRegion = "US-EAST" | "EU-WEST" | "AP-SOUTH"
export type FleetLevel = "critical" | "warn" | "ok" | "pending"
export type ExecutionSource = "scheduled" | "manual" | "webhook" | "replay"
export type ServiceKind = "api" | "worker" | "ingest" | "gateway" | "cron" | "stream"
export type ServiceTier = "tier-1" | "tier-2" | "tier-3"
export type GroupStatus = "active" | "paused" | "expired" | "evaluating"
export type CheckScope = "execution" | "schedule" | "live"
export type CheckMode = "strict" | "warn" | "disabled"
export type StreamSeverity = "ok" | "info" | "warn" | "danger"

export const FLEET_REGIONS: readonly FleetRegion[] = [
  "US-EAST",
  "EU-WEST",
  "AP-SOUTH",
]

export const FLEET_LEVELS: readonly FleetLevel[] = [
  "critical",
  "warn",
  "ok",
  "pending",
]

export const EXECUTION_SOURCES: readonly ExecutionSource[] = [
  "scheduled",
  "manual",
  "webhook",
  "replay",
]

export const SERVICE_KINDS: readonly ServiceKind[] = [
  "api",
  "worker",
  "ingest",
  "gateway",
  "cron",
  "stream",
]

export const SERVICE_TIERS: readonly ServiceTier[] = [
  "tier-1",
  "tier-2",
  "tier-3",
]

export const GROUP_STATUSES: readonly GroupStatus[] = [
  "active",
  "paused",
  "expired",
  "evaluating",
]

export type FiredCheck = {
  slug: string
  label: string
  level: "critical" | "warn"
  reading: string
  threshold: string
  summary: string
  payloadJson: string
}

export type ExecutionShard = {
  id: string
  partition: number
  host: string
  status: FleetLevel
  records: number
  errorRate: number
  durationSec: number
  p95Ms: number
}

export type FleetExecution = {
  key: string
  region: FleetRegion
  service: string
  kind: ServiceKind
  tier: ServiceTier
  partitions: number
  level: FleetLevel
  source: ExecutionSource
  records: number
  errorRate: number
  durationSec: number
  firedAt: string
  unjudged: boolean
  groupIds: string[]
  groupNames: string[]
  firedChecks: FiredCheck[]
  shards: ExecutionShard[]
  metricsJson: string
}

export type ExecutionListResponse = {
  items: FleetExecution[]
  total: number
  page: number
  pageSize: number
  totals: {
    critical: number
    warn: number
    ok: number
    pending: number
  }
  /** Per option field of the query (execution-filters.ts), what picking each
   *  option would give (`filterRows` in lib/filter-engine.ts). */
  facets: Record<string, Record<string, number>>
  /** Per active rule (in `filter` order), option counts excluding only that rule. */
  ruleFacets?: Record<string, number>[]
  /** Option counts over rows matching every active rule (for incomplete chips). */
  matchedFacets?: Record<string, Record<string, number>>
}

export type PolicyRuleEntry = {
  checkSlug: string
  checkLabel: string
  unit: string
  mode: CheckMode
  warnThreshold: number
  criticalThreshold: number
  inheritedFrom: string | null
  overridden: boolean
}

export type FleetPolicy = {
  id: string
  name: string
  description: string
  parentId: string | null
  parentName: string | null
  depth: number
  isDefault: boolean
  ownOverrides: number
  enabledCount: number
  groupIds: string[]
  groupNames: string[]
  updatedAt: string
  entries: PolicyRuleEntry[]
}

export type AlertGroup = {
  id: string
  name: string
  description: string
  status: GroupStatus
  region: FleetRegion | "ALL"
  policyId: string
  policyName: string
  owner: string
  channels: string[]
  serviceKinds: ServiceKind[]
  excludedServices: string[]
  expiresAt: string | null
  matchedStreams: number
  /** Its streams that are not normal, and how many of them are critical. */
  openIncidents: number
  criticalIncidents: number
  healthPct: number
  updatedAt: string
  reEvalJob: {
    id: string
    progress: number
    status: "idle" | "running" | "done"
    startedAt: string | null
  }
}

export type DayHealthCell = {
  date: string
  status: "ok" | "warn" | "danger" | "none"
  critical: number
  warn: number
  total: number
}

export type StreamTrendPoint = {
  day: string
  records: number
  errorRate: number
  latencyMs: number
  threshold: number
}

export type ReportStream = {
  id: string
  name: string
  service: string
  region: FleetRegion
  kind: ServiceKind
  groupId: string
  groupName: string
  level: FleetLevel
  healthPct: number
  records24h: number
  errorRate24h: number
  p95Ms: number
  baselineVersion: string
  baselineResetAt: string
  days: DayHealthCell[]
  trend: StreamTrendPoint[]
  topChecks: { label: string; count: number; level: "critical" | "warn" }[]
}

export type ReportGroupSummary = {
  groupId: string
  groupName: string
  status: GroupStatus
  region: FleetRegion | "ALL"
  policyName: string
  streamsTotal: number
  criticalStreams: number
  warnStreams: number
  okStreams: number
  healthPct: number
  days: DayHealthCell[]
}

export type FleetSchedule = {
  id: string
  name: string
  service: string
  region: FleetRegion
  kind: ServiceKind
  cron: string
  intervalLabel: string
  enabled: boolean
  nextRunAt: string
  lastStatus: FleetLevel
  avgDurationSec: number
  dayOfWeek: number[]
  hourUtc: number
}

export type ScheduleHeatmapCell = {
  day: number
  hour: number
  count: number
}

export type LiveTelemetryRow = {
  id: string
  at: string
  severity: StreamSeverity
  region: FleetRegion
  service: string
  traceId: string
  latencyMs: number
  code: number
  message: string
  payload: string
}

export type EngineEventRow = {
  id: string
  at: string
  kind: "evaluation" | "policy_sync" | "baseline_reset" | "job_finish" | "alert_sent"
  severity: StreamSeverity
  region: FleetRegion
  target: string
  detail: string
  durationMs: number
}

export type AuditLogRow = {
  id: string
  at: string
  actor: string
  action: "create" | "update" | "delete" | "pause" | "resume" | "reset_baseline"
  resourceType: "group" | "policy" | "execution" | "schedule" | "settings"
  resourceId: string
  summary: string
}

export type FleetCheck = {
  slug: string
  name: string
  scope: CheckScope
  outputUnit: string
  builtin: boolean
  state: "published" | "draft"
  policyCount: number
  description: string
  code: string
  sampleReading: string
}

export const EXECUTION_SORT_FIELDS = [
  "firedAt",
  "service",
  "level",
  "records",
  "durationSec",
] as const

export const SYSTEM_EVENTS_SORT_FIELDS = ["at", "durationMs", "target"] as const

export const SYSTEM_AUDIT_SORT_FIELDS = ["at", "actor", "action"] as const
