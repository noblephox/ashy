"use client"

import {
  useCallback,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react"
import {
  CalendarClockIcon,
  DownloadIcon,
  GlobeIcon,
  ShapesIcon,
  XIcon,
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
import { levelRank } from "@/app/demo/_lib/levels"
import { CappedList } from "@/components/kit/capped-list"
import { DataTable, type Columns } from "@/components/kit/data-table"
import { FilterBar, FilterField, Filtered } from "@/components/kit/filter-bar"
import { CardStack } from "@/components/kit/layout"
import { MultiSelect } from "@/components/kit/multi-select"
import { NameLine } from "@/components/kit/name-line"
import { PageHeader } from "@/components/kit/page-header"
import { SearchInput } from "@/components/kit/search-input"
import { EmptyState, NoMatches } from "@/components/kit/states"
import { StatusBadge, statusOf } from "@/components/kit/status-badge"
import { Tag } from "@/components/kit/tag"
import { Time } from "@/components/kit/time"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { toast } from "@/components/ui/toast"
import { useSearchState } from "@/hooks/use-search-state"
import { facet, picksOf } from "@/lib/facets"
import { DASH, dur, num, plural } from "@/lib/format"
import { ChartCard } from "@/components/widgets/chart-card"
import { KpiStrip, KpiStripItem } from "@/components/widgets/kpi-strip"
import { CARD_BLEED, CARD_INSET } from "@/components/widgets/ranked-list"
import { cn } from "@/lib/utils"

const SCHEDULE_FILTER_DEFAULTS = {
  tab: "heatmap",
  q: "",
  region: "",
  kind: "",
  page: "1",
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

const KIND_OPTIONS = SERVICE_KINDS.map((kind) => ({
  value: kind,
  label: kind[0].toUpperCase() + kind.slice(1),
}))

const scheduleRowId = (row: FleetSchedule) => row.id

const SCHEDULE_SORT_OPTIONS = [
  { value: "none", label: "Default" },
  { value: "nextRunAt", label: "Soonest run" },
  { value: "-nextRunAt", label: "Latest run" },
  { value: "name", label: "Schedule (A–Z)" },
  { value: "-name", label: "Schedule (Z–A)" },
  { value: "region", label: "Region (A–Z)" },
  { value: "kind", label: "Kind (A–Z)" },
  { value: "lastStatus", label: "Last level" },
]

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
        row.enabled ? row.nextRunAt : "",
        row.avgDurationSec,
      ]
        .map(csvCell)
        .join(",")
    )
  }
  return lines.join("\r\n")
}

const HEAT_EMPTY =
  "bg-foreground/[0.045] ring-1 ring-inset ring-foreground/[0.05] text-muted-foreground"

/** The cells' tones, quietest first: the charts' ink, thin enough for normal
 *  text on top in every theme. */
const HEAT = [
  "bg-chart-value/20 dark:bg-chart-value/12 ring-1 ring-inset ring-foreground/[0.05]",
  "bg-chart-value/32 dark:bg-chart-value/20 ring-1 ring-inset ring-foreground/[0.05]",
  "bg-chart-value/44 dark:bg-chart-value/28 ring-1 ring-inset ring-foreground/[0.05]",
  "bg-chart-value/56 dark:bg-chart-value/36 ring-1 ring-inset ring-foreground/[0.05]",
] as const

function heatmapTone(count: number, maxCount: number): string {
  if (count <= 0 || maxCount <= 0) {
    return HEAT_EMPTY
  }
  const ratio = count / maxCount
  if (ratio <= 0.25) return HEAT[0]
  if (ratio <= 0.5) return HEAT[1]
  if (ratio <= 0.75) return HEAT[2]
  return HEAT[3]
}

