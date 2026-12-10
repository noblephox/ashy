"use client"

import { useCallback, useMemo, useState } from "react"
import {
  CircleDotIcon,
  GlobeIcon,
  PauseIcon,
  PlayIcon,
  PlusIcon,
} from "lucide-react"

import { fleetApi } from "@/app/demo/_lib/fleet-api"
import {
  fleetEntities,
  GROUPS_TABLE_KEY,
  GROUP_STATUS_MAP,
} from "@/app/demo/_lib/fleet-entities"
import {
  FLEET_REGIONS,
  GROUP_STATUSES,
  type AlertGroup,
  type GroupStatus,
} from "@/app/demo/_lib/fleet-types"
import { BulkButton, useBulkRunner } from "@/components/kit/bulk-bar"
import { DataTable, type Columns } from "@/components/kit/data-table"
import { FilterBar, FilterField } from "@/components/kit/filter-bar"
import { LinkButton } from "@/components/kit/link-button"
import { MultiSelect } from "@/components/kit/multi-select"
import { PageHeader } from "@/components/kit/page-header"
import { SearchInput } from "@/components/kit/search-input"
import { SelectField } from "@/components/kit/select-field"
import { NoMatches } from "@/components/kit/states"
import { StatusBadge, TONE_DOT, statusOf } from "@/components/kit/status-badge"
import { Tag } from "@/components/kit/tag"
import { Time } from "@/components/kit/time"
import { toast } from "@/components/ui/toast"
import { useSearchState } from "@/hooks/use-search-state"
import { useRowSelection } from "@/hooks/use-row-selection"
import { describeError } from "@/lib/api"
import { formatNumber } from "@/lib/format"
import { cn } from "@/lib/utils"

const REGION_VALUES = ["ALL", ...FLEET_REGIONS] as const

