"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { ActivityIcon, BoxesIcon, SignalIcon, UserIcon } from "lucide-react"

import { demoApi } from "@/app/demo/_lib/api"
import { demoEntities } from "@/app/demo/_lib/entities"
import { ACTIVITY_FILTER_DEFAULTS } from "@/app/demo/_lib/filters"
import {
  EVENT_LEVELS_WORST_FIRST,
  LEVELS,
  levelOptions,
} from "@/app/demo/_lib/levels"
import {
  ACTIVITY_SORT_FIELDS,
  DEMO_NOW,
  normalizeDayBounds,
  type AuditEntry,
  type ListActivityResponse,
} from "@/app/demo/_lib/store"
import { CopyButton } from "@/components/kit/copy-button"
import { DateRangeField } from "@/components/kit/date-range-field"
import { EntityChip } from "@/components/kit/entity-chip"
import {
  FilterBar,
  Filtered,
  FilterField,
  FilterToggle,
} from "@/components/kit/filter-bar"
import { KeyValueGrid } from "@/components/kit/key-value-grid"
import { ListTable, type ListColumn } from "@/components/kit/list-table"
import { MultiSelect } from "@/components/kit/multi-select"
import { NameLine } from "@/components/kit/name-line"
import { PageHeader } from "@/components/kit/page-header"
import { PageSizeSelect, Pager } from "@/components/kit/pager"
import { SearchInput } from "@/components/kit/search-input"
import { SelectField } from "@/components/kit/select-field"
import { EmptyState, ErrorState, NoMatches } from "@/components/kit/states"
import { StatusBadge, statusOf } from "@/components/kit/status-badge"
import { Time } from "@/components/kit/time"
import {
  CodeBlock,
  CodeBlockActions,
  CodeBlockContent,
  CodeBlockHeader,
  CodeBlockTitle,
} from "@/components/ui/code-block"
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Separator } from "@/components/ui/separator"
import { usePendingPhase } from "@/hooks/use-pending-phase"
import { useSearchState } from "@/hooks/use-search-state"
import { useServerTableState } from "@/hooks/use-server-table-state"
import { describeError } from "@/lib/api"
import { picksOf } from "@/lib/facets"
import { parsePageParam } from "@/lib/sort-url"
import { DEFAULT_SORT, sortOption } from "@/lib/sort-options"

const ACTIVITY_URL_DEFAULTS = {
  ...ACTIVITY_FILTER_DEFAULTS,
  inspect: "",
}

const SCOPE_OPTIONS: { value: "errors" | "changes"; label: string }[] = [
  { value: "errors", label: "Errors" },
  { value: "changes", label: "Changes" },
]

const ACTIVITY_SORT_OPTIONS = [
  DEFAULT_SORT,
  sortOption("-at", "When", "time"),
  sortOption("at", "When", "time"),
  sortOption("actor", "Actor"),
  sortOption("-actor", "Actor"),
  sortOption("target", "Target"),
  sortOption("-target", "Target"),
]

const METADATA_ORDER = [
  "requestId",
  "region",
  "category",
  "status",
  "trigger",
  "channel",
  "latencyMs",
  "timeoutMs",
  "thresholdMs",
  "concurrency",
  "retries",
  "checkedItems",
  "maintenanceMode",
  "verified",
  "signature",
] as const

// Identifiers and codes: the only values set in mono.
const METADATA_MONO = ["requestId", "region", "channel", "signature"] as const

const METADATA_LABELS: Record<string, string> = {
  requestId: "Request ID",
  region: "Region",
  category: "Category",
  status: "Status",
  trigger: "Trigger",
  channel: "Channel",
  latencyMs: "Latency (ms)",
  timeoutMs: "Timeout (ms)",
  thresholdMs: "Threshold (ms)",
  concurrency: "Concurrency",
  retries: "Retries",
  checkedItems: "Checked items",
  maintenanceMode: "Maintenance mode",
  verified: "Verified",
  signature: "Signature",
}

function renderTargetChip(row: AuditEntry) {
  if (row.action === "item.deleted" || row.action === "rule.deleted") {
    const def = demoEntities.defs[row.targetKind]
    return (
      <EntityChip
        href=""
        icon={demoEntities.iconFor(row.targetKind)}
        mono={"mono" in def && def.mono}
        muted
      >
        {row.targetLabel}
      </EntityChip>
    )
  }
  if (row.targetKind === "item") {
    return (
      <demoEntities.Chip to={{ kind: "item", id: row.targetId }}>
        {row.targetLabel}
      </demoEntities.Chip>
    )
  }
  if (row.targetKind === "rule") {
    return (
      <demoEntities.Chip to={{ kind: "rule", id: row.targetId }}>
        {row.targetLabel}
      </demoEntities.Chip>
    )
  }
  return (
    <demoEntities.Chip to={{ kind: "settings" }}>
      {row.targetLabel}
    </demoEntities.Chip>
  )
}

