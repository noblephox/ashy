"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { CircleDotIcon, GlobeIcon, RadioIcon } from "lucide-react"

import { fleetApi } from "@/app/demo/_lib/fleet-api"
import { STREAM_TABLE_KEY } from "@/app/demo/_lib/fleet-entities"
import {
  FLEET_REGIONS,
  type LiveTelemetryRow,
  type StreamSeverity,
} from "@/app/demo/_lib/fleet-types"
import { CopyButton } from "@/components/kit/copy-button"
import { type Columns, DataTable } from "@/components/kit/data-table"
import { Definition, DefinitionList } from "@/components/kit/definition"
import { FilterBar, FilterField } from "@/components/kit/filter-bar"
import { Freshness } from "@/components/kit/freshness"
import { MainAside } from "@/components/kit/layout"
import { MultiSelect } from "@/components/kit/multi-select"
import { PageHeader } from "@/components/kit/page-header"
import { SearchInput } from "@/components/kit/search-input"
import { SelectField } from "@/components/kit/select-field"
import { EmptyState, ErrorState, NoMatches } from "@/components/kit/states"
import {
  StatusBadge,
  TONE_DOT,
  defineStatuses,
  statusOf,
} from "@/components/kit/status-badge"
import { Tag } from "@/components/kit/tag"
import { Time } from "@/components/kit/time"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  CodeBlock,
  CodeBlockActions,
  CodeBlockContent,
  CodeBlockHeader,
  CodeBlockTitle,
} from "@/components/ui/code-block"
import { Separator } from "@/components/ui/separator"
import { useSearchState } from "@/hooks/use-search-state"
import { CHART_TONE, ChartCard } from "@/components/widgets/chart-card"
import {
  LiveDot,
  PulseBars,
  TickerNumber,
  Waveform,
} from "@/components/widgets/live"
import { ShareBar } from "@/components/widgets/share-bar"
import { describeError } from "@/lib/api"
import { formatNumber } from "@/lib/format"

const STREAM_SEVERITY_STATUSES = defineStatuses<StreamSeverity>({
  ok: { label: "OK", tone: "ok" },
  info: { label: "Info", tone: "info" },
  warn: { label: "Warn", tone: "warn" },
  danger: { label: "Error", tone: "danger" },
})

const REGION_OPTIONS = FLEET_REGIONS.map((region) => ({
  value: region,
  label: region,
}))

const SEVERITIES: StreamSeverity[] = ["ok", "info", "warn", "danger"]

const SEVERITY_OPTIONS = SEVERITIES.map((severity) => {
  const spec = statusOf(STREAM_SEVERITY_STATUSES, severity)
  return {
    value: severity,
    text: spec.label,
    label: (
      <span className="flex min-w-0 items-center gap-1.5">
        <span
          className={`size-1.5 shrink-0 rounded-full ${TONE_DOT[spec.tone]}`}
          aria-hidden
        />
        <span className="truncate">{spec.label}</span>
      </span>
    ),
  }
})

const telemetryRowId = (row: LiveTelemetryRow) => row.id
const telemetryRowLabel = (row: LiveTelemetryRow) =>
  `Inspect ${row.service} ${row.traceId}`

