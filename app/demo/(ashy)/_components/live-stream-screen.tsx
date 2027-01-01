"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { GlobeIcon, PauseIcon, PlayIcon, RadioIcon, SignalIcon } from "lucide-react"

import { fleetApi } from "@/app/demo/_lib/fleet-api"
import { STREAM_TABLE_KEY } from "@/app/demo/_lib/fleet-entities"
import {
  FLEET_REGIONS,
  type LiveTelemetryRow,
  type StreamSeverity,
} from "@/app/demo/_lib/fleet-types"
import {
  EVENT_LEVELS,
  EVENT_LEVELS_WORST_FIRST,
  LEVELS,
  levelColor,
  levelOptions,
  levelRank,
} from "@/app/demo/_lib/levels"
import { CopyButton } from "@/components/kit/copy-button"
import { CutText } from "@/components/kit/cut-text"
import { type Columns, DataTable } from "@/components/kit/data-table"
import { Definition, DefinitionList } from "@/components/kit/definition"
import { FilterBar, Filtered, FilterField } from "@/components/kit/filter-bar"
import { MainAside } from "@/components/kit/layout"
import { MultiSelect } from "@/components/kit/multi-select"
import { NameLine } from "@/components/kit/name-line"
import { PageHeader } from "@/components/kit/page-header"
import { DEFAULT_PAGE_SIZE } from "@/components/kit/pager"
import { PhoneRow } from "@/components/kit/phone-row"
import { SearchInput } from "@/components/kit/search-input"
import { EmptyState, ErrorState, NoMatches } from "@/components/kit/states"
import { FIGURE } from "@/components/kit/stat"
import { StatusBadge, statusOf } from "@/components/kit/status-badge"
import { Tag } from "@/components/kit/tag"
import { Time } from "@/components/kit/time"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  CodeBlock,
  CodeBlockActions,
  CodeBlockContent,
  CodeBlockHeader,
  CodeBlockTitle,
} from "@/components/ui/code-block"
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Separator } from "@/components/ui/separator"
import { useSearchState } from "@/hooks/use-search-state"
import {
  LiveDot,
  PulseBars,
  TickerNumber,
  Waveform,
} from "@/components/widgets/live"
import { ShareBar } from "@/components/widgets/share-bar"
import { useReducedMotion } from "@/components/widgets/sparkline"
import { describeError } from "@/lib/api"
import { facet, picksOf } from "@/lib/facets"
import { formatNumber, plural, withUnit } from "@/lib/format"
import { cn } from "@/lib/utils"
import { DEFAULT_SORT, sortOption } from "@/lib/sort-options"

const MAX_CLIENT_ROWS = 200

const telemetryRowId = (row: LiveTelemetryRow) => row.id
const telemetryRowLabel = (row: LiveTelemetryRow) =>
  `Inspect ${row.service} ${row.traceId}`

const TELEMETRY_SORT_OPTIONS = [
  DEFAULT_SORT,
  sortOption("-at", "Time", "time"),
  sortOption("at", "Time", "time"),
  sortOption("-latencyMs", "Latency", "number"),
  sortOption("latencyMs", "Latency", "number"),
  sortOption("service", "Service"),
  sortOption("-service", "Service"),
  sortOption("severity", "Level", "level"),
  sortOption("-code", "Code", "number"),
]

/** The live figures in one low strip with hairlines between, so the table
 *  starts high on the page. One column on a phone. */
function LiveStrip({ children }: { children: React.ReactNode }) {
  return (
    <div className="@container/live min-w-0">
      <div className="surface-divided grid-cols-1 @2xl/live:grid-cols-2 @4xl/live:grid-cols-3 @2xl/live:[&>:last-child]:col-span-2 @4xl/live:[&>:last-child]:col-span-1">
        {children}
      </div>
    </div>
  )
}

/** One figure of the strip, its small chart on its right. */
function LiveFigure({
  label,
  value,
  unit,
  caption,
  children,
}: {
  label: string
  value: number
  unit: string
  caption: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <div className="flex min-w-0 items-end justify-between gap-4 px-(--strip-px) py-(--strip-py)">
      <div className="flex shrink-0 flex-col gap-2">
        <div className="kicker">{label}</div>
        <div className="flex items-baseline gap-1.5">
          <TickerNumber value={value} className={cn(FIGURE, "leading-none")} />
          <span className="text-sm leading-none text-muted-foreground tabular-nums">
            {unit}
          </span>
        </div>
        <div className="flex items-center gap-1 text-xs text-muted-foreground tabular-nums">
          {caption}
        </div>
      </div>
      <div className="max-w-56 min-w-0 flex-1">{children}</div>
    </div>
  )
}

