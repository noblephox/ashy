"use client"

import { useMemo } from "react"
import { CornerDownRightIcon } from "lucide-react"

import {
  fleetEntities,
  POLICIES_TABLE_KEY,
} from "@/app/demo/_lib/fleet-entities"
import type { FleetPolicy } from "@/app/demo/_lib/fleet-types"
import { DataTable, type Columns } from "@/components/kit/data-table"
import { FilterBar } from "@/components/kit/filter-bar"
import { NameLine } from "@/components/kit/name-line"
import { OverflowList } from "@/components/kit/overflow-list"
import { PageHeader } from "@/components/kit/page-header"
import { SearchInput } from "@/components/kit/search-input"
import { NoMatches } from "@/components/kit/states"
import { Tag } from "@/components/kit/tag"
import { Time } from "@/components/kit/time"
import { useSearchState } from "@/hooks/use-search-state"
import { DASH, formatNumber } from "@/lib/format"

export function PoliciesScreen({ initial }: { initial: FleetPolicy[] }) {
  // The search lives in the URL, so reload, Back and a shared link keep it.
  const [params, setParams] = useSearchState({ q: "" })
  const q = params.q
  const setQ = (next: string) => setParams({ q: next })

  const columns = useMemo<Columns<FleetPolicy>>(
    () => [
      {
        accessorKey: "name",
        header: "Policy",
        meta: { hideable: false, priority: 1, minWidth: 220 },
        cell: ({ row }) => {
          const { depth, name, isDefault } = row.original
          return (
            <div
              className="min-w-0"
              style={
                depth > 0 ? { paddingLeft: `${depth * 1.25}rem` } : undefined
              }
            >
              <NameLine
                leading={
                  depth > 0 ? (
                    <CornerDownRightIcon
                      className="size-3.5 shrink-0 text-muted-foreground"
                      aria-hidden
                    />
                  ) : null
                }
                trailing={isDefault ? <Tag>Default</Tag> : null}
              >
                {name}
              </NameLine>
            </div>
          )
        },
      },
      {
        accessorKey: "parentName",
        header: "Parent",
        meta: { priority: 2, width: "w-44" },
        cell: ({ row }) =>
          row.original.parentId && row.original.parentName ? (
            <fleetEntities.Chip
              to={{ kind: "policy", id: row.original.parentId }}
            >
              {row.original.parentName}
            </fleetEntities.Chip>
          ) : (
            <span className="text-muted-foreground">Root</span>
          ),
      },
      {
        id: "counts",
        accessorKey: "ownOverrides",
        header: "Checks",
        enableGlobalFilter: false,
        meta: { align: "end", priority: 2, width: "w-36" },
        cell: ({ row }) => (
          <span className="tabular-nums">
            <span>{formatNumber(row.original.enabledCount)} on</span>
            <span className="text-muted-foreground">
              {" "}
              · {formatNumber(row.original.ownOverrides)} ovr
            </span>
          </span>
        ),
      },
      {
        id: "groups",
        accessorFn: (row) => row.groupNames.join(" "),
        header: "Groups",
        enableSorting: false,
        meta: { priority: 3, minWidth: 180 },
        cell: ({ row }) => (
          <OverflowList
            lines={1}
            noun="groups"
            texts={row.original.groupNames}
            empty={<span className="text-muted-foreground">{DASH}</span>}
          >
            {row.original.groupIds.map((gid, index) => (
              <fleetEntities.Chip key={gid} to={{ kind: "group", id: gid }}>
                {row.original.groupNames[index] ?? gid}
              </fleetEntities.Chip>
            ))}
          </OverflowList>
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

  return (
    <div className="grid gap-6">
      <PageHeader title="Policies" />

      <DataTable<FleetPolicy>
        id="fleet-policies-table"
        label="Policies"
        columns={columns}
        data={initial}
        globalFilter={q}
        filterKey={q}
        urlState
        getRowId={(p) => p.id}
        rowHref={(p) => `/demo/policies/${p.id}`}
        rowLabel={(p) => `Open ${p.name}`}
        pageSize={20}
        columnsKey={POLICIES_TABLE_KEY}
        filters={
          <FilterBar
            active={q ? 1 : 0}
            onClear={() => setQ("")}
            search={
              <SearchInput
                id="policies-search"
                aria-label="Search policies"
                value={q}
                onChange={setQ}
                placeholder="Search policies"
              />
            }
          />
        }
        empty={<NoMatches what="policies" />}
      />
    </div>
  )
}
