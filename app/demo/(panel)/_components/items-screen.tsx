"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  CircleDotIcon,
  LayersIcon,
  PauseIcon,
  PlayIcon,
  PlusIcon,
  Trash2Icon,
  UserIcon,
} from "lucide-react"

import { demoApi } from "@/app/demo/_lib/api"
import { ITEM_FILTER_DEFAULTS, ITEM_STATUS } from "@/app/demo/_lib/filters"
import {
  DEMO_NOW,
  ITEM_CATEGORIES,
  ITEM_OWNERS,
  type ListItemsResponse,
  type WorkspaceItem,
} from "@/app/demo/_lib/store"
import { BulkButton, tableHome, useBulkRunner } from "@/components/kit/bulk-bar"
import { ConfirmDialog } from "@/components/kit/confirm-dialog"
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
import { LinkButton } from "@/components/kit/link-button"
import { ListTable, type ListColumn } from "@/components/kit/list-table"
import { Meter } from "@/components/kit/meter"
import { MultiSelect } from "@/components/kit/multi-select"
import { PageHeader } from "@/components/kit/page-header"
import { Pager, afterPageChange } from "@/components/kit/pager"
import { SearchInput } from "@/components/kit/search-input"
import { SelectField } from "@/components/kit/select-field"
import { ErrorState, NoMatches } from "@/components/kit/states"
import { StatusBadge, TONE_DOT, statusOf } from "@/components/kit/status-badge"
import { Tag } from "@/components/kit/tag"
import { Time } from "@/components/kit/time"
import { toast } from "@/components/ui/toast"
import { useRowSelection } from "@/hooks/use-row-selection"
import { useSearchState } from "@/hooks/use-search-state"
import { describeError } from "@/lib/api"
import { formatNumber } from "@/lib/format"

const ALL_VALUE = "__all__"

const itemRowId = (row: WorkspaceItem) => row.id
const itemRowHref = (row: WorkspaceItem) => `/demo/items/${row.id}`
const itemRowLabel = (row: WorkspaceItem) => `Open ${row.name}`

/**
 * Complex-entity server-paged table (`/demo/items`).
 * Follows SKILL.md §4 strictly:
 * - Clickable `rowHref` rows open the dedicated detail/edit screen (NO `RowMenu`).
 * - Dedicated Select Mode (`selectionMode="toggle"`) for bulk Pause/Resume/Delete.
 * - Inline paired `<MeterStack>` (CPU + Mem) in vertically centered rows.
 * - Unified above-table FilterBar with removable active chips + top-only jumpable Pager.
 */