/** Isolated live-ticking telemetry strip so 1.2s cursor advances never re-render the 200-row DataTable or inspector. */
function TelemetryLiveStrip({
  rows,
  paused,
}: {
  rows: readonly LiveTelemetryRow[]
  paused: boolean
}) {
  const [cursor, setCursor] = useState(0)
  useEffect(() => {
    if (paused || rows.length === 0) return
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") {
        setCursor((at) => at + 1)
      }
    }, 1200)
    return () => clearInterval(timer)
  }, [paused, rows.length])

  const summary = useMemo(() => {
    let maxLatency = 100
    const byLevel: Record<StreamSeverity, number> = {
      ok: 0,
      info: 0,
      warn: 0,
      danger: 0,
    }
    const len = Math.min(MAX_CLIENT_ROWS, rows.length)
    for (let i = 0; i < len; i++) {
      const row = rows[i]
      if (row.latencyMs > maxLatency) maxLatency = row.latencyMs
      byLevel[row.severity]++
    }
    return {
      maxLatency,
      total: len,
      noisy: byLevel.warn + byLevel.danger,
      critical: byLevel.danger,
      levels: EVENT_LEVELS.map((severity) => ({
        severity,
        n: byLevel[severity],
      })),
    }
  }, [rows])

  const live = useMemo(() => {
    const n = rows.length
    const recentLen = Math.min(48, n)
    const latency = new Array<number>(recentLen)
    for (let i = 0; i < recentLen; i++) {
      latency[i] = rows[(cursor + i) % n].latencyMs
    }
    const newest = cursor + MAX_CLIENT_ROWS - 1
    const buckets = new Array<number>(25)
    for (let b = 0; b < 25; b++) {
      const start = (Math.floor(newest / 8) - 24 + b) * 8
      let noisy = 0
      for (let at = start; at < start + 8 && at <= newest; at++) {
        const severity = rows[at % (n || 1)]?.severity
        if (severity === "warn" || severity === "danger") noisy++
      }
      buckets[b] = noisy
    }
    return {
      latency,
      now: latency[recentLen - 1] ?? 0,
      buckets,
    }
  }, [rows, cursor])

  return (
    <LiveStrip>
      <LiveFigure
        label="Warning or critical"
        value={summary.noisy}
        unit={`of ${formatNumber(summary.total)}`}
        caption={
          <>
            <LiveDot paused={paused} /> · Last {plural(summary.total, "event")}
          </>
        }
      >
        <PulseBars
          values={live.buckets}
          max={Math.max(4, ...live.buckets)}
          quietZero
          summary={`Warning or critical events in each 8, over the last ${formatNumber(summary.total)}.`}
          className="h-14"
        />
      </LiveFigure>
      <LiveFigure
        label="Latency"
        value={live.now}
        unit="ms"
        caption={`Last ${plural(live.latency.length, "event")}`}
      >
        <Waveform
          values={live.latency}
          domain={[0, summary.maxLatency]}
          summary={`Latency of the last ${plural(live.latency.length, "event")}.`}
          className="h-14"
        />
      </LiveFigure>
      <LiveFigure
        label="Events by level"
        value={summary.critical}
        unit={LEVELS.danger.label.toLowerCase()}
        caption={`Last ${plural(summary.total, "event")}`}
      >
        <ShareBar
          summary={summary.levels
            .map(
              (level) =>
                `${LEVELS[level.severity].label} ${formatNumber(level.n)}`
            )
            .join(", ")}
          parts={summary.levels.map((level) => ({
            key: level.severity,
            label: `${LEVELS[level.severity].label} ${formatNumber(level.n)}`,
            share: level.n,
            color: levelColor(level.severity),
          }))}
        />
      </LiveFigure>
    </LiveStrip>
  )
}

