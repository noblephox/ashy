"use client"

import { CardStack } from "@/components/kit/layout"
import { useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { RotateCcwIcon } from "lucide-react"

import { fleetApi } from "@/app/demo/_lib/fleet-api"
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
import { LEVELS } from "@/app/demo/_lib/levels"
import { DEMO_NOW } from "@/app/demo/_lib/store"
import { BulkButton, tableHome } from "@/components/kit/bulk-bar"
import { ConfirmDialog } from "@/components/kit/confirm-dialog"
import { SetCrumb } from "@/components/kit/crumbs"
import { DataTable, type Columns } from "@/components/kit/data-table"
import { NameLine } from "@/components/kit/name-line"
import { PageHeader, Section } from "@/components/kit/page-header"
import { Stat, StatGrid } from "@/components/kit/stat"
import { StatusBadge, statusOf } from "@/components/kit/status-badge"
import { Tag } from "@/components/kit/tag"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { toast } from "@/components/ui/toast"
import { ChartCard, KEY_MARK } from "@/components/widgets/chart-card"
import { useRowSelection } from "@/hooks/use-row-selection"
import { day, decimal, formatNumber, plural, withUnit } from "@/lib/format"
import { cn } from "@/lib/utils"

const DAY_TONE: Record<DayHealthCell["status"], string> = {
  // Grey, as in every chart: colour is for what went wrong.
  ok: "bg-muted-foreground/70 dark:bg-muted-foreground/60",
  warn: "bg-warn-fg dark:bg-warn",
  danger: "bg-destructive",
  none: "bg-track",
}

const DAY_LABEL: Record<DayHealthCell["status"], string> = {
  ok: LEVELS.ok.label,
  warn: LEVELS.warn.label,
  danger: LEVELS.danger.label,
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
  const [activeIndex, setActiveIndex] = useState(0)
  const cellRefs = useRef<(HTMLSpanElement | null)[]>([])

  if (days.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No daily health samples recorded yet.
      </p>
    )
  }

  const safeActive = Math.min(activeIndex, days.length - 1)
  const firstDate = day(days[0]?.date, DEMO_NOW)
  const lastDate = day(days[days.length - 1]?.date, DEMO_NOW)
  const hasNone = days.some((cell) => cell.status === "none")
  const legendStatuses: DayHealthCell["status"][] = hasNone
    ? ["ok", "warn", "danger", "none"]
    : ["ok", "warn", "danger"]

  return (
    <div className={cn("grid min-w-0 gap-2.5", className)}>
      <div
        role="list"
        aria-label={label}
        className="grid auto-cols-fr grid-flow-col gap-0.5 sm:gap-1"
      >
        {days.map((cell, index) => {
          const date = day(cell.date, DEMO_NOW)
          const counts = [
            plural(cell.total, "execution"),
            cell.critical > 0
              ? `${formatNumber(cell.critical)} critical`
              : null,
            cell.warn > 0 ? `${formatNumber(cell.warn)} warning` : null,
          ].filter(Boolean)
          const summary = `${date}: ${DAY_LABEL[cell.status]}, ${counts.join(", ")}`
          return (
            <Tooltip key={cell.date}>
              <TooltipTrigger
                render={
                  <span
                    ref={(el) => {
                      cellRefs.current[index] = el
                    }}
                    role="listitem"
                    tabIndex={index === safeActive ? 0 : -1}
                    aria-label={summary}
                    onFocus={() => setActiveIndex(index)}
                    onKeyDown={(event) => {
                      let next = index
                      if (event.key === "ArrowRight") {
                        next = Math.min(days.length - 1, index + 1)
                      } else if (event.key === "ArrowLeft") {
                        next = Math.max(0, index - 1)
                      } else if (event.key === "Home") {
                        next = 0
                      } else if (event.key === "End") {
                        next = days.length - 1
                      } else {
                        return
                      }
                      if (next !== index) {
                        event.preventDefault()
                        setActiveIndex(next)
                        cellRefs.current[next]?.focus()
                      }
                    }}
                    className={cn(
                      "block h-8 w-full rounded-sm transition-opacity outline-none hover:opacity-80 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-card",
                      DAY_TONE[cell.status]
                    )}
                  />
                }
              />
              <TooltipContent side="top">
                <div className="grid gap-0.5 tabular-nums">
                  <span className="font-medium">
                    {date} · {DAY_LABEL[cell.status]}
                  </span>
                  <span>{counts.join(" · ")}</span>
                </div>
              </TooltipContent>
            </Tooltip>
          )
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span className="tabular-nums">{firstDate}</span>
        <div className="order-last flex w-full flex-wrap items-center justify-center gap-x-4 gap-y-1 sm:order-none sm:w-auto">
          {legendStatuses.map((status) => (
            <span key={status} className="inline-flex items-center gap-1.5">
              <span className={cn(KEY_MARK, DAY_TONE[status])} aria-hidden />
              {DAY_LABEL[status]}
            </span>
          ))}
        </div>
        <span className="tabular-nums">{lastDate}</span>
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
    cell: ({ row }) => <NameLine mono>{row.original.service}</NameLine>,
  },
  {
    accessorKey: "level",
    header: "Level",
    meta: {
      width: "fit",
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
    cell: ({ row }) => <Tag mono>{row.original.region}</Tag>,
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
    cell: ({ row }) => withUnit(row.original.p95Ms, "ms"),
  },
]

export function ReportGroupScreen({ report }: { report: GroupReportPayload }) {
  const { group, streams, days } = report
  const router = useRouter()

  // A stream's page has "Reset baseline": the list does it for many.
  const rowIds = useMemo(() => streams.map(streamRowId), [streams])
  const selection = useRowSelection({ rowIds })
  const [confirmReset, setConfirmReset] = useState<readonly string[] | null>(
    null
  )

  const criticalCount = streams.filter((s) => s.level === "critical").length
  const warnCount = streams.filter((s) => s.level === "warn").length
  // The second fact under a level's count: the most errors among its streams.
  const worst = (level: ReportStream["level"]) => {
    const rates = streams
      .filter((s) => s.level === level)
      .map((s) => s.errorRate24h)
    return rates.length
      ? `Up to ${decimal(Math.max(...rates), 2)}% errors`
      : "None now"
  }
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
            <Tag mono={group.region !== "ALL"}>
              {group.region === "ALL" ? "All regions" : group.region}
            </Tag>
            <fleetEntities.Chip to={{ kind: "policy", id: group.policyId }}>
              {group.policyName}
            </fleetEntities.Chip>
          </>
        }
      />

      <CardStack>
        <StatGrid>
          <Stat
            label="Member streams"
            value={formatNumber(streams.length)}
            hint={okCount ? `${formatNumber(okCount)} normal` : "None normal"}
          />
          <Stat
            label="Critical"
            value={formatNumber(criticalCount)}
            hint={worst("critical")}
          />
          <Stat
            label="Warning"
            value={formatNumber(warnCount)}
            hint={worst("warn")}
          />
          <Stat
            label="Group health"
            value={`${decimal(group.healthPct, 1)}%`}
            hint="30-day average"
          />
        </StatGrid>

        <ChartCard title="30-day health calendar">
          <DayStrip days={days} label={`${group.name} 30-day health`} />
        </ChartCard>
      </CardStack>

      <Section title="Member streams">
        <DataTable<ReportStream>
          id="fleet-group-streams-table"
          label={`${group.name} member streams`}
          columns={STREAM_COLUMNS}
          data={streams}
          getRowId={streamRowId}
          urlState
          rowHref={streamRowHref}
          rowLabel={streamRowLabel}
          columnsKey="demo-fleet-report-streams"
          pageSize={20}
          selection={selection}
          selectionNoun={{ one: "stream", other: "streams" }}
          bulkActions={(ids) => (
            <BulkButton
              icon={<RotateCcwIcon data-icon="inline-start" aria-hidden />}
              destructive
              onClick={() => setConfirmReset(ids)}
            >
              Reset baseline
            </BulkButton>
          )}
          empty="No member streams matched this group."
        />
      </Section>

      <ConfirmDialog
        open={confirmReset !== null}
        onOpenChange={(open) => (open ? null : setConfirmReset(null))}
        returnFocus={() =>
          tableHome(document.getElementById("fleet-group-streams-table"))
        }
        title={`Reset baseline for ${plural(confirmReset?.length ?? 0, "stream")}?`}
        description="This advances each stream's rolling 14-day baseline and re-anchors volume and error-rate drift calculations from the latest window."
        action="Reset baseline"
        destructive
        onConfirm={async () => {
          const ids = confirmReset ?? []
          await Promise.all(ids.map((id) => fleetApi.resetStreamBaseline(id)))
          toast.add({
            title: `Baseline reset for ${plural(ids.length, "stream")}`,
            type: "success",
          })
          router.refresh()
        }}
      />
    </div>
  )
}