export function ItemsScreen({ initial }: { initial: ListItemsResponse }) {
  const [params, setParams] = useSearchState(ITEM_FILTER_DEFAULTS)
  const [data, setData] = useState<ListItemsResponse>(initial)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirmBulkIds, setConfirmBulkIds] = useState<readonly string[] | null>(
    null
  )

  const page = Math.max(1, Number(params.page) || 1)
  const sortField = params.sort || "name"
  const sortDir: "asc" | "desc" = params.dir === "desc" ? "desc" : "asc"
  const sortToken = sortDir === "desc" ? `-${sortField}` : sortField
  const queryKey = `${params.q}|${params.status}|${params.category}|${params.owner}|${params.from}|${params.to}|${params.attention}|${sortField}|${sortDir}|${page}`

  const resetParams = useCallback(() => {
    setParams({ ...ITEM_FILTER_DEFAULTS })
  }, [setParams])

  const loadedKey = useRef(queryKey)

  const loadList = useCallback(
    async ({
      signal,
      immediate = false,
    }: { signal?: AbortSignal; immediate?: boolean } = {}) => {
      let slowTimer: number | null = null
      if (immediate) {
        setLoading(true)
      } else {
        slowTimer = window.setTimeout(() => {
          if (!signal?.aborted) setLoading(true)
        }, 150)
      }
      try {
        const res = await demoApi.items(
          {
            q: params.q || undefined,
            status: params.status || undefined,
            category: params.category || undefined,
            owner: params.owner || undefined,
            from: params.from || undefined,
            to: params.to || undefined,
            attention: params.attention === "1",
            sort: sortField,
            dir: sortDir,
            page,
            pageSize: initial.pageSize,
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
        if (slowTimer !== null) window.clearTimeout(slowTimer)
        if (!signal?.aborted) setLoading(false)
      }
    },
    [
      params.q,
      params.status,
      params.category,
      params.owner,
      params.from,
      params.to,
      params.attention,
      sortField,
      sortDir,
      page,
      initial.pageSize,
      queryKey,
    ]
  )

  useEffect(() => {
    if (queryKey === loadedKey.current) return
    const controller = new AbortController()
    void loadList({ signal: controller.signal })
    return () => {
      controller.abort()
    }
  }, [loadList, queryKey])

  const filterKey = `${params.q}|${params.status}|${params.category}|${params.owner}|${params.from}|${params.to}|${params.attention}`
  const rowIds = useMemo(() => data.items.map((r) => r.id), [data.items])
  const selection = useRowSelection({ rowIds, resetKey: filterKey })
  const bulk = useBulkRunner()

  const runBulk = useCallback(
    async (ids: readonly string[], action: "pause" | "resume" | "delete") => {
      if (!ids.length) return
      await bulk.run(action, async () => {
        const res = await demoApi.bulkItems([...ids], action)
        selection.clear()
        await loadList()
        if (res.failed.length > 0) {
          toast.add({
            title: `${res.succeeded.length} updated, ${res.failed.length} skipped`,
            description: res.failed[0]?.reason ?? "Some items could not be updated.",
            type: "warning",
          })
        } else {
          toast.add({
            title: `${res.succeeded.length} item${res.succeeded.length === 1 ? "" : "s"} ${action === "delete" ? "deleted" : `${action}d`}`,
            type: "success",
          })
        }
      })
    },
    [bulk, loadList, selection]
  )

  const columns = useMemo<ListColumn<WorkspaceItem>[]>(
    () => [
      {
        id: "name",
        header: "Name",
        sort: "name",
        hideable: false,
        priority: 1,
        wrap: "clamp-2",
        cell: (row) => (
          <div className="cell-line">
            <span className="min-w-0 font-mono font-medium">{row.name}</span>
            {row.tags[0] ? <Tag className="shrink-0">{row.tags[0]}</Tag> : null}
          </div>
        ),
      },
      {
        id: "status",
        header: "Status",
        sort: "status",
        priority: 1,
        width: "w-24",
        cell: (row) => <StatusBadge look={statusOf(ITEM_STATUS, row.status)} />,
      },
      {
        id: "load",
        header: "CPU",
        priority: 2,
        width: "w-32",
        cell: (row) => (
          <Meter
            variant="inline"
            label="CPU"
            value={row.cpuPct}
            max={100}
            warnAt={0.75}
          />
        ),
      },
      {
        id: "category",
        header: "Category",
        priority: 4,
        width: "w-24",
        cell: (row) => <Tag>{row.category}</Tag>,
      },
      {
        id: "owner",
        header: "Owner",
        priority: 3,
        width: "w-32",
        wrap: "truncate",
        cell: (row) => (
          <span className="text-muted-foreground">{row.owner}</span>
        ),
      },
      {
        id: "throughput",
        header: "Throughput",
        align: "end",
        sort: "throughput",
        sortFirst: "desc",
        priority: 2,
        width: "w-28",
        cell: (row) => `${formatNumber(row.throughput)}/m`,
      },
      {
        id: "updatedAt",
        header: "Updated",
        align: "end",
        sort: "updatedAt",
        sortFirst: "desc",
        priority: 2,
        width: "w-24",
        cell: (row) => (
          <Time
            iso={row.updatedAt}
            mode="ago"
            className="text-muted-foreground"
          />
        ),
      },
    ],
    []
  )

  const selectedStatuses = params.status ? params.status.split(",") : []
  const hasDateRange = Boolean(params.from || params.to)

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
    ...(selectedStatuses.length > 0
      ? [
          {
            key: "status",
            label: "Status",
            value: selectedStatuses
              .map((s) => s[0].toUpperCase() + s.slice(1))
              .join(", "),
            onRemove: () => setParams({ status: "", page: "1" }),
          },
        ]
      : []),
    ...(params.category
      ? [
          {
            key: "category",
            label: "Category",
            value: params.category[0].toUpperCase() + params.category.slice(1),
            onRemove: () => setParams({ category: "", page: "1" }),
          },
        ]
      : []),
    ...(params.owner
      ? [
          {
            key: "owner",
            label: "Owner",
            value: params.owner,
            onRemove: () => setParams({ owner: "", page: "1" }),
          },
        ]
      : []),
    ...(hasDateRange
      ? [
          {
            key: "updated",
            label: "Updated",
            value: formatDateRange(params.from, params.to),
            onRemove: () => setParams({ from: "", to: "", page: "1" }),
          },
        ]
      : []),
    ...(params.attention === "1"
      ? [
          {
            key: "attention",
            label: "Health",
            value: "Needs attention",
            onRemove: () => setParams({ attention: "", page: "1" }),
          },
        ]
      : []),
  ]

  const activeFilters = activeFilterChips.length
  const totalPages = Math.max(1, Math.ceil(data.total / data.pageSize))
  const offset = (page - 1) * data.pageSize

  const topPager = (
    <Pager
      total={data.total}
      offset={offset}
      count={data.items.length}
      page={page}
      pageSize={data.pageSize}
      totalPages={totalPages}
      hasPrev={page > 1}
      hasNext={page < totalPages}
      prevLabel="Previous"
      nextLabel="Next"
      onPrev={() => {
        setParams({ page: String(Math.max(1, page - 1)) })
        afterPageChange(document.getElementById("workspace-items-table"))
      }}
      onNext={() => {
        setParams({ page: String(Math.min(totalPages, page + 1)) })
        afterPageChange(document.getElementById("workspace-items-table"))
      }}
      onPageChange={(nextPage) => {
        setParams({ page: String(nextPage) })
        afterPageChange(document.getElementById("workspace-items-table"))
      }}
    />
  )

  const summary = (
    <>
      <span className="font-medium text-foreground">
        {formatNumber(data.total)}
      </span>{" "}
      {data.total === 1 ? "item" : "items"}
      {activeFilters > 0 ? " (filtered)" : ""}
    </>
  )

  return (
    <div className="grid gap-6">
      <PageHeader
        title="Items"
        actions={
          <LinkButton href="/demo/items/new" variant="default">
            <PlusIcon aria-hidden />
            New item
          </LinkButton>
        }
      />

      <FilterBar
        active={activeFilters}
        fieldsActive={activeFilters}
        activeFilters={activeFilterChips}
        onClear={resetParams}
      >
        <FilterField id="demo-items-search" label="Search">
          <SearchInput
            id="demo-items-search"
            value={params.q}
            onChange={(q) => setParams({ q, page: "1" })}
            placeholder="Filter by name, owner, or tag"
          />
        </FilterField>
        <FilterField id="demo-items-status" label="Status">
          <MultiSelect
            id="demo-items-status"
            labelledBy="demo-items-status-label"
            placeholder="All statuses"
            icon={<CircleDotIcon aria-hidden />}
            value={selectedStatuses}
            onChange={(next) =>
              setParams({ status: next.join(","), attention: "", page: "1" })
            }
            options={[
              {
                value: "active",
                text: "Active",
                label: (
                  <span className="inline-flex items-center gap-1.5">
                    <span className={`size-1.5 rounded-full ${TONE_DOT.ok}`} aria-hidden />
                    Active
                  </span>
                ),
                count: data.facets.status.active,
              },
              {
                value: "degraded",
                text: "Degraded",
                label: (
                  <span className="inline-flex items-center gap-1.5">
                    <span className={`size-1.5 rounded-full ${TONE_DOT.warn}`} aria-hidden />
                    Degraded
                  </span>
                ),
                count: data.facets.status.degraded,
              },
              {
                value: "failed",
                text: "Failed",
                label: (
                  <span className="inline-flex items-center gap-1.5">
                    <span className={`size-1.5 rounded-full ${TONE_DOT.danger}`} aria-hidden />
                    Failed
                  </span>
                ),
                count: data.facets.status.failed,
              },
              {
                value: "paused",
                text: "Paused",
                label: (
                  <span className="inline-flex items-center gap-1.5">
                    <span className={`size-1.5 rounded-full ${TONE_DOT.neutral}`} aria-hidden />
                    Paused
                  </span>
                ),
                count: data.facets.status.paused,
              },
            ]}
          />
        </FilterField>
        <FilterField id="demo-items-category" label="Category">
          <SelectField
            id="demo-items-category"
            labelledBy="demo-items-category-label"
            className="w-40"
            icon={<LayersIcon aria-hidden />}
            active={Boolean(params.category)}
            value={params.category || ALL_VALUE}
            onValueChange={(next) =>
              setParams({
                category: next === ALL_VALUE ? "" : next,
                page: "1",
              })
            }
            options={[
              { value: ALL_VALUE, label: "All categories" },
              ...ITEM_CATEGORIES.map((c) => ({
                value: c,
                label: `${c[0].toUpperCase() + c.slice(1)} (${data.facets.category[c]})`,
              })),
            ]}
          />
        </FilterField>
        <FilterField id="demo-items-owner" label="Owner">
          <SelectField
            id="demo-items-owner"
            labelledBy="demo-items-owner-label"
            className="w-40"
            icon={<UserIcon aria-hidden />}
            active={Boolean(params.owner)}
            value={params.owner || ALL_VALUE}
            onValueChange={(next) =>
              setParams({
                owner: next === ALL_VALUE ? "" : next,
                page: "1",
              })
            }
            options={[
              { value: ALL_VALUE, label: "All owners" },
              ...ITEM_OWNERS.map((owner) => ({ value: owner, label: owner })),
            ]}
          />
        </FilterField>
        <FilterField id="demo-items-updated" label="Updated">
          <DateRangeField
            id="demo-items-updated"
            labelledBy="demo-items-updated-label"
            placeholder="Any date"
            direction="past"
            today={DEMO_NOW.slice(0, 10)}
            value={{ from: params.from, to: params.to }}
            onChange={(next) =>
              setParams({ from: next.from, to: next.to, page: "1" })
            }
          />
        </FilterField>
        <FilterToggle
          id="demo-items-attention"
          label="Health"
          checked={params.attention === "1"}
          onCheckedChange={(checked) =>
            setParams({ attention: checked ? "1" : "", page: "1" })
          }
        >
          Needs attention
        </FilterToggle>
      </FilterBar>

      {error ? (
        <ErrorState
          title="Could not load items"
          message={error}
          retrying={loading}
          onRetry={() => {
            void loadList({ immediate: true })
          }}
        />
      ) : null}

      {!error || data.items.length > 0 ? (
        <ListTable<WorkspaceItem>
          id="workspace-items-table"
          label="Workspace items"
          columns={columns}
          rows={data.items}
          getRowId={itemRowId}
          rowHref={itemRowHref}
          rowLabel={itemRowLabel}
          mobileRow={(row) => (
            <div className="min-w-0 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate font-mono text-sm font-medium">
                  {row.name}
                </span>
                <StatusBadge look={statusOf(ITEM_STATUS, row.status)} />
              </div>
              <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                <span className="truncate">
                  {row.category} · {row.owner}
                </span>
                <span className="shrink-0 tabular-nums">
                  {formatNumber(row.throughput)}/m · CPU {row.cpuPct}%
                </span>
              </div>
            </div>
          )}
          sort={sortToken}
          sortOptions={[
            { value: "name", label: "Name (A–Z)" },
            { value: "-name", label: "Name (Z–A)" },
            { value: "-throughput", label: "Throughput (high)" },
            { value: "-updatedAt", label: "Recently updated" },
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
          columnsKey="demo-items"
          selection={selection}
          selectionNoun={{ one: "item", other: "items" }}
          bulkBusy={bulk.busy !== null}
          bulkActions={(ids) => (
            <>
              <BulkButton
                icon={<PauseIcon aria-hidden />}
                busy={bulk.busy === "pause"}
                blocked={bulk.busy !== null && bulk.busy !== "pause"}
                onClick={() => void runBulk(ids, "pause")}
              >
                Pause
              </BulkButton>
              <BulkButton
                icon={<PlayIcon aria-hidden />}
                busy={bulk.busy === "resume"}
                blocked={bulk.busy !== null && bulk.busy !== "resume"}
                onClick={() => void runBulk(ids, "resume")}
              >
                Resume
              </BulkButton>
              <BulkButton
                icon={<Trash2Icon aria-hidden />}
                destructive
                busy={bulk.busy === "delete"}
                blocked={bulk.busy !== null && bulk.busy !== "delete"}
                onClick={() => setConfirmBulkIds(ids)}
              >
                Delete
              </BulkButton>
            </>
          )}
          empty={
            activeFilters > 0 ? (
              <NoMatches what="items" />
            ) : (
              "No workspace items yet."
            )
          }
          toolbar={topPager}
          summary={summary}
        />
      ) : null}

      <ConfirmDialog
        open={confirmBulkIds !== null}
        onOpenChange={(open) => {
          if (!open) setConfirmBulkIds(null)
        }}
        returnFocus={() =>
          tableHome(document.getElementById("workspace-items-table"))
        }
        title={`Delete ${confirmBulkIds?.length ?? 0} selected item${(confirmBulkIds?.length ?? 0) === 1 ? "" : "s"}?`}
        description="Selected items will be removed from the active workspace."
        action="Delete selected"
        destructive
        onConfirm={async () => {
          const ids = confirmBulkIds ?? []
          await runBulk(ids, "delete")
          setConfirmBulkIds(null)
        }}
      />
    </div>
  )
}