export function ActivityScreen({
  initial,
  initialQueryKey,
  urlPageSize,
}: {
  initial: ListActivityResponse
  initialQueryKey?: string
  urlPageSize?: number
}) {
  const [params, setParams, resetParams] = useSearchState(
    ACTIVITY_URL_DEFAULTS,
    {
      sortFields: ACTIVITY_SORT_FIELDS,
    }
  )
  const onPageChange = useCallback(
    (nextPage: number) => setParams({ page: String(nextPage) }),
    [setParams]
  )
  const { pageSize, handlePageSizeChange, clampedPage } = useServerTableState({
    tableKey: "demo-activity",
    initialPageSize: initial.pageSize,
    urlPageSize,
    onPageChange,
  })
  const [data, setData] = useState(initial)
  const [inFlight, setInFlight] = useState(false)
  const { show: loading } = usePendingPhase(inFlight, {
    delayMs: 150,
    minVisibleMs: 300,
  })
  const [error, setError] = useState<string | null>(null)
  const initialInspected = params.inspect
    ? (initial.entries.find((e) => e.id === params.inspect) ?? null)
    : null
  const [inspected, setInspected] = useState<AuditEntry | null>(
    initialInspected
  )
  const [dialogOpen, setDialogOpen] = useState(Boolean(initialInspected))
  const [seenInspect, setSeenInspect] = useState(params.inspect)
  const inspectBodyRef = useRef<HTMLDivElement>(null)

  if (params.inspect !== seenInspect) {
    setSeenInspect(params.inspect)
    if (!params.inspect) {
      setDialogOpen(false)
    } else {
      const match = data.entries.find((e) => e.id === params.inspect)
      if (match) {
        setInspected(match)
        setDialogOpen(true)
      } else {
        setDialogOpen(false)
      }
    }
  }

  const handleDialogOpenChange = useCallback(
    (open: boolean) => {
      setDialogOpen(open)
      if (!open) setParams({ inspect: "" })
    },
    [setParams]
  )

  const page = parsePageParam(params.page)
  const sort = params.sort || "-at"
  const scope: "all" | "errors" | "changes" =
    params.scope === "errors" || params.scope === "changes"
      ? params.scope
      : "all"
  const queryKey = `${params.q}|${params.severity}|${params.actor}|${scope}|${params.from}|${params.to}|${params.highImpact}|${sort}|${page}|${pageSize}`
  const loadedKey = useRef(initialQueryKey ?? queryKey)

  const load = useCallback(
    async (signal?: AbortSignal) => {
      setInFlight(true)
      try {
        const res = await demoApi.activity(
          {
            q: params.q || undefined,
            severity: params.severity || undefined,
            actor: params.actor || undefined,
            scope,
            from: params.from || undefined,
            to: params.to || undefined,
            highImpact: params.highImpact === "1",
            sort,
            page,
            pageSize,
          },
          signal
        )
        if (!signal?.aborted) {
          loadedKey.current = queryKey
          setData(res)
          setError(null)
        }
      } catch (err) {
        if (!signal?.aborted) setError(describeError(err))
      } finally {
        if (!signal?.aborted) setInFlight(false)
      }
    },
    [
      params.q,
      params.severity,
      params.actor,
      scope,
      params.from,
      params.to,
      params.highImpact,
      sort,
      page,
      pageSize,
      queryKey,
    ]
  )

  useEffect(() => {
    if (queryKey === loadedKey.current) return
    const controller = new AbortController()
    void load(controller.signal)
    return () => controller.abort()
  }, [load, queryKey])

  const selectedSeverities = picksOf(params.severity)
  const selectedActors = picksOf(params.actor)

  const [fromDay, toDay] = normalizeDayBounds(params.from, params.to)
  const hasWindow = Boolean(fromDay || toDay)
  const activeFilters =
    (scope !== "all" ? 1 : 0) +
    (params.q.trim() ? 1 : 0) +
    (selectedSeverities.length ? 1 : 0) +
    (selectedActors.length ? 1 : 0) +
    (hasWindow ? 1 : 0) +
    (params.highImpact === "1" ? 1 : 0)

  const columns = useMemo<ListColumn<AuditEntry>[]>(
    () => [
      {
        id: "summary",
        header: "Event",
        hideable: false,
        priority: 1,
        wrap: "truncate",
        cell: (row) => (
          <NameLine secondary={row.action}>{row.summary}</NameLine>
        ),
      },
      {
        id: "severity",
        header: "Level",
        priority: 1,
        width: "fit",
        minWidth: 112,
        cell: (row) => <StatusBadge look={statusOf(LEVELS, row.severity)} />,
      },
      {
        id: "target",
        header: "Target",
        sort: "target",
        priority: 2,
        width: "fit",
        wrap: "truncate",
        cell: (row) => renderTargetChip(row),
      },
      {
        id: "actor",
        header: "Actor",
        sort: "actor",
        priority: 3,
        width: "fit",
        wrap: "truncate",
        cell: (row) => (
          <span className="text-muted-foreground">{row.actor}</span>
        ),
      },
      {
        id: "at",
        header: "When",
        align: "end",
        sort: "at",
        sortFirst: "desc",
        priority: 2,
        width: "fit",
        cell: (row) => (
          <Time iso={row.at} mode="ago" className="text-muted-foreground" />
        ),
      },
    ],
    []
  )

  const {
    totalPages,
    page: shownPage,
    offset,
    hasPrev,
    hasNext,
  } = clampedPage(data.total, data.page, data.pageSize)
  const clampedQueryKey = `${params.q}|${params.severity}|${params.actor}|${scope}|${params.from}|${params.to}|${params.highImpact}|${sort}|${shownPage}|${pageSize}`

  useEffect(() => {
    if (inFlight || error || queryKey !== loadedKey.current) return
    const targetPage = String(shownPage)
    if (params.page !== targetPage) {
      loadedKey.current = clampedQueryKey
      setParams({ page: targetPage })
    }
  }, [
    inFlight,
    error,
    queryKey,
    clampedQueryKey,
    params.page,
    shownPage,
    setParams,
  ])

  const filterBar = (
    <FilterBar
      active={activeFilters}
      onClear={resetParams}
      search={
        <SearchInput
          id="activity-search"
          aria-label="Search activity"
          value={params.q}
          onChange={(q) => setParams({ q, page: "1" })}
          placeholder="Search activity"
        />
      }
    >
      <FilterField
        id="activity-scope"
        label="Scope"
        active={scope !== "all"}
        onClear={() => setParams({ scope: "all", page: "1" })}
      >
        <SelectField
          id="activity-scope"
          labelledBy="activity-scope-label"
          icon={<BoxesIcon aria-hidden />}
          value={scope === "all" ? null : scope}
          onValueChange={(next) =>
            setParams({ scope: next || "all", page: "1" })
          }
          options={SCOPE_OPTIONS}
        />
      </FilterField>
      <FilterField
        id="activity-severity"
        label="Level"
        active={selectedSeverities.length > 0}
        onClear={() => setParams({ severity: "", page: "1" })}
      >
        <MultiSelect
          id="activity-severity"
          labelledBy="activity-severity-label"
          icon={<SignalIcon aria-hidden />}
          value={selectedSeverities}
          onChange={(next) =>
            setParams({ severity: next.join(","), page: "1" })
          }
          options={levelOptions(EVENT_LEVELS_WORST_FIRST, data.facets)}
        />
      </FilterField>
      <FilterField
        id="activity-actor"
        label="Actor"
        active={selectedActors.length > 0}
        onClear={() => setParams({ actor: "", page: "1" })}
      >
        <MultiSelect
          id="activity-actor"
          labelledBy="activity-actor-label"
          icon={<UserIcon aria-hidden />}
          noun="actors"
          value={selectedActors}
          onChange={(next) => setParams({ actor: next.join(","), page: "1" })}
          options={data.actors.map((actor) => ({
            value: actor,
            label: actor,
            count: data.actorFacets[actor] ?? 0,
          }))}
        />
      </FilterField>
      <FilterField
        id="activity-window"
        label="Date"
        active={hasWindow}
        onClear={() => setParams({ from: "", to: "", page: "1" })}
      >
        <DateRangeField
          id="activity-window"
          labelledBy="activity-window-label"
          direction="past"
          today={DEMO_NOW.slice(0, 10)}
          value={{ from: fromDay ?? "", to: toDay ?? "" }}
          onChange={(next) =>
            setParams({ from: next.from, to: next.to, page: "1" })
          }
        />
      </FilterField>
      <FilterToggle
        id="activity-impact"
        checked={params.highImpact === "1"}
        onCheckedChange={(checked) =>
          setParams({ highImpact: checked ? "1" : "", page: "1" })
        }
      >
        High impact
      </FilterToggle>
    </FilterBar>
  )

  return (
    <>
      <PageHeader title="Activity" />

      {error && data.entries.length === 0 ? (
        /* No rows to show under an error: the filters still stand. */
        <Filtered by={filterBar}>
          <ErrorState
            what="activity"
            message={error}
            retrying={loading}
            onRetry={() => load()}
          />
        </Filtered>
      ) : (
        <>
          {error ? (
            <ErrorState
              what="activity"
              stale
              message={error}
              retrying={loading}
              onRetry={() => load()}
            />
          ) : null}

          <ListTable<AuditEntry>
            id="workspace-activity-table"
            label="Workspace activity"
            columns={columns}
            rows={data.entries}
            getRowId={(r) => r.id}
            onRowOpen={(row) => {
              setInspected(row)
              setDialogOpen(true)
              setParams({ inspect: row.id })
            }}
            activeRowId={dialogOpen ? (inspected?.id ?? null) : null}
            rowLabel={(r) => `Inspect ${r.action}`}
            sort={sort}
            sortOptions={ACTIVITY_SORT_OPTIONS}
            onSortChange={(next) => setParams({ sort: next, page: "1" })}
            mobileRow={(row) => (
              <>
                <div className="flex min-w-0 items-start justify-between gap-2">
                  <span className="line-clamp-2 min-w-0 font-medium">
                    {row.summary}
                  </span>
                  <StatusBadge look={statusOf(LEVELS, row.severity)} />
                </div>
                <div className="flex min-w-0 items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span translate="no" className="truncate font-mono">
                    {row.action}
                  </span>
                  <Time iso={row.at} mode="ago" className="shrink-0" />
                </div>
                <div className="flex min-w-0 items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span className="min-w-0 truncate">{row.actor}</span>
                  {renderTargetChip(row)}
                </div>
              </>
            )}
            loading={loading}
            mobileSkeletonLines={4}
            columnsKey="demo-activity"
            empty={
              activeFilters > 0 ? (
                <NoMatches what="events" />
              ) : (
                <EmptyState
                  icon={ActivityIcon}
                  title="No activity yet"
                  description="Workspace changes, rule updates, and audit events will appear here."
                />
              )
            }
            filters={filterBar}
            pager={
              <Pager
                total={data.total}
                offset={offset}
                count={data.entries.length}
                page={shownPage}
                pageSize={data.pageSize}
                totalPages={totalPages}
                hasPrev={hasPrev}
                hasNext={hasNext}
                steady
                loading={loading}
                onPrev={() =>
                  setParams({ page: String(Math.max(1, shownPage - 1)) })
                }
                onNext={() =>
                  setParams({
                    page: String(Math.min(totalPages, shownPage + 1)),
                  })
                }
                onPageChange={(nextPage) =>
                  setParams({ page: String(nextPage) })
                }
              />
            }
            rowsPerPage={
              <PageSizeSelect
                value={pageSize}
                onChange={handlePageSizeChange}
              />
            }
          />
        </>
      )}

      {/* 3-zone payload inspector Dialog: pinned header, scrollable body */}
      <Dialog open={dialogOpen} onOpenChange={handleDialogOpenChange}>
        <DialogContent size="default" initialFocus={inspectBodyRef}>
          <DialogHeader>
            <DialogTitle>
              {inspected ? (
                <span translate="no" className="font-mono text-sm leading-6">
                  {inspected.action}
                </span>
              ) : (
                "Event payload"
              )}
            </DialogTitle>
            <DialogDescription>
              {inspected ? (
                <>
                  {inspected.actor} · {inspected.targetLabel} ·{" "}
                  <span translate="no" className="font-mono text-xs leading-5">
                    {inspected.id}
                  </span>{" "}
                  · <Time iso={inspected.at} />
                </>
              ) : (
                "Audit event details"
              )}
            </DialogDescription>
          </DialogHeader>
          <DialogBody ref={inspectBodyRef}>
            {inspected ? (
              <>
                <div
                  data-badge-size="regular"
                  className="flex flex-wrap items-center gap-2"
                >
                  <StatusBadge look={statusOf(LEVELS, inspected.severity)} />
                  {renderTargetChip(inspected)}
                </div>
                <p className="text-sm">{inspected.summary}</p>
                <Separator />
                <KeyValueGrid
                  values={inspected.metadata}
                  order={METADATA_ORDER}
                  labels={METADATA_LABELS}
                  mono={METADATA_MONO}
                />
                <CodeBlock size="sm">
                  <CodeBlockHeader>
                    <CodeBlockTitle translate="no">payload.json</CodeBlockTitle>
                    <CodeBlockActions>
                      <CopyButton
                        value={JSON.stringify(inspected.metadata, null, 2)}
                        label="payload JSON"
                        size="icon-xs"
                      />
                    </CodeBlockActions>
                  </CodeBlockHeader>
                  <CodeBlockContent lineNumbers className="max-h-56">
                    {JSON.stringify(inspected.metadata, null, 2)}
                  </CodeBlockContent>
                </CodeBlock>
              </>
            ) : null}
          </DialogBody>
        </DialogContent>
      </Dialog>
    </>
  )
}
