"use client"

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react"
import {
  CalendarIcon,
  CheckIcon,
  CircleDashedIcon,
  GlobeIcon,
  HashIcon,
  LayersIcon,
  PercentIcon,
  PlayCircleIcon,
  RotateCcwIcon,
  ServerIcon,
  ShieldAlertIcon,
  SignalIcon,
  TimerIcon,
  ZapIcon,
} from "lucide-react"

import { EXECUTION_FILTER_FIELDS } from "@/app/demo/_lib/execution-filters"
import { fleetApi } from "@/app/demo/_lib/fleet-api"
import {
  EXECUTIONS_TABLE_KEY,
  FLEET_LEVEL_STATUSES,
  fleetEntities,
} from "@/app/demo/_lib/fleet-entities"
import {
  EXECUTION_SOURCES,
  FLEET_LEVELS,
  FLEET_REGIONS,
  type ExecutionListResponse,
  type FleetExecution,
} from "@/app/demo/_lib/fleet-types"
import { LEVELS } from "@/app/demo/_lib/levels"
import { BulkButton, useBulkRunner } from "@/components/kit/bulk-bar"
import { Freshness } from "@/components/kit/freshness"
import { ListTable, type ListColumn } from "@/components/kit/list-table"
import { NameLine } from "@/components/kit/name-line"
import { OverflowList } from "@/components/kit/overflow-list"
import { PageHeader } from "@/components/kit/page-header"
import { PageSizeSelect, Pager } from "@/components/kit/pager"
import {
  QueryFilters,
  type QueryFilterField,
} from "@/components/kit/query-filters"
import { SearchInput } from "@/components/kit/search-input"
import { EmptyState, ErrorState, NoMatches } from "@/components/kit/states"
import { StatusBadge, statusOf, TONE_DOT } from "@/components/kit/status-badge"
import { Tag } from "@/components/kit/tag"
import { Time } from "@/components/kit/time"
import { toast } from "@/components/ui/toast"
import { usePageSizePref } from "@/hooks/use-page-size-pref"
import { usePendingPhase } from "@/hooks/use-pending-phase"
import { useRowSelection } from "@/hooks/use-row-selection"
import {
  preserveUserHistoryState,
  useSearchState,
} from "@/hooks/use-search-state"
import { describeError } from "@/lib/api"
import {
  isRuleActive,
  parseFilterRules,
  serializeFilterRules,
  type FilterOption,
  type FilterRule,
} from "@/lib/filter-engine"
import { DASH, dur, plural } from "@/lib/format"
import { BigNumber } from "@/components/kit/stat"

// The list's query is one URL param, `filter` (serializeFilterRules); links
// with the old per-filter params still open (they are ignored).
const EXECUTION_FILTER_DEFAULTS = {
  q: "",
  filter: "",
  sort: "firedAt",
  dir: "desc",
  page: "1",
}

const FIELD_ICONS: Record<string, React.ReactNode> = {
  service: <ServerIcon aria-hidden />,
  level: <SignalIcon aria-hidden />,
  region: <GlobeIcon aria-hidden />,
  group: <LayersIcon aria-hidden />,
  check: <ShieldAlertIcon aria-hidden />,
  source: <ZapIcon aria-hidden />,
  records: <HashIcon aria-hidden />,
  duration: <TimerIcon aria-hidden />,
  errorRate: <PercentIcon aria-hidden />,
  firedAt: <CalendarIcon aria-hidden />,
  unjudged: <CircleDashedIcon aria-hidden />,
}

const readRules = (filter: string) =>
  parseFilterRules(filter, EXECUTION_FILTER_FIELDS)

const executionRowId = (row: FleetExecution) => row.key
const executionRowHref = (row: FleetExecution) =>
  `/demo/executions/${row.region}/${row.key}`
const executionRowLabel = (row: FleetExecution) =>
  `Open ${row.service} (${row.key})`

