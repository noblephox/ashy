"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  ActivityIcon,
  BellRingIcon,
  CheckCircle2Icon,
  CircleDotIcon,
  GlobeIcon,
  LayersIcon,
  RefreshCwIcon,
  RotateCcwIcon,
  type LucideIcon,
} from "lucide-react"

import { fleetApi } from "@/app/demo/_lib/fleet-api"
import {
  SYSTEM_AUDIT_TABLE_KEY,
  SYSTEM_EVENTS_TABLE_KEY,
} from "@/app/demo/_lib/fleet-entities"
import {
  FLEET_REGIONS,
  type AuditLogRow,
  type EngineEventRow,
  type StreamSeverity,
} from "@/app/demo/_lib/fleet-types"
import { FilterBar, FilterField } from "@/components/kit/filter-bar"
import { ListTable, type ListColumn } from "@/components/kit/list-table"
import { PageHeader, Section } from "@/components/kit/page-header"
import { PageSizeSelect, Pager } from "@/components/kit/pager"
import { SearchInput } from "@/components/kit/search-input"
import { SelectField } from "@/components/kit/select-field"
import { ErrorState, NoMatches } from "@/components/kit/states"
import {
  StatusBadge,
  TONE_DOT,
  defineStatuses,
  statusOf,
} from "@/components/kit/status-badge"
import { Tag } from "@/components/kit/tag"
import { Time } from "@/components/kit/time"
import { usePageSizePref } from "@/hooks/use-page-size-pref"
import {
  preserveUserHistoryState,
  useSearchState,
} from "@/hooks/use-search-state"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ActivityFeed } from "@/components/widgets/activity-feed"
import { CHART_TONE, ChartCard } from "@/components/widgets/chart-card"
import { DonutChart } from "@/components/widgets/donut-chart"
import { KpiStrip, KpiStripItem } from "@/components/widgets/kpi-strip"
import { describeError } from "@/lib/api"
import { num, withUnit } from "@/lib/format"

type EventsPageData = {
  items: EngineEventRow[]
  total: number
  page: number
  pageSize: number
}

type AuditPageData = {
  items: AuditLogRow[]
  total: number
  page: number
  pageSize: number
}

type SystemSummary = {
  evaluatedStreams: number
  activePolicies: number
  totalAuditEntries: number
}

const EVENTS_DEFAULTS = {
  q: "",
  region: "",
  severity: "",
  page: "1",
  sort: "-at",
} as const

const AUDIT_DEFAULTS = {
  q: "",
  resourceType: "",
  page: "1",
  sort: "-at",
} as const

const ENGINE_HEALTH_LOOK = { tone: "ok", label: "Healthy" } as const

const SEVERITY_STATUS = defineStatuses<StreamSeverity>({
  ok: { label: "OK", tone: "ok" },
  info: { label: "Info", tone: "info" },
  warn: { label: "Warn", tone: "warn" },
  danger: { label: "Error", tone: "danger" },
})

const EVENT_KIND_LABELS: Record<EngineEventRow["kind"], string> = {
  evaluation: "Evaluation",
  policy_sync: "Policy sync",
  baseline_reset: "Baseline reset",
  job_finish: "Job finish",
  alert_sent: "Alert sent",
}

const EVENT_ICON: Record<EngineEventRow["kind"], LucideIcon> = {
  evaluation: ActivityIcon,
  policy_sync: RefreshCwIcon,
  baseline_reset: RotateCcwIcon,
  job_finish: CheckCircle2Icon,
  alert_sent: BellRingIcon,
}

const AUDIT_ACTION_LABELS: Record<AuditLogRow["action"], string> = {
  create: "Create",
  update: "Update",
  delete: "Delete",
  pause: "Pause",
  resume: "Resume",
  reset_baseline: "Reset baseline",
}

const AUDIT_RESOURCE_TYPES: readonly AuditLogRow["resourceType"][] = [
  "group",
  "policy",
  "execution",
  "schedule",
  "settings",
]

const REGION_OPTIONS = FLEET_REGIONS.map((region) => ({
  value: region,
  label: region,
}))

