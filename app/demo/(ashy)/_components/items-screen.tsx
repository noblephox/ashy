"use client"

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react"
import { useRouter } from "next/navigation"
import {
  CircleDotIcon,
  HashIcon,
  ListChecksIcon,
  PauseIcon,
  PlayIcon,
  PlusIcon,
  TagIcon,
  Trash2Icon,
  UserIcon,
} from "lucide-react"

import { demoApi } from "@/app/demo/_lib/api"
import { ITEM_FILTER_DEFAULTS, ITEM_STATUS } from "@/app/demo/_lib/filters"
import {
  DEMO_NOW,
  ITEM_CATEGORIES,
  ITEM_OWNERS,
  ITEM_SORT_FIELDS,
  ITEM_TAGS,
  normalizeDayBounds,
  type ListItemsResponse,
  type WorkspaceItem,
} from "@/app/demo/_lib/store"
import { BulkButton, tableHome, useBulkRunner } from "@/components/kit/bulk-bar"
import { ConfirmDialog } from "@/components/kit/confirm-dialog"
import { CutText } from "@/components/kit/cut-text"
import { DateRangeField } from "@/components/kit/date-range-field"
import {
  FilterBar,
  FilterField,
  FilterToggle,
} from "@/components/kit/filter-bar"
import { Freshness } from "@/components/kit/freshness"
import { LinkButton } from "@/components/kit/link-button"
import { ListTable, type ListColumn } from "@/components/kit/list-table"
import { Meter } from "@/components/kit/meter"
import { MultiSelect } from "@/components/kit/multi-select"
import { NameLine } from "@/components/kit/name-line"
import { PageHeader } from "@/components/kit/page-header"
import { PageSizeSelect, Pager } from "@/components/kit/pager"
import { SearchInput } from "@/components/kit/search-input"
import { EmptyState, ErrorState, NoMatches } from "@/components/kit/states"
import {
  StatusBadge,
  statusOf,
  statusOptions,
} from "@/components/kit/status-badge"
import { Tag } from "@/components/kit/tag"
import { Time } from "@/components/kit/time"
import { toast } from "@/components/ui/toast"
import { usePageSizePref } from "@/hooks/use-page-size-pref"
import { usePendingPhase } from "@/hooks/use-pending-phase"
import { useRowSelection } from "@/hooks/use-row-selection"
import { clearSearchParam, useSearchState } from "@/hooks/use-search-state"
import { describeError } from "@/lib/api"
import { picksOf } from "@/lib/facets"
import { formatNumber, plural } from "@/lib/format"
import { BigNumber } from "@/components/kit/stat"
import { offPageNote } from "@/lib/selection"
import { parsePageParam } from "@/lib/sort-url"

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
  const router = useRouter()
  const [params, setParams, resetParams] = useSearchState(
    ITEM_FILTER_DEFAULTS,
    {
      legacySortDir: true,
      sortFields: ITEM_SORT_FIELDS,
    }
  )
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
  const [confirmBulk, setConfirmBulk] = useState<{
    ids: readonly string[]
    offPage: readonly string[]
  } | null>(null)

  const page = parsePageParam(params.page)
  const pageSize = overridePageSize ?? prefPageSize
  const sortToken = params.sort || "name"
  const queryKey = `${params.q}|${params.status}|${params.category}|${params.owner}|${params.tags}|${params.from}|${params.to}|${params.attention}|${sortToken}|${page}|${pageSize}`

  const loadedKey = useRef(initialQueryKey ?? queryKey)

  const loadList = useCallback(
    async ({ signal }: { signal?: AbortSignal } = {}) => {
      setInFlight(true)
      try {
        const res = await demoApi.items(
          {
            q: params.q || undefined,
            status: params.status || undefined,
            category: params.category || undefined,
            owner: params.owner || undefined,
            tags: params.tags || undefined,
            from: params.from || undefined,
            to: params.to || undefined,
            attention: params.attention === "1",
            sort: sortToken,
            page,
            pageSize,
          },
          signal
        )
        if (!signal?.aborted) {
          loadedKey.current = queryKey
          setData(res)
          setRefreshedAt(Date.now())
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
      params.status,
      params.category,
      params.owner,
      params.tags,
      params.from,
      params.to,
      params.attention,
      sortToken,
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

  const filterKey = `${params.q.trim()}|${params.status}|${params.category}|${params.owner}|${params.tags}|${params.from}|${params.to}|${params.attention}`
  const selection = useRowSelection({ resetKey: filterKey })
  const bulk = useBulkRunner()

  // "Select all N": the ids of every item the filters match, fetched a page
  // at a time when the operator asks for them.
  const loadAllIds = useCallback(
    async (signal?: AbortSignal) => {
      try {
        const ids: string[] = []
        for (let at = 1; ; at++) {
          if (signal?.aborted) return ids
          const res = await demoApi.items(
            {
              q: params.q || undefined,
              status: params.status || undefined,
              category: params.category || undefined,
              owner: params.owner || undefined,
              tags: params.tags || undefined,
              from: params.from || undefined,
              to: params.to || undefined,
              attention: params.attention === "1",
              sort: sortToken,
              page: at,
              pageSize: 200,
            },
            signal
          )
          if (signal?.aborted) return ids
          ids.push(...res.items.map(itemRowId))
          if (!res.items.length || ids.length >= res.total) return ids
        }
      } catch (err) {
        if (signal?.aborted) throw err
        toast.add({
          title: "Could not select every item",
          description: describeError(err),
          type: "error",
        })
        throw err
      }
    },
    [params, sortToken]
  )

  const runBulk = useCallback(
    async (ids: readonly string[], action: "pause" | "resume" | "delete") => {
      if (!ids.length) return
      // Pause and resume fail as a toast; delete's error shows in its dialog.
      const failed =
        action === "delete"
          ? undefined
          : `Could not ${action} ${plural(ids.length, "item")}`
      await bulk.run(
        action,
        async () => {
          const res = await demoApi.bulkItems([...ids], action)
          // The selection outlives an action; drop rows deleted or filtered out by it.
          if (action === "delete") {
            selection.clear()
          } else if (res.succeeded.length > 0) {
            const nextStatus = action === "pause" ? "paused" : "active"
            const activeStatuses = picksOf(params.status)
            const today = DEMO_NOW.slice(0, 10)
            const [fromDay, toDay] = normalizeDayBounds(params.from, params.to)
            const filteredOut =
              params.attention === "1" ||
              (activeStatuses.length > 0 &&
                !activeStatuses.includes(nextStatus)) ||
              Boolean(fromDay && today < fromDay) ||
              Boolean(toDay && today > toDay)
            if (filteredOut) {
              const gone = new Set(res.succeeded)
              const kept = ids.filter((id) => !gone.has(id))
              if (kept.length === 0) selection.clear()
              else selection.set(kept)
            }
          }
          router.refresh()
          await loadList()
          if (res.failed.length > 0) {
            toast.add({
              title: `${formatNumber(res.succeeded.length)} updated, ${formatNumber(res.failed.length)} skipped`,
              description:
                res.failed[0]?.reason ?? "Some items could not be updated.",
              type: "warning",
            })
          } else {
            toast.add({
              title: `${plural(res.succeeded.length, "item")} ${action === "delete" ? "deleted" : `${action}d`}`,
              type: "success",
            })
          }
        },
        { failed }
      )
    },
    [
      bulk,
      loadList,
      params.attention,
      params.from,
      params.status,
      params.to,
      router,
      selection,
    ]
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
        width: "fit",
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
            hideLabel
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
        width: "fit",
        cell: (row) => <Tag>{row.category}</Tag>,
      },
      {
        id: "owner",
        header: "Owner",
        priority: 3,
        width: "fit",
        wrap: "truncate",
        cell: (row) => (
          <CutText className="text-muted-foreground">{row.owner}</CutText>
        ),
      },
      {
        id: "throughput",
        header: "Throughput",
        align: "end",
        sort: "throughput",
        sortFirst: "desc",
        priority: 2,
        width: "fit",
        cell: (row) => <BigNumber value={row.throughput} suffix="/min" />,
      },
      {
        id: "updatedAt",
        header: "Updated",
        align: "end",
        sort: "updatedAt",
        sortFirst: "desc",
        priority: 2,
        width: "fit",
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

  const selectedStatuses = picksOf(params.status)
  const selectedCategories = picksOf(params.category)
  const selectedOwners = picksOf(params.owner)
  const selectedTags = picksOf(params.tags)
  const [fromDay, toDay] = normalizeDayBounds(params.from, params.to)
  const hasDateRange = Boolean(fromDay || toDay)

  const activeFilters =
    (params.q.trim() ? 1 : 0) +
    (selectedStatuses.length > 0 ? 1 : 0) +
    (selectedCategories.length > 0 ? 1 : 0) +
    (selectedOwners.length > 0 ? 1 : 0) +
    (selectedTags.length > 0 ? 1 : 0) +
    (hasDateRange ? 1 : 0) +
    (params.attention === "1" ? 1 : 0)
  const totalPages = Math.max(1, Math.ceil(data.total / data.pageSize))
  const shownPage = Math.min(totalPages, parsePageParam(data.page))
  const offset = (shownPage - 1) * data.pageSize
  const clampedQueryKey = `${params.q}|${params.status}|${params.category}|${params.owner}|${params.tags}|${params.from}|${params.to}|${params.attention}|${sortToken}|${shownPage}|${pageSize}`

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
          onChange={(next) => setParams({ status: next.join(","), page: "1" })}
          options={statusOptions(
            ITEM_STATUS,
            ["active", "degraded", "failed", "paused"],
            data.facets.status
          )}
        />
      </FilterField>
      <FilterField
        id="demo-items-category"
        label="Category"
        active={selectedCategories.length > 0}
        onClear={() => setParams({ category: "", page: "1" })}
      >
        <MultiSelect
          id="demo-items-category"
          labelledBy="demo-items-category-label"
          icon={<TagIcon aria-hidden />}
          value={selectedCategories}
          onChange={(next) =>
            setParams({ category: next.join(","), page: "1" })
          }
          options={ITEM_CATEGORIES.map((c) => ({
            value: c,
            label: c[0].toUpperCase() + c.slice(1),
            count: data.facets.category[c],
          }))}
        />
      </FilterField>
      <FilterField
        id="demo-items-owner"
        label="Owner"
        active={selectedOwners.length > 0}
        onClear={() => setParams({ owner: "", page: "1" })}
      >
        <MultiSelect
          id="demo-items-owner"
          labelledBy="demo-items-owner-label"
          icon={<UserIcon aria-hidden />}
          value={selectedOwners}
          onChange={(next) => setParams({ owner: next.join(","), page: "1" })}
          options={ITEM_OWNERS.map((owner) => ({
            value: owner,
            label: owner,
            count: data.facets.owner[owner] ?? 0,
          }))}
        />
      </FilterField>
      <FilterField
        id="demo-items-tags"
        label="Tags"
        active={selectedTags.length > 0}
        onClear={() => setParams({ tags: "", page: "1" })}
      >
        <MultiSelect
          id="demo-items-tags"
          labelledBy="demo-items-tags-label"
          icon={<HashIcon aria-hidden />}
          value={selectedTags}
          onChange={(next) => setParams({ tags: next.join(","), page: "1" })}
          options={ITEM_TAGS.map((tag) => ({
            value: tag,
            label: tag,
            count: data.facets.tags[tag] ?? 0,
          }))}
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
          value={{ from: fromDay ?? "", to: toDay ?? "" }}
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
            page: "1",
          })
        }
      >
        Attention
      </FilterToggle>
    </FilterBar>
  )

  return (
    <div className="grid gap-6">
      <PageHeader
        title="Items"
        freshness={
          <Freshness
            updatedAt={updatedAt}
            loading={loading}
            error={error}
            onRefresh={() => void loadList()}
          />
        }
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
          what="items"
          stale={data.items.length > 0}
          message={error}
          retrying={loading}
          onRetry={() => loadList()}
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
                  {[row.category, row.owner].filter(Boolean).join(" · ")}
                </span>
                <span className="shrink-0 tabular-nums">
                  <BigNumber value={row.throughput} suffix="/min" /> · CPU{" "}
                  {formatNumber(row.cpuPct)}%
                </span>
              </div>
            </div>
          )}
          sort={sortToken}
          sortOptions={[
            { value: "none", label: "Default" },
            { value: "name", label: "Name (A–Z)" },
            { value: "-name", label: "Name (Z–A)" },
            { value: "status", label: "Status (A–Z)" },
            { value: "-status", label: "Status (Z–A)" },
            { value: "-throughput", label: "Throughput (high)" },
            { value: "throughput", label: "Throughput (low)" },
            { value: "-updatedAt", label: "Recently updated" },
            { value: "updatedAt", label: "Oldest updated" },
          ]}
          onSortChange={(next) => {
            setParams({
              sort: next,
              page: "1",
            })
          }}
          loading={loading}
          columnsKey="demo-items"
          selection={selection}
          selectionNoun={{ one: "item", other: "items" }}
          selectLabel={(row) => `Select ${row.name}`}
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
              <EmptyState
                icon={ListChecksIcon}
                title="No workspace items yet"
                description="Create your first item to track status, load, and throughput."
                action={
                  <LinkButton href="/demo/items/new" variant="default">
                    <PlusIcon aria-hidden />
                    New item
                  </LinkButton>
                }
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
                clearSearchParam("pageSize")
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
        title={`Delete ${plural(confirmBulk?.ids.length ?? 0, "selected item")}?`}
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
