"use client"

import { useCallback, useMemo } from "react"
import {
  CalendarClockIcon,
  DownloadIcon,
  GlobeIcon,
  LayersIcon,
} from "lucide-react"

import {
  FLEET_LEVEL_STATUSES,
  SCHEDULES_TABLE_KEY,
} from "@/app/demo/_lib/fleet-entities"
import {
  FLEET_REGIONS,
  SERVICE_KINDS,
  type FleetSchedule,
  type ScheduleHeatmapCell,
} from "@/app/demo/_lib/fleet-types"
import { CappedList } from "@/components/kit/capped-list"
import { DataTable, type Columns } from "@/components/kit/data-table"
import { FilterBar, FilterField } from "@/components/kit/filter-bar"
import { NameLine } from "@/components/kit/name-line"
import { PageHeader } from "@/components/kit/page-header"
import { SearchInput } from "@/components/kit/search-input"
import { SelectField } from "@/components/kit/select-field"
import { EmptyState, NoMatches } from "@/components/kit/states"
import { StatusBadge, statusOf } from "@/components/kit/status-badge"
import { Tag } from "@/components/kit/tag"
import { Time } from "@/components/kit/time"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { toast } from "@/components/ui/toast"
import { useSearchState } from "@/hooks/use-search-state"
import { dur, num, plural } from "@/lib/format"
import { KpiStrip, KpiStripItem } from "@/components/widgets/kpi-strip"
import { cn } from "@/lib/utils"

const SCHEDULE_FILTER_DEFAULTS = {
  tab: "heatmap",
  q: "",
  region: "",
  kind: "",
} as const

const DAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const
const DAY_LONG = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const
const HOURS = Array.from({ length: 24 }, (_, hour) => hour)

const REGION_OPTIONS = FLEET_REGIONS.map((region) => ({
  value: region,
  label: region,
}))

const KIND_OPTIONS = SERVICE_KINDS.map((kind) => ({
  value: kind,
  label: kind[0].toUpperCase() + kind.slice(1),
}))

const scheduleRowId = (row: FleetSchedule) => row.id

