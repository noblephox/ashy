"use client"

import { CardGrid, CardStack } from "@/components/kit/layout"
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react"
import {
  ActivityIcon,
  BellRingIcon,
  CheckCircle2Icon,
  GlobeIcon,
  RefreshCwIcon,
  RotateCcwIcon,
  ShapesIcon,
  SignalIcon,
  type LucideIcon,
} from "lucide-react"

import { fleetApi } from "@/app/demo/_lib/fleet-api"
import {
  SYSTEM_AUDIT_TABLE_KEY,
  SYSTEM_EVENTS_TABLE_KEY,
} from "@/app/demo/_lib/fleet-entities"
import {
  FLEET_REGIONS,
  SYSTEM_AUDIT_SORT_FIELDS,
  SYSTEM_EVENTS_SORT_FIELDS,
  type AuditLogRow,
  type EngineEventRow,
  type StreamSeverity,
} from "@/app/demo/_lib/fleet-types"
import {
  EVENT_LEVELS,
  EVENT_LEVELS_WORST_FIRST,
  LEVELS,
  RUNTIME_STATUS_MAP,
  levelColor,
  levelOptions,
} from "@/app/demo/_lib/levels"
import { FilterBar, FilterField } from "@/components/kit/filter-bar"
import { Freshness } from "@/components/kit/freshness"
import { ListTable, type ListColumn } from "@/components/kit/list-table"
import { MultiSelect } from "@/components/kit/multi-select"
import { NameLine } from "@/components/kit/name-line"
import { PageHeader } from "@/components/kit/page-header"
import { PageSizeSelect, Pager } from "@/components/kit/pager"
import { SearchInput } from "@/components/kit/search-input"
import { ErrorState, NoMatches } from "@/components/kit/states"
import {
  StatusBadge,
  StatusText,
  statusOf,
} from "@/components/kit/status-badge"
import { Tag } from "@/components/kit/tag"
import { Time } from "@/components/kit/time"
import { usePageSizePref } from "@/hooks/use-page-size-pref"
import { usePendingPhase } from "@/hooks/use-pending-phase"
import { clearSearchParam, useSearchState } from "@/hooks/use-search-state"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ActivityFeed } from "@/components/widgets/activity-feed"
import { ChartCard } from "@/components/widgets/chart-card"
import { DonutChart } from "@/components/widgets/donut-chart"
import { KpiStrip, KpiStripItem } from "@/components/widgets/kpi-strip"
import { describeError } from "@/lib/api"
import { picksOf } from "@/lib/facets"
import { num, withUnit } from "@/lib/format"
import { parsePageParam } from "@/lib/sort-url"

type EventsPageData = {
  items: EngineEventRow[]
  total: number
  page: number
  pageSize: number
  facets: Record<"region" | "severity", Record<string, number>>
}

type AuditPageData = {
  items: AuditLogRow[]
  total: number
  page: number
  pageSize: number
  facets: Record<"resourceType", Record<string, number>>
}

/** The two cards above the logs. They have data of their own: the tables'
 *  search, filters and pages never change them. */
