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
import { DateRangeField } from "@/components/kit/date-range-field"
import {
  FilterBar,
  FilterField,
  FilterToggle,
} from "@/components/kit/filter-bar"
import { LinkButton } from "@/components/kit/link-button"
import { ListTable, type ListColumn } from "@/components/kit/list-table"
import { Meter } from "@/components/kit/meter"
import { MultiSelect } from "@/components/kit/multi-select"
import { NameLine } from "@/components/kit/name-line"
import { PageHeader } from "@/components/kit/page-header"
import { PageSizeSelect, Pager } from "@/components/kit/pager"
import { SearchInput } from "@/components/kit/search-input"
import { SelectField } from "@/components/kit/select-field"
import { ErrorState, NoMatches } from "@/components/kit/states"
import { StatusBadge, TONE_DOT, statusOf } from "@/components/kit/status-badge"
import { Tag } from "@/components/kit/tag"
import { Time } from "@/components/kit/time"
import { toast } from "@/components/ui/toast"
import { usePageSizePref } from "@/hooks/use-page-size-pref"
import { useRowSelection } from "@/hooks/use-row-selection"
import {
  preserveUserHistoryState,
  useSearchState,
} from "@/hooks/use-search-state"
import { describeError } from "@/lib/api"
import { formatNumber } from "@/lib/format"
import { offPageNote } from "@/lib/selection"

const itemRowId = (row: WorkspaceItem) => row.id
const itemRowHref = (row: WorkspaceItem) => `/demo/items/${row.id}`
const itemRowLabel = (row: WorkspaceItem) => `Open ${row.name}`

/**
 * Complex-entity server-paged table (`/demo/items`).
 * Follows SKILL.md §4 strictly:
 * - Clickable `rowHref` rows open the dedicated detail/edit screen (NO `RowMenu`).
 * - Select Mode for bulk Pause/Resume/Delete; the BulkBar floats over the
 *   foot of the page, and a selection outlives an action.
 * - Inline paired `<MeterStack>` (CPU + Mem) in vertically centered rows.
 * - Above the table: FilterBar pills only (wrapping, all visible).
 * - Right-click table header -> Columns menu; right-click any row -> Select Mode
 *   (opens the floating BulkBar).
 * - Below the table: tight bottom jumpable Pager.
 */
