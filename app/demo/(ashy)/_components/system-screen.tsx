"use client"

import { CardGrid, CardStack } from "@/components/kit/layout"
import {
  useCallback,
  useMemo,
} from "react"
import {
  ActivityIcon,
  BellRingIcon,
  CheckCircle2Icon,
  GlobeIcon,
  HistoryIcon,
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
import { ListTable, type ListColumn } from "@/components/kit/list-table"
import { MultiSelect } from "@/components/kit/multi-select"
import { NameLine } from "@/components/kit/name-line"
import { PageHeader } from "@/components/kit/page-header"
import { PageSizeSelect, Pager } from "@/components/kit/pager"
import { PhoneRow } from "@/components/kit/phone-row"
import { SearchInput } from "@/components/kit/search-input"
import { EmptyState, ErrorState, NoMatches } from "@/components/kit/states"
import {
  StatusBadge,
  StatusText,
  statusOf,
} from "@/components/kit/status-badge"
import { Tag } from "@/components/kit/tag"
import { Time } from "@/components/kit/time"
import { useSearchState } from "@/hooks/use-search-state"
import { useServerTable } from "@/hooks/use-server-table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ActivityFeed } from "@/components/widgets/activity-feed"
import { ChartCard } from "@/components/widgets/chart-card"
import { DonutChart } from "@/components/widgets/donut-chart"
import { KpiStrip, KpiStripItem } from "@/components/widgets/kpi-strip"
import { picksOf } from "@/lib/facets"
import { plural, withUnit } from "@/lib/format"
import { DEFAULT_SORT, sortOption } from "@/lib/sort-options"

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
  const onEvPageChange = useCallback(
    (nextPage: number) => setEvParams({ page: String(nextPage) }),
    [setEvParams]
  )
  const evSort = evParams.sort || "-at"
  const events = useServerTable({
    tableKey: SYSTEM_EVENTS_TABLE_KEY,
    prefix: "ev_",
    key: `${evParams.q}|${evParams.region}|${evParams.severity}|${evSort}`,
    page: evParams.page,
    onPageChange: onEvPageChange,
    initial: initialEvents,
    initialKey: initialEventsQueryKey,
    urlPageSize: eventsUrlPageSize,
    load: (paging, signal) =>
      fleetApi.systemEvents(
        {
          q: evParams.q || undefined,
          region: evParams.region || undefined,
          severity: evParams.severity || undefined,
          sort: evSort,
          ...paging,
        },
        signal
      ),
  })
  const { data: eventsData, error: eventsError, loading: eventsLoading } = events

  // ── Table 2: Operator audit log (`aud_*` prefixed URL state) ────────────
  const [audParams, setAudParams, resetAudParams] = useSearchState(
    AUDIT_DEFAULTS,
    {
      prefix: "aud_",
      sortFields: SYSTEM_AUDIT_SORT_FIELDS,
    }
  )
  const onAudPageChange = useCallback(
    (nextPage: number) => setAudParams({ page: String(nextPage) }),
    [setAudParams]
  )
  const audSort = audParams.sort || "-at"
  const audit = useServerTable({
    tableKey: SYSTEM_AUDIT_TABLE_KEY,
    prefix: "aud_",
    key: `${audParams.q}|${audParams.resourceType}|${audSort}`,
    page: audParams.page,
    onPageChange: onAudPageChange,
    initial: initialAudit,
    initialKey: initialAuditQueryKey,
    urlPageSize: auditUrlPageSize,
    load: (paging, signal) =>
      fleetApi.systemAudit(
        {
          q: audParams.q || undefined,
          resourceType: audParams.resourceType || undefined,
          sort: audSort,
          ...paging,
        },
        signal
      ),
  })
  const { data: auditData, error: auditError, loading: auditLoading } = audit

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
        cell: (row) => <NameLine wrap>{row.detail}</NameLine>,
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
        // Duration, then Region, go before the names are cut.
        minWidth: 180,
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
        cell: (row) => <NameLine wrap>{row.summary}</NameLine>,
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
          <span
            translate="no"
            className="font-mono text-xs leading-5 text-muted-foreground"
          >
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

  const selectedEvSeverities = picksOf(evParams.severity)
  const selectedEvRegions = picksOf(evParams.region)
  const selectedAudResources = picksOf(audParams.resourceType)

  const evActiveFilters =
    (evParams.q.trim() ? 1 : 0) +
    (selectedEvSeverities.length > 0 ? 1 : 0) +
    (selectedEvRegions.length > 0 ? 1 : 0)

  const audActiveFilters =
    (audParams.q.trim() ? 1 : 0) + (selectedAudResources.length > 0 ? 1 : 0)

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
        id="demo-system-events-severity"
        label="Level"
        active={selectedEvSeverities.length > 0}
        onClear={() => setEvParams({ severity: "", page: "1" })}
      >
        <MultiSelect
          id="demo-system-events-severity"
          labelledBy="demo-system-events-severity-label"
          icon={<SignalIcon aria-hidden />}
          value={selectedEvSeverities}
          onChange={(next) =>
            setEvParams({ severity: next.join(","), page: "1" })
          }
          options={levelOptions(
            EVENT_LEVELS_WORST_FIRST,
            eventsData.facets.severity
          )}
        />
      </FilterField>
      <FilterField
        id="demo-system-events-region"
        label="Region"
        active={selectedEvRegions.length > 0}
        onClear={() => setEvParams({ region: "", page: "1" })}
      >
        <MultiSelect
          id="demo-system-events-region"
          labelledBy="demo-system-events-region-label"
          icon={<GlobeIcon aria-hidden />}
          value={selectedEvRegions}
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
        active={selectedAudResources.length > 0}
        onClear={() => setAudParams({ resourceType: "", page: "1" })}
      >
        <MultiSelect
          id="demo-system-audit-resource"
          labelledBy="demo-system-audit-resource-label"
          icon={<ShapesIcon aria-hidden />}
          value={selectedAudResources}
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
    <>
      <PageHeader
        title="System"
      />

      <CardStack>
        <KpiStrip>
          <KpiStripItem
            label="Engine status"
            value={
              <StatusText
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
            value={summary.evaluatedStreams}
            period="This cycle"
          />
          <KpiStripItem
            label="Active policies"
            value={summary.activePolicies}
            period="In force"
          />
          <KpiStripItem
            label="Audit entries"
            value={summary.totalAuditEntries}
            period="All time"
          />
        </KpiStrip>

        <CardGrid cols={2}>
          <ChartCard title="Latest engine events">
            <ActivityFeed
              label="Latest engine events"
              cap={5}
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
            description={`The newest ${plural(levelTotal, "event")}`}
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
                onRetry={events.reload}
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
                  DEFAULT_SORT,
                  sortOption("-at", "Time", "time"),
                  sortOption("at", "Time", "time"),
                  sortOption("-durationMs", "Duration", "duration"),
                  sortOption("durationMs", "Duration", "duration"),
                  sortOption("target", "Target"),
                  sortOption("-target", "Target"),
                ]}
                onSortChange={(next) => setEvParams({ sort: next, page: "1" })}
                loading={eventsLoading}
                mobileSkeletonLines={3}
                columnsKey={SYSTEM_EVENTS_TABLE_KEY}
                mobileRow={(row) => (
                  <PhoneRow
                    wrap
                    name={row.detail}
                    badge={<StatusBadge look={statusOf(LEVELS, row.severity)} />}
                    facts={[
                      row.target,
                      <Tag key="region" mono>
                        {row.region}
                      </Tag>,
                      EVENT_KIND_LABELS[row.kind] ?? row.kind,
                      withUnit(row.durationMs, "ms"),
                    ]}
                    end={<Time iso={row.at} />}
                  />
                )}
                empty={
                  evActiveFilters > 0 ? (
                    <NoMatches what="engine events" />
                  ) : (
                    <EmptyState
                      icon={ActivityIcon}
                      title="No engine events yet"
                      description="Evaluation cycles, policy syncs, and alert dispatches will appear here."
                    />
                  )
                }
                filters={eventsFilterBar}
                pager={
                  <Pager
                    {...events.pager}
                    count={eventsData.items.length}
                  />
                }
                rowsPerPage={<PageSizeSelect {...events.rowsPerPage} />}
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
                onRetry={audit.reload}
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
                  DEFAULT_SORT,
                  sortOption("-at", "Time", "time"),
                  sortOption("at", "Time", "time"),
                  sortOption("actor", "Actor"),
                  sortOption("-actor", "Actor"),
                  sortOption("action", "Action"),
                  sortOption("-action", "Action"),
                ]}
                onSortChange={(next) => setAudParams({ sort: next, page: "1" })}
                loading={auditLoading}
                mobileSkeletonLines={3}
                columnsKey={SYSTEM_AUDIT_TABLE_KEY}
                mobileRow={(row) => (
                  <PhoneRow
                    wrap
                    name={row.summary}
                    badge={<Tag>{AUDIT_ACTION_LABELS[row.action] ?? row.action}</Tag>}
                    facts={[
                      row.actor,
                      row.resourceType[0].toUpperCase() + row.resourceType.slice(1),
                      <span key="id" translate="no" className="font-mono">
                        {row.resourceId}
                      </span>,
                    ]}
                    end={<Time iso={row.at} />}
                  />
                )}
                empty={
                  audActiveFilters > 0 ? (
                    <NoMatches what="audit entries" />
                  ) : (
                    <EmptyState
                      icon={HistoryIcon}
                      title="No operator audit entries yet"
                      description="Configuration edits, pauses, and baseline resets will appear here."
                    />
                  )
                }
                filters={auditFilterBar}
                pager={
                  <Pager
                    {...audit.pager}
                    count={auditData.items.length}
                  />
                }
                rowsPerPage={<PageSizeSelect {...audit.rowsPerPage} />}
              />
            ) : null}
          </div>
        </TabsContent>
      </Tabs>
    </>
  )
}
