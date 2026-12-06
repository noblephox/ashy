"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import {
  CircleDotIcon,
  LayersIcon,
  PauseIcon,
  PencilIcon,
  PlayIcon,
  PlusIcon,
  Trash2Icon,
  UserIcon,
} from "lucide-react"

import { BulkButton, useBulkRunner } from "@/components/kit/bulk-bar"
import { ConfirmDialog } from "@/components/kit/confirm-dialog"
import {
  FilterBar,
  FilterField,
  FilterToggle,
  type ActiveFilterChip,
} from "@/components/kit/filter-bar"
import { LinkButton } from "@/components/kit/link-button"
import { ListTable, type ListColumn } from "@/components/kit/list-table"
import { MultiSelect } from "@/components/kit/multi-select"
import { PageHeader } from "@/components/kit/page-header"
import { Pager, afterPageChange } from "@/components/kit/pager"
import { RowMenu } from "@/components/kit/row-menu"
import { SearchInput } from "@/components/kit/search-input"
import { SelectField } from "@/components/kit/select-field"
import { ErrorState, NoMatches } from "@/components/kit/states"
import { StatusBadge, TONE_DOT, statusOf } from "@/components/kit/status-badge"
import { Tag } from "@/components/kit/tag"
import { Time } from "@/components/kit/time"
import { toastUndo } from "@/components/kit/undo-toast"
import { Button } from "@/components/ui/button"
import { toast } from "@/components/ui/toast"
import { useRowSelection } from "@/hooks/use-row-selection"
import { useSearchState } from "@/hooks/use-search-state"
import { describeError } from "@/lib/api"
import { demoApi } from "@/lib/demo-api"
import { ITEM_FILTER_DEFAULTS, ITEM_STATUS } from "@/lib/demo-filters"
import {
  ITEM_CATEGORIES,
  ITEM_OWNERS,
  type ListItemsResponse,
  type WorkspaceItem,
} from "@/lib/demo-store"
import { formatNumber } from "@/lib/format"

const ALL_VALUE = "__all__"

const itemRowId = (row: WorkspaceItem) => row.id
const itemRowHref = (row: WorkspaceItem) => `/demo/items/${row.id}`
const itemRowLabel = (row: WorkspaceItem) => `Open ${row.name}`