export function GroupsScreen({ initial }: { initial: AlertGroup[] }) {
  const [prevInitial, setPrevInitial] = useState(initial)
  const [groups, setGroups] = useState<AlertGroup[]>(initial)
  if (initial !== prevInitial) {
    setPrevInitial(initial)
    setGroups(initial)
  }

  // Filters live in the URL, so reload, Back and a shared link keep them.
  const [params, setParams] = useSearchState({ q: "", status: "", region: "" })
  const q = params.q
  const statuses = useMemo(
    () => (params.status ? (params.status.split(",") as GroupStatus[]) : []),
    [params.status]
  )
  const region = params.region
  const setQ = (next: string) => setParams({ q: next })
  const setStatuses = (next: GroupStatus[]) =>
    setParams({ status: next.join(",") })
  const setRegion = (next: string) => setParams({ region: next })

  const statusCounts = useMemo(() => {
    const counts: Record<GroupStatus, number> = {
      active: 0,
      paused: 0,
      expired: 0,
      evaluating: 0,
    }
    for (const group of groups) counts[group.status] += 1
    return counts
  }, [groups])

  const regionCounts = useMemo(() => {
    const counts: Record<string, number> = {}
    for (const r of REGION_VALUES) counts[r] = 0
    for (const group of groups) {
      counts[group.region] = (counts[group.region] ?? 0) + 1
    }
    return counts
  }, [groups])

  const filtered = useMemo(() => {
    return groups.filter((group) => {
      if (statuses.length > 0 && !statuses.includes(group.status)) return false
      if (region && group.region !== region) return false
      return true
    })
  }, [groups, statuses, region])

  const filterKey = `${q}|${statuses.join(",")}|${region}`
  const selection = useRowSelection({
    rowIds: filtered.map((g) => g.id),
    resetKey: filterKey,
  })
  const bulk = useBulkRunner()

  const runBulk = useCallback(
    async (ids: readonly string[], action: "active" | "paused") => {
      if (!ids.length) return
      await bulk.run(action, async () => {
        try {
          const result = await fleetApi.bulkGroups([...ids], action)
          const fresh = await fleetApi.groups()
          setGroups(fresh)
          toast.add({
            title:
              result.updated === 0
                ? "No eligible groups updated"
                : `${action === "active" ? "Activated" : "Paused"} ${formatNumber(result.updated)} ${result.updated === 1 ? "group" : "groups"}`,
            type: result.updated === 0 ? "info" : "success",
          })
        } catch (err) {
          toast.add({
            title: `Could not ${action === "active" ? "activate" : "pause"} selected groups`,
            description: describeError(err),
            type: "error",
          })
          throw err
        }
      })
    },
    [bulk]
  )

  const columns = useMemo<Columns<AlertGroup>>(
    () => [
      {
        accessorKey: "name",
        header: "Group",
        meta: { hideable: false, priority: 1, minWidth: 200, wrap: "truncate" },
        cell: ({ row }) => (
          <span className="truncate font-medium">{row.original.name}</span>
        ),
      },
      {
        accessorKey: "status",
        header: "Status",
        enableGlobalFilter: false,
        meta: { priority: 1, width: "w-28" },
        cell: ({ row }) => (
          <StatusBadge look={statusOf(GROUP_STATUS_MAP, row.original.status)} />
        ),
      },
      {
        accessorKey: "region",
        header: "Region",
        meta: { priority: 2, width: "w-24" },
        cell: ({ row }) => (
          <Tag className="font-mono">{row.original.region}</Tag>
        ),
      },
      {
        accessorKey: "policyName",
        header: "Policy",
        meta: { priority: 2, minWidth: 160 },
        cell: ({ row }) => (
          <fleetEntities.Chip
            to={{ kind: "policy", id: row.original.policyId }}
          >
            {row.original.policyName}
          </fleetEntities.Chip>
        ),
      },
      {
        accessorKey: "healthPct",
        header: "Health",
        enableGlobalFilter: false,
        meta: { align: "end", priority: 2, width: "w-24" },
        cell: ({ row }) => {
          const pct = row.original.healthPct
          return (
            <span
              className={cn(
                "tabular-nums",
                pct < 85
                  ? "font-medium text-danger-fg"
                  : pct < 95
                    ? "font-medium text-warn-fg"
                    : "text-foreground"
              )}
            >
              {pct.toFixed(1)}%
            </span>
          )
        },
      },
      {
        accessorKey: "openIncidents",
        header: "Incidents",
        enableGlobalFilter: false,
        meta: { align: "end", priority: 3, width: "w-24" },
        cell: ({ row }) => (
          <span
            className={cn(
              "tabular-nums",
              row.original.openIncidents > 0
                ? "font-medium text-danger-fg"
                : "text-muted-foreground"
            )}
          >
            {formatNumber(row.original.openIncidents)}
          </span>
        ),
      },
      {
        accessorKey: "updatedAt",
        header: "Updated",
        enableGlobalFilter: false,
        meta: { align: "end", priority: 4, width: "w-36" },
        cell: ({ row }) => (
          <Time
            iso={row.original.updatedAt}
            mode="ago"
            className="text-muted-foreground"
          />
        ),
      },
    ],
    []
  )

  const activeFilters =
    (q ? 1 : 0) + (statuses.length > 0 ? 1 : 0) + (region ? 1 : 0)

  const resetFilters = () => {
    setParams({ q: "", status: "", region: "" })
  }

  return (
    <div className="grid gap-6">
      <PageHeader
        title="Alert groups"
        actions={
          <LinkButton href="/demo/groups/new" variant="default">
            <PlusIcon aria-hidden />
            New group
          </LinkButton>
        }
      />

      <DataTable<AlertGroup>
        id="fleet-groups-table"
        label="Alert groups"
        columns={columns}
        data={filtered}
        globalFilter={q}
        filterKey={filterKey}
        urlState
        getRowId={(g) => g.id}
        rowHref={(g) => `/demo/groups/${g.id}`}
        rowLabel={(g) => `Open ${g.name}`}
        pageSize={20}
        columnsKey={GROUPS_TABLE_KEY}
        filters={
          <FilterBar
            active={activeFilters}
            onClear={resetFilters}
            search={
              <SearchInput
                id="groups-search"
                aria-label="Search alert groups"
                value={q}
                onChange={setQ}
                placeholder="Search groups"
              />
            }
          >
            <FilterField
              id="groups-status"
              label="Status"
              active={statuses.length > 0}
              onClear={() => setStatuses([])}
            >
              <MultiSelect
                id="groups-status"
                labelledBy="groups-status-label"
                icon={<CircleDotIcon aria-hidden />}
                value={statuses}
                onChange={(next) => setStatuses(next as GroupStatus[])}
                options={GROUP_STATUSES.map((status) => ({
                  value: status,
                  text: GROUP_STATUS_MAP[status].label,
                  label: (
                    <span className="flex min-w-0 items-center gap-1.5">
                      <span
                        className={`size-1.5 shrink-0 rounded-full ${TONE_DOT[GROUP_STATUS_MAP[status].tone]}`}
                        aria-hidden
                      />
                      <span className="truncate">
                        {GROUP_STATUS_MAP[status].label}
                      </span>
                    </span>
                  ),
                  count: statusCounts[status],
                }))}
              />
            </FilterField>

            <FilterField
              id="groups-region"
              label="Region"
              active={Boolean(region)}
              onClear={() => setRegion("")}
            >
              <SelectField
                id="groups-region"
                labelledBy="groups-region-label"
                icon={<GlobeIcon aria-hidden />}
                value={region || null}
                onValueChange={setRegion}
                options={REGION_VALUES.map((r) => ({
                  value: r,
                  label: r === "ALL" ? "All regions" : r,
                  hint: formatNumber(regionCounts[r] ?? 0),
                }))}
              />
            </FilterField>
          </FilterBar>
        }
        selection={selection}
        selectionNoun={{ one: "group", other: "groups" }}
        bulkBusy={bulk.busy !== null}
        bulkActions={(ids) => (
          <>
            <BulkButton
              icon={<PlayIcon data-icon="inline-start" aria-hidden />}
              busy={bulk.busy === "active"}
              blocked={bulk.busy !== null && bulk.busy !== "active"}
              onClick={() => void runBulk(ids, "active")}
            >
              Activate
            </BulkButton>
            <BulkButton
              icon={<PauseIcon data-icon="inline-start" aria-hidden />}
              busy={bulk.busy === "paused"}
              blocked={bulk.busy !== null && bulk.busy !== "paused"}
              onClick={() => void runBulk(ids, "paused")}
            >
              Pause
            </BulkButton>
          </>
        )}
        empty={<NoMatches what="alert groups" />}
      />
    </div>
  )
}