const SEVERITY_OPTIONS: {
  value: StreamSeverity
  text: string
  label: React.ReactNode
}[] = [
  {
    value: "danger",
    text: "Error",
    label: (
      <span className="flex min-w-0 items-center gap-1.5">
        <span
          className={`size-1.5 shrink-0 rounded-full ${TONE_DOT.danger}`}
          aria-hidden
        />
        <span className="truncate">Error</span>
      </span>
    ),
  },
  {
    value: "warn",
    text: "Warn",
    label: (
      <span className="flex min-w-0 items-center gap-1.5">
        <span
          className={`size-1.5 shrink-0 rounded-full ${TONE_DOT.warn}`}
          aria-hidden
        />
        <span className="truncate">Warn</span>
      </span>
    ),
  },
  {
    value: "info",
    text: "Info",
    label: (
      <span className="flex min-w-0 items-center gap-1.5">
        <span
          className={`size-1.5 shrink-0 rounded-full ${TONE_DOT.info}`}
          aria-hidden
        />
        <span className="truncate">Info</span>
      </span>
    ),
  },
  {
    value: "ok",
    text: "OK",
    label: (
      <span className="flex min-w-0 items-center gap-1.5">
        <span
          className={`size-1.5 shrink-0 rounded-full ${TONE_DOT.ok}`}
          aria-hidden
        />
        <span className="truncate">OK</span>
      </span>
    ),
  },
]

const RESOURCE_OPTIONS = AUDIT_RESOURCE_TYPES.map((resource) => ({
  value: resource,
  label: resource[0].toUpperCase() + resource.slice(1),
}))

const eventRowId = (row: EngineEventRow) => row.id
const auditRowId = (row: AuditLogRow) => row.id

function clearUrlParam(key: string) {
  if (typeof window === "undefined") return
  const sp = new URLSearchParams(window.location.search)
  if (!sp.has(key)) return
  sp.delete(key)
  const qs = sp.toString()
  window.history.replaceState(
    preserveUserHistoryState(window.history.state),
    "",
    `${qs ? `${window.location.pathname}?${qs}` : window.location.pathname}${window.location.hash}`
  )
}

function sortEvents(
  items: readonly EngineEventRow[],
  sortToken: string
): EngineEventRow[] {
  if (!sortToken || sortToken === "-at") return [...items]
  const desc = sortToken.startsWith("-")
  const field = desc ? sortToken.slice(1) : sortToken
  const dir = desc ? -1 : 1
  return [...items].sort((a, b) => {
    if (field === "durationMs") return (a.durationMs - b.durationMs) * dir
    if (field === "target") return a.target.localeCompare(b.target) * dir
    return a.at.localeCompare(b.at) * dir
  })
}

function sortAudit(
  items: readonly AuditLogRow[],
  sortToken: string
): AuditLogRow[] {
  if (!sortToken || sortToken === "-at") return [...items]
  const desc = sortToken.startsWith("-")
  const field = desc ? sortToken.slice(1) : sortToken
  const dir = desc ? -1 : 1
  return [...items].sort((a, b) => {
    if (field === "actor") return a.actor.localeCompare(b.actor) * dir
    if (field === "action") return a.action.localeCompare(b.action) * dir
    return a.at.localeCompare(b.at) * dir
  })
}

