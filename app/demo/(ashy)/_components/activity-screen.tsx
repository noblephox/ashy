"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { CircleDotIcon, FilterIcon, UserIcon } from "lucide-react"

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
import { DateRangeField } from "@/components/kit/date-range-field"
import {
  FilterBar,
  FilterField,
  FilterToggle,
} from "@/components/kit/filter-bar"
import { Freshness } from "@/components/kit/freshness"
import { KeyValueGrid } from "@/components/kit/key-value-grid"
import { ListTable, type ListColumn } from "@/components/kit/list-table"
import { MultiSelect } from "@/components/kit/multi-select"
import { PageHeader } from "@/components/kit/page-header"
import { PageSizeSelect, Pager } from "@/components/kit/pager"
import { SearchInput } from "@/components/kit/search-input"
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
import { usePageSizePref } from "@/hooks/use-page-size-pref"
import {
  preserveUserHistoryState,
  useSearchState,
} from "@/hooks/use-search-state"
import { describeError } from "@/lib/api"

const SCOPE_OPTIONS: { value: "errors" | "changes"; label: string }[] = [
  { value: "errors", label: "Errors" },
  { value: "changes", label: "Changes" },
]

export function ActivityScreen({
  initial,
  initialQueryKey,
  urlPageSize,
}: {
  initial: ListActivityResponse
  initialQueryKey?: string
  urlPageSize?: number
}) {
  const [params, setParams] = useSearchState(ACTIVITY_FILTER_DEFAULTS)
  const [prefPageSize, setPrefPageSize] = usePageSizePref(
    "demo-activity",
    initial.pageSize,
    { min: 5, max: 200 }
  )
  const [overridePageSize, setOverridePageSize] = useState<number | null>(
    urlPageSize ?? null
  )
  const [seenUrlPageSize, setSeenUrlPageSize] = useState(urlPageSize)
  if (seenUrlPageSize !== urlPageSize) {
    setSeenUrlPageSize(urlPageSize)
    setOverridePageSize(urlPageSize ?? null)
  }
  const [data, setData] = useState(initial)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // Freshness counts on the real clock, from when this screen mounted with
  // its server-fetched data (the demo data's own clock, DEMO_NOW, is fixed:
  // counting from it would always read as stale).
  const [updatedAt, setUpdatedAt] = useState<number>(() => Date.now())
  const [inspected, setInspected] = useState<AuditEntry | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)

  const page = Math.max(1, Number(params.page) || 1)
  const pageSize = overridePageSize ?? prefPageSize
  const scope: "all" | "errors" | "changes" =
    params.scope === "errors" || params.scope === "changes"
      ? params.scope
      : "all"
  const queryKey = `${params.q}|${params.severity}|${params.actor}|${scope}|${params.from}|${params.to}|${params.highImpact}|${page}|${pageSize}`
  const loadedKey = useRef(initialQueryKey ?? queryKey)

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
            pageSize,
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

  const resetParams = () => setParams({ ...ACTIVITY_FILTER_DEFAULTS })
  const selectedSeverities = params.severity ? params.severity.split(",") : []

  const hasWindow = Boolean(params.from || params.to)
  const activeFilters =
    (scope !== "all" ? 1 : 0) +
    (params.q ? 1 : 0) +
    (selectedSeverities.length ? 1 : 0) +
    (params.actor ? 1 : 0) +
    (hasWindow ? 1 : 0) +
    (params.highImpact === "1" ? 1 : 0)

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
  const shownPage = Math.min(totalPages, Math.max(1, data.page))
  const offset = (shownPage - 1) * data.pageSize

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
      />

      {error ? (
        <ErrorState
          title="Could not load activity"
          message={error}
          retrying={loading}
          onRetry={() => void load(undefined, true)}
        />
      ) : null}

      {!(error && data.entries.length === 0) ? (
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
        filters={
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
                icon={<FilterIcon aria-hidden />}
                value={scope === "all" ? "" : scope}
                onValueChange={(next) =>
                  setParams({ scope: next || "all", page: "1" })
                }
                options={SCOPE_OPTIONS}
              />
            </FilterField>
            <FilterField
              id="activity-severity"
              label="Severity"
              active={selectedSeverities.length > 0}
              onClear={() => setParams({ severity: "", page: "1" })}
            >
              <MultiSelect
                id="activity-severity"
                labelledBy="activity-severity-label"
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
                      <span className="flex min-w-0 items-center gap-1.5">
                        <span
                          className={`size-1.5 shrink-0 rounded-full ${TONE_DOT.danger}`}
                          aria-hidden
                        />
                        <span className="truncate">Error</span>
                      </span>
                    ),
                    count: data.facets.danger,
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
                    count: data.facets.warn,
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
                    count: data.facets.info,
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
                    count: data.facets.ok,
                  },
                ]}
              />
            </FilterField>
            <FilterField
              id="activity-actor"
              label="Actor"
              active={Boolean(params.actor)}
              onClear={() => setParams({ actor: "", page: "1" })}
            >
              <SelectField
                id="activity-actor"
                labelledBy="activity-actor-label"
                icon={<UserIcon aria-hidden />}
                value={params.actor || null}
                onValueChange={(next) =>
                  setParams({
                    actor: next,
                    page: "1",
                  })
                }
                options={[
                  ...data.actors.map((actor) => ({
                    value: actor,
                    label: actor,
                  })),
                ]}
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
                value={{ from: params.from, to: params.to }}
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
        }
        pager={
          <Pager
            total={data.total}
            offset={offset}
            count={data.entries.length}
            page={shownPage}
            pageSize={data.pageSize}
            totalPages={totalPages}
            hasPrev={shownPage > 1}
            hasNext={shownPage < totalPages}
            steady
            onPrev={() =>
              setParams({ page: String(Math.max(1, shownPage - 1)) })
            }
            onNext={() =>
              setParams({ page: String(Math.min(totalPages, shownPage + 1)) })
            }
            onPageChange={(nextPage) => setParams({ page: String(nextPage) })}
          />
        }
        rowsPerPage={
          <PageSizeSelect
            value={pageSize}
            onChange={(next) => {
              setOverridePageSize(null)
              setPrefPageSize(next)
              if (typeof window !== "undefined") {
                const sp = new URLSearchParams(window.location.search)
                if (sp.has("pageSize")) {
                  sp.delete("pageSize")
                  const qs = sp.toString()
                  window.history.replaceState(
                    preserveUserHistoryState(window.history.state),
                    "",
                    `${qs ? `${window.location.pathname}?${qs}` : window.location.pathname}${window.location.hash}`
                  )
                }
              }
              setParams({ page: "1" })
            }}
          />
        }
      />
      ) : null}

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