function csvCell(value: string | number | boolean): string {
  const str = String(value)
  if (/[",\r\n]/.test(str)) {
    return `"${str.replaceAll('"', '""')}"`
  }
  return str
}

function buildCsv(rows: readonly FleetSchedule[]): string {
  const header = [
    "id",
    "name",
    "service",
    "region",
    "kind",
    "cron",
    "interval",
    "enabled",
    "last_status",
    "next_run_at",
    "avg_duration_sec",
  ]
  const lines = [header.join(",")]
  for (const row of rows) {
    lines.push(
      [
        row.id,
        row.name,
        row.service,
        row.region,
        row.kind,
        row.cron,
        row.intervalLabel,
        row.enabled ? "true" : "false",
        row.lastStatus,
        row.nextRunAt,
        row.avgDurationSec,
      ]
        .map(csvCell)
        .join(",")
    )
  }
  return lines.join("\r\n")
}

function heatmapTone(count: number, maxCount: number): string {
  if (count <= 0 || maxCount <= 0) {
    return "bg-muted/40 text-muted-foreground"
  }
  const ratio = count / maxCount
  if (ratio <= 0.25) return "bg-primary/20 text-foreground"
  if (ratio <= 0.5) return "bg-primary/45 text-foreground"
  if (ratio <= 0.75) return "bg-primary/75 text-primary-foreground"
  return "bg-primary text-primary-foreground"
}

export function SchedulesScreen({
  initial,
  initialPageSize = 20,
}: {
  initial: { items: FleetSchedule[]; heatmap: ScheduleHeatmapCell[] }
  initialPageSize?: number
}) {
  const [params, setParams] = useSearchState(SCHEDULE_FILTER_DEFAULTS)

  // The picture of the week first; the table is the last tab.
  const activeTab: "list" | "heatmap" | "upcoming" =
    params.tab === "list" || params.tab === "upcoming" ? params.tab : "heatmap"

  const activeFilters =
    (params.q ? 1 : 0) + (params.region ? 1 : 0) + (params.kind ? 1 : 0)

  const resetFilters = useCallback(() => {
    setParams({ q: "", region: "", kind: "" })
  }, [setParams])

  const filtered = useMemo(() => {
    const q = params.q.trim().toLowerCase()
    return initial.items.filter((row) => {
      if (
        q &&
        !`${row.name} ${row.service} ${row.cron}`.toLowerCase().includes(q)
      ) {
        return false
      }
      if (params.region && row.region !== params.region) return false
      if (params.kind && row.kind !== params.kind) return false
      return true
    })
  }, [initial.items, params.q, params.region, params.kind])

  const heatmapData = useMemo(() => {
    const grid = new Map<string, number>()
    if (activeFilters === 0) {
      for (const cell of initial.heatmap) {
        grid.set(`${cell.day}:${cell.hour}`, cell.count)
      }
    } else {
      for (const s of filtered) {
        if (!s.enabled) continue
        for (const day of s.dayOfWeek) {
          const key = `${day}:${s.hourUtc}`
          grid.set(key, (grid.get(key) ?? 0) + 1)
        }
      }
    }

    let maxCount = 0
    let totalWeeklyRuns = 0
    let peakDay = 0
    let peakHour = 0
    let peakHourRuns = 0
    const hourTotals = Array.from({ length: 24 }, () => 0)
    const dayTotals = Array.from({ length: 7 }, () => 0)

    for (let day = 0; day < 7; day++) {
      for (let hour = 0; hour < 24; hour++) {
        const count = grid.get(`${day}:${hour}`) ?? 0
        totalWeeklyRuns += count
        hourTotals[hour] += count
        dayTotals[day] += count
        if (count > maxCount) {
          maxCount = count
          peakDay = day
          peakHour = hour
        }
      }
    }

    let busiestHour = 0
    for (let hour = 0; hour < 24; hour++) {
      if (hourTotals[hour] > peakHourRuns) {
        peakHourRuns = hourTotals[hour]
        busiestHour = hour
      }
    }

    let busiestDay = 0
    let busiestDayRuns = 0
    for (let day = 0; day < 7; day++) {
      if (dayTotals[day] > busiestDayRuns) {
        busiestDayRuns = dayTotals[day]
        busiestDay = day
      }
    }

    return {
      grid,
      maxCount,
      totalWeeklyRuns,
      peakDay,
      peakHour,
      busiestHour,
      peakHourRuns,
      busiestDay,
      busiestDayRuns,
    }
  }, [activeFilters, filtered, initial.heatmap])

  const activeCount = useMemo(
    () => filtered.filter((s) => s.enabled).length,
    [filtered]
  )
  const pausedCount = filtered.length - activeCount

  const upcoming = useMemo(
    () =>
      filtered
        .filter((s) => s.enabled)
        .sort((a, b) => a.nextRunAt.localeCompare(b.nextRunAt)),
    [filtered]
  )

  const handleExportCsv = useCallback(() => {
    const csv = buildCsv(filtered)
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement("a")
    anchor.href = url
    anchor.download = "fleet-schedules.csv"
    anchor.style.display = "none"
    document.body.appendChild(anchor)
    anchor.click()
    document.body.removeChild(anchor)
    URL.revokeObjectURL(url)
    toast.add({
      title: `Exported ${plural(filtered.length, "schedule")} to CSV`,
      type: "success",
    })
  }, [filtered])

  const columns = useMemo<Columns<FleetSchedule>>(
    () => [
      {
        accessorKey: "name",
        header: "Schedule",
        enableHiding: false,
        meta: {
          hideable: false,
          priority: 1,
          minWidth: 200,
          wrap: "clamp-2",
        },
        cell: ({ row }) => (
          <NameLine
            mono
            wrap
            trailing={
              !row.original.enabled ? <Tag variant="dashed">Paused</Tag> : null
            }
          >
            {row.original.name}
          </NameLine>
        ),
      },
      {
        accessorKey: "region",
        header: "Region",
        meta: { width: "w-24", priority: 2 },
        cell: ({ row }) => <Tag mono>{row.original.region}</Tag>,
      },
      {
        accessorKey: "kind",
        header: "Kind",
        meta: { width: "w-24", priority: 3 },
        cell: ({ row }) => <Tag>{row.original.kind}</Tag>,
      },
      {
        accessorKey: "cron",
        header: "Cron",
        meta: { width: "w-36", priority: 2 },
        cell: ({ row }) => (
          <span className="font-mono text-xs text-muted-foreground">
            {row.original.cron}
          </span>
        ),
      },
      {
        accessorKey: "intervalLabel",
        header: "Interval",
        meta: { width: "w-28", priority: 3 },
        cell: ({ row }) => (
          <span className="text-muted-foreground">
            {row.original.intervalLabel}
          </span>
        ),
      },
      {
        accessorKey: "lastStatus",
        header: "Last status",
        meta: { width: "w-28", priority: 1 },
        cell: ({ row }) => (
          <StatusBadge
            look={statusOf(FLEET_LEVEL_STATUSES, row.original.lastStatus)}
          />
        ),
      },
      {
        accessorKey: "nextRunAt",
        header: "Next run",
        enableGlobalFilter: false,
        meta: { width: "w-36", align: "end", priority: 2 },
        cell: ({ row }) =>
          row.original.enabled ? (
            <Time
              iso={row.original.nextRunAt}
              className="text-muted-foreground"
            />
          ) : (
            <span className="text-muted-foreground">—</span>
          ),
      },
    ],
    []
  )

  const filterBar = (
    <FilterBar
      active={activeFilters}
      onClear={resetFilters}
      search={
        <SearchInput
          id="demo-schedules-search"
          aria-label="Search schedules"
          value={params.q}
          onChange={(q) => setParams({ q })}
          placeholder="Search schedules"
        />
      }
    >
      <FilterField
        id="demo-schedules-region"
        label="Region"
        active={Boolean(params.region)}
        onClear={() => setParams({ region: "" })}
      >
        <SelectField
          id="demo-schedules-region"
          labelledBy="demo-schedules-region-label"
          icon={<GlobeIcon aria-hidden />}
          value={params.region || null}
          onValueChange={(region) => setParams({ region })}
          options={REGION_OPTIONS}
        />
      </FilterField>
      <FilterField
        id="demo-schedules-kind"
        label="Kind"
        active={Boolean(params.kind)}
        onClear={() => setParams({ kind: "" })}
      >
        <SelectField
          id="demo-schedules-kind"
          labelledBy="demo-schedules-kind-label"
          icon={<LayersIcon aria-hidden />}
          value={params.kind || null}
          onValueChange={(kind) => setParams({ kind })}
          options={KIND_OPTIONS}
        />
      </FilterField>
    </FilterBar>
  )

  return (
    <div className="grid gap-6">
      <PageHeader
        title="Schedules"
        actions={
          <Button
            type="button"
            variant="outline"
            disabled={filtered.length === 0}
            onClick={handleExportCsv}
          >
            <DownloadIcon data-icon="inline-start" aria-hidden />
            Export CSV
          </Button>
        }
      />

      {/* The filters narrow every tab, so they sit above all three. */}
      {filterBar}

      <Tabs
        value={activeTab}
        onValueChange={(next) => {
          if (next === "list" || next === "heatmap" || next === "upcoming") {
            setParams({ tab: next })
          }
        }}
        className="gap-6"
      >
        <TabsList>
          <TabsTrigger value="heatmap">7×24 UTC Heatmap</TabsTrigger>
          <TabsTrigger value="upcoming">Upcoming starts</TabsTrigger>
          <TabsTrigger value="list">List</TabsTrigger>
        </TabsList>

        <TabsContent value="list">
          <DataTable<FleetSchedule>
            id="fleet-schedules-table"
            label="Fleet schedules"
            columns={columns}
            data={filtered}
            filterKey={`${params.q}|${params.region}|${params.kind}`}
            getRowId={scheduleRowId}
            urlState
            columnsKey={SCHEDULES_TABLE_KEY}
            pageSize={initialPageSize}
            empty={
              activeFilters > 0 ? (
                <NoMatches what="schedules" />
              ) : (
                "No schedules configured."
              )
            }
          />
        </TabsContent>

        <TabsContent value="heatmap">
          <div className="grid gap-6">
            <KpiStrip>
              <KpiStripItem
                label="Active schedules"
                value={num(activeCount)}
                period={
                  pausedCount > 0 ? `${num(pausedCount)} paused` : "All enabled"
                }
              />
              <KpiStripItem
                label="Weekly slot runs"
                value={num(heatmapData.totalWeeklyRuns)}
                period="Across 168 UTC slots"
              />
              <KpiStripItem
                label="Busiest UTC hour"
                value={`${String(heatmapData.busiestHour).padStart(2, "0")}:00`}
                period={`${plural(heatmapData.peakHourRuns, "run")} / week`}
              />
              <KpiStripItem
                label="Peak concurrency"
                value={num(heatmapData.maxCount)}
                period={
                  heatmapData.maxCount > 0
                    ? `${DAY_SHORT[heatmapData.peakDay]} ${String(heatmapData.peakHour).padStart(2, "0")}:00 UTC`
                    : "No active slots"
                }
              />
            </KpiStrip>

            <Card>
              <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <CardTitle as="h2">Weekly UTC schedule density</CardTitle>
                <div
                  className="flex items-center gap-1.5 text-xs text-muted-foreground"
                  aria-label="Heatmap intensity legend"
                >
                  <span>0</span>
                  <span
                    className="size-3.5 rounded-xs border border-border bg-muted/40"
                    title="0 scheduled runs"
                  />
                  <span
                    className="size-3.5 rounded-xs bg-primary/20"
                    title="Low density (up to 25% of peak)"
                  />
                  <span
                    className="size-3.5 rounded-xs bg-primary/45"
                    title="Moderate density (26–50% of peak)"
                  />
                  <span
                    className="size-3.5 rounded-xs bg-primary/75"
                    title="High density (51–75% of peak)"
                  />
                  <span
                    className="size-3.5 rounded-xs bg-primary"
                    title={`Peak density (up to ${num(heatmapData.maxCount)} concurrent)`}
                  />
                  <span className="tabular-nums">
                    {num(heatmapData.maxCount)}
                  </span>
                </div>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto pb-1">
                  <div
                    role="grid"
                    aria-label="7 by 24 UTC schedule heatmap"
                    className="grid min-w-170 grid-cols-[3rem_repeat(24,minmax(0,1fr))] gap-1"
                  >
                    <div role="row" className="contents">
                      <div
                        role="columnheader"
                        className="flex items-center text-[0.6875rem] font-medium text-muted-foreground"
                      >
                        UTC
                      </div>
                      {HOURS.map((hour) => (
                        <div
                          key={hour}
                          role="columnheader"
                          className="pb-1 text-center font-mono text-[0.6875rem] text-muted-foreground tabular-nums"
                        >
                          {String(hour).padStart(2, "0")}
                        </div>
                      ))}
                    </div>

                    {DAY_SHORT.map((dayLabel, day) => (
                      <div key={dayLabel} role="row" className="contents">
                        <div
                          role="rowheader"
                          className="flex items-center text-xs font-medium text-muted-foreground"
                        >
                          {dayLabel}
                        </div>
                        {HOURS.map((hour) => {
                          const count =
                            heatmapData.grid.get(`${day}:${hour}`) ?? 0
                          const hourLabel = `${String(hour).padStart(2, "0")}:00 UTC`
                          const label = `${DAY_LONG[day]} ${hourLabel} — ${plural(count, "scheduled run")}`
                          return (
                            <div
                              key={hour}
                              role="gridcell"
                              title={label}
                              aria-label={label}
                              className={cn(
                                "flex h-7 items-center justify-center rounded-sm font-mono text-[0.6875rem] font-medium tabular-nums transition-colors",
                                heatmapTone(count, heatmapData.maxCount)
                              )}
                            >
                              {count > 0 ? count : null}
                            </div>
                          )
                        })}
                      </div>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="upcoming">
          {upcoming.length > 0 ? (
            <CappedList
              id="schedules-upcoming-list"
              aria-label="Upcoming scheduled executions"
              items={upcoming}
              cap={12}
              noun="upcoming starts"
              getKey={(item) => item.id}
              renderItem={(item) => (
                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
                  <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
                    <Time
                      iso={item.nextRunAt}
                      className="w-28 shrink-0 font-mono text-xs text-muted-foreground"
                    />
                    <Tag mono>{item.region}</Tag>
                    <span className="min-w-0 truncate font-mono text-sm font-medium">
                      {item.service}
                    </span>
                    <Tag>{item.kind}</Tag>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className="font-mono text-xs text-muted-foreground">
                      {item.cron}
                    </span>
                    <span className="hidden text-xs text-muted-foreground tabular-nums sm:inline">
                      avg {dur(item.avgDurationSec)}
                    </span>
                    <StatusBadge
                      look={statusOf(FLEET_LEVEL_STATUSES, item.lastStatus)}
                    />
                  </div>
                </div>
              )}
            />
          ) : (
            <EmptyState
              icon={CalendarClockIcon}
              title="No upcoming starts"
              description={
                activeFilters > 0
                  ? "No active schedules match the current filters."
                  : "All schedules are currently paused."
              }
            />
          )}
        </TabsContent>
      </Tabs>
    </div>
  )
}