export function ExecutionsScreen({
  initial,
  groupOptions,
  checkOptions,
  initialQueryKey,
  urlPageSize,
}: {
  initial: ExecutionListResponse
  groupOptions: { value: string; label: string }[]
  checkOptions: { value: string; label: string }[]
  initialQueryKey?: string
  urlPageSize?: number
}) {
  const [params, setParams] = useSearchState(EXECUTION_FILTER_DEFAULTS)
  const [prefPageSize, setPrefPageSize] = usePageSizePref(
    EXECUTIONS_TABLE_KEY,
    initial.pageSize,
    { min: 10, max: 200 }
  )
  const [overridePageSize, setOverridePageSize] = useState<number | null>(
    urlPageSize ?? null
  )
  const [seenUrlPageSize, setSeenUrlPageSize] = useState(urlPageSize)
  if (seenUrlPageSize !== urlPageSize) {
    setSeenUrlPageSize(urlPageSize)
    setOverridePageSize(urlPageSize ?? null)
  }

  const [data, setData] = useState<ExecutionListResponse>(initial)
  const [inFlight, setInFlight] = useState(false)
  const { show: loading } = usePendingPhase(inFlight, {
    delayMs: 150,
    minVisibleMs: 300,
  })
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
  const [error, setError] = useState<string | null>(null)

  const page = Math.max(1, Number(params.page) || 1)
  const pageSize = overridePageSize ?? prefPageSize
  const sortField = params.sort || "firedAt"
  const sortDir: "asc" | "desc" = params.dir === "asc" ? "asc" : "desc"
  const sortToken = sortDir === "desc" ? `-${sortField}` : sortField
  const queryKey = `${params.q}|${params.filter}|${sortField}|${sortDir}|${page}|${pageSize}`

  // The chips, incomplete ones included; the URL keeps the complete rules.
  // Back, reload or a shared link bring the URL's rules back.
  const [rules, setRules] = useState<FilterRule[]>(() =>
    readRules(params.filter)
  )
  const [seenFilter, setSeenFilter] = useState(params.filter)
  if (params.filter !== seenFilter) {
    setSeenFilter(params.filter)
    if (serializeFilterRules(rules) !== params.filter)
      setRules(readRules(params.filter))
  }
  const changeRules = (next: FilterRule[]) => {
    setRules(next)
    const filter = serializeFilterRules(next)
    if (filter !== params.filter) setParams({ filter, page: "1" })
  }

  const loadedKey = useRef(initialQueryKey ?? queryKey)
  const requestSeq = useRef(0)

  const resetParams = useCallback(() => {
    setRules([])
    setParams({ ...EXECUTION_FILTER_DEFAULTS })
  }, [setParams])

  const loadList = useCallback(async () => {
    const seq = ++requestSeq.current
    setInFlight(true)
    try {
      const res = await fleetApi.executions({
        q: params.q || undefined,
        filter: params.filter || undefined,
        sort: sortField,
        dir: sortDir,
        page,
        pageSize,
      })
      if (seq === requestSeq.current) {
        loadedKey.current = queryKey
        setData(res)
        setRefreshedAt(Date.now())
        setError(null)
      }
    } catch (err) {
      if (seq === requestSeq.current) setError(describeError(err))
    } finally {
      if (seq === requestSeq.current) setInFlight(false)
    }
  }, [
      params.q,
      params.filter,
      sortField,
      sortDir,
      page,
      pageSize,
      queryKey,
    ]
  )

  useEffect(() => {
    if (queryKey === loadedKey.current) return
    void loadList()
    return () => {
      requestSeq.current += 1
    }
  }, [loadList, queryKey])

  const filterKey = `${params.q}|${params.filter}`
  const selection = useRowSelection({ resetKey: filterKey })
  const bulk = useBulkRunner()

  // "Select all N": the keys of every execution the filters match, fetched
  // a page at a time when the operator asks for them.
  const loadAllKeys = useCallback(async () => {
    try {
      const keys: string[] = []
      for (let at = 1; ; at++) {
        const res = await fleetApi.executions({
          q: params.q || undefined,
          filter: params.filter || undefined,
          sort: sortField,
          dir: sortDir,
          page: at,
          pageSize: 200,
        })
        keys.push(...res.items.map(executionRowId))
        if (!res.items.length || keys.length >= res.total) return keys
      }
    } catch (err) {
      toast.add({
        title: "Could not select every execution",
        description: describeError(err),
        type: "error",
      })
      throw err
    }
  }, [params, sortField, sortDir])

  const runBulk = useCallback(
    async (keys: readonly string[], action: "ack" | "replay") => {
      if (!keys.length) return
      const what = plural(keys.length, "execution")
      await bulk.run(
        action,
        async () => {
          const res = await fleetApi.bulkExecutions([...keys], action)
          await loadList()
          toast.add({
            title:
              action === "ack"
                ? `Acknowledged ${plural(res.updated, "execution")}`
                : `Queued replay for ${plural(res.updated, "execution")}`,
            type: "success",
          })
        },
        {
          failed:
            action === "ack"
              ? `Could not acknowledge ${what}`
              : `Could not replay ${what}`,
        }
      )
    },
    [bulk, loadList]
  )

  const columns = useMemo<ListColumn<FleetExecution>[]>(
    () => [
      {
        id: "service",
        header: "Service",
        sort: "service",
        hideable: false,
        priority: 1,
        minWidth: 216,
        wrap: "truncate",
        cell: (row) => (
          <NameLine mono secondary={row.key}>
            {row.service}
          </NameLine>
        ),
      },
      {
        id: "level",
        header: "Level",
        sort: "level",
        priority: 1,
        width: "fit",
        cell: (row) => (
          <StatusBadge look={statusOf(FLEET_LEVEL_STATUSES, row.level)} />
        ),
      },
      {
        id: "region",
        header: "Region",
        priority: 2,
        width: "fit",
        cell: (row) => <Tag mono>{row.region}</Tag>,
      },
      {
        id: "firedChecks",
        header: "Fired checks",
        priority: 3,
        minWidth: 160,
        cell: (row) => (
          <OverflowList
            lines={1}
            itemHeight={20}
            noun="checks"
            texts={row.firedChecks.map((c) => c.label)}
            empty={<span className="text-muted-foreground">{DASH}</span>}
          >
            {row.firedChecks.map((chk) => (
              <Tag key={chk.slug}>{chk.label}</Tag>
            ))}
          </OverflowList>
        ),
      },
      {
        id: "groupNames",
        header: "Alert groups",
        priority: 4,
        minWidth: 160,
        cell: (row) => (
          <OverflowList
            lines={1}
            itemHeight={24}
            noun="groups"
            texts={row.groupNames}
            empty={<span className="text-muted-foreground">{DASH}</span>}
          >
            {row.groupIds.map((gid, idx) => (
              <fleetEntities.Chip key={gid} to={{ kind: "group", id: gid }}>
                {row.groupNames[idx] ?? gid}
              </fleetEntities.Chip>
            ))}
          </OverflowList>
        ),
      },
      {
        id: "records",
        header: "Records",
        align: "end",
        sort: "records",
        sortFirst: "desc",
        priority: 2,
        width: "fit",
        cell: (row) => <BigNumber value={row.records} />,
      },
      {
        id: "durationSec",
        header: "Duration",
        align: "end",
        sort: "durationSec",
        sortFirst: "desc",
        priority: 3,
        width: "fit",
        cell: (row) => dur(row.durationSec),
      },
      {
        id: "firedAt",
        header: "Fired",
        align: "end",
        sort: "firedAt",
        sortFirst: "desc",
        priority: 2,
        width: "fit",
        cell: (row) => (
          <Time
            iso={row.firedAt}
            mode="slot"
            className="text-muted-foreground"
          />
        ),
      },
    ],
    []
  )

  const activeFilters = (params.q ? 1 : 0) + rules.filter(isRuleActive).length

  // The schema the backend filters with, plus icons, option words and the
  // counts the backend sends with every page.
  const fields = useMemo<QueryFilterField<FleetExecution>[]>(() => {
    const counted = (
      id: string,
      options: readonly { value: string; label: string; dotClass?: string }[]
    ): FilterOption[] =>
      options.map((o) => ({ ...o, count: data.facets[id]?.[o.value] ?? 0 }))
    const options: Record<string, FilterOption[]> = {
      level: counted(
        "level",
        FLEET_LEVELS.map((level) => ({
          value: level,
          label: LEVELS[level].label,
          dotClass: TONE_DOT[LEVELS[level].tone],
        }))
      ),
      region: counted(
        "region",
        FLEET_REGIONS.map((region) => ({ value: region, label: region }))
      ),
      group: counted("group", groupOptions),
      check: counted("check", checkOptions),
      source: counted(
        "source",
        EXECUTION_SOURCES.map((src) => ({
          value: src,
          label: src[0].toUpperCase() + src.slice(1),
        }))
      ),
      unjudged: counted("unjudged", [
        { value: "true", label: "Yes" },
        { value: "false", label: "No" },
      ]),
    }
    return EXECUTION_FILTER_FIELDS.map((field) => ({
      ...field,
      icon: FIELD_ICONS[field.id],
      options: options[field.id],
    }))
  }, [data.facets, groupOptions, checkOptions])

  const totalPages = Math.max(1, Math.ceil(data.total / data.pageSize))
  const shownPage = Math.min(totalPages, Math.max(1, data.page))
  const offset = (shownPage - 1) * data.pageSize

  const bottomPager = (
    <Pager
      total={data.total}
      offset={offset}
      count={data.items.length}
      page={shownPage}
      pageSize={data.pageSize}
      totalPages={totalPages}
      hasPrev={shownPage > 1}
      hasNext={shownPage < totalPages}
      prevLabel="Previous"
      nextLabel="Next"
      steady
      loading={loading}
      onPrev={() => setParams({ page: String(Math.max(1, shownPage - 1)) })}
      onNext={() =>
        setParams({ page: String(Math.min(totalPages, shownPage + 1)) })
      }
      onPageChange={(nextPage) => setParams({ page: String(nextPage) })}
    />
  )

  const filterBar = (
    <QueryFilters
      fields={fields}
      rules={rules}
      onChange={changeRules}
      active={activeFilters}
      onClear={resetParams}
      leading={
        <SearchInput
          id="fleet-executions-search"
          aria-label="Search executions"
          value={params.q}
          onChange={(q) => setParams({ q, page: "1" })}
          placeholder="Search executions"
        />
      }
    />
  )

  return (
    <div className="grid gap-6">
      <PageHeader
        title="Executions"
        freshness={
          <Freshness
            updatedAt={updatedAt}
            loading={loading}
            error={error}
            onRefresh={() => void loadList()}
          />
        }
      />

      {error && data.items.length === 0 ? filterBar : null}

      {error ? (
        <ErrorState
          what="executions"
          stale={data.items.length > 0}
          message={error}
          retrying={loading}
          onRetry={() => loadList()}
        />
      ) : null}

      {!error || data.items.length > 0 ? (
        <ListTable<FleetExecution>
          id="fleet-executions-table"
          label="Fleet executions"
          columns={columns}
          rows={data.items}
          getRowId={executionRowId}
          selectAll={{ count: data.total, ids: loadAllKeys }}
          rowHref={executionRowHref}
          rowLabel={executionRowLabel}
          mobileRow={(row) => (
            <div className="min-w-0 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate font-mono text-sm font-medium">
                  {row.service}
                </span>
                <StatusBadge look={statusOf(FLEET_LEVEL_STATUSES, row.level)} />
              </div>
              <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                <span className="truncate tabular-nums">
                  <span className="font-mono">{row.key}</span> ·{" "}
                  <span className="font-mono">{row.region}</span> ·{" "}
                  {dur(row.durationSec)}
                </span>
                <Time iso={row.firedAt} mode="slot" className="shrink-0" />
              </div>
            </div>
          )}
          sort={sortToken}
          sortOptions={[
            { value: "-firedAt", label: "Newest first" },
            { value: "firedAt", label: "Oldest first" },
            { value: "service", label: "Service (A–Z)" },
            { value: "-records", label: "Records (high)" },
            { value: "-durationSec", label: "Duration (long)" },
          ]}
          onSortChange={(next) => {
            const desc = next.startsWith("-")
            setParams({
              sort: desc ? next.slice(1) : next,
              dir: desc ? "desc" : "asc",
              page: "1",
            })
          }}
          loading={loading}
          columnsKey={EXECUTIONS_TABLE_KEY}
          selection={selection}
          selectionNoun={{ one: "execution", other: "executions" }}
          selectLabel={(row) => `Select ${row.service} (${row.key})`}
          bulkBusy={bulk.busy !== null}
          bulkActions={(keys) => (
            <>
              <BulkButton
                icon={<CheckIcon data-icon="inline-start" aria-hidden />}
                busy={bulk.busy === "ack"}
                blocked={bulk.busy !== null && bulk.busy !== "ack"}
                onClick={() => void runBulk(keys, "ack")}
              >
                Acknowledge
              </BulkButton>
              <BulkButton
                icon={<RotateCcwIcon data-icon="inline-start" aria-hidden />}
                busy={bulk.busy === "replay"}
                blocked={bulk.busy !== null && bulk.busy !== "replay"}
                onClick={() => void runBulk(keys, "replay")}
              >
                Queue replay
              </BulkButton>
            </>
          )}
          empty={
            activeFilters > 0 ? (
              <NoMatches what="executions" />
            ) : (
              <EmptyState
                icon={PlayCircleIcon}
                title="No executions yet"
                description="Scheduled and triggered executions will appear here as they run."
              />
            )
          }
          filters={filterBar}
          pager={bottomPager}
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
    </div>
  )
}
