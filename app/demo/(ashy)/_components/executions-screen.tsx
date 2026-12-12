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
  CheckIcon,
  GlobeIcon,
  LayersIcon,
  PlayCircleIcon,
  RotateCcwIcon,
  SignalIcon,
  ZapIcon,
} from "lucide-react"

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
import { levelOptions } from "@/app/demo/_lib/levels"
import { BulkButton, useBulkRunner } from "@/components/kit/bulk-bar"
import { EntityChip } from "@/components/kit/entity-chip"
import {
  FilterBar,
  FilterField,
  FilterToggle,
} from "@/components/kit/filter-bar"
import { Freshness } from "@/components/kit/freshness"
import { ListTable, type ListColumn } from "@/components/kit/list-table"
import { MultiSelect } from "@/components/kit/multi-select"
import { NameLine } from "@/components/kit/name-line"
import { OverflowList } from "@/components/kit/overflow-list"
import { PageHeader } from "@/components/kit/page-header"
import { PageSizeSelect, Pager } from "@/components/kit/pager"
import { SearchInput } from "@/components/kit/search-input"
import { EmptyState, ErrorState, NoMatches } from "@/components/kit/states"
import { StatusBadge, statusOf } from "@/components/kit/status-badge"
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
import { picksOf } from "@/lib/facets"
import { DASH, dur, formatNumber, plural } from "@/lib/format"

const EXECUTION_FILTER_DEFAULTS = {
  q: "",
  level: "",
  region: "",
  group: "",
  groupMatch: "",
  source: "",
  unjudged: "",
  sort: "firedAt",
  dir: "desc",
  page: "1",
}

const SOURCE_OPTIONS = EXECUTION_SOURCES.map((src) => ({
  value: src,
  label: src[0].toUpperCase() + src.slice(1),
}))

const executionRowId = (row: FleetExecution) => row.key
const executionRowHref = (row: FleetExecution) =>
  `/demo/executions/${row.region}/${row.key}`
const executionRowLabel = (row: FleetExecution) =>
  `Open ${row.service} (${row.key})`

