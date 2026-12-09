"use client"

import {
  FLEET_LEVEL_STATUSES,
  GROUP_STATUS_MAP,
  fleetEntities,
} from "@/app/demo/_lib/fleet-entities"
import type {
  AlertGroup,
  DayHealthCell,
  ReportStream,
} from "@/app/demo/_lib/fleet-types"
import { SetCrumb } from "@/components/kit/crumbs"
import { DataTable, type Columns } from "@/components/kit/data-table"
import { PageHeader, Section } from "@/components/kit/page-header"
import { Stat, StatGrid } from "@/components/kit/stat"
import { StatusBadge, statusOf } from "@/components/kit/status-badge"
import { Tag } from "@/components/kit/tag"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { decimal, formatNumber, plural } from "@/lib/format"
import { cn } from "@/lib/utils"

const DAY_TONE: Record<DayHealthCell["status"], string> = {
  ok: "bg-ok",
  warn: "bg-warn",
  danger: "bg-destructive",
  none: "bg-muted",
}

const DAY_LABEL: Record<DayHealthCell["status"], string> = {
  ok: "Normal",
  warn: "Warning",
  danger: "Critical",
  none: "No data",
}

/**
 * 30-day health calendar strip built strictly on Ashy semantic tokens.
 * Exported for reuse across Layer 2 (Group Report) and Layer 3 (Stream Report).
 */
export function DayStrip({
  days,
  label = "30-day health calendar",
  className,
}: {
  days: readonly DayHealthCell[]
  label?: string
  className?: string
}) {
  if (days.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No daily health samples recorded yet.
      </p>
    )
  }

  const firstDate = days[0]?.date ?? ""
  const lastDate = days[days.length - 1]?.date ?? ""

  return (
    <div className={cn("grid min-w-0 gap-2.5", className)}>
      <TooltipProvider delay={150}>
        <div
          role="list"
          aria-label={label}
          className="grid grid-flow-col auto-cols-fr gap-1"
        >
          {days.map((cell) => {
            const summary = `${cell.date}: ${DAY_LABEL[cell.status]} — ${plural(cell.total, "run")}${cell.critical > 0 ? `, ${cell.critical} critical` : ""}${cell.warn > 0 ? `, ${cell.warn} warning` : ""}`
            return (
              <Tooltip key={cell.date}>
                <TooltipTrigger
                  render={
                    <span
                      role="listitem"
                      tabIndex={0}
                      aria-label={summary}
                      className={cn(
                        "block h-8 w-full rounded-sm transition-opacity outline-none hover:opacity-80 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-card",
                        DAY_TONE[cell.status]
                      )}
                    />
                  }
                />
                <TooltipContent side="top">
                  <div className="grid gap-0.5 tabular-nums">
                    <span className="font-mono font-medium">{cell.date}</span>
                    <span>
                      {DAY_LABEL[cell.status]} · {plural(cell.total, "run")}
                    </span>
                    {cell.critical > 0 || cell.warn > 0 ? (
                      <span>
                        {cell.critical} critical · {cell.warn} warning
                      </span>
                    ) : null}
                  </div>
                </TooltipContent>
              </Tooltip>
            )
          })}
        </div>
      </TooltipProvider>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span className="font-mono tabular-nums">{firstDate}</span>
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-xs bg-ok" aria-hidden />
            Normal
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-xs bg-warn" aria-hidden />
            Warning
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-xs bg-destructive" aria-hidden />
            Critical
          </span>
        </div>
        <span className="font-mono tabular-nums">{lastDate}</span>
      </div>
    </div>
  )
}

type GroupReportPayload = {
  group: AlertGroup
  streams: ReportStream[]
  days: DayHealthCell[]
}

const streamRowId = (row: ReportStream) => row.id
const streamRowHref = (row: ReportStream) => `/demo/reports/streams/${row.id}`
const streamRowLabel = (row: ReportStream) => `Open ${row.name} report`