type EventsBoard = {
  latest: EngineEventRow[]
  /** How many of the newest events are at each level. */
  levels: Record<StreamSeverity, number>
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

const RESOURCE_OPTIONS = AUDIT_RESOURCE_TYPES.map((resource) => ({
  value: resource,
  label: resource[0].toUpperCase() + resource.slice(1),
}))

const eventRowId = (row: EngineEventRow) => row.id
const auditRowId = (row: AuditLogRow) => row.id

export function SystemScreen({
  initialEvents,
  initialAudit,
  initialEventsQueryKey,
  initialAuditQueryKey,
  eventsUrlPageSize,
  auditUrlPageSize,
  board,
  summary,
}: {
  initialEvents: EventsPageData
  initialAudit: AuditPageData
  initialEventsQueryKey?: string
  initialAuditQueryKey?: string
  eventsUrlPageSize?: number
  auditUrlPageSize?: number
  board: EventsBoard
  summary: SystemSummary
}) {
  // ── Table 1: Engine events (`ev_*` prefixed URL state) ──────────────────
  const [evParams, setEvParams, resetEvParams] = useSearchState(
    EVENTS_DEFAULTS,
    {
      prefix: "ev_",
      sortFields: SYSTEM_EVENTS_SORT_FIELDS,
    }
  )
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
  const [eventsInFlight, setEventsInFlight] = useState(false)
  const { show: eventsLoading } = usePendingPhase(eventsInFlight, {
    delayMs: 150,
    minVisibleMs: 300,
  })
  const [eventsError, setEventsError] = useState<string | null>(null)
  const [mountStore] = useState(() => {
    let at: number | null = null
    return {
      subscribe: () => () => {},
      getSnapshot: () => (at ??= Date.now()),
      getServerSnapshot: () => null as number | null,
    }
  })
  const mountedAt = useSyncExternalStore(
    mountStore.subscribe,
    mountStore.getSnapshot,
    mountStore.getServerSnapshot
  )
  const [refreshedAt, setRefreshedAt] = useState<number | null>(null)
  const updatedAt = refreshedAt ?? mountedAt ?? 0

  const evPage = parsePageParam(evParams.page)
  const evPageSize = evOverrideSize ?? evPrefSize
  const evSort = evParams.sort || "-at"
  const eventsQueryKey = `${evParams.q}|${evParams.region}|${evParams.severity}|${evSort}|${evPage}|${evPageSize}`
  const eventsLoadedKey = useRef(initialEventsQueryKey ?? eventsQueryKey)
  const eventsReqId = useRef(0)

  const loadEvents = useCallback(async () => {
    const reqId = ++eventsReqId.current
    setEventsInFlight(true)
    try {
      const res = await fleetApi.systemEvents({
        q: evParams.q || undefined,
        region: evParams.region || undefined,
        severity: evParams.severity || undefined,
        sort: evSort,
        page: evPage,
        pageSize: evPageSize,
      })
      if (eventsReqId.current === reqId) {
        eventsLoadedKey.current = eventsQueryKey
        setEventsData(res)
        setRefreshedAt(Date.now())
        setEventsError(null)
      }
    } catch (err) {
      if (eventsReqId.current === reqId) {
        setEventsError(describeError(err))
      }
    } finally {
      if (eventsReqId.current === reqId) setEventsInFlight(false)
    }
  }, [
      evParams.q,
      evParams.region,
      evParams.severity,
      evSort,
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
  const [audParams, setAudParams, resetAudParams] = useSearchState(
    AUDIT_DEFAULTS,
    {
      prefix: "aud_",
      sortFields: SYSTEM_AUDIT_SORT_FIELDS,
    }
  )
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
  const [auditInFlight, setAuditInFlight] = useState(false)
  const { show: auditLoading } = usePendingPhase(auditInFlight, {
    delayMs: 150,
    minVisibleMs: 300,
  })
  const [auditError, setAuditError] = useState<string | null>(null)

  const audPage = parsePageParam(audParams.page)
  const audPageSize = audOverrideSize ?? audPrefSize
  const audSort = audParams.sort || "-at"
  const auditQueryKey = `${audParams.q}|${audParams.resourceType}|${audSort}|${audPage}|${audPageSize}`
  const auditLoadedKey = useRef(initialAuditQueryKey ?? auditQueryKey)
  const auditReqId = useRef(0)

  const loadAudit = useCallback(async () => {
    const reqId = ++auditReqId.current
    setAuditInFlight(true)
    try {
      const res = await fleetApi.systemAudit({
        q: audParams.q || undefined,
        resourceType: audParams.resourceType || undefined,
        sort: audSort,
        page: audPage,
        pageSize: audPageSize,
      })
      if (auditReqId.current === reqId) {
        auditLoadedKey.current = auditQueryKey
        setAuditData(res)
        setRefreshedAt(Date.now())
        setAuditError(null)
      }
    } catch (err) {
      if (auditReqId.current === reqId) {
        setAuditError(describeError(err))
      }
    } finally {
      if (auditReqId.current === reqId) setAuditInFlight(false)
    }
  }, [
      audParams.q,
      audParams.resourceType,
      audSort,
      audPage,
      audPageSize,
      auditQueryKey,
    ]
  )

  useEffect(() => {
    if (auditQueryKey === auditLoadedKey.current) return
    void loadAudit()
    return () => {
      auditReqId.current += 1
    }
  }, [auditQueryKey, loadAudit])

  // ── Columns ─────────────────────────────────────────────────────────────

  const eventColumns = useMemo<ListColumn<EngineEventRow>[]>(
    () => [
      {
        id: "detail",
        header: "Event",
        hideable: false,
        priority: 1,
        minWidth: 200,
        wrap: "clamp-2",
        cell: (row) => <NameLine>{row.detail}</NameLine>,
      },
      {
        id: "severity",
        header: "Level",
        priority: 1,
        width: "fit",
        cell: (row) => <StatusBadge look={statusOf(LEVELS, row.severity)} />,
      },
      {
        id: "target",
        header: "Target",
        sort: "target",
        priority: 2,
        width: "fit",
        minWidth: 120,
        wrap: "truncate",
        cell: (row) => (
          <span className="text-muted-foreground">{row.target}</span>
        ),
      },
      {
        id: "kind",
        header: "Kind",
        priority: 3,
        width: "fit",
        cell: (row) => <Tag>{EVENT_KIND_LABELS[row.kind] ?? row.kind}</Tag>,
      },
      {
        id: "region",
        header: "Region",
        priority: 2,
        width: "fit",
        cell: (row) => <Tag mono>{row.region}</Tag>,
      },
      {
        id: "durationMs",
        header: "Duration",
        align: "end",
        sort: "durationMs",
        sortFirst: "desc",
        priority: 3,
        width: "fit",
        cell: (row) => withUnit(row.durationMs, "ms"),
      },
      {
        id: "at",
        header: "Time",
        align: "end",
        sort: "at",
        sortFirst: "desc",
        priority: 1,
        width: "fit",
        cell: (row) => <Time iso={row.at} className="text-muted-foreground" />,
      },
    ],
    []
  )

  const auditColumns = useMemo<ListColumn<AuditLogRow>[]>(
    () => [
      {
        id: "summary",
        header: "Summary",
        hideable: false,
        priority: 1,
        minWidth: 200,
        wrap: "clamp-2",
        cell: (row) => <NameLine>{row.summary}</NameLine>,
      },
      {
        id: "action",
        header: "Action",
        sort: "action",
        priority: 1,
        width: "fit",
        cell: (row) => (
          <Tag>{AUDIT_ACTION_LABELS[row.action] ?? row.action}</Tag>
        ),
      },
      {
        id: "resourceType",
        header: "Resource",
        priority: 2,
        width: "fit",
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
        width: "fit",
        minWidth: 112,
        wrap: "truncate",
        cell: (row) => (
          <span className="font-mono text-xs text-muted-foreground">
            {row.resourceId}
          </span>
        ),
      },
      {
        id: "actor",
        header: "Actor",
        sort: "actor",
        priority: 2,
        width: "fit",
        minWidth: 100,
        wrap: "truncate",
        cell: (row) => (
          <span className="text-muted-foreground">{row.actor}</span>
        ),
      },
      {
        id: "at",
        header: "Time",
        align: "end",
        sort: "at",
        sortFirst: "desc",
        priority: 1,
        width: "fit",
        cell: (row) => <Time iso={row.at} className="text-muted-foreground" />,
      },
    ],
    []
  )

  // ── Stationary Pagers derived strictly from loaded responses ────────────
  const evTotalPages = Math.max(
    1,
    Math.ceil(eventsData.total / eventsData.pageSize)
  )
  const evShownPage = Math.min(evTotalPages, parsePageParam(eventsData.page))
  const evOffset = (evShownPage - 1) * eventsData.pageSize
  const evClampedQueryKey = `${evParams.q}|${evParams.region}|${evParams.severity}|${evSort}|${evShownPage}|${evPageSize}`

  useEffect(() => {
    if (eventsInFlight || eventsError || eventsQueryKey !== eventsLoadedKey.current)
      return
    const targetPage = String(evShownPage)
    if (evParams.page !== targetPage) {
      eventsLoadedKey.current = evClampedQueryKey
      setEvParams({ page: targetPage })
    }
  }, [
    eventsInFlight,
    eventsError,
    eventsQueryKey,
    evClampedQueryKey,
    evParams.page,
    evShownPage,
    setEvParams,
  ])

  const audTotalPages = Math.max(
    1,
    Math.ceil(auditData.total / auditData.pageSize)
  )
  const audShownPage = Math.min(audTotalPages, parsePageParam(auditData.page))
  const audOffset = (audShownPage - 1) * auditData.pageSize
  const audClampedQueryKey = `${audParams.q}|${audParams.resourceType}|${audSort}|${audShownPage}|${audPageSize}`

  useEffect(() => {
    if (auditInFlight || auditError || auditQueryKey !== auditLoadedKey.current)
      return
    const targetPage = String(audShownPage)
    if (audParams.page !== targetPage) {
      auditLoadedKey.current = audClampedQueryKey
      setAudParams({ page: targetPage })
    }
  }, [
    auditInFlight,
    auditError,
    auditQueryKey,
    audClampedQueryKey,
    audParams.page,
    audShownPage,
    setAudParams,
  ])

  const evActiveFilters =
    (evParams.q.trim() ? 1 : 0) +
    (evParams.region ? 1 : 0) +
    (evParams.severity ? 1 : 0)

  const audActiveFilters =
    (audParams.q.trim() ? 1 : 0) + (audParams.resourceType ? 1 : 0)

  const eventsFilterBar = (
    <FilterBar
      active={evActiveFilters}
      onClear={resetEvParams}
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
        <MultiSelect
          id="demo-system-events-region"
          labelledBy="demo-system-events-region-label"
          icon={<GlobeIcon aria-hidden />}
          value={picksOf(evParams.region)}
          onChange={(next) =>
            setEvParams({ region: next.join(","), page: "1" })
          }
          options={FLEET_REGIONS.map((region) => ({
            value: region,
            label: region,
            count: eventsData.facets.region[region] ?? 0,
          }))}
        />
      </FilterField>
      <FilterField
        id="demo-system-events-severity"
        label="Level"
        active={Boolean(evParams.severity)}
        onClear={() => setEvParams({ severity: "", page: "1" })}
      >
        <MultiSelect
          id="demo-system-events-severity"
          labelledBy="demo-system-events-severity-label"
          icon={<SignalIcon aria-hidden />}
          value={picksOf(evParams.severity)}
          onChange={(next) =>
            setEvParams({ severity: next.join(","), page: "1" })
          }
          options={levelOptions(
            EVENT_LEVELS_WORST_FIRST,
            eventsData.facets.severity
          )}
        />
      </FilterField>
    </FilterBar>
  )

  const auditFilterBar = (
    <FilterBar
      active={audActiveFilters}
      onClear={resetAudParams}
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
        <MultiSelect
          id="demo-system-audit-resource"
          labelledBy="demo-system-audit-resource-label"
          icon={<ShapesIcon aria-hidden />}
          value={picksOf(audParams.resourceType)}
          onChange={(next) =>
            setAudParams({ resourceType: next.join(","), page: "1" })
          }
          options={RESOURCE_OPTIONS.map((option) => ({
            ...option,
            count: auditData.facets.resourceType[option.value] ?? 0,
          }))}
        />
      </FilterField>
    </FilterBar>
  )

  const levelParts = EVENT_LEVELS.map((level) => ({
    key: level,
    label: LEVELS[level].label,
    value: board.levels[level],
    color: levelColor(level),
  }))
  const levelTotal = levelParts.reduce((sum, part) => sum + part.value, 0)

  // One log at a time, and which one is in the URL.
  const [logParams, setLogParams] = useSearchState({ log: "events" })
  const log = logParams.log === "audit" ? "audit" : "events"

  return (
    <div className="grid gap-6">
      <PageHeader
        title="System"
        freshness={
          <Freshness
            updatedAt={updatedAt}
            loading={log === "events" ? eventsLoading : auditLoading}
            error={log === "events" ? eventsError : auditError}
            onRefresh={() => {
              if (log === "events") void loadEvents()
              else void loadAudit()
            }}
          />
        }
      />

      <CardStack>
        <KpiStrip>
          <KpiStripItem
            label="Engine status"
            value={
              <StatusText
                figure
                look={
                  board.levels.danger > 0
                    ? RUNTIME_STATUS_MAP.degraded
                    : RUNTIME_STATUS_MAP.healthy
                }
              />
            }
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

        <CardGrid cols={2}>
          <ChartCard title="Latest engine events">
            <ActivityFeed
              label="Latest engine events"
              items={board.latest.map((event) => ({
                key: event.id,
                icon: EVENT_ICON[event.kind],
                title: `${EVENT_KIND_LABELS[event.kind]} · ${event.target}`,
                detail: event.detail,
                when: <Time iso={event.at} mode="ago" />,
                tone: event.severity,
              }))}
            />
          </ChartCard>

          <ChartCard
            title="Events by level"
            description={`The newest ${num(levelTotal)} events`}
          >
            <DonutChart
              totalLabel="Events"
              summary="The newest engine events by level."
              parts={levelParts}
            />
          </ChartCard>
        </CardGrid>
      </CardStack>

      <Tabs
        value={log}
        onValueChange={(next) => {
          if (next === "events" || next === "audit") setLogParams({ log: next })
        }}
      >
        <TabsList>
          <TabsTrigger value="events">Engine events</TabsTrigger>
          <TabsTrigger value="audit">Operator audit log</TabsTrigger>
        </TabsList>
        <TabsContent value="events">
          {/* The tab is the table's title: no heading says it again. */}
          <div className="grid gap-2">
            {eventsError && eventsData.items.length === 0
              ? eventsFilterBar
              : null}

            {eventsError ? (
              <ErrorState
                what="engine events"
                stale={eventsData.items.length > 0}
                message={eventsError}
                retrying={eventsLoading}
                onRetry={() => loadEvents()}
              />
            ) : null}

            {!eventsError || eventsData.items.length > 0 ? (
              <ListTable<EngineEventRow>
                id="fleet-system-events-table"
                label="Engine events"
                columns={eventColumns}
                rows={eventsData.items}
                getRowId={eventRowId}
                sort={evSort}
                sortOptions={[
                  { value: "-at", label: "Newest first" },
                  { value: "at", label: "Oldest first" },
                  { value: "-durationMs", label: "Slowest first" },
                  { value: "durationMs", label: "Fastest first" },
                  { value: "target", label: "Target (A–Z)" },
                  { value: "-target", label: "Target (Z–A)" },
                ]}
                onSortChange={(next) => setEvParams({ sort: next, page: "1" })}
                loading={eventsLoading}
                columnsKey={SYSTEM_EVENTS_TABLE_KEY}
                mobileRow={(row) => (
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-medium">{row.target}</span>
                      <StatusBadge look={statusOf(LEVELS, row.severity)} />
                    </div>
                    <p className="line-clamp-2 text-xs text-muted-foreground">
                      {row.detail}
                    </p>
                    <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                      <span className="truncate">
                        {row.region} · {EVENT_KIND_LABELS[row.kind] ?? row.kind}{" "}
                        ·{" "}
                        <span className="tabular-nums">
                          {withUnit(row.durationMs, "ms")}
                        </span>
                      </span>
                      <Time iso={row.at} className="shrink-0" />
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
                    loading={eventsLoading}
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
                      clearSearchParam("ev_pageSize")
                      setEvParams({ page: "1" })
                    }}
                  />
                }
              />
            ) : null}
          </div>
        </TabsContent>
        <TabsContent value="audit">
          <div className="grid gap-2">
            {auditError && auditData.items.length === 0 ? auditFilterBar : null}

            {auditError ? (
              <ErrorState
                what="operator audit log"
                stale={auditData.items.length > 0}
                message={auditError}
                retrying={auditLoading}
                onRetry={() => loadAudit()}
              />
            ) : null}

            {!auditError || auditData.items.length > 0 ? (
              <ListTable<AuditLogRow>
                id="fleet-system-audit-table"
                label="Operator audit log"
                columns={auditColumns}
                rows={auditData.items}
                getRowId={auditRowId}
                sort={audSort}
                sortOptions={[
                  { value: "-at", label: "Newest first" },
                  { value: "at", label: "Oldest first" },
                  { value: "actor", label: "Actor (A–Z)" },
                  { value: "-actor", label: "Actor (Z–A)" },
                  { value: "action", label: "Action (A–Z)" },
                  { value: "-action", label: "Action (Z–A)" },
                ]}
                onSortChange={(next) => setAudParams({ sort: next, page: "1" })}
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
                    loading={auditLoading}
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
                      clearSearchParam("aud_pageSize")
                      setAudParams({ page: "1" })
                    }}
                  />
                }
              />
            ) : null}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}
