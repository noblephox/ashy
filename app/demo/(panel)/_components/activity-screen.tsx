"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { CircleDotIcon, UserIcon } from "lucide-react"

import { demoApi } from "@/app/demo/_lib/api"
import { demoEntities } from "@/app/demo/_lib/entities"
import {
  ACTIVITY_FILTER_DEFAULTS,
  ACTIVITY_SEVERITY,
} from "@/app/demo/_lib/filters"
import {
  DEMO_NOW,
  type AuditEntry,
  type ListActivityResponse,
} from "@/app/demo/_lib/store"
import { CopyButton } from "@/components/kit/copy-button"
import {
  DateRangeField,
  formatDateRange,
} from "@/components/kit/date-range-field"
import {
  FilterBar,
  FilterField,
  FilterToggle,
  type ActiveFilterChip,
} from "@/components/kit/filter-bar"
import { Freshness } from "@/components/kit/freshness"
import { KeyValueGrid } from "@/components/kit/key-value-grid"
import { ListTable, type ListColumn } from "@/components/kit/list-table"
import { MultiSelect } from "@/components/kit/multi-select"
import { PageHeader } from "@/components/kit/page-header"
import { Pager, afterPageChange } from "@/components/kit/pager"
import { SearchInput } from "@/components/kit/search-input"
import { Segmented } from "@/components/kit/segmented"
import { SelectField } from "@/components/kit/select-field"
import { ErrorState, NoMatches } from "@/components/kit/states"
import { StatusBadge, TONE_DOT, statusOf } from "@/components/kit/status-badge"
import { Time } from "@/components/kit/time"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { useSearchState } from "@/hooks/use-search-state"
import { describeError } from "@/lib/api"
import { formatNumber } from "@/lib/format"

const ALL_VALUE = "__all__"

const SCOPE_OPTIONS: { value: "all" | "errors" | "changes"; label: string }[] =
  [
    { value: "all", label: "All" },
    { value: "errors", label: "Errors" },
    { value: "changes", label: "Changes" },
  ]

