import type { Edits } from "@/components/kit/form-state"
import { request, type Fetcher } from "@/lib/api"
import type {
  AlertGroup,
  AuditLogRow,
  EngineEventRow,
  ExecutionListResponse,
  FleetCheck,
  FleetExecution,
  FleetPolicy,
  FleetSchedule,
  LiveTelemetryRow,
  PolicyRuleEntry,
  ReportGroupSummary,
  ReportStream,
  ScheduleHeatmapCell,
  DayHealthCell,
} from "@/app/demo/_lib/fleet-types"

function qs(params: Record<string, string | number | boolean | undefined>) {
  const sp = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === "" || v === false) continue
    sp.set(k, v === true ? "1" : String(v))
  }
  const s = sp.toString()
  return s ? `?${s}` : ""
}

export function createFleetApi(fetcher: Fetcher) {
  return {
    executions: (
      params: {
        q?: string
        /** Query rules (`serializeFilterRules`). */
        filter?: string
        sort?: string
        dir?: "asc" | "desc"
        page?: number
        pageSize?: number
      },
      signal?: AbortSignal
    ) =>
      fetcher<ExecutionListResponse>(`/fleet/executions${qs(params)}`, {
        signal,
      }),

    execution: (region: string, key: string) =>
      fetcher<FleetExecution>(
        `/fleet/executions/${encodeURIComponent(region)}/${encodeURIComponent(key)}`
      ),

    bulkExecutions: (keys: string[], action: "ack" | "replay") =>
      fetcher<{
        updated: number
        failed?: { key: string; reason: string }[]
      }>("/fleet/executions/bulk", {
        method: "POST",
        body: JSON.stringify({ keys, action }),
      }),

    groups: (params?: { q?: string; status?: string; region?: string }) =>
      fetcher<AlertGroup[]>(`/fleet/groups${qs(params ?? {})}`),

    group: (id: string) =>
      fetcher<AlertGroup>(`/fleet/groups/${encodeURIComponent(id)}`),

    createGroup: (body: Record<string, unknown>) =>
      fetcher<AlertGroup>("/fleet/groups", {
        method: "POST",
        body: JSON.stringify(body),
      }),

    updateGroup: (id: string, body: Edits<AlertGroup>) =>
      fetcher<AlertGroup>(`/fleet/groups/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      }),

    reEvalGroup: (id: string) =>
      fetcher<AlertGroup>(`/fleet/groups/${encodeURIComponent(id)}/reeval`, {
        method: "POST",
      }),

    bulkGroups: (ids: string[], action: "active" | "paused") =>
      fetcher<{ updated: number }>("/fleet/groups/bulk", {
        method: "POST",
        body: JSON.stringify({ ids, action }),
      }),

    policies: () => fetcher<FleetPolicy[]>("/fleet/policies"),

    policy: (id: string) =>
      fetcher<FleetPolicy>(`/fleet/policies/${encodeURIComponent(id)}`),

    updatePolicyEntry: (
      policyId: string,
      checkSlug: string,
      body: Edits<PolicyRuleEntry>
    ) =>
      fetcher<FleetPolicy>(
        `/fleet/policies/${encodeURIComponent(policyId)}/entries/${encodeURIComponent(checkSlug)}`,
        { method: "PATCH", body: JSON.stringify(body) }
      ),

    checks: () => fetcher<FleetCheck[]>("/fleet/checks"),

    reportsHub: () =>
      fetcher<{
        groups: ReportGroupSummary[]
        topChecks: { label: string; count: number; level: "critical" | "warn" }[]
        totals: {
          streams: number
          critical: number
          warn: number
          ok: number
          avgHealthPct: number
        }
      }>("/fleet/reports"),

    groupReport: (groupId: string) =>
      fetcher<{
        group: AlertGroup
        streams: ReportStream[]
        days: DayHealthCell[]
      }>(`/fleet/reports/groups/${encodeURIComponent(groupId)}`),

    streamReport: (streamId: string) =>
      fetcher<ReportStream>(
        `/fleet/reports/streams/${encodeURIComponent(streamId)}`
      ),

    resetStreamBaseline: (streamId: string) =>
      fetcher<ReportStream>(
        `/fleet/reports/streams/${encodeURIComponent(streamId)}/reset-baseline`,
        { method: "POST" }
      ),

    schedules: (params?: { q?: string; region?: string; kind?: string }) =>
      fetcher<{ items: FleetSchedule[]; heatmap: ScheduleHeatmapCell[] }>(
        `/fleet/schedules${qs(params ?? {})}`
      ),

    telemetry: (params?: { q?: string; severity?: string; region?: string }) =>
      fetcher<{ items: LiveTelemetryRow[]; total: number }>(
        `/fleet/telemetry${qs(params ?? {})}`
      ),

    systemEvents: (
      params: {
        q?: string
        region?: string
        severity?: string
        sort?: string
        page?: number
        pageSize?: number
      },
      signal?: AbortSignal
    ) =>
      fetcher<{
        items: EngineEventRow[]
        total: number
        page: number
        pageSize: number
        facets: Record<"region" | "severity", Record<string, number>>
      }>(`/fleet/system/events${qs(params)}`, { signal }),

    systemAudit: (
      params: {
        q?: string
        resourceType?: string
        sort?: string
        page?: number
        pageSize?: number
      },
      signal?: AbortSignal
    ) =>
      fetcher<{
        items: AuditLogRow[]
        total: number
        page: number
        pageSize: number
        facets: Record<"resourceType", Record<string, number>>
      }>(`/fleet/system/audit${qs(params)}`, { signal }),
  }
}

export const fleetApi = createFleetApi(request)