export function LiveStreamScreen({
  initial,
  initialAt,
}: {
  initial: { items: LiveTelemetryRow[]; total: number }
  initialAt: number
}) {
  const [rows, setRows] = useState<LiveTelemetryRow[]>(initial.items)
  const [updatedAt, setUpdatedAt] = useState<number>(initialAt)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // Filters live in the URL, so reload, Back and a shared link keep them.
  const [params, setParams] = useSearchState({ q: "", level: "", region: "" })
  const q = params.q
  const region = params.region
  const severities = useMemo(
    () => (params.level ? params.level.split(",") : []),
    [params.level]
  )
  const setQ = (next: string) => setParams({ q: next })
  const setRegion = (next: string) => setParams({ region: next })
  const setSeverities = (next: string[]) => setParams({ level: next.join(",") })
  const [selectedId, setSelectedId] = useState<string | null>(
    initial.items[0]?.id ?? null
  )
  const requestSeq = useRef(0)

  const refresh = useCallback(async () => {
    const seq = ++requestSeq.current
    setLoading(true)
    try {
      const next = await fleetApi.telemetry()
      if (seq === requestSeq.current) {
        setRows(next.items)
        setUpdatedAt(Date.now())
        setError(null)
      }
    } catch (err) {
      if (seq === requestSeq.current) setError(describeError(err))
    } finally {
      if (seq === requestSeq.current) setLoading(false)
    }
  }, [])

  // The feed "arrives": a cursor walks the captured events, so the strip
  // above the table moves the way a live one would. It starts at zero, so
  // the server's paint and the first client paint agree.
  const [cursor, setCursor] = useState(0)
  useEffect(() => {
    if (rows.length === 0) return
    const timer = setInterval(
      () => setCursor((at) => (at + 1) % rows.length),
      1200
    )
    return () => clearInterval(timer)
  }, [rows.length])
  const live = useMemo(() => {
    const take = (count: number) =>
      Array.from(
        { length: Math.min(count, rows.length) },
        (_, i) => rows[(cursor + i) % rows.length]
      )
    const recent = take(48)
    // 30 buckets of 8 events: how many of each were not OK.
    const buckets = Array.from(
      { length: 30 },
      (_, b) =>
        take(240)
          .slice(b * 8, b * 8 + 8)
          .filter((row) => row.severity !== "ok").length
    )
    const count = (severity: StreamSeverity) =>
      take(240).filter((row) => row.severity === severity).length
    return {
      latency: recent.map((row) => row.latencyMs),
      now: recent[recent.length - 1]?.latencyMs ?? 0,
      buckets,
      noisy: buckets[buckets.length - 1] ?? 0,
      levels: SEVERITIES.map((severity) => ({ severity, n: count(severity) })),
    }
  }, [rows, cursor])

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return rows.filter((row) => {
      if (severities.length && !severities.includes(row.severity)) return false
      if (region && row.region !== region) return false
      if (
        needle &&
        !`${row.service} ${row.traceId} ${row.message} ${row.code}`
          .toLowerCase()
          .includes(needle)
      ) {
        return false
      }
      return true
    })
  }, [rows, q, region, severities])

  const selected = useMemo(() => {
    if (selectedId) {
      const match = rows.find((r) => r.id === selectedId)
      if (match) return match
    }
    return filtered[0] ?? null
  }, [rows, filtered, selectedId])

  const columns = useMemo<Columns<LiveTelemetryRow>>(
    () => [
      {
        accessorKey: "severity",
        header: "Level",
        meta: {
          width: "w-20",
          priority: 1,
          hideable: false,
        },
        cell: ({ row }) => (
          <StatusBadge
            look={statusOf(STREAM_SEVERITY_STATUSES, row.original.severity)}
          />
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
        cell: ({ row }) => (
          <span className="font-mono text-xs font-medium">
            {row.original.service}
          </span>
        ),
      },
      {
        accessorKey: "traceId",
        header: "Trace ID",
        meta: {
          width: "w-36",
          priority: 2,
          wrap: "truncate",
        },
        cell: ({ row }) => (
          <span className="font-mono text-xs text-muted-foreground">
            {row.original.traceId}
          </span>
        ),
      },
      {
        accessorKey: "message",
        header: "Message",
        meta: {
          minWidth: 160,
          priority: 1,
          wrap: "truncate",
        },
        cell: ({ row }) => (
          <span className="text-xs">{row.original.message}</span>
        ),
      },
      {
        accessorKey: "region",
        header: "Region",
        meta: {
          width: "w-24",
          priority: 4,
        },
        cell: ({ row }) => <Tag>{row.original.region}</Tag>,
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
          <span className="font-mono text-xs">{row.original.code}</span>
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
        cell: ({ row }) => `${formatNumber(row.original.latencyMs)} ms`,
      },
      {
        accessorKey: "at",
        header: "Time",
        meta: {
          width: "w-28",
          align: "end",
          priority: 3,
        },
        cell: ({ row }) => (
          <Time
            iso={row.original.at}
            mode="slot"
            className="text-xs text-muted-foreground"
          />
        ),
      },
    ],
    []
  )

  const activeFilters =
    (q ? 1 : 0) + (region ? 1 : 0) + (severities.length ? 1 : 0)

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
          placeholder="Search service, trace, or message"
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
          icon={<CircleDotIcon aria-hidden />}
          value={severities}
          onChange={setSeverities}
          options={SEVERITY_OPTIONS}
        />
      </FilterField>
      <FilterField
        id="fleet-stream-region"
        label="Region"
        active={Boolean(region)}
        onClear={() => setRegion("")}
      >
        <SelectField
          id="fleet-stream-region"
          labelledBy="fleet-stream-region-label"
          icon={<GlobeIcon aria-hidden />}
          value={region || null}
          onValueChange={setRegion}
          options={REGION_OPTIONS}
        />
      </FilterField>
    </FilterBar>
  )

  return (
    <div className="grid gap-6">
      <PageHeader
        title="Live stream"
        freshness={
          <Freshness
            updatedAt={updatedAt}
            loading={loading}
            error={error}
            onRefresh={() => void refresh()}
          />
        }
      />

      {error ? (
        <ErrorState
          title="Could not refresh telemetry stream"
          message={error}
          retrying={loading}
          onRetry={() => void refresh()}
        />
      ) : null}

      <div className="grid gap-6 lg:grid-cols-3">
        <ChartCard
          title="Events needing a look"
          description="Per 8 events, newest right"
        >
          <div className="flex flex-col gap-4">
            <div className="flex items-end justify-between">
              <div className="flex items-baseline gap-1">
                <TickerNumber
                  value={live.noisy}
                  className="text-2xl leading-none tracking-tight"
                />
                <span className="text-sm text-muted-foreground">of 8</span>
              </div>
              <LiveDot />
            </div>
            <PulseBars
              values={live.buckets}
              max={8}
              summary="How many of each 8 events were not OK, over the last 240 events."
              className="h-24"
            />
          </div>
        </ChartCard>

        <ChartCard title="Latency" description="Last 48 events">
          <div className="flex flex-col gap-4">
            <div className="flex items-baseline gap-1">
              <TickerNumber
                value={live.now}
                className="text-2xl leading-none tracking-tight"
              />
              <span className="text-sm text-muted-foreground">ms</span>
            </div>
            <Waveform
              values={live.latency}
              tone={live.now > 500 ? "warn" : "neutral"}
              summary="Latency of the last 48 events."
              className="h-24"
            />
          </div>
        </ChartCard>

        <ChartCard title="Levels" description="Last 240 events">
          <div className="flex flex-col gap-4">
            <div className="flex items-baseline gap-1">
              <TickerNumber
                value={
                  live.levels.find((level) => level.severity === "ok")?.n ?? 0
                }
                className="text-2xl leading-none tracking-tight"
              />
              <span className="text-sm text-muted-foreground">OK</span>
            </div>
            <ShareBar
              summary={live.levels
                .map(
                  (level) =>
                    `${statusOf(STREAM_SEVERITY_STATUSES, level.severity).label} ${level.n}`
                )
                .join(", ")}
              parts={live.levels.map((level) => ({
                key: level.severity,
                label: `${statusOf(STREAM_SEVERITY_STATUSES, level.severity).label} ${level.n}`,
                share: level.n,
                color:
                  level.severity === "warn"
                    ? CHART_TONE.warn
                    : level.severity === "danger"
                      ? CHART_TONE.danger
                      : level.severity === "info"
                        ? CHART_TONE.info
                        : undefined,
              }))}
            />
          </div>
        </ChartCard>
      </div>

      <MainAside
        width="md"
        label="Telemetry payload inspector"
        aside={
          <Card className="min-w-0">
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <CardTitle className="truncate">Payload inspector</CardTitle>
              {selected ? (
                <CopyButton
                  value={selected.payload}
                  label="telemetry payload"
                  size="icon-xs"
                />
              ) : null}
            </CardHeader>
            <CardContent className="min-w-0">
              {selected ? (
                <div className="grid min-w-0 gap-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge
                      look={statusOf(
                        STREAM_SEVERITY_STATUSES,
                        selected.severity
                      )}
                    />
                    <Tag>{selected.region}</Tag>
                    <Tag>HTTP {selected.code}</Tag>
                  </div>

                  <DefinitionList columns={1}>
                    <Definition
                      label="Service"
                      valueClassName="font-mono font-medium"
                    >
                      {selected.service}
                    </Definition>
                    <Definition label="Trace ID">
                      <span className="inline-flex max-w-full items-center gap-1.5 font-mono text-xs">
                        <span className="truncate">{selected.traceId}</span>
                        <CopyButton
                          value={selected.traceId}
                          label="trace ID"
                          size="icon-xs"
                        />
                      </span>
                    </Definition>
                    <Definition label="Latency">
                      {formatNumber(selected.latencyMs)} ms
                    </Definition>
                    <Definition label="Captured">
                      <Time iso={selected.at} mode="stamp" />
                    </Definition>
                    <Definition label="Message">{selected.message}</Definition>
                  </DefinitionList>

                  <Separator />

                  <CodeBlock size="sm">
                    <CodeBlockHeader>
                      <CodeBlockTitle>payload.json</CodeBlockTitle>
                      <CodeBlockActions>
                        <CopyButton
                          value={selected.payload}
                          label="JSON payload"
                          size="icon-xs"
                        />
                      </CodeBlockActions>
                    </CodeBlockHeader>
                    <CodeBlockContent lineNumbers wrap>
                      {selected.payload}
                    </CodeBlockContent>
                  </CodeBlock>
                </div>
              ) : (
                <EmptyState
                  icon={RadioIcon}
                  title="No event selected"
                  description="Select any telemetry event in the stream to inspect its structured payload."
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
          filterKey={`${q}|${region}|${severities.join(",")}`}
          urlState
          getRowId={telemetryRowId}
          onRowOpen={(row) => setSelectedId(row.id)}
          rowLabel={telemetryRowLabel}
          pageSize={20}
          columnsKey={STREAM_TABLE_KEY}
          filters={filterBar}
          empty={
            activeFilters > 0 ? (
              <NoMatches what="telemetry events" />
            ) : (
              "No telemetry events captured."
            )
          }
        />
      </MainAside>
    </div>
  )
}
