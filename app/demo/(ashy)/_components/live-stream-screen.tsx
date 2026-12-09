"use client"

import { useCallback, useMemo, useRef, useState } from "react"
import { CopyIcon, EyeIcon, GlobeIcon, RadioIcon } from "lucide-react"

import { fleetApi } from "@/app/demo/_lib/fleet-api"
import { STREAM_TABLE_KEY } from "@/app/demo/_lib/fleet-entities"
import {
  FLEET_REGIONS,
  type LiveTelemetryRow,
  type StreamSeverity,
} from "@/app/demo/_lib/fleet-types"
import { CopyButton } from "@/components/kit/copy-button"
import { type Columns } from "@/components/kit/data-table"
import { Definition, DefinitionList } from "@/components/kit/definition"
import { FilterBar, FilterField } from "@/components/kit/filter-bar"
import { Freshness } from "@/components/kit/freshness"
import { MainAside } from "@/components/kit/layout"
import { PageHeader } from "@/components/kit/page-header"
import { SearchInput } from "@/components/kit/search-input"
import { SelectField } from "@/components/kit/select-field"
import { EmptyState, ErrorState, NoMatches } from "@/components/kit/states"
import {
  StatusBadge,
  defineStatuses,
  statusOf,
} from "@/components/kit/status-badge"
import { Tag } from "@/components/kit/tag"
import { Time } from "@/components/kit/time"
import { VirtualTable } from "@/components/kit/virtual-table"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  CodeBlock,
  CodeBlockActions,
  CodeBlockContent,
  CodeBlockHeader,
  CodeBlockTitle,
} from "@/components/ui/code-block"
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from "@/components/ui/context-menu"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import { toast } from "@/components/ui/toast"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { describeError } from "@/lib/api"
import { formatNumber, plural } from "@/lib/format"

type SeverityFilter = "all" | StreamSeverity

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

const SEVERITY_ITEMS: { value: SeverityFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "ok", label: "OK" },
  { value: "info", label: "Info" },
  { value: "warn", label: "Warn" },
  { value: "danger", label: "Error" },
]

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
  const [q, setQ] = useState("")
  const [region, setRegion] = useState("")
  const [severity, setSeverity] = useState<SeverityFilter>("all")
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

  const copyTraceId = useCallback((traceId: string) => {
    navigator.clipboard
      .writeText(traceId)
      .then(() => {
        toast.add({ title: `Copied ${traceId}`, type: "success" })
      })
      .catch(() => {
        toast.add({ title: "Couldn’t copy trace ID", type: "error" })
      })
  }, [])

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return rows.filter((row) => {
      if (severity !== "all" && row.severity !== severity) return false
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
  }, [rows, q, region, severity])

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
        cell: ({ row }) => {
          const item = row.original
          return (
            <ContextMenu>
              <ContextMenuTrigger className="relative z-[1] inline-flex max-w-full min-w-0 cursor-context-menu items-center truncate font-mono text-xs text-muted-foreground hover:text-foreground">
                {item.traceId}
              </ContextMenuTrigger>
              <ContextMenuContent className="w-44">
                <ContextMenuItem onClick={() => copyTraceId(item.traceId)}>
                  <CopyIcon aria-hidden />
                  Copy trace ID
                </ContextMenuItem>
                <ContextMenuItem onClick={() => setSelectedId(item.id)}>
                  <EyeIcon aria-hidden />
                  Inspect payload
                </ContextMenuItem>
              </ContextMenuContent>
            </ContextMenu>
          )
        },
      },
      {
        accessorKey: "message",
        header: "Message",
        meta: {
          minWidth: 160,
          priority: 1,
          wrap: "truncate",
        },
        cell: ({ row }) => {
          const item = row.original
          return (
            <ContextMenu>
              <ContextMenuTrigger className="relative z-[1] block max-w-full min-w-0 cursor-context-menu truncate text-xs">
                {item.message}
              </ContextMenuTrigger>
              <ContextMenuContent className="w-44">
                <ContextMenuItem onClick={() => copyTraceId(item.traceId)}>
                  <CopyIcon aria-hidden />
                  Copy trace ID
                </ContextMenuItem>
                <ContextMenuItem onClick={() => setSelectedId(item.id)}>
                  <EyeIcon aria-hidden />
                  Inspect payload
                </ContextMenuItem>
              </ContextMenuContent>
            </ContextMenu>
          )
        },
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
    [copyTraceId]
  )

  const activeFilters =
    (q ? 1 : 0) + (region ? 1 : 0) + (severity !== "all" ? 1 : 0)

  const resetFilters = () => {
    setQ("")
    setRegion("")
    setSeverity("all")
  }

  const filterBar = (
    <div className="flex flex-wrap items-center justify-between gap-2">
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

      <ToggleGroup
        variant="outline"
        size="sm"
        spacing={0}
        value={[severity]}
        onValueChange={(next) => {
          const val = next[0] as SeverityFilter | undefined
          if (val) setSeverity(val)
        }}
        aria-label="Severity filter"
      >
        {SEVERITY_ITEMS.map((item) => (
          <ToggleGroupItem key={item.value} value={item.value}>
            {item.label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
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
                <ScrollArea className="h-[468px] pr-3">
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
                      <Definition label="Message">
                        {selected.message}
                      </Definition>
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
                </ScrollArea>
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
        <VirtualTable<LiveTelemetryRow>
          label="Live telemetry stream"
          columns={columns}
          data={filtered}
          getRowId={telemetryRowId}
          onRowOpen={(row) => setSelectedId(row.id)}
          rowLabel={telemetryRowLabel}
          mobileRow={(row) => (
            <div className="min-w-0 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate font-mono text-xs font-medium">
                  {row.service}
                </span>
                <StatusBadge
                  look={statusOf(STREAM_SEVERITY_STATUSES, row.severity)}
                />
              </div>
              <p className="truncate text-xs text-muted-foreground">
                {row.message}
              </p>
            </div>
          )}
          height={540}
          columnsKey={STREAM_TABLE_KEY}
          filters={filterBar}
          summary={
            <span className="tabular-nums">
              {plural(filtered.length, "event")} of {formatNumber(rows.length)}
            </span>
          }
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