const STREAM_COLUMNS: Columns<ReportStream> = [
  {
    accessorKey: "service",
    header: "Stream",
    meta: {
      minWidth: 180,
      priority: 1,
      hideable: false,
      wrap: "truncate",
    },
    cell: ({ row }) => (
      <span className="font-mono font-medium">{row.original.service}</span>
    ),
  },
  {
    accessorKey: "level",
    header: "Level",
    meta: {
      width: "w-28",
      priority: 1,
    },
    cell: ({ row }) => (
      <StatusBadge look={statusOf(FLEET_LEVEL_STATUSES, row.original.level)} />
    ),
  },
  {
    accessorKey: "region",
    header: "Region",
    meta: {
      width: "w-24",
      priority: 2,
    },
    cell: ({ row }) => <Tag>{row.original.region}</Tag>,
  },
  {
    accessorKey: "kind",
    header: "Kind",
    meta: {
      width: "w-24",
      priority: 3,
    },
    cell: ({ row }) => <Tag>{row.original.kind}</Tag>,
  },
  {
    accessorKey: "healthPct",
    header: "Health",
    meta: {
      width: "w-24",
      align: "end",
      priority: 1,
    },
    cell: ({ row }) => `${decimal(row.original.healthPct, 1)}%`,
  },
  {
    accessorKey: "records24h",
    header: "24h records",
    meta: {
      width: "w-28",
      align: "end",
      priority: 2,
    },
    cell: ({ row }) => formatNumber(row.original.records24h),
  },
  {
    accessorKey: "errorRate24h",
    header: "Errors",
    meta: {
      width: "w-24",
      align: "end",
      priority: 2,
    },
    cell: ({ row }) => `${decimal(row.original.errorRate24h, 2)}%`,
  },
  {
    accessorKey: "p95Ms",
    header: "p95",
    meta: {
      width: "w-24",
      align: "end",
      priority: 3,
    },
    cell: ({ row }) => `${formatNumber(row.original.p95Ms)} ms`,
  },
]

export function ReportGroupScreen({
  report,
}: {
  report: GroupReportPayload
}) {
  const { group, streams, days } = report

  const criticalCount = streams.filter((s) => s.level === "critical").length
  const warnCount = streams.filter((s) => s.level === "warn").length
  const okCount = streams.filter((s) => s.level === "ok").length

  return (
    <div className="grid gap-6">
      <SetCrumb segment={group.id} label={group.name} />

      <PageHeader
        title={group.name}
        back={{ href: "/demo/reports", label: "Reports" }}
        meta={
          <>
            <StatusBadge look={statusOf(GROUP_STATUS_MAP, group.status)} />
            <Tag>{group.region}</Tag>
            <fleetEntities.Chip to={{ kind: "policy", id: group.policyId }}>
              {group.policyName}
            </fleetEntities.Chip>
          </>
        }
      />

      <StatGrid>
        <Stat
          label="Member streams"
          value={formatNumber(streams.length)}
          hint={`${formatNumber(okCount)} normal`}
        />
        <Stat
          label="Critical"
          value={formatNumber(criticalCount)}
          hint="Breaching policy"
        />
        <Stat
          label="Warning"
          value={formatNumber(warnCount)}
          hint="Elevated drift"
        />
        <Stat
          label="Group health"
          value={`${decimal(group.healthPct, 1)}%`}
          hint="30-day uptime"
        />
      </StatGrid>

      <Card>
        <CardHeader>
          <CardTitle>30-day health calendar</CardTitle>
        </CardHeader>
        <CardContent>
          <DayStrip days={days} label={`${group.name} 30-day health`} />
        </CardContent>
      </Card>

      <Section title="Member streams">
        <DataTable<ReportStream>
          id="fleet-group-streams-table"
          label={`${group.name} member streams`}
          columns={STREAM_COLUMNS}
          data={streams}
          getRowId={streamRowId}
          rowHref={streamRowHref}
          rowLabel={streamRowLabel}
          columnsKey="demo-fleet-report-streams"
          pageSize={20}
          empty="No member streams matched this group."
        />
      </Section>
    </div>
  )
}