/** What the inspector says of an event, in the card and in the dialog. */
function EventDetails({ event }: { event: LiveTelemetryRow }) {
  return (
    <>
      <div
        data-badge-size="regular"
        className="flex flex-wrap items-center gap-2"
      >
        <StatusBadge look={statusOf(LEVELS, event.severity)} />
        <Tag mono>{event.region}</Tag>
        <Tag mono>HTTP {event.code}</Tag>
      </div>

      <DefinitionList columns={2}>
        <Definition label="Service" mono valueClassName="font-medium">
          {event.service}
        </Definition>
        <Definition label="Trace ID" mono>
          <span className="inline-flex max-w-full min-w-0 items-center gap-1.5">
            <CutText>{event.traceId}</CutText>
            <CopyButton value={event.traceId} label="trace ID" size="icon-xs" />
          </span>
        </Definition>
        <Definition label="Latency" valueClassName="tabular-nums">
          {withUnit(event.latencyMs, "ms")}
        </Definition>
        <Definition label="Time">
          <Time iso={event.at} />
        </Definition>
        <Definition label="Message" span>
          {event.message}
        </Definition>
      </DefinitionList>

      <Separator />

      <CodeBlock size="sm">
        <CodeBlockHeader>
          <CodeBlockTitle translate="no">payload.json</CodeBlockTitle>
          <CodeBlockActions>
            <CopyButton
              value={event.payload}
              label="JSON payload"
              size="icon-xs"
            />
          </CodeBlockActions>
        </CodeBlockHeader>
        <CodeBlockContent lineNumbers wrap>
          {event.payload}
        </CodeBlockContent>
      </CodeBlock>
    </>
  )
}