export function SchedulesScreen({
  initial,
  initialPageSize = 20,
}: {
  initial: { items: FleetSchedule[]; heatmap: ScheduleHeatmapCell[] }
  initialPageSize?: number
}) {
  const [params, setParams] = useSearchState(SCHEDULE_FILTER_DEFAULTS)
  const [selectedSlot, setSelectedSlot] = useState<{
    day: number
    hour: number
  } | null>(null)
  const filterKey = `${params.q.trim()}|${params.region}|${params.kind}`
  const [seenFilterKey, setSeenFilterKey] = useState(filterKey)
  if (seenFilterKey !== filterKey) {
    setSeenFilterKey(filterKey)
    setSelectedSlot(null)
  }

  // The picture of the week first; the table is the last tab.
  const activeTab: "list" | "heatmap" | "upcoming" =
    params.tab === "list" || params.tab === "upcoming" ? params.tab : "heatmap"

  const activeFilters =
    (params.q.trim() ? 1 : 0) + (params.region ? 1 : 0) + (params.kind ? 1 : 0)

  const updateFilters = useCallback(
    (next: Partial<Record<"q" | "region" | "kind", string>>) => {
      // List's DataTable resets page=1 itself when mounted; on Week/Upcoming it
      // is unmounted, so clear any stale ?page= in the URL here.
      setParams(activeTab === "list" ? next : { ...next, page: "1" })
    },
    [activeTab, setParams]
  )

  const resetFilters = useCallback(() => {
    updateFilters({ q: "", region: "", kind: "" })
  }, [updateFilters])

  const regions = picksOf(params.region)
  const kinds = picksOf(params.kind)
  const { rows: filtered, counts } = useMemo(() => {
    const q = params.q.trim().toLowerCase()
    return facet(
      initial.items.filter((row) =>
        `${row.name} ${row.service} ${row.cron}`.toLowerCase().includes(q)
      ),
      {
        region: { picked: picksOf(params.region), of: (row) => row.region },
        kind: { picked: picksOf(params.kind), of: (row) => row.kind },
      }
    )
  }, [initial.items, params.q, params.region, params.kind])

  const heatmapData = useMemo(() => {
    const grid = new Map<string, number>()
    const slots = new Map<string, FleetSchedule[]>()
    for (const s of filtered) {
      if (!s.enabled) continue
      for (const day of s.dayOfWeek) {
        const key = `${day}:${s.hourUtc}`
        const list = slots.get(key)
        if (list) list.push(s)
        else slots.set(key, [s])
      }
    }
    if (activeFilters === 0) {
      for (const cell of initial.heatmap) {
        grid.set(`${cell.day}:${cell.hour}`, cell.count)
      }
    } else {
      for (const [key, list] of slots) {
        grid.set(key, list.length)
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
      slots,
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

  const activeSlotSchedules = selectedSlot
    ? (heatmapData.slots.get(`${selectedSlot.day}:${selectedSlot.hour}`) ?? [])
    : []
  const activeSlot =
    selectedSlot && activeSlotSchedules.length > 0 ? selectedSlot : null

  // The week is one Tab stop (roving tabindex): the arrows move between its
  // busy hours, Home / End to the ends of the day; an open slot follows.
  const [heatCursor, setHeatCursor] = useState<{
    day: number
    hour: number
  } | null>(null)
  const heatGridRef = useRef<HTMLDivElement>(null)
  const isBusy = (day: number, hour: number) =>
    (heatmapData.grid.get(`${day}:${hour}`) ?? 0) > 0
  const firstBusy = (() => {
    for (let day = 0; day < DAY_SHORT.length; day++)
      for (const hour of HOURS) if (isBusy(day, hour)) return { day, hour }
    return null
  })()
  const cursor =
    heatCursor && isBusy(heatCursor.day, heatCursor.hour)
      ? heatCursor
      : (activeSlot ?? firstBusy)
  const onHeatKey = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (!cursor || event.altKey || event.metaKey || event.ctrlKey) return
    if (event.key === "Escape" && activeSlot) {
      event.preventDefault()
      setSelectedSlot(null)
      return
    }
    const steps: Record<string, [number, number]> = {
      ArrowRight: [0, 1],
      ArrowLeft: [0, -1],
      ArrowDown: [1, 0],
      ArrowUp: [-1, 0],
    }
    let next: { day: number; hour: number } | null = null
    if (event.key === "Home" || event.key === "End") {
      const row = HOURS.filter((hour) => isBusy(cursor.day, hour))
      const hour = event.key === "Home" ? row[0] : row[row.length - 1]
      if (hour !== undefined) next = { day: cursor.day, hour }
    } else if (steps[event.key]) {
      const [dd, dh] = steps[event.key]
      let { day, hour } = cursor
      for (;;) {
        day += dd
        hour += dh
        if (day < 0 || day >= DAY_SHORT.length || hour < 0 || hour >= 24) break
        if (isBusy(day, hour)) {
          next = { day, hour }
          break
        }
      }
    } else return
    event.preventDefault()
    if (!next) return
    setHeatCursor(next)
    if (activeSlot) setSelectedSlot(next)
    event.currentTarget
      .querySelector<HTMLElement>(`[data-heat="${next.day}:${next.hour}"]`)
      ?.focus()
  }
  const clearSelectedSlot = () => {
    const target = activeSlot ?? cursor
    setSelectedSlot(null)
    if (target) {
      heatGridRef.current
        ?.querySelector<HTMLElement>(
          `[data-heat="${target.day}:${target.hour}"]`
        )
        ?.focus()
    }
  }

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
        meta: { width: "fit", priority: 2 },
        cell: ({ row }) => <Tag mono>{row.original.region}</Tag>,
      },
      {
        accessorKey: "kind",
        header: "Kind",
        meta: { width: "fit", priority: 3 },
        cell: ({ row }) => <Tag>{row.original.kind}</Tag>,
      },
      {
        accessorKey: "cron",
        header: "Cron",
        meta: { width: "fit", priority: 2 },
        cell: ({ row }) => (
          <span className="font-mono text-xs text-muted-foreground">
            {row.original.cron}
          </span>
        ),
      },
      {
        accessorKey: "intervalLabel",
        header: "Interval",
        meta: { width: "fit", priority: 3 },
        cell: ({ row }) => (
          <span className="text-muted-foreground">
            {row.original.intervalLabel}
          </span>
        ),
      },
      {
        accessorKey: "lastStatus",
        header: "Last level",
        sortFn: (a, b) =>
          levelRank(a.original.lastStatus) - levelRank(b.original.lastStatus),
        meta: { width: "fit", priority: 1 },
        cell: ({ row }) => (
          <StatusBadge
            look={statusOf(FLEET_LEVEL_STATUSES, row.original.lastStatus)}
          />
        ),
      },
      {
        id: "nextRunAt",
        accessorFn: (row) => (row.enabled ? row.nextRunAt : undefined),
        header: "Next run",
        enableGlobalFilter: false,
        sortUndefined: "last",
        meta: { width: "fit", align: "end", priority: 2 },
        cell: ({ row }) =>
          row.original.enabled ? (
            <Time
              iso={row.original.nextRunAt}
              className="text-muted-foreground"
            />
          ) : (
            <span className="text-muted-foreground">{DASH}</span>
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
          onChange={(q) => updateFilters({ q })}
          placeholder="Search schedules"
        />
      }
    >
      <FilterField
        id="demo-schedules-region"
        label="Region"
        active={regions.length > 0}
        onClear={() => updateFilters({ region: "" })}
      >
        <MultiSelect
          id="demo-schedules-region"
          labelledBy="demo-schedules-region-label"
          icon={<GlobeIcon aria-hidden />}
          value={regions}
          onChange={(next) => updateFilters({ region: next.join(",") })}
          options={FLEET_REGIONS.map((region) => ({
            value: region,
            label: region,
            count: counts.region[region] ?? 0,
          }))}
        />
      </FilterField>
      <FilterField
        id="demo-schedules-kind"
        label="Kind"
        active={kinds.length > 0}
        onClear={() => updateFilters({ kind: "" })}
      >
        <MultiSelect
          id="demo-schedules-kind"
          labelledBy="demo-schedules-kind-label"
          icon={<ShapesIcon aria-hidden />}
          value={kinds}
          onChange={(next) => updateFilters({ kind: next.join(",") })}
          options={KIND_OPTIONS.map((option) => ({
            ...option,
            count: counts.kind[option.value] ?? 0,
          }))}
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

      {/* The tabs stand over what they switch, the filters between the two
          (they narrow every view). */}
      <Tabs
        value={activeTab}
        onValueChange={(next) => {
          if (next === "list" || next === "heatmap" || next === "upcoming") {
            setParams({ tab: next })
          }
        }}
      >
        <TabsList>
          <TabsTrigger value="heatmap">Week</TabsTrigger>
          <TabsTrigger value="upcoming">Upcoming</TabsTrigger>
          <TabsTrigger value="list">List</TabsTrigger>
        </TabsList>
        <Filtered by={filterBar}>
          <TabsContent value="list">
            <DataTable<FleetSchedule>
              id="fleet-schedules-table"
              label="Fleet schedules"
              columns={columns}
              data={filtered}
              filterKey={filterKey}
              getRowId={scheduleRowId}
              urlState
              sortOptions={SCHEDULE_SORT_OPTIONS}
              steady
              columnsKey={SCHEDULES_TABLE_KEY}
              pageSize={initialPageSize}
              empty={
                activeFilters > 0 ? (
                  <NoMatches what="schedules" />
                ) : (
                  <EmptyState
                    icon={CalendarClockIcon}
                    title="No schedules configured"
                    description="Configured cron jobs and their next run times will appear here."
                  />
                )
              }
            />
          </TabsContent>

          <TabsContent value="heatmap">
            {filtered.length === 0 ? (
              activeFilters > 0 ? (
                <NoMatches what="schedules" />
              ) : (
                <EmptyState
                  icon={CalendarClockIcon}
                  title="No schedules configured"
                  description="Configured cron jobs and their weekly run cadence will appear here."
                />
              )
            ) : (
              <CardStack>
                <KpiStrip>
                  <KpiStripItem
                    label="Active schedules"
                    value={num(activeCount)}
                    period={
                      pausedCount > 0
                        ? `${num(pausedCount)} paused`
                        : "All enabled"
                    }
                  />
                  <KpiStripItem
                    label="Runs per week"
                    value={num(heatmapData.totalWeeklyRuns)}
                    period={`About ${num(Math.round(heatmapData.totalWeeklyRuns / 7))} a day`}
                  />
                  <KpiStripItem
                    label="Busiest hour (UTC)"
                    tone={heatmapData.peakHourRuns > 0 ? undefined : "muted"}
                    value={
                      heatmapData.peakHourRuns > 0
                        ? `${String(heatmapData.busiestHour).padStart(2, "0")}:00`
                        : DASH
                    }
                    period={
                      heatmapData.peakHourRuns > 0
                        ? `${plural(heatmapData.peakHourRuns, "run")} a week`
                        : "No runs"
                    }
                  />
                  <KpiStripItem
                    label="Most at once"
                    value={num(heatmapData.maxCount)}
                    period={
                      heatmapData.maxCount > 0
                        ? `${DAY_SHORT[heatmapData.peakDay]} ${String(heatmapData.peakHour).padStart(2, "0")}:00 UTC`
                        : "No runs"
                    }
                  />
                </KpiStrip>

                <ChartCard
                  title="Runs by hour (UTC)"
                  action={
                    <div
                      className="flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground"
                      aria-label="Runs in an hour, from none to the most"
                    >
                      <span>0</span>
                      <span
                        className={cn("size-3.5 rounded-xs", HEAT_EMPTY)}
                        title="0 scheduled runs"
                      />
                      <span
                        className={cn("size-3.5 rounded-xs", HEAT[0])}
                        title="Up to 25% of the busiest hour"
                      />
                      <span
                        className={cn("size-3.5 rounded-xs", HEAT[1])}
                        title="26–50% of the busiest hour"
                      />
                      <span
                        className={cn("size-3.5 rounded-xs", HEAT[2])}
                        title="51–75% of the busiest hour"
                      />
                      <span
                        className={cn("size-3.5 rounded-xs", HEAT[3])}
                        title={`Most at once (up to ${num(heatmapData.maxCount)})`}
                      />
                      <span className="tabular-nums">
                        {num(heatmapData.maxCount)}
                      </span>
                    </div>
                  }
                >
                  {/* The whole week fits at any width: where the cells are too
                    narrow for a number they show the tone alone, and the
                    hours are named every six. */}
                  <div className="@container pb-1">
                    <div
                      ref={heatGridRef}
                      role="grid"
                      aria-label="Runs by day and hour, UTC"
                      onKeyDown={onHeatKey}
                      className="grid grid-cols-[2rem_repeat(24,minmax(0,1fr))] gap-0.5 @2xl:grid-cols-[3rem_repeat(24,minmax(0,1fr))] @2xl:gap-1"
                    >
                      <div role="row" className="contents">
                        <div
                          role="columnheader"
                          className="h-4 pb-1 text-xs leading-none text-muted-foreground @2xl:h-auto"
                        >
                          UTC
                        </div>
                        {HOURS.map((hour) => (
                          <div
                            key={hour}
                            role="columnheader"
                            className="relative h-4 min-w-0 pb-1 text-xs leading-none text-muted-foreground tabular-nums @2xl:h-auto @2xl:text-center"
                          >
                            <span
                              className={cn(
                                hour % 6 === 0
                                  ? "absolute top-0 left-0 whitespace-nowrap @2xl:static"
                                  : "sr-only @2xl:not-sr-only"
                              )}
                            >
                              {String(hour).padStart(2, "0")}
                            </span>
                          </div>
                        ))}
                      </div>

                      {DAY_SHORT.map((dayLabel, day) => (
                        <div key={dayLabel} role="row" className="contents">
                          <div
                            role="rowheader"
                            className="flex items-center text-xs text-muted-foreground"
                          >
                            {dayLabel}
                          </div>
                          {HOURS.map((hour) => {
                            const count =
                              heatmapData.grid.get(`${day}:${hour}`) ?? 0
                            const hourLabel = `${String(hour).padStart(2, "0")}:00 UTC`
                            const label = `${DAY_LONG[day]} ${hourLabel} — ${plural(count, "scheduled run")}`
                            const isSelected =
                              activeSlot?.day === day &&
                              activeSlot?.hour === hour
                            return (
                              <div key={hour} role="gridcell">
                                {count > 0 ? (
                                  <button
                                    type="button"
                                    data-heat={`${day}:${hour}`}
                                    tabIndex={
                                      cursor?.day === day &&
                                      cursor?.hour === hour
                                        ? 0
                                        : -1
                                    }
                                    onFocus={() => setHeatCursor({ day, hour })}
                                    title={label}
                                    aria-label={label}
                                    aria-pressed={isSelected}
                                    onClick={() =>
                                      setSelectedSlot((cur) =>
                                        cur &&
                                        cur.day === day &&
                                        cur.hour === hour
                                          ? null
                                          : { day, hour }
                                      )
                                    }
                                    className={cn(
                                      "flex h-6 w-full cursor-pointer items-center justify-center rounded-xs text-xs font-medium tabular-nums transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring @2xl:h-7 @2xl:rounded-sm",
                                      heatmapTone(count, heatmapData.maxCount),
                                      !isSelected &&
                                        "hover:ring-1 hover:ring-foreground/35",
                                      isSelected && "ring-2 ring-ring"
                                    )}
                                  >
                                    <span className="hidden @2xl:inline">
                                      {count}
                                    </span>
                                  </button>
                                ) : (
                                  <div
                                    title={label}
                                    aria-label={label}
                                    className={cn(
                                      "flex h-6 items-center justify-center rounded-xs text-xs font-medium tabular-nums @2xl:h-7 @2xl:rounded-sm",
                                      heatmapTone(0, heatmapData.maxCount)
                                    )}
                                  />
                                )}
                              </div>
                            )
                          })}
                        </div>
                      ))}
                    </div>
                  </div>

                  {activeSlot ? (
                    <div
                      key={`${activeSlot.day}:${activeSlot.hour}`}
                      data-slot="heatmap-slot-detail"
                      onKeyDown={(event) => {
                        if (event.key === "Escape") {
                          event.preventDefault()
                          clearSelectedSlot()
                        }
                      }}
                      className="mt-3 grid animate-in gap-2 border-t pt-3 duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] fade-in-0 slide-in-from-top-1 motion-reduce:animate-none"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-medium text-foreground tabular-nums">
                          {DAY_LONG[activeSlot.day]}{" "}
                          {String(activeSlot.hour).padStart(2, "0")}:00 UTC{" "}
                          <span className="font-normal text-muted-foreground">
                            (
                            {plural(
                              activeSlotSchedules.length,
                              "scheduled run"
                            )}
                            )
                          </span>
                        </p>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          aria-label="Clear selected slot"
                          onClick={clearSelectedSlot}
                        >
                          <XIcon aria-hidden />
                        </Button>
                      </div>
                      <ul
                        className={cn(
                          "grid divide-y border-t text-sm",
                          CARD_BLEED
                        )}
                      >
                        {activeSlotSchedules.map((item) => (
                          <li
                            key={item.id}
                            className={cn(
                              "flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2.5",
                              CARD_INSET
                            )}
                          >
                            <div className="flex min-w-0 items-center gap-2">
                              <span className="truncate font-mono font-medium">
                                {item.service}
                              </span>
                              <Tag mono>{item.region}</Tag>
                              <Tag>{item.kind}</Tag>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-xs text-muted-foreground">
                                {item.cron}
                              </span>
                              <StatusBadge
                                look={statusOf(
                                  FLEET_LEVEL_STATUSES,
                                  item.lastStatus
                                )}
                              />
                            </div>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </ChartCard>
              </CardStack>
            )}
          </TabsContent>

          <TabsContent value="upcoming">
            {upcoming.length > 0 ? (
              // The rows' own width decides: columns, or the phone's two lines.
              <div className="@container/upcoming">
                <CappedList
                  id="schedules-upcoming-list"
                  aria-label="Upcoming scheduled executions"
                  items={upcoming}
                  cap={12}
                  noun="upcoming starts"
                  getKey={(item) => item.id}
                  renderItem={(item) => (
                    // One line whose columns line up from row to row; on a phone
                    // two: what starts over when.
                    <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-2 gap-y-1 px-4 py-3 @xl/upcoming:grid-cols-[7rem_5rem_minmax(0,1fr)_6rem_5.5rem] @xl/upcoming:gap-x-3 @3xl/upcoming:grid-cols-[7rem_5rem_minmax(0,1fr)_6rem_5.5rem_5.5rem]">
                      <div className="col-start-1 row-start-2 flex min-w-0 items-center gap-2 @xl/upcoming:contents">
                        <Time
                          iso={item.nextRunAt}
                          className="shrink-0 text-xs text-muted-foreground @xl/upcoming:col-start-1 @xl/upcoming:row-start-1"
                        />
                        <span className="flex @xl/upcoming:col-start-2 @xl/upcoming:row-start-1">
                          <Tag mono>{item.region}</Tag>
                        </span>
                      </div>
                      <div className="col-span-2 col-start-1 row-start-1 flex min-w-0 items-center gap-2 @xl/upcoming:col-span-1 @xl/upcoming:col-start-3 @xl/upcoming:gap-3">
                        <span className="min-w-0 truncate font-mono text-sm font-medium">
                          {item.service}
                        </span>
                        <span className="flex @xl/upcoming:hidden @min-[40rem]/upcoming:flex">
                          <Tag>{item.kind}</Tag>
                        </span>
                      </div>
                      <div className="col-span-2 col-start-2 row-start-2 flex items-center justify-end gap-3 @xl/upcoming:contents">
                        <span className="font-mono text-xs text-muted-foreground @xl/upcoming:col-start-4 @xl/upcoming:row-start-1">
                          {item.cron}
                        </span>
                        <span className="hidden text-xs text-muted-foreground tabular-nums @3xl/upcoming:col-start-5 @3xl/upcoming:row-start-1 @3xl/upcoming:inline">
                          avg {dur(item.avgDurationSec)}
                        </span>
                      </div>
                      <div className="col-start-3 row-start-1 justify-self-end @xl/upcoming:-col-start-2 @xl/upcoming:justify-self-end">
                        <StatusBadge
                          look={statusOf(FLEET_LEVEL_STATUSES, item.lastStatus)}
                        />
                      </div>
                    </div>
                  )}
                />
              </div>
            ) : activeFilters > 0 ? (
              <NoMatches what="upcoming starts" />
            ) : (
              <EmptyState
                icon={CalendarClockIcon}
                title="No upcoming starts"
                description="All schedules are currently paused."
              />
            )}
          </TabsContent>
        </Filtered>
      </Tabs>
    </div>
  )
}