export function SystemScreen({
  initialEvents,
  initialAudit,
  initialEventsQueryKey,
  initialAuditQueryKey,
  eventsUrlPageSize,
  auditUrlPageSize,
  summary,
}: {
  initialEvents: EventsPageData
  initialAudit: AuditPageData
  initialEventsQueryKey?: string
  initialAuditQueryKey?: string
  eventsUrlPageSize?: number
  auditUrlPageSize?: number
  summary: SystemSummary
}) {
  // ── Table 1: Engine events (`ev_*` prefixed URL state) ──────────────────
  const [evParams, setEvParams] = useSearchState(EVENTS_DEFAULTS, {
    prefix: "ev_",
  })
  const [evPrefSize, setEvPrefSize] = usePageSizePref(
    SYSTEM_EVENTS_TABLE_KEY,
    initialEvents.pageSize,
    { min: 10, max: 200 }
  )
  const [evOverrideSize, setEvOverrideSize] = useState<number | null>(
    eventsUrlPageSize ?? null
  )
  const [seenEvUrlSize, setSeenEvUrlSize] = useState(eventsUrlPageSize)
  if (seenEvUrlSize !== eventsUrlPageSize) {
    setSeenEvUrlSize(eventsUrlPageSize)
    setEvOverrideSize(eventsUrlPageSize ?? null)
  }
  const [eventsData, setEventsData] = useState<EventsPageData>(initialEvents)
  const [eventsLoading, setEventsLoading] = useState(false)
  const [eventsError, setEventsError] = useState<string | null>(null)

  const evPage = Math.max(1, Number(evParams.page) || 1)
  const evPageSize = evOverrideSize ?? evPrefSize
  const evSort = evParams.sort || "-at"
  const eventsQueryKey = `${evParams.q}|${evParams.region}|${evParams.severity}|${evPage}|${evPageSize}`
  const eventsLoadedKey = useRef(initialEventsQueryKey ?? eventsQueryKey)
  const eventsReqId = useRef(0)

  const loadEvents = useCallback(
    async ({ immediate = false }: { immediate?: boolean } = {}) => {
      const reqId = ++eventsReqId.current
      let slowTimer: number | null = null
      if (immediate) {
        setEventsLoading(true)
      } else {
        slowTimer = window.setTimeout(() => {
          if (eventsReqId.current === reqId) setEventsLoading(true)
        }, 150)
      }
      try {
        const res = await fleetApi.systemEvents({
          q: evParams.q || undefined,
          region: evParams.region || undefined,
          severity: evParams.severity || undefined,
          page: evPage,
          pageSize: evPageSize,
        })
        if (eventsReqId.current === reqId) {
          eventsLoadedKey.current = eventsQueryKey
          setEventsData(res)
          setEventsError(null)
        }
      } catch (err) {
        if (eventsReqId.current === reqId) {
          setEventsError(describeError(err))
        }
      } finally {
        if (slowTimer !== null) window.clearTimeout(slowTimer)
        if (eventsReqId.current === reqId) setEventsLoading(false)
      }
    },
    [
      evParams.q,
      evParams.region,
      evParams.severity,
      evPage,
      evPageSize,
      eventsQueryKey,
    ]
  )

  useEffect(() => {
    if (eventsQueryKey === eventsLoadedKey.current) return
    void loadEvents()
    return () => {
      eventsReqId.current += 1
    }
  }, [eventsQueryKey, loadEvents])

  // ── Table 2: Operator audit log (`aud_*` prefixed URL state) ────────────
  const [audParams, setAudParams] = useSearchState(AUDIT_DEFAULTS, {
    prefix: "aud_",
  })
  const [audPrefSize, setAudPrefSize] = usePageSizePref(
    SYSTEM_AUDIT_TABLE_KEY,
    initialAudit.pageSize,
    { min: 10, max: 200 }
  )
  const [audOverrideSize, setAudOverrideSize] = useState<number | null>(
    auditUrlPageSize ?? null
  )
  const [seenAudUrlSize, setSeenAudUrlSize] = useState(auditUrlPageSize)
  if (seenAudUrlSize !== auditUrlPageSize) {
    setSeenAudUrlSize(auditUrlPageSize)
    setAudOverrideSize(auditUrlPageSize ?? null)
  }
  const [auditData, setAuditData] = useState<AuditPageData>(initialAudit)
  const [auditLoading, setAuditLoading] = useState(false)
  const [auditError, setAuditError] = useState<string | null>(null)

  const audPage = Math.max(1, Number(audParams.page) || 1)
  const audPageSize = audOverrideSize ?? audPrefSize
  const audSort = audParams.sort || "-at"
  const auditQueryKey = `${audParams.q}|${audParams.resourceType}|${audPage}|${audPageSize}`
  const auditLoadedKey = useRef(initialAuditQueryKey ?? auditQueryKey)
  const auditReqId = useRef(0)

  const loadAudit = useCallback(
    async ({ immediate = false }: { immediate?: boolean } = {}) => {
      const reqId = ++auditReqId.current
      let slowTimer: number | null = null
      if (immediate) {
        setAuditLoading(true)
      } else {
        slowTimer = window.setTimeout(() => {
          if (auditReqId.current === reqId) setAuditLoading(true)
        }, 150)
      }
      try {
        const res = await fleetApi.systemAudit({
          q: audParams.q || undefined,
          resourceType: audParams.resourceType || undefined,
          page: audPage,
          pageSize: audPageSize,
        })
        if (auditReqId.current === reqId) {
          auditLoadedKey.current = auditQueryKey
          setAuditData(res)
          setAuditError(null)
        }
      } catch (err) {
        if (auditReqId.current === reqId) {
          setAuditError(describeError(err))
        }
      } finally {
        if (slowTimer !== null) window.clearTimeout(slowTimer)
        if (auditReqId.current === reqId) setAuditLoading(false)
      }
    },
    [audParams.q, audParams.resourceType, audPage, audPageSize, auditQueryKey]
  )

  useEffect(() => {
    if (auditQueryKey === auditLoadedKey.current) return
    void loadAudit()
    return () => {
      auditReqId.current += 1
    }
  }, [auditQueryKey, loadAudit])

  // ── Columns & derived rows ──────────────────────────────────────────────
  const sortedEvents = useMemo(
    () => sortEvents(eventsData.items, evSort),
    [eventsData.items, evSort]
  )

  const sortedAudit = useMemo(
    () => sortAudit(auditData.items, audSort),
    [auditData.items, audSort]
  )

  const eventColumns = useMemo<ListColumn<EngineEventRow>[]>(
    () => [
      {
        id: "at",
        header: "Time",
        sort: "at",
        sortFirst: "desc",
        priority: 1,
        width: "w-32",
        cell: (row) => <Time iso={row.at} className="text-muted-foreground" />,
      },
      {
        id: "severity",
        header: "Severity",
        priority: 1,
        width: "w-24",
        cell: (row) => (
          <StatusBadge look={statusOf(SEVERITY_STATUS, row.severity)} />
        ),
      },
      {
        id: "kind",
        header: "Kind",
        priority: 3,
        width: "w-32",
        cell: (row) => <Tag>{EVENT_KIND_LABELS[row.kind] ?? row.kind}</Tag>,
      },
      {
        id: "region",
        header: "Region",
        priority: 2,
        width: "w-24",
        cell: (row) => <Tag mono>{row.region}</Tag>,
      },
      {
        id: "target",
        header: "Target",
        sort: "target",
        priority: 2,
        width: "w-44",
        wrap: "truncate",
        cell: (row) => <span className="font-medium">{row.target}</span>,
      },
      {
        id: "detail",
        header: "Detail",
        hideable: false,
        priority: 1,
        minWidth: 200,
        wrap: "clamp-2",
        cell: (row) => (
          <span className="text-muted-foreground">{row.detail}</span>
        ),
      },
      {
        id: "durationMs",
        header: "Duration",
        align: "end",
        sort: "durationMs",
        sortFirst: "desc",
        priority: 3,
        width: "w-24",
        cell: (row) => withUnit(row.durationMs, "ms"),
      },
    ],
    []
  )

  const auditColumns = useMemo<ListColumn<AuditLogRow>[]>(
    () => [
      {
        id: "at",
        header: "Time",
        sort: "at",
        sortFirst: "desc",
        priority: 1,
        width: "w-32",
        cell: (row) => <Time iso={row.at} className="text-muted-foreground" />,
      },
      {
        id: "actor",
        header: "Actor",
        sort: "actor",
        priority: 2,
        width: "w-28",
        wrap: "truncate",
        cell: (row) => <span className="font-medium">{row.actor}</span>,
      },
      {
        id: "action",
        header: "Action",
        sort: "action",
        priority: 1,
        width: "w-32",
        cell: (row) => (
          <Tag>{AUDIT_ACTION_LABELS[row.action] ?? row.action}</Tag>
        ),
      },
      {
        id: "resourceType",
        header: "Resource",
        priority: 2,
        width: "w-28",
        cell: (row) => (
          <Tag>
            {row.resourceType[0].toUpperCase() + row.resourceType.slice(1)}
          </Tag>
        ),
      },
      {
        id: "resourceId",
        header: "Target ID",
        priority: 3,
        width: "w-40",
        wrap: "truncate",
        cell: (row) => (
          <span className="font-mono text-xs text-muted-foreground">
            {row.resourceId}
          </span>
        ),
      },
      {
        id: "summary",
        header: "Summary",
        hideable: false,
        priority: 1,
        minWidth: 200,
        wrap: "clamp-2",
        cell: (row) => (
          <span className="text-muted-foreground">{row.summary}</span>
        ),
      },
    ],
    []
  )

  // ── Stationary Pagers derived strictly from loaded responses ────────────
  const evTotalPages = Math.max(
    1,
    Math.ceil(eventsData.total / eventsData.pageSize)
  )
  const evShownPage = Math.min(evTotalPages, Math.max(1, eventsData.page))
  const evOffset = (evShownPage - 1) * eventsData.pageSize

  const audTotalPages = Math.max(
    1,
    Math.ceil(auditData.total / auditData.pageSize)
  )
  const audShownPage = Math.min(audTotalPages, Math.max(1, auditData.page))
  const audOffset = (audShownPage - 1) * auditData.pageSize

  const evActiveFilters =
    (evParams.q ? 1 : 0) +
    (evParams.region ? 1 : 0) +
    (evParams.severity ? 1 : 0)

  const audActiveFilters =
    (audParams.q ? 1 : 0) + (audParams.resourceType ? 1 : 0)

  const eventsFilterBar = (
    <FilterBar
      active={evActiveFilters}
      onClear={() =>
        setEvParams({ q: "", region: "", severity: "", page: "1" })
      }
      search={
        <SearchInput
          id="demo-system-events-search"
          aria-label="Search engine events"
          value={evParams.q}
          onChange={(q) => setEvParams({ q, page: "1" })}
          placeholder="Search engine events"
        />
      }
    >
      <FilterField
        id="demo-system-events-region"
        label="Region"
        active={Boolean(evParams.region)}
        onClear={() => setEvParams({ region: "", page: "1" })}
      >
        <SelectField
          id="demo-system-events-region"
          labelledBy="demo-system-events-region-label"
          icon={<GlobeIcon aria-hidden />}
          value={evParams.region || null}
          onValueChange={(region) => setEvParams({ region, page: "1" })}
          options={REGION_OPTIONS}
        />
      </FilterField>
      <FilterField
        id="demo-system-events-severity"
        label="Severity"
        active={Boolean(evParams.severity)}
        onClear={() => setEvParams({ severity: "", page: "1" })}
      >
        <SelectField
          id="demo-system-events-severity"
          labelledBy="demo-system-events-severity-label"
          icon={<CircleDotIcon aria-hidden />}
          value={(evParams.severity as StreamSeverity) || null}
          onValueChange={(severity) => setEvParams({ severity, page: "1" })}
          options={SEVERITY_OPTIONS}
        />
      </FilterField>
    </FilterBar>
  )

  const auditFilterBar = (
    <FilterBar
      active={audActiveFilters}
      onClear={() => setAudParams({ q: "", resourceType: "", page: "1" })}
      search={
        <SearchInput
          id="demo-system-audit-search"
          aria-label="Search operator audit log"
          value={audParams.q}
          onChange={(q) => setAudParams({ q, page: "1" })}
          placeholder="Search operator audit log"
        />
      }
    >
      <FilterField
        id="demo-system-audit-resource"
        label="Resource"
        active={Boolean(audParams.resourceType)}
        onClear={() => setAudParams({ resourceType: "", page: "1" })}
      >
        <SelectField
          id="demo-system-audit-resource"
          labelledBy="demo-system-audit-resource-label"
          icon={<LayersIcon aria-hidden />}
          value={audParams.resourceType || null}
          onValueChange={(resourceType) =>
            setAudParams({ resourceType, page: "1" })
          }
          options={RESOURCE_OPTIONS}
        />
      </FilterField>
    </FilterBar>
  )

  // The board above the logs: the newest events as a feed, and how the
  // loaded page splits by level.
  const board = useMemo(() => {
    const newest = [...eventsData.items].sort((a, b) =>
      b.at.localeCompare(a.at)
    )
    const count = (severity: StreamSeverity) =>
      eventsData.items.filter((event) => event.severity === severity).length
    return {
      latest: newest.slice(0, 5),
      levels: [
        { key: "ok", label: "OK", value: count("ok") },
        {
          key: "info",
          label: "Info",
          value: count("info"),
          color: CHART_TONE.info,
        },
        {
          key: "warn",
          label: "Warn",
          value: count("warn"),
          color: CHART_TONE.warn,
        },
        {
          key: "danger",
          label: "Error",
          value: count("danger"),
          color: CHART_TONE.danger,
        },
      ],
    }
  }, [eventsData.items])
  // One log at a time, and which one is in the URL.
  const [logParams, setLogParams] = useSearchState({ log: "events" })
  const log = logParams.log === "audit" ? "audit" : "events"

  return (
    <div className="grid gap-6">
      <PageHeader title="System" />

      <KpiStrip>
        <KpiStripItem
          label="Engine status"
          value={<StatusBadge look={ENGINE_HEALTH_LOOK} />}
          period="All regions"
        />
        <KpiStripItem
          label="Evaluated streams"
          value={num(summary.evaluatedStreams)}
          period="This cycle"
        />
        <KpiStripItem
          label="Active policies"
          value={num(summary.activePolicies)}
          period="In force"
        />
        <KpiStripItem
          label="Audit entries"
          value={num(summary.totalAuditEntries)}
          period="All time"
        />
      </KpiStrip>

      <div className="grid gap-6 lg:grid-cols-2">
        <ChartCard title="Latest engine events" description="Newest first">
          <ActivityFeed
            label="Latest engine events"
            items={board.latest.map((event) => ({
              key: event.id,
              icon: EVENT_ICON[event.kind],
              title: `${EVENT_KIND_LABELS[event.kind]} · ${event.target}`,
              detail: event.detail,
              when: <Time iso={event.at} mode="ago" />,
              tone:
                event.severity === "danger"
                  ? "danger"
                  : event.severity === "warn"
                    ? "warn"
                    : event.severity === "ok"
                      ? "ok"
                      : "info",
            }))}
          />
        </ChartCard>

        <ChartCard
          title="Events by level"
          description="The loaded page of events"
        >
          <DonutChart
            totalLabel="Events"
            summary={`Engine events on this page by level: ${board.levels
              .map((level) => `${level.label} ${level.value}`)
              .join(", ")}.`}
            parts={board.levels}
          />
        </ChartCard>
      </div>

      <Tabs
        value={log}
        onValueChange={(next) => {
          if (next === "events" || next === "audit") setLogParams({ log: next })
        }}
        className="gap-6"
      >
        <TabsList>
          <TabsTrigger value="events">Engine events</TabsTrigger>
          <TabsTrigger value="audit">Operator audit log</TabsTrigger>
        </TabsList>
        <TabsContent value="events">
          <Section id="engine-events" title="Engine events">
            {eventsError && eventsData.items.length === 0
              ? eventsFilterBar
              : null}

            {eventsError ? (
              <ErrorState
                title="Could not load engine events"
                message={eventsError}
                retrying={eventsLoading}
                onRetry={() => {
                  void loadEvents({ immediate: true })
                }}
              />
            ) : null}

            {!eventsError || eventsData.items.length > 0 ? (
              <ListTable<EngineEventRow>
                id="fleet-system-events-table"
                label="Engine events"
                columns={eventColumns}
                rows={sortedEvents}
                getRowId={eventRowId}
                sort={evSort}
                sortOptions={[
                  { value: "-at", label: "Newest first" },
                  { value: "at", label: "Oldest first" },
                  { value: "-durationMs", label: "Slowest first" },
                  { value: "target", label: "Target (A–Z)" },
                ]}
                onSortChange={(next) => setEvParams({ sort: next })}
                loading={eventsLoading}
                columnsKey={SYSTEM_EVENTS_TABLE_KEY}
                mobileRow={(row) => (
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-medium">{row.target}</span>
                      <StatusBadge
                        look={statusOf(SEVERITY_STATUS, row.severity)}
                      />
                    </div>
                    <p className="line-clamp-2 text-xs text-muted-foreground">
                      {row.detail}
                    </p>
                    <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                      <span className="truncate">
                        {row.region} · {EVENT_KIND_LABELS[row.kind] ?? row.kind}
                      </span>
                      <span className="shrink-0 tabular-nums">
                        {withUnit(row.durationMs, "ms")}
                      </span>
                    </div>
                  </div>
                )}
                empty={
                  evActiveFilters > 0 ? (
                    <NoMatches what="engine events" />
                  ) : (
                    "No engine events recorded."
                  )
                }
                filters={eventsFilterBar}
                pager={
                  <Pager
                    total={eventsData.total}
                    offset={evOffset}
                    count={eventsData.items.length}
                    page={evShownPage}
                    pageSize={eventsData.pageSize}
                    totalPages={evTotalPages}
                    hasPrev={evShownPage > 1}
                    hasNext={evShownPage < evTotalPages}
                    prevLabel="Previous"
                    nextLabel="Next"
                    steady
                    onPrev={() =>
                      setEvParams({
                        page: String(Math.max(1, evShownPage - 1)),
                      })
                    }
                    onNext={() =>
                      setEvParams({
                        page: String(Math.min(evTotalPages, evShownPage + 1)),
                      })
                    }
                    onPageChange={(nextPage) =>
                      setEvParams({ page: String(nextPage) })
                    }
                  />
                }
                rowsPerPage={
                  <PageSizeSelect
                    value={evPageSize}
                    onChange={(next) => {
                      setEvOverrideSize(null)
                      setEvPrefSize(next)
                      clearUrlParam("ev_pageSize")
                      setEvParams({ page: "1" })
                    }}
                  />
                }
              />
            ) : null}
          </Section>
        </TabsContent>
        <TabsContent value="audit">
          <Section id="operator-audit" title="Operator audit log">
            {auditError && auditData.items.length === 0 ? auditFilterBar : null}

            {auditError ? (
              <ErrorState
                title="Could not load operator audit log"
                message={auditError}
                retrying={auditLoading}
                onRetry={() => {
                  void loadAudit({ immediate: true })
                }}
              />
            ) : null}

            {!auditError || auditData.items.length > 0 ? (
              <ListTable<AuditLogRow>
                id="fleet-system-audit-table"
                label="Operator audit log"
                columns={auditColumns}
                rows={sortedAudit}
                getRowId={auditRowId}
                sort={audSort}
                sortOptions={[
                  { value: "-at", label: "Newest first" },
                  { value: "at", label: "Oldest first" },
                  { value: "actor", label: "Actor (A–Z)" },
                  { value: "action", label: "Action (A–Z)" },
                ]}
                onSortChange={(next) => setAudParams({ sort: next })}
                loading={auditLoading}
                columnsKey={SYSTEM_AUDIT_TABLE_KEY}
                mobileRow={(row) => (
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-medium">{row.actor}</span>
                      <Tag>{AUDIT_ACTION_LABELS[row.action] ?? row.action}</Tag>
                    </div>
                    <p className="line-clamp-2 text-xs text-muted-foreground">
                      {row.summary}
                    </p>
                    <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                      <span className="truncate font-mono">
                        {row.resourceType} · {row.resourceId}
                      </span>
                      <Time iso={row.at} className="shrink-0" />
                    </div>
                  </div>
                )}
                empty={
                  audActiveFilters > 0 ? (
                    <NoMatches what="audit entries" />
                  ) : (
                    "No operator audit entries yet."
                  )
                }
                filters={auditFilterBar}
                pager={
                  <Pager
                    total={auditData.total}
                    offset={audOffset}
                    count={auditData.items.length}
                    page={audShownPage}
                    pageSize={auditData.pageSize}
                    totalPages={audTotalPages}
                    hasPrev={audShownPage > 1}
                    hasNext={audShownPage < audTotalPages}
                    prevLabel="Previous"
                    nextLabel="Next"
                    steady
                    onPrev={() =>
                      setAudParams({
                        page: String(Math.max(1, audShownPage - 1)),
                      })
                    }
                    onNext={() =>
                      setAudParams({
                        page: String(Math.min(audTotalPages, audShownPage + 1)),
                      })
                    }
                    onPageChange={(nextPage) =>
                      setAudParams({ page: String(nextPage) })
                    }
                  />
                }
                rowsPerPage={
                  <PageSizeSelect
                    value={audPageSize}
                    onChange={(next) => {
                      setAudOverrideSize(null)
                      setAudPrefSize(next)
                      clearUrlParam("aud_pageSize")
                      setAudParams({ page: "1" })
                    }}
                  />
                }
              />
            ) : null}
          </Section>
        </TabsContent>
      </Tabs>
    </div>
  )
}
