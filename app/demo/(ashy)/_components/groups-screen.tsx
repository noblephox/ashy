"use client"

import { useMemo } from "react"
import { CircleDotIcon, GlobeIcon, PlusIcon } from "lucide-react"

import { GROUP_STATUS_MAP } from "@/app/demo/_lib/fleet-entities"
import {
  FLEET_REGIONS,
  GROUP_STATUSES,
  type AlertGroup,
  type GroupStatus,
} from "@/app/demo/_lib/fleet-types"
import { FilterBar, FilterField } from "@/components/kit/filter-bar"
import { CardGrid } from "@/components/kit/layout"
import { LinkButton } from "@/components/kit/link-button"
import { MultiSelect } from "@/components/kit/multi-select"
import { PageHeader } from "@/components/kit/page-header"
import { RowLink } from "@/components/kit/row-link"
import { SearchInput } from "@/components/kit/search-input"
import { SelectField } from "@/components/kit/select-field"
import { NoMatches } from "@/components/kit/states"
import { StatusBadge, TONE_DOT, statusOf } from "@/components/kit/status-badge"
import { Tag } from "@/components/kit/tag"
import { Time } from "@/components/kit/time"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { useSearchState } from "@/hooks/use-search-state"
import { decimal, formatNumber, plural } from "@/lib/format"
import { cn } from "@/lib/utils"

const REGION_VALUES = ["ALL", ...FLEET_REGIONS] as const

/**
 * Alert groups as cards, not a table: a dozen things with a health figure
 * each read better side by side. The filter bar is the same one a table
 * gets, and each card opens its group. (Pause and Activate are on the
 * group's own page.)
 */
export function GroupsScreen({ initial: groups }: { initial: AlertGroup[] }) {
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
    const needle = q.trim().toLowerCase()
    return groups.filter((group) => {
      if (statuses.length > 0 && !statuses.includes(group.status)) return false
      if (region && group.region !== region) return false
      if (
        needle &&
        !`${group.name} ${group.policyName} ${group.owner}`
          .toLowerCase()
          .includes(needle)
      )
        return false
      return true
    })
  }, [groups, q, statuses, region])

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

      {filtered.length === 0 ? (
        <NoMatches what="alert groups" />
      ) : (
        <CardGrid cols={3}>
          {filtered.map((group) => (
            <Card
              key={group.id}
              data-slot="group-card"
              className="relative cursor-pointer transition-shadow hover:ring-foreground/25 has-[[data-row-link]:focus-visible]:ring-2 has-[[data-row-link]:focus-visible]:ring-ring"
            >
              <RowLink
                href={`/demo/groups/${group.id}`}
                label={`Open ${group.name}`}
              />
              <CardHeader className="gap-2">
                <div className="flex min-w-0 items-center justify-between gap-2">
                  <div className="truncate font-medium">{group.name}</div>
                  <StatusBadge
                    look={statusOf(GROUP_STATUS_MAP, group.status)}
                  />
                </div>
                <div className="flex min-w-0 items-center gap-2 text-sm text-muted-foreground">
                  <Tag>{group.region}</Tag>
                  <span className="truncate">{group.policyName}</span>
                </div>
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                <div className="flex items-baseline gap-2">
                  <span
                    className={cn(
                      "text-3xl leading-none font-medium tracking-tight tabular-nums",
                      group.healthPct < 85
                        ? "text-danger-fg"
                        : group.healthPct < 95
                          ? "text-warn-fg"
                          : undefined
                    )}
                  >
                    {decimal(group.healthPct, 1)}%
                  </span>
                  <span className="text-sm text-muted-foreground">health</span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm text-muted-foreground">
                  <span>
                    <span
                      className={cn(
                        "font-medium tabular-nums",
                        group.openIncidents > 0
                          ? "text-danger-fg"
                          : "text-foreground"
                      )}
                    >
                      {formatNumber(group.openIncidents)}
                    </span>{" "}
                    open · {plural(group.matchedStreams, "stream")}
                  </span>
                  <Time iso={group.updatedAt} mode="ago" />
                </div>
              </CardContent>
            </Card>
          ))}
        </CardGrid>
      )}
    </div>
  )
}