export function ItemsScreen({
  initial,
  initialQueryKey,
  urlPageSize,
}: {
  initial: ListItemsResponse
  initialQueryKey?: string
  urlPageSize?: number
}) {
  const [params, setParams] = useSearchState(ITEM_FILTER_DEFAULTS)
  const [prefPageSize, setPrefPageSize] = usePageSizePref(
    "demo-items",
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
  const [data, setData] = useState<ListItemsResponse>(initial)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirmBulk, setConfirmBulk] = useState<{
    ids: readonly string[]
    offPage: readonly string[]
  } | null>(null)

  const page = Math.max(1, Number(params.page) || 1)
  const pageSize = overridePageSize ?? prefPageSize
  const sortField = params.sort || "name"
  const sortDir: "asc" | "desc" = params.dir === "desc" ? "desc" : "asc"
  const sortToken = sortDir === "desc" ? `-${sortField}` : sortField
  const queryKey = `${params.q}|${params.status}|${params.category}|${params.owner}|${params.from}|${params.to}|${params.attention}|${sortField}|${sortDir}|${page}|${pageSize}`

  const resetParams = useCallback(() => {
    setParams({ ...ITEM_FILTER_DEFAULTS })
  }, [setParams])

  const loadedKey = useRef(initialQueryKey ?? queryKey)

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
      pageSize,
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
  const selection = useRowSelection({ resetKey: filterKey })
  const bulk = useBulkRunner()

  // "Select all N": the ids of every item the filters match, fetched a page
  // at a time when the operator asks for them.
  const loadAllIds = useCallback(async () => {
    try {
      const ids: string[] = []
      for (let at = 1; ; at++) {
        const res = await demoApi.items({
          q: params.q || undefined,
          status: params.status || undefined,
          category: params.category || undefined,
          owner: params.owner || undefined,
          from: params.from || undefined,
          to: params.to || undefined,
          attention: params.attention === "1",
          sort: sortField,
          dir: sortDir,
          page: at,
          pageSize: 200,
        })
        ids.push(...res.items.map(itemRowId))
        if (!res.items.length || ids.length >= res.total) return ids
      }
    } catch (err) {
      toast.add({
        title: "Could not select every item",
        description: describeError(err),
        type: "error",
      })
      throw err
    }
  }, [params, sortField, sortDir])

  const runBulk = useCallback(
    async (ids: readonly string[], action: "pause" | "resume" | "delete") => {
      if (!ids.length) return
      await bulk.run(action, async () => {
        const res = await demoApi.bulkItems([...ids], action)
        // The selection outlives an action; deleted rows have nothing left to select.
        if (action === "delete") selection.clear()
        await loadList()
        if (res.failed.length > 0) {
          toast.add({
            title: `${res.succeeded.length} updated, ${res.failed.length} skipped`,
            description:
              res.failed[0]?.reason ?? "Some items could not be updated.",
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
          <NameLine
            mono
            wrap
            trailing={row.tags[0] ? <Tag>{row.tags[0]}</Tag> : null}
          >
            {row.name}
          </NameLine>
        ),
      },
      {
        id: "status",
        header: "Status",
        sort: "status",
        priority: 1,
        width: "w-28",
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

  const activeFilters =
    (params.q ? 1 : 0) +
    (selectedStatuses.length > 0 ? 1 : 0) +
    (params.category ? 1 : 0) +
    (params.owner ? 1 : 0) +
    (hasDateRange ? 1 : 0) +
    (params.attention === "1" ? 1 : 0)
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
          id="demo-items-search"
          aria-label="Search items"
          value={params.q}
          onChange={(q) => setParams({ q, page: "1" })}
          placeholder="Search items"
        />
      }
    >
      <FilterField
        id="demo-items-status"
        label="Status"
        active={selectedStatuses.length > 0}
        onClear={() => setParams({ status: "", page: "1" })}
      >
        <MultiSelect
          id="demo-items-status"
          labelledBy="demo-items-status-label"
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
                <span className="flex min-w-0 items-center gap-1.5">
                  <span
                    className={`size-1.5 shrink-0 rounded-full ${TONE_DOT.ok}`}
                    aria-hidden
                  />
                  <span className="truncate">Active</span>
                </span>
              ),
              count: data.facets.status.active,
            },
            {
              value: "degraded",
              text: "Degraded",
              label: (
                <span className="flex min-w-0 items-center gap-1.5">
                  <span
                    className={`size-1.5 shrink-0 rounded-full ${TONE_DOT.warn}`}
                    aria-hidden
                  />
                  <span className="truncate">Degraded</span>
                </span>
              ),
              count: data.facets.status.degraded,
            },
            {
              value: "failed",
              text: "Failed",
              label: (
                <span className="flex min-w-0 items-center gap-1.5">
                  <span
                    className={`size-1.5 shrink-0 rounded-full ${TONE_DOT.danger}`}
                    aria-hidden
                  />
                  <span className="truncate">Failed</span>
                </span>
              ),
              count: data.facets.status.failed,
            },
            {
              value: "paused",
              text: "Paused",
              label: (
                <span className="flex min-w-0 items-center gap-1.5">
                  <span
                    className={`size-1.5 shrink-0 rounded-full ${TONE_DOT.neutral}`}
                    aria-hidden
                  />
                  <span className="truncate">Paused</span>
                </span>
              ),
              count: data.facets.status.paused,
            },
          ]}
        />
      </FilterField>
      <FilterField
        id="demo-items-category"
        label="Category"
        active={Boolean(params.category)}
        onClear={() => setParams({ category: "", page: "1" })}
      >
        <SelectField
          id="demo-items-category"
          labelledBy="demo-items-category-label"
          icon={<LayersIcon aria-hidden />}
          value={params.category || null}
          onValueChange={(next) =>
            setParams({
              category: next,
              page: "1",
            })
          }
          options={[
            ...ITEM_CATEGORIES.map((c) => ({
              value: c,
              label: c[0].toUpperCase() + c.slice(1),
              hint: data.facets.category[c],
            })),
          ]}
        />
      </FilterField>
      <FilterField
        id="demo-items-owner"
        label="Owner"
        active={Boolean(params.owner)}
        onClear={() => setParams({ owner: "", page: "1" })}
      >
        <SelectField
          id="demo-items-owner"
          labelledBy="demo-items-owner-label"
          icon={<UserIcon aria-hidden />}
          value={params.owner || null}
          onValueChange={(next) =>
            setParams({
              owner: next,
              page: "1",
            })
          }
          options={[
            ...ITEM_OWNERS.map((owner) => ({
              value: owner,
              label: owner,
              hint: data.facets.owner[owner] ?? 0,
            })),
          ]}
        />
      </FilterField>
      <FilterField
        id="demo-items-updated"
        label="Updated"
        active={hasDateRange}
        onClear={() => setParams({ from: "", to: "", page: "1" })}
      >
        <DateRangeField
          id="demo-items-updated"
          labelledBy="demo-items-updated-label"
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
        checked={params.attention === "1"}
        onCheckedChange={(checked) =>
          setParams({
            attention: checked ? "1" : "",
            ...(checked ? { status: "" } : {}),
            page: "1",
          })
        }
      >
        Needs attention
      </FilterToggle>
    </FilterBar>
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

      {/* No rows to show under an error: the filters still stand. */}
      {error && data.items.length === 0 ? filterBar : null}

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
          selectAll={{ count: data.total, ids: loadAllIds }}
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
          bulkActions={(ids, { offPage }) => (
            <>
              <BulkButton
                icon={<PauseIcon data-icon="inline-start" aria-hidden />}
                busy={bulk.busy === "pause"}
                blocked={bulk.busy !== null && bulk.busy !== "pause"}
                onClick={() => void runBulk(ids, "pause")}
              >
                Pause
              </BulkButton>
              <BulkButton
                icon={<PlayIcon data-icon="inline-start" aria-hidden />}
                busy={bulk.busy === "resume"}
                blocked={bulk.busy !== null && bulk.busy !== "resume"}
                onClick={() => void runBulk(ids, "resume")}
              >
                Resume
              </BulkButton>
              <BulkButton
                icon={<Trash2Icon data-icon="inline-start" aria-hidden />}
                destructive
                busy={bulk.busy === "delete"}
                blocked={bulk.busy !== null && bulk.busy !== "delete"}
                onClick={() => setConfirmBulk({ ids, offPage })}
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

      <ConfirmDialog
        open={confirmBulk !== null}
        onOpenChange={(open) => {
          if (!open) setConfirmBulk(null)
        }}
        returnFocus={() =>
          tableHome(document.getElementById("workspace-items-table"))
        }
        title={`Delete ${confirmBulk?.ids.length ?? 0} selected item${(confirmBulk?.ids.length ?? 0) === 1 ? "" : "s"}?`}
        description={
          confirmBulk && confirmBulk.offPage.length > 0
            ? `Selected items will be removed from the active workspace. ${offPageNote(confirmBulk.offPage)}`
            : "Selected items will be removed from the active workspace."
        }
        action="Delete selected"
        destructive
        onConfirm={async () => {
          const ids = confirmBulk?.ids ?? []
          await runBulk(ids, "delete")
          setConfirmBulk(null)
        }}
      />
    </div>
  )
}