export function LiveStreamScreen({
  initial,
}: {
  initial: { items: LiveTelemetryRow[]; total: number }
}) {
  const [rows, setRows] = useState<LiveTelemetryRow[]>(() =>
    initial.items.slice(0, MAX_CLIENT_ROWS)
  )
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // Filters live in the URL, so reload, Back and a shared link keep them.
  const [params, setParams] = useSearchState({
    q: "",
    level: "",
    region: "",
    inspect: "",
  })
  const q = params.q.trim()
  const severities = useMemo(() => picksOf(params.level), [params.level])
  const regions = useMemo(() => picksOf(params.region), [params.region])
  const setQ = (next: string) => setParams({ q: next })
  const setRegions = (next: string[]) => setParams({ region: next.join(",") })
  const setSeverities = (next: string[]) => setParams({ level: next.join(",") })
  const [selectedId, setSelectedId] = useState<string | null>(
    params.inspect || null
  )
  const [seenInspect, setSeenInspect] = useState(params.inspect)
  if (params.inspect !== seenInspect) {
    setSeenInspect(params.inspect)
    if (params.inspect) setSelectedId(params.inspect)
  }
  const [firstVisibleId, setFirstVisibleId] = useState<string | null>(null)
  const handleFirstRowChange = useCallback((row: LiveTelemetryRow | null) => {
    setFirstVisibleId(row?.id ?? null)
  }, [])
  // Without room beside the list the inspector is a dialog (MainAside below).
  const inspectorRef = useRef<HTMLDivElement>(null)
  const dialogBodyRef = useRef<HTMLDivElement>(null)
  const [inDialog, setInDialog] = useState(false)
  useEffect(() => {
    const aside = inspectorRef.current?.closest("aside")
    if (!aside) return
    const look = () => setInDialog(getComputedStyle(aside).display === "none")
    look()
    if (typeof ResizeObserver === "undefined") return
    const observer = new ResizeObserver(look)
    observer.observe(aside)
    return () => observer.disconnect()
  }, [])
  const requestSeq = useRef(0)

  const refresh = useCallback(async () => {
    const seq = ++requestSeq.current
    setLoading(true)
    try {
      const next = await fleetApi.telemetry()
      if (seq === requestSeq.current) {
        setRows(next.items.slice(0, MAX_CLIENT_ROWS))
        setError(null)
      }
    } catch (err) {
      if (seq === requestSeq.current) setError(describeError(err))
    } finally {
      if (seq === requestSeq.current) setLoading(false)
    }
  }, [])

  const reducedMotion = useReducedMotion()
  const [pausedOverride, setPausedOverride] = useState<boolean | null>(null)
  const paused = pausedOverride ?? reducedMotion

  const { rows: filtered, counts } = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return facet(
      rows.filter((row) =>
        `${row.service} ${row.traceId} ${row.message} ${row.code}`
          .toLowerCase()
          .includes(needle)
      ),
      {
        level: { picked: severities, of: (row) => row.severity },
        region: { picked: regions, of: (row) => row.region },
      }
    )
  }, [rows, q, regions, severities])

  const selectedRow = useMemo(
    () =>
      selectedId ? (filtered.find((r) => r.id === selectedId) ?? null) : null,
    [filtered, selectedId]
  )
  if (selectedId !== null && selectedRow === null) {
    setSelectedId(null)
  }
  const selected = useMemo(
    () =>
      selectedRow ??
      (firstVisibleId
        ? filtered.find((r) => r.id === firstVisibleId)
        : undefined) ??
      filtered[0] ??
      null,
    [filtered, firstVisibleId, selectedRow]
  )

  const dialogOpen =
    inDialog && selectedRow !== null && params.inspect === selectedRow.id

  const columns = useMemo<Columns<LiveTelemetryRow>>(
    () => [
      {
        accessorKey: "severity",
        header: "Level",
        sortFn: (a, b) =>
          levelRank(a.original.severity) - levelRank(b.original.severity),
        meta: {
          // Rows arrive by the second: room for every level from the start.
          width: "w-24",
          priority: 1,
          hideable: false,
        },
        cell: ({ row }) => (
          <StatusBadge look={statusOf(LEVELS, row.original.severity)} />
        ),
      },
      {
        accessorKey: "service",
        header: "Service",
        meta: {
          width: "w-36",
          priority: 1,
          hideable: false,
          wrap: "truncate",
        },
        cell: ({ row }) => <NameLine mono>{row.original.service}</NameLine>,
      },
      {
        accessorKey: "traceId",
        header: "Trace ID",
        sortFn: "text",
        meta: {
          width: "fit",
          // The inspector has it, with its copy button.
          priority: 4,
          wrap: "truncate",
        },
        cell: ({ row }) => (
          <span
            translate="no"
            className="font-mono text-xs leading-5 text-muted-foreground"
          >
            {row.original.traceId}
          </span>
        ),
      },
      {
        accessorKey: "message",
        header: "Message",
        meta: {
          priority: 1,
          wrap: "clamp-2",
          minWidth: 240,
        },
        cell: ({ row }) => row.original.message,
      },
      {
        accessorKey: "region",
        header: "Region",
        meta: {
          width: "w-24",
          priority: 4,
        },
        cell: ({ row }) => (
          <span className="font-mono text-xs text-muted-foreground">{row.original.region}</span>
        ),
      },
      {
        accessorKey: "code",
        header: "Code",
        meta: {
          width: "w-16",
          align: "end",
          priority: 3,
        },
        cell: ({ row }) => (
          <span translate="no" className="font-mono text-xs leading-5">
            {row.original.code}
          </span>
        ),
      },
      {
        accessorKey: "latencyMs",
        header: "Latency",
        meta: {
          width: "w-20",
          align: "end",
          priority: 2,
        },
        cell: ({ row }) => withUnit(row.original.latencyMs, "ms"),
      },
      {
        accessorKey: "at",
        header: "Time",
        sortDescFirst: true,
        meta: {
          width: "w-28",
          align: "end",
          priority: 3,
        },
        cell: ({ row }) => (
          <Time
            iso={row.original.at}
            mode="slot"
            className="text-muted-foreground"
          />
        ),
      },
    ],
    []
  )

  const activeFilters =
    (q ? 1 : 0) + (regions.length ? 1 : 0) + (severities.length ? 1 : 0)

  const resetFilters = () => {
    setParams({ q: "", level: "", region: "" })
  }

  const filterBar = (
    <FilterBar
      active={activeFilters}
      onClear={resetFilters}
      search={
        <SearchInput
          id="fleet-stream-search"
          aria-label="Search telemetry"
          value={q}
          onChange={setQ}
          placeholder="Search telemetry"
        />
      }
    >
      <FilterField
        id="fleet-stream-level"
        label="Level"
        active={severities.length > 0}
        onClear={() => setSeverities([])}
      >
        <MultiSelect
          id="fleet-stream-level"
          labelledBy="fleet-stream-level-label"
          icon={<SignalIcon aria-hidden />}
          value={severities}
          onChange={setSeverities}
          options={levelOptions(EVENT_LEVELS_WORST_FIRST, counts.level)}
        />
      </FilterField>
      <FilterField
        id="fleet-stream-region"
        label="Region"
        active={regions.length > 0}
        onClear={() => setRegions([])}
      >
        <MultiSelect
          id="fleet-stream-region"
          labelledBy="fleet-stream-region-label"
          icon={<GlobeIcon aria-hidden />}
          value={regions}
          onChange={setRegions}
          options={FLEET_REGIONS.map((region) => ({
            value: region,
            label: region,
            count: counts.region[region] ?? 0,
          }))}
        />
      </FilterField>
    </FilterBar>
  )

  return (
    <>
      <PageHeader
        title="Live stream"
        actions={
          <Button
            type="button"
            variant="outline"
            aria-pressed={paused}
            onClick={() => setPausedOverride(!paused)}
          >
            {paused ? (
              <>
                <PlayIcon data-icon="inline-start" aria-hidden />
                Resume
              </>
            ) : (
              <>
                <PauseIcon data-icon="inline-start" aria-hidden />
                Pause
              </>
            )}
          </Button>
        }
      />

      {error ? (
        <ErrorState
          what="telemetry stream"
          stale={rows.length > 0}
          message={error}
          retrying={loading}
          onRetry={() => void refresh()}
        />
      ) : null}

      <TelemetryLiveStrip rows={rows} paused={paused} />

      {/* The filters run across both columns, so the table and the card
          beside it start level. */}
      <Filtered by={filterBar}>
        <MainAside
          width="md"
          sticky
          className="@max-[56rem]/page:[&>aside]:hidden"
          label="Telemetry payload inspector"
          aside={
            <Card ref={inspectorRef} className="min-w-0">
              <CardHeader>
                <CardTitle as="h2">Payload inspector</CardTitle>
              </CardHeader>
              <CardContent className="grid min-w-0 gap-4">
                {selected ? (
                  <EventDetails event={selected} />
                ) : (
                  <EmptyState
                    icon={RadioIcon}
                    // Only without a row: with one, the first is shown.
                    title="No event to show"
                    description="The payload of an event in the list is shown here."
                  />
                )}
              </CardContent>
            </Card>
          }
        >
          <DataTable<LiveTelemetryRow>
            label="Live telemetry stream"
            columns={columns}
            data={filtered}
            // The filters run here: with rows at hand a refresh holds up nothing.
            loading={loading && rows.length === 0}
            filterKey={`${q}|${params.region}|${params.level}`}
            urlState
            sortOptions={TELEMETRY_SORT_OPTIONS}
            getRowId={telemetryRowId}
            onFirstRowChange={handleFirstRowChange}
            onRowOpen={(row) => {
              setSelectedId(row.id)
              // Beside the list it is a look; a dialog has an address, as on Activity.
              setParams({ inspect: inDialog ? row.id : "" })
            }}
            activeRowId={
              inDialog && !dialogOpen ? null : (selected?.id ?? null)
            }
            rowLabel={telemetryRowLabel}
            mobileRow={(row) => (
              <PhoneRow
                mono
                name={row.service}
                badge={<StatusBadge look={statusOf(LEVELS, row.severity)} />}
                facts={[row.message]}
                end={withUnit(row.latencyMs, "ms")}
              />
            )}
            pageSize={DEFAULT_PAGE_SIZE}
            columnsKey={STREAM_TABLE_KEY}
            steady
            empty={
              activeFilters > 0 ? (
                <NoMatches what="telemetry events" />
              ) : (
                <EmptyState
                  icon={RadioIcon}
                  title="No telemetry events captured"
                  description="Incoming service telemetry will appear here as events arrive."
                />
              )
            }
          />
        </MainAside>
      </Filtered>

      <Dialog
        open={dialogOpen}
        onOpenChange={(open) => {
          if (!open) setParams({ inspect: "" })
        }}
      >
        <DialogContent initialFocus={dialogBodyRef}>
          <DialogHeader>
            <DialogTitle>Payload inspector</DialogTitle>
          </DialogHeader>
          <DialogBody ref={dialogBodyRef}>
            {selected ? <EventDetails event={selected} /> : null}
          </DialogBody>
        </DialogContent>
      </Dialog>
    </>
  )
}
