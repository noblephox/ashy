"use client"

import { useMemo } from "react"
import { CircleDotIcon, GlobeIcon, LayersIcon, PlusIcon } from "lucide-react"

import { GROUP_STATUS_MAP } from "@/app/demo/_lib/fleet-entities"
import { healthClass } from "@/app/demo/_lib/levels"
import {
  FLEET_REGIONS,
  GROUP_STATUSES,
  type AlertGroup,
} from "@/app/demo/_lib/fleet-types"
import { FilterBar, FilterField, Filtered } from "@/components/kit/filter-bar"
import { CardGrid } from "@/components/kit/layout"
import { LinkButton } from "@/components/kit/link-button"
import { LinkCard } from "@/components/kit/link-card"
import { MultiSelect } from "@/components/kit/multi-select"
import { PageHeader } from "@/components/kit/page-header"
import { SearchInput } from "@/components/kit/search-input"
import { EmptyState, NoMatches } from "@/components/kit/states"
import {
  StatusBadge,
  statusOf,
  statusOptions,
} from "@/components/kit/status-badge"
import { Tag } from "@/components/kit/tag"
import { Time } from "@/components/kit/time"
import { useSearchState } from "@/hooks/use-search-state"
import { facet, picksOf } from "@/lib/facets"
import { decimal, formatNumber } from "@/lib/format"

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
  const q = params.q.trim()
  const statuses = useMemo(() => picksOf(params.status), [params.status])
  const regions = useMemo(() => picksOf(params.region), [params.region])
  const setQ = (next: string) => setParams({ q: next })
  const setStatuses = (next: string[]) => setParams({ status: next.join(",") })
  const setRegions = (next: string[]) => setParams({ region: next.join(",") })

  const { rows: filtered, counts } = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return facet(
      groups.filter((group) =>
        `${group.name} ${group.description} ${group.policyName} ${group.owner}`
          .toLowerCase()
          .includes(needle)
      ),
      {
        status: { picked: statuses, of: (group) => group.status },
        region: { picked: regions, of: (group) => group.region },
      }
    )
  }, [groups, q, statuses, regions])

  const activeFilters =
    (q ? 1 : 0) + (statuses.length > 0 ? 1 : 0) + (regions.length > 0 ? 1 : 0)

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

      <Filtered
        by={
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
                onChange={setStatuses}
                options={statusOptions(
                  GROUP_STATUS_MAP,
                  GROUP_STATUSES,
                  counts.status
                )}
              />
            </FilterField>

            <FilterField
              id="groups-region"
              label="Region"
              active={regions.length > 0}
              onClear={() => setRegions([])}
            >
              <MultiSelect
                id="groups-region"
                labelledBy="groups-region-label"
                icon={<GlobeIcon aria-hidden />}
                value={regions}
                onChange={setRegions}
                options={REGION_VALUES.map((r) => ({
                  value: r,
                  label: r === "ALL" ? "All regions" : r,
                  count: counts.region[r] ?? 0,
                }))}
              />
            </FilterField>
          </FilterBar>
        }
      >
        {filtered.length === 0 ? (
          activeFilters > 0 ? (
            <NoMatches what="alert groups" />
          ) : (
            <EmptyState
              icon={LayersIcon}
              title="No alert groups yet"
              description="A group watches a set of streams under one policy."
              action={
                <LinkButton href="/demo/groups/new" variant="default">
                  <PlusIcon aria-hidden />
                  New group
                </LinkButton>
              }
            />
          )
        ) : (
          <CardGrid cols={3}>
            {filtered.map((group) => (
              <LinkCard
                key={group.id}
                href={`/demo/groups/${group.id}`}
                title={group.name}
                badge={
                  <StatusBadge
                    look={statusOf(GROUP_STATUS_MAP, group.status)}
                  />
                }
                tags={
                  <Tag mono={group.region !== "ALL"}>
                    {group.region === "ALL" ? "All regions" : group.region}
                  </Tag>
                }
                note={`Policy: ${group.policyName}`}
                facts={[
                  {
                    label: "Health",
                    value: (
                      <span className={healthClass(group.healthPct)}>
                        {decimal(group.healthPct, 1)}%
                      </span>
                    ),
                  },
                  {
                    label: "Open incidents",
                    value: (
                      <span
                        className={
                          group.openIncidents > 0 ? "text-danger-label" : undefined
                        }
                      >
                        {formatNumber(group.openIncidents)}
                      </span>
                    ),
                  },
                  {
                    label: "Streams",
                    value: formatNumber(group.matchedStreams),
                  },
                  {
                    label: "Updated",
                    value: <Time iso={group.updatedAt} mode="ago" />,
                  },
                ]}
              />
            ))}
          </CardGrid>
        )}
      </Filtered>
    </div>
  )
}