export function ActivityScreen({
  initial,
  fetchedAt,
}: {
  initial: ListActivityResponse
  fetchedAt: number
}) {
  const [params, setParams] = useSearchState(ACTIVITY_FILTER_DEFAULTS)
  const [data, setData] = useState(initial)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [updatedAt, setUpdatedAt] = useState(fetchedAt)
  const [inspected, setInspected] = useState<AuditEntry | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)

  const page = Math.max(1, Number(params.page) || 1)
  const scope: "all" | "errors" | "changes" =
    params.scope === "errors" || params.scope === "changes"
      ? params.scope
      : "all"
  const queryKey = `${params.q}|${params.severity}|${params.actor}|${scope}|${params.from}|${params.to}|${params.highImpact}|${page}`
  const loadedKey = useRef(queryKey)

  const load = useCallback(
    async (signal?: AbortSignal, immediate = false) => {
      let slowTimer: number | null = null
      if (immediate) setLoading(true)
      else {
        slowTimer = window.setTimeout(() => {
          if (!signal?.aborted) setLoading(true)
        }, 150)
      }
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
            page,
            pageSize: initial.pageSize,
          },
          signal
        )
        if (!signal?.aborted) {
          loadedKey.current = queryKey
          setData(res)
          setUpdatedAt(Date.now())
          setError(null)
        }
      } catch (err) {
        if (!signal?.aborted) setError(describeError(err))
      } finally {
        if (slowTimer !== null) window.clearTimeout(slowTimer)
        if (!signal?.aborted) setLoading(false)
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
      page,
      initial.pageSize,
      queryKey,
    ]
  )

  useEffect(() => {
    if (queryKey === loadedKey.current) return
    const controller = new AbortController()
    void load(controller.signal)
    return () => controller.abort()
  }, [load, queryKey])

  const resetParams = () => setParams({ ...ACTIVITY_FILTER_DEFAULTS })
  const selectedSeverities = params.severity ? params.severity.split(",") : []

  const activeFilterChips: ActiveFilterChip[] = [
    ...(params.q
      ? [
          {
            key: "q",
            label: "Search",
            value: `"${params.q}"`,
            onRemove: () => setParams({ q: "", page: "1" }),
          },
        ]
      : []),
    ...(selectedSeverities.length
      ? [
          {
            key: "severity",
            label: "Severity",
            value: selectedSeverities
              .map((s) => ACTIVITY_SEVERITY[s as keyof typeof ACTIVITY_SEVERITY]?.label ?? s)
              .join(", "),
            onRemove: () => setParams({ severity: "", page: "1" }),
          },
        ]
      : []),
    ...(params.actor
      ? [
          {
            key: "actor",
            label: "Actor",
            value: params.actor,
            onRemove: () => setParams({ actor: "", page: "1" }),
          },
        ]
      : []),
    ...(params.from || params.to
      ? [
          {
            key: "window",
            label: "Date",
            value: formatDateRange(params.from, params.to),
            onRemove: () => setParams({ from: "", to: "", page: "1" }),
          },
        ]
      : []),
    ...(params.highImpact === "1"
      ? [
          {
            key: "highImpact",
            label: "Impact",
            value: "High impact",
            onRemove: () => setParams({ highImpact: "", page: "1" }),
          },
        ]
      : []),
  ]

  const columns = useMemo<ListColumn<AuditEntry>[]>(
    () => [
      {
        id: "summary",
        header: "Event",
        hideable: false,
        priority: 1,
        wrap: "clamp-2",
        cell: (row) => (
          <div className="min-w-0">
            <div className="truncate font-medium">{row.summary}</div>
            <div className="font-mono text-xs text-muted-foreground">
              {row.action}
            </div>
          </div>
        ),
      },
      {
        id: "severity",
        header: "Severity",
        priority: 1,
        width: "w-24",
        cell: (row) => (
          <StatusBadge look={statusOf(ACTIVITY_SEVERITY, row.severity)} />
        ),
      },
      {
        id: "target",
        header: "Target",
        priority: 2,
        width: "w-48",
        cell: (row) =>
          row.targetKind === "item" ? (
            <demoEntities.Chip to={{ kind: "item", id: row.targetId }}>
              {row.targetLabel}
            </demoEntities.Chip>
          ) : row.targetKind === "rule" ? (
            <demoEntities.Chip to={{ kind: "rule", id: row.targetId }}>
              {row.targetLabel}
            </demoEntities.Chip>
          ) : (
            <demoEntities.Chip to={{ kind: "settings" }}>
              {row.targetLabel}
            </demoEntities.Chip>
          ),
      },
      {
        id: "actor",
        header: "Actor",
        priority: 3,
        width: "w-32",
        wrap: "truncate",
        cell: (row) => (
          <span className="text-muted-foreground">{row.actor}</span>
        ),
      },
      {
        id: "at",
        header: "When",
        align: "end",
        priority: 2,
        width: "w-24",
        cell: (row) => (
          <Time iso={row.at} mode="ago" className="text-muted-foreground" />
        ),
      },
    ],
    []
  )

  const totalPages = Math.max(1, Math.ceil(data.total / data.pageSize))
  const offset = (page - 1) * data.pageSize

  return (
    <div className="grid gap-6">
      <PageHeader
        title="Activity"
        freshness={
          <Freshness
            updatedAt={updatedAt}
            loading={loading}
            error={error}
            onRefresh={() => void load(undefined, true)}
          />
        }
        actions={
          <>
            <Segmented
              label="Activity scope"
              value={scope}
              onChange={(next) => setParams({ scope: next, page: "1" })}
              options={SCOPE_OPTIONS}
            />
            <DateRangeField
              aria-label="Date window"
              placeholder="Date range"
              direction="past"
              today={DEMO_NOW.slice(0, 10)}
              clearable
              value={{ from: params.from, to: params.to }}
              onChange={(next) =>
                setParams({ from: next.from, to: next.to, page: "1" })
              }
            />
          </>
        }
      />

      <FilterBar
        active={activeFilterChips.length}
        activeFilters={activeFilterChips}
        onClear={resetParams}
      >
        <FilterField id="activity-search" label="Search">
          <SearchInput
            id="activity-search"
            value={params.q}
            onChange={(q) => setParams({ q, page: "1" })}
            placeholder="Action, summary, or target"
          />
        </FilterField>
        <FilterField id="activity-severity" label="Severity">
          <MultiSelect
            id="activity-severity"
            labelledBy="activity-severity-label"
            placeholder="All severities"
            icon={<CircleDotIcon aria-hidden />}
            value={selectedSeverities}
            onChange={(next) =>
              setParams({ severity: next.join(","), page: "1" })
            }
            options={[
              {
                value: "danger",
                text: "Error",
                label: (
                  <span className="inline-flex items-center gap-1.5">
                    <span className={`size-1.5 rounded-full ${TONE_DOT.danger}`} aria-hidden />
                    Error
                  </span>
                ),
                count: data.facets.danger,
              },
              {
                value: "warn",
                text: "Warn",
                label: (
                  <span className="inline-flex items-center gap-1.5">
                    <span className={`size-1.5 rounded-full ${TONE_DOT.warn}`} aria-hidden />
                    Warn
                  </span>
                ),
                count: data.facets.warn,
              },
              {
                value: "info",
                text: "Info",
                label: (
                  <span className="inline-flex items-center gap-1.5">
                    <span className={`size-1.5 rounded-full ${TONE_DOT.info}`} aria-hidden />
                    Info
                  </span>
                ),
                count: data.facets.info,
              },
              {
                value: "ok",
                text: "OK",
                label: (
                  <span className="inline-flex items-center gap-1.5">
                    <span className={`size-1.5 rounded-full ${TONE_DOT.ok}`} aria-hidden />
                    OK
                  </span>
                ),
                count: data.facets.ok,
              },
            ]}
          />
        </FilterField>
        <FilterField id="activity-actor" label="Actor">
          <SelectField
            id="activity-actor"
            labelledBy="activity-actor-label"
            className="w-40"
            icon={<UserIcon aria-hidden />}
            active={Boolean(params.actor)}
            value={params.actor || ALL_VALUE}
            onValueChange={(next) =>
              setParams({ actor: next === ALL_VALUE ? "" : next, page: "1" })
            }
            options={[
              { value: ALL_VALUE, label: "All actors" },
              ...data.actors.map((actor) => ({ value: actor, label: actor })),
            ]}
          />
        </FilterField>
        <FilterToggle
          id="activity-impact"
          label="Impact"
          checked={params.highImpact === "1"}
          onCheckedChange={(checked) =>
            setParams({ highImpact: checked ? "1" : "", page: "1" })
          }
        >
          High impact
        </FilterToggle>
      </FilterBar>

      {error ? (
        <ErrorState
          title="Could not load activity"
          message={error}
          retrying={loading}
          onRetry={() => void load(undefined, true)}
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
        }}
        rowLabel={(r) => `Inspect ${r.action}`}
        loading={loading}
        columnsKey="demo-activity"
        empty={<NoMatches what="events" />}
        toolbar={
          <Pager
            total={data.total}
            offset={offset}
            count={data.entries.length}
            page={page}
            pageSize={data.pageSize}
            totalPages={totalPages}
            hasPrev={page > 1}
            hasNext={page < totalPages}
            onPrev={() => {
              setParams({ page: String(Math.max(1, page - 1)) })
              afterPageChange(document.getElementById("workspace-activity-table"))
            }}
            onNext={() => {
              setParams({ page: String(Math.min(totalPages, page + 1)) })
              afterPageChange(document.getElementById("workspace-activity-table"))
            }}
            onPageChange={(nextPage) => {
              setParams({ page: String(nextPage) })
              afterPageChange(document.getElementById("workspace-activity-table"))
            }}
          />
        }
        summary={
          <>
            <span className="font-medium text-foreground">
              {formatNumber(data.total)}
            </span>{" "}
            {data.total === 1 ? "event" : "events"}
            {activeFilterChips.length > 0 || scope !== "all" ? " (filtered)" : ""}
          </>
        }
      />

      {/* Compact non-scrolling payload inspector Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent size="default">
          <DialogHeader>
            <DialogTitle className="font-mono">
              {inspected?.action ?? "Event payload"}
            </DialogTitle>
            <DialogDescription>
              {inspected
                ? `${inspected.actor} · ${inspected.targetLabel}`
                : "Audit event details"}
            </DialogDescription>
          </DialogHeader>
          {inspected ? (
            <div className="grid gap-4">
              <div className="flex items-center justify-between gap-2">
                <StatusBadge
                  look={statusOf(ACTIVITY_SEVERITY, inspected.severity)}
                />
                <CopyButton
                  value={JSON.stringify(inspected.metadata, null, 2)}
                  label="payload JSON"
                />
              </div>
              <p className="text-sm">{inspected.summary}</p>
              <KeyValueGrid values={inspected.metadata} />
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  )
}