export function ExecutionsScreen({
  initial,
  groupOptions,
  initialQueryKey,
  urlPageSize,
}: {
  initial: ExecutionListResponse
  groupOptions: { value: string; label: string }[]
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
  const queryKey = `${params.q}|${params.level}|${params.region}|${params.group}|${params.groupMatch}|${params.source}|${params.unjudged}|${sortField}|${sortDir}|${page}|${pageSize}`

  const loadedKey = useRef(initialQueryKey ?? queryKey)
  const requestSeq = useRef(0)

  const resetParams = useCallback(() => {
    setParams({ ...EXECUTION_FILTER_DEFAULTS })
  }, [setParams])

  const loadList = useCallback(async () => {
    const seq = ++requestSeq.current
    setInFlight(true)
    try {
      const res = await fleetApi.executions({
        q: params.q || undefined,
        level: params.level || undefined,
        region: params.region || undefined,
        group: params.group || undefined,
        groupMatch: params.groupMatch || undefined,
        source: params.source || undefined,
        unjudged: params.unjudged === "1",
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
      params.level,
      params.region,
      params.group,
      params.groupMatch,
      params.source,
      params.unjudged,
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

  const filterKey = `${params.q}|${params.level}|${params.region}|${params.group}|${params.groupMatch}|${params.source}|${params.unjudged}`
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
          level: params.level || undefined,
          region: params.region || undefined,
          group: params.group || undefined,
          groupMatch: params.groupMatch || undefined,
          source: params.source || undefined,
          unjudged: params.unjudged === "1",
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
      await bulk.run(action, async () => {
        try {
          const res = await fleetApi.bulkExecutions([...keys], action)
          await loadList()
          toast.add({
            title:
              action === "ack"
                ? `Acknowledged ${plural(res.updated, "execution")}`
                : `Queued replay for ${plural(res.updated, "execution")}`,
            type: "success",
          })
        } catch (err) {
          toast.add({
            title: "Bulk action failed",
            description: describeError(err),
            type: "error",
          })
        }
      })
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
        cell: (row) => formatNumber(row.records),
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

  const selectedLevels = picksOf(params.level)
  const selectedRegions = picksOf(params.region)
  const selectedGroups = picksOf(params.group)
  const selectedSources = picksOf(params.source)

  const activeFilters =
    (params.q ? 1 : 0) +
    (selectedLevels.length > 0 ? 1 : 0) +
    (selectedRegions.length > 0 ? 1 : 0) +
    (selectedGroups.length > 0 ? 1 : 0) +
    (selectedSources.length > 0 ? 1 : 0) +
    (params.unjudged === "1" ? 1 : 0)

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
    <FilterBar
      active={activeFilters}
      onClear={resetParams}
      search={
        <SearchInput
          id="fleet-executions-search"
          aria-label="Search executions"
          value={params.q}
          onChange={(q) => setParams({ q, page: "1" })}
          placeholder="Search executions"
        />
      }
    >
      <FilterField
        id="fleet-executions-level"
        label="Level"
        active={selectedLevels.length > 0}
        onClear={() => setParams({ level: "", page: "1" })}
      >
        <MultiSelect
          id="fleet-executions-level"
          labelledBy="fleet-executions-level-label"
          icon={<SignalIcon aria-hidden />}
          value={selectedLevels}
          onChange={(next) => setParams({ level: next.join(","), page: "1" })}
          options={levelOptions(FLEET_LEVELS, data.facets.level)}
        />
      </FilterField>

      <FilterField
        id="fleet-executions-region"
        label="Region"
        active={selectedRegions.length > 0}
        onClear={() => setParams({ region: "", page: "1" })}
      >
        <MultiSelect
          id="fleet-executions-region"
          labelledBy="fleet-executions-region-label"
          icon={<GlobeIcon aria-hidden />}
          value={selectedRegions}
          onChange={(next) => setParams({ region: next.join(","), page: "1" })}
          options={FLEET_REGIONS.map((region) => ({
            value: region,
            label: region,
            count: data.facets.region[region] ?? 0,
          }))}
        />
      </FilterField>

      {/* An execution is in several groups, so this one asks: any of them,
          or all? Its options look like the column's chips. */}
      <FilterField
        id="fleet-executions-group"
        label="Group"
        active={selectedGroups.length > 0}
        onClear={() => setParams({ group: "", groupMatch: "", page: "1" })}
      >
        <MultiSelect
          id="fleet-executions-group"
          labelledBy="fleet-executions-group-label"
          icon={<LayersIcon aria-hidden />}
          noun="groups"
          match={{
            value: params.groupMatch === "all" ? "all" : "any",
            onChange: (next) =>
              setParams({ groupMatch: next === "all" ? "all" : "", page: "1" }),
          }}
          value={selectedGroups}
          onChange={(next) => setParams({ group: next.join(","), page: "1" })}
          options={groupOptions.map((group) => ({
            value: group.value,
            text: group.label,
            // No link: the column's chip, without its arrow.
            label: (
              <EntityChip
                icon={fleetEntities.iconFor("group")}
                href=""
                className="text-foreground"
              >
                {group.label}
              </EntityChip>
            ),
            count: data.facets.group[group.value] ?? 0,
          }))}
        />
      </FilterField>

      <FilterField
        id="fleet-executions-source"
        label="Source"
        active={selectedSources.length > 0}
        onClear={() => setParams({ source: "", page: "1" })}
      >
        <MultiSelect
          id="fleet-executions-source"
          labelledBy="fleet-executions-source-label"
          icon={<ZapIcon aria-hidden />}
          value={selectedSources}
          onChange={(next) => setParams({ source: next.join(","), page: "1" })}
          options={SOURCE_OPTIONS.map((option) => ({
            ...option,
            count: data.facets.source[option.value] ?? 0,
          }))}
        />
      </FilterField>

      <FilterToggle
        id="fleet-executions-unjudged"
        checked={params.unjudged === "1"}
        onCheckedChange={(checked) =>
          setParams({ unjudged: checked ? "1" : "", page: "1" })
        }
      >
        Unjudged only
      </FilterToggle>
    </FilterBar>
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
          title="Could not load executions"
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