export function ItemsScreen({ initial }: { initial: ListItemsResponse }) {
  const router = useRouter()
  const [params, setParams] = useSearchState(ITEM_FILTER_DEFAULTS)
  const [data, setData] = useState<ListItemsResponse>(initial)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<WorkspaceItem | null>(null)
  const [confirmBulkIds, setConfirmBulkIds] = useState<readonly string[] | null>(
    null
  )

  const page = Math.max(1, Number(params.page) || 1)
  const sortField = params.sort || "name"
  const sortDir: "asc" | "desc" = params.dir === "desc" ? "desc" : "asc"
  const sortToken = sortDir === "desc" ? `-${sortField}` : sortField
  const queryKey = `${params.q}|${params.status}|${params.category}|${params.owner}|${params.attention}|${sortField}|${sortDir}|${page}`

  const resetParams = useCallback(() => {
    setParams({ ...ITEM_FILTER_DEFAULTS })
  }, [setParams])

  // Tracks the query key currently reflected in `data` (seeded from SSR `initial`).
  // Comparing against this key prevents React StrictMode's double-mount from
  // firing a redundant client fetch on initial load.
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
        // Match usePoll's 150ms threshold so fast local filter/sort answers
        // never flash a 1-frame dimmed state.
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

  const filterKey = `${params.q}|${params.status}|${params.category}|${params.owner}|${params.attention}`
  const rowIds = useMemo(() => data.items.map((r) => r.id), [data.items])
  const selection = useRowSelection({ rowIds, resetKey: filterKey })
  const bulk = useBulkRunner()

  const loadListRef = useRef(loadList)
  useEffect(() => {
    loadListRef.current = loadList
  }, [loadList])

  const runTransition = useCallback(
    async (item: WorkspaceItem, action: "pause" | "resume" | "delete") => {
      try {
        if (action === "pause") {
          await demoApi.pauseItem(item.id)
          toast.add({ title: `Paused ${item.name}`, type: "success" })
        } else if (action === "resume") {
          await demoApi.resumeItem(item.id)
          toast.add({ title: `Resumed ${item.name}`, type: "success" })
        } else {
          await demoApi.deleteItem(item.id)
          toastUndo({
            title: `Deleted ${item.name}`,
            onUndo: async () => {
              await demoApi.restoreItem(item.id)
              await loadListRef.current()
            },
          })
        }
        await loadListRef.current()
      } catch (err) {
        toast.add({
          title: "Action failed",
          description: describeError(err),
          type: "error",
        })
      }
    },
    []
  )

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
        width: "w-28",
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
        id: "latencyMs",
        header: "p95",
        align: "end",
        sort: "latencyMs",
        sortFirst: "desc",
        priority: 4,
        width: "w-20",
        cell: (row) => `${formatNumber(row.latencyMs)} ms`,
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
      {
        id: "actions",
        header: "",
        align: "end",
        hideable: false,
        priority: 1,
        width: "w-11",
        cellKind: "menu",
        cell: (row) => (
          <RowMenu
            label={`Actions for ${row.name}`}
            items={[
              {
                label: "Edit",
                icon: PencilIcon,
                href: `/demo/items/${row.id}/edit`,
              },
              row.status === "paused"
                ? {
                    label: "Resume",
                    icon: PlayIcon,
                    onSelect: () => void runTransition(row, "resume"),
                  }
                : {
                    label: "Pause",
                    icon: PauseIcon,
                    onSelect: () => void runTransition(row, "pause"),
                  },
              {
                label: "Delete",
                icon: Trash2Icon,
                destructive: "dialog",
                onSelect: () => setConfirmDelete(row),
              },
            ]}
          />
        ),
      },
    ],
    [runTransition]
  )

  const activeFilters = [
    params.q,
    params.status,
    params.category,
    params.owner,
    params.attention,
  ].filter(Boolean).length

  const totalPages = Math.max(1, Math.ceil(data.total / data.pageSize))
  const offset = (page - 1) * data.pageSize
  const selectedStatuses = params.status ? params.status.split(",") : []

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
          <LinkButton href="/demo/items/new" variant="default" size="sm">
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
            className="w-44"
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
            className="w-44"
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
                <div className="flex shrink-0 items-center gap-1">
                  <StatusBadge look={statusOf(ITEM_STATUS, row.status)} />
                  <RowMenu
                    label={`Actions for ${row.name}`}
                    items={[
                      {
                        label: "Edit",
                        icon: PencilIcon,
                        href: `/demo/items/${row.id}/edit`,
                      },
                      row.status === "paused"
                        ? {
                            label: "Resume",
                            icon: PlayIcon,
                            onSelect: () => void runTransition(row, "resume"),
                          }
                        : {
                            label: "Pause",
                            icon: PauseIcon,
                            onSelect: () => void runTransition(row, "pause"),
                          },
                      {
                        label: "Delete",
                        icon: Trash2Icon,
                        destructive: "dialog",
                        onSelect: () => setConfirmDelete(row),
                      },
                    ]}
                  />
                </div>
              </div>
              <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                <span className="truncate">
                  {row.category} · {row.owner}
                </span>
                <span className="shrink-0 tabular-nums">
                  {formatNumber(row.throughput)}/m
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
              <div className="flex flex-col items-center gap-2">
                <NoMatches what="items" />
                <Button variant="outline" size="xs" onClick={resetParams}>
                  Clear filters
                </Button>
              </div>
            ) : (
              "No workspace items yet."
            )
          }
          toolbar={topPager}
          summary={summary}
        />
      ) : null}

      <ConfirmDialog
        open={confirmDelete !== null}
        onOpenChange={(open) => {
          if (!open) setConfirmDelete(null)
        }}
        title={confirmDelete ? `Delete ${confirmDelete.name}?` : "Delete item?"}
        description="The item will be removed from the active workspace. You can undo from the confirmation toast."
        action="Delete"
        destructive
        onConfirm={async () => {
          if (!confirmDelete) return
          const target = confirmDelete
          setConfirmDelete(null)
          await runTransition(target, "delete")
          router.refresh()
        }}
      />

      <ConfirmDialog
        open={confirmBulkIds !== null}
        onOpenChange={(open) => {
          if (!open) setConfirmBulkIds(null)
        }}
        title={`Delete ${confirmBulkIds?.length ?? 0} selected item${(confirmBulkIds?.length ?? 0) === 1 ? "" : "s"}?`}
        description="Selected items will be removed from the active workspace."
        action="Delete selected"
        destructive
        onConfirm={async () => {
          const ids = confirmBulkIds ?? []
          setConfirmBulkIds(null)
          await runBulk(ids, "delete")
        }}
      />
    </div>
  )
}
