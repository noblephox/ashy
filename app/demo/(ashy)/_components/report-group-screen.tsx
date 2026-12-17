"use client"

import { CardStack } from "@/components/kit/layout"
import { useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { RotateCcwIcon, XIcon } from "lucide-react"

import { fleetApi } from "@/app/demo/_lib/fleet-api"
import {
  FLEET_LEVEL_STATUSES,
  GROUP_STATUS_MAP,
  REPORT_STREAMS_TABLE_KEY,
  fleetEntities,
} from "@/app/demo/_lib/fleet-entities"
import type {
  AlertGroup,
  DayHealthCell,
  ReportStream,
} from "@/app/demo/_lib/fleet-types"
import {
  LEVELS,
  healthClass,
  healthTone,
  levelRank,
} from "@/app/demo/_lib/levels"
import { DEMO_NOW } from "@/app/demo/_lib/store"
import { BulkButton, tableHome } from "@/components/kit/bulk-bar"
import { ConfirmDialog } from "@/components/kit/confirm-dialog"
import { SetCrumb } from "@/components/kit/crumbs"
import { DataTable, type Columns } from "@/components/kit/data-table"
import { Facts } from "@/components/kit/facts"
import { NameLine } from "@/components/kit/name-line"
import { PageHeader, Section } from "@/components/kit/page-header"
import { BigNumber } from "@/components/kit/stat"
import { StatusBadge, statusOf } from "@/components/kit/status-badge"
import { Tag } from "@/components/kit/tag"
import { Button } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { toast } from "@/components/ui/toast"
import {
  CHART_TONE_BG,
  ChartCard,
  KEY_MARK,
} from "@/components/widgets/chart-card"
import { useRowSelection } from "@/hooks/use-row-selection"
import { day, decimal, formatNumber, plural, withUnit } from "@/lib/format"
import { offPageNote } from "@/lib/selection"
import { cn } from "@/lib/utils"

// A day cell is a chart mark: the chart tones, not the status dots'.
const DAY_TONE: Record<DayHealthCell["status"], string> = {
  ok: CHART_TONE_BG.ok,
  warn: CHART_TONE_BG.warn,
  danger: CHART_TONE_BG.danger,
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
  // The day a tap or Enter picked: its summary shows on the line below (a
  // tooltip never opens on touch), as the schedules heatmap does.
  const [picked, setPicked] = useState<number | null>(null)
  const cellRefs = useRef<(HTMLButtonElement | null)[]>([])

  if (days.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No daily health samples recorded yet.
      </p>
    )
  }

  const safeActive = Math.min(activeIndex, days.length - 1)
  const pickedCell = picked === null ? null : (days[picked] ?? null)
  const firstDate = day(days[0]?.date, DEMO_NOW)
  const lastDate = day(days[days.length - 1]?.date, DEMO_NOW)
  const hasNone = days.some((cell) => cell.status === "none")
  const legendStatuses: DayHealthCell["status"][] = hasNone
    ? ["ok", "warn", "danger", "none"]
    : ["ok", "warn", "danger"]

  return (
    <div className={cn("@container grid min-w-0 gap-2.5", className)}>
      <div
        role="list"
        aria-label={label}
        className="grid grid-cols-6 gap-1.5 @[34rem]:grid-cols-10 @[52rem]:grid-cols-[repeat(15,minmax(0,1fr))] @[68rem]:grid-cols-[repeat(30,minmax(0,1fr))] @[68rem]:gap-1"
      >
        {days.map((cell, index) => {
          const { date, counts } = dayFacts(cell)
          const summary = `${date}: ${DAY_LABEL[cell.status]}, ${counts.join(", ")}`
          const isPicked = picked === index
          return (
            <div key={cell.date} role="listitem" className="min-w-0">
              <Tooltip>
                <TooltipTrigger
                  render={
                    <button
                      type="button"
                      ref={(el) => {
                        cellRefs.current[index] = el
                      }}
                      data-day={cell.date}
                      tabIndex={index === safeActive ? 0 : -1}
                      aria-label={summary}
                      aria-pressed={isPicked}
                      onFocus={() => setActiveIndex(index)}
                      onClick={() => setPicked(isPicked ? null : index)}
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
                        } else if (event.key === "Escape" && picked !== null) {
                          event.preventDefault()
                          setPicked(null)
                          return
                        } else {
                          return
                        }
                        if (next !== index) {
                          event.preventDefault()
                          setActiveIndex(next)
                          // With a day picked, the arrows carry the pick.
                          if (picked !== null) setPicked(next)
                          cellRefs.current[next]?.focus()
                        }
                      }}
                      className={cn(
                        "block h-8 w-full cursor-pointer rounded-sm transition-[opacity,box-shadow] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] outline-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-foreground pointer-coarse:h-10",
                        DAY_TONE[cell.status],
                        !isPicked && "hover:ring-1 hover:ring-box-line-hover",
                        isPicked &&
                          "ring-2 ring-primary-edge ring-offset-1 ring-offset-(--surface)",
                        picked !== null && !isPicked && "opacity-40"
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
            </div>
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
      <div aria-live="polite" className="empty:hidden">
        {pickedCell ? (
          <div
            key={pickedCell.date}
            data-slot="day-strip-detail"
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                event.preventDefault()
                setPicked(null)
                cellRefs.current[safeActive]?.focus()
              }
            }}
            className="flex animate-in items-center justify-between gap-2 border-t pt-3 duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] fade-in-0 slide-in-from-top-1 motion-reduce:animate-none"
          >
            <p className="min-w-0 text-xs text-muted-foreground tabular-nums">
              <span className="font-medium text-foreground">
                {dayFacts(pickedCell).date} · {DAY_LABEL[pickedCell.status]}
              </span>{" "}
              · {dayFacts(pickedCell).counts.join(" · ")}
            </p>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label="Clear selected day"
              onClick={() => {
                setPicked(null)
                cellRefs.current[safeActive]?.focus()
              }}
            >
              <XIcon aria-hidden />
            </Button>
          </div>
        ) : null}
      </div>
    </div>
  )
}

/** A day's date and its counts ("12 executions", "2 critical"). */
function dayFacts(cell: DayHealthCell) {
  return {
    date: day(cell.date, DEMO_NOW),
    counts: [
      plural(cell.total, "execution"),
      cell.critical > 0 ? `${formatNumber(cell.critical)} critical` : null,
      cell.warn > 0 ? `${formatNumber(cell.warn)} warning` : null,
    ].filter(Boolean),
  }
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
      grow: 2.2,
      priority: 1,
      hideable: false,
      wrap: "truncate",
    },
    cell: ({ row }) => <NameLine mono>{row.original.service}</NameLine>,
  },
  {
    accessorKey: "level",
    header: "Level",
    sortFn: (a, b) => levelRank(a.original.level) - levelRank(b.original.level),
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
      minWidth: 88,
      grow: 0.9,
      align: "end",
      priority: 1,
    },
    cell: ({ row }) => (
      <span className={healthClass(row.original.healthPct)}>
        {decimal(row.original.healthPct, 1)}%
      </span>
    ),
  },
  {
    accessorKey: "records24h",
    header: "24h records",
    meta: {
      minWidth: 108,
      grow: 1,
      align: "end",
      priority: 3,
    },
    cell: ({ row }) => <BigNumber value={row.original.records24h} />,
  },
  {
    accessorKey: "errorRate24h",
    header: "Errors",
    meta: {
      minWidth: 88,
      grow: 0.9,
      align: "end",
      priority: 1,
    },
    cell: ({ row }) => `${decimal(row.original.errorRate24h, 2)}%`,
  },
  {
    accessorKey: "p95Ms",
    header: "p95",
    meta: {
      minWidth: 88,
      grow: 0.9,
      align: "end",
      priority: 3,
    },
    cell: ({ row }) => withUnit(row.original.p95Ms, "ms"),
  },
]

const STREAM_SORT_OPTIONS = [
  { value: "none", label: "Default" },
  { value: "healthPct", label: "Health (low)" },
  { value: "-healthPct", label: "Health (high)" },
  { value: "-errorRate24h", label: "Errors (high)" },
  { value: "-records24h", label: "Records (high)" },
  { value: "-p95Ms", label: "p95 (high)" },
  { value: "level", label: "Level" },
  { value: "service", label: "Stream (A–Z)" },
]

export function ReportGroupScreen({ report }: { report: GroupReportPayload }) {
  const { group, streams, days } = report
  const router = useRouter()

  // A stream's page has "Reset baseline": the list does it for many.
  const rowIds = useMemo(() => streams.map(streamRowId), [streams])
  const selection = useRowSelection({ rowIds })
  const [confirmReset, setConfirmReset] = useState<{
    ids: readonly string[]
    offPage: readonly string[]
  } | null>(null)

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
    <>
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
            {/* The way to the group's policy, even when it shares its name. */}
            <fleetEntities.Chip to={{ kind: "policy", id: group.policyId }}>
              {group.policyName}
            </fleetEntities.Chip>
          </>
        }
      />

      <CardStack>
        <Facts
          items={[
            {
              label: "Member streams",
              value: streams.length,
              hint: okCount ? `${formatNumber(okCount)} normal` : "None normal",
            },
            {
              label: "Critical",
              value: criticalCount,
              tone: criticalCount > 0 ? "danger" : "muted",
              hint: worst("critical"),
            },
            {
              label: "Warning",
              value: warnCount,
              tone: warnCount > 0 ? "warn" : "muted",
              hint: worst("warn"),
            },
            {
              label: "Group health",
              value: `${decimal(group.healthPct, 1)}%`,
              tone: healthTone(group.healthPct),
              hint: "30-day average",
            },
          ]}
        />

        <ChartCard title="30-day health calendar">
          <DayStrip days={days} label={`${group.name} 30-day health`} />
        </ChartCard>
      </CardStack>

      <Section title="Member streams" note={plural(streams.length, "stream")}>
        <DataTable<ReportStream>
          id="fleet-group-streams-table"
          label={`${group.name} member streams`}
          columns={STREAM_COLUMNS}
          data={streams}
          getRowId={streamRowId}
          urlState
          sortOptions={STREAM_SORT_OPTIONS}
          rowHref={streamRowHref}
          rowLabel={streamRowLabel}
          mobileRow={(row) => (
            <>
              <div className="flex min-w-0 items-center justify-between gap-2">
                <span translate="no" className="truncate font-mono font-medium">
                  {row.service}
                </span>
                <StatusBadge
                  look={statusOf(FLEET_LEVEL_STATUSES, row.level)}
                />
              </div>
              <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                <span className="min-w-0 truncate">
                  <span translate="no" className="font-mono">
                    {row.region}
                  </span>{" "}
                  · {row.kind}
                </span>
                <span className="inline-flex items-center gap-2 tabular-nums">
                  <span className={healthClass(row.healthPct)}>
                    {decimal(row.healthPct, 1)}%
                  </span>
                  <span>{decimal(row.errorRate24h, 2)}% err</span>
                  <span>{withUnit(row.p95Ms, "ms")}</span>
                </span>
              </div>
            </>
          )}
          columnsKey={REPORT_STREAMS_TABLE_KEY}
          pageSize={10}
          showPageSize={false}
          selection={selection}
          selectionNoun={{ one: "stream", other: "streams" }}
          selectLabel={(row) => `Select ${row.name}`}
          bulkActions={(ids, { offPage }) => (
            <BulkButton
              icon={<RotateCcwIcon data-icon="inline-start" aria-hidden />}
              onClick={() => setConfirmReset({ ids, offPage })}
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
        title={`Reset baseline for ${plural(confirmReset?.ids.length ?? 0, "stream")}?`}
        description={
          confirmReset && confirmReset.offPage.length > 0
            ? `Starts a new baseline for each stream from the last 14 days. Volume and error-rate drift are measured against it from now on. ${offPageNote(
                confirmReset.offPage.map(
                  (id) => streams.find((s) => s.id === id)?.name ?? id
                )
              )}`
            : "Starts a new baseline for each stream from the last 14 days. Volume and error-rate drift are measured against it from now on."
        }
        action="Reset baseline"
        destructive={false}
        onConfirm={async () => {
          const ids = confirmReset?.ids ?? []
          await Promise.all(ids.map((id) => fleetApi.resetStreamBaseline(id)))
          toast.add({
            title: `Baseline reset for ${plural(ids.length, "stream")}`,
            type: "success",
          })
          router.refresh()
        }}
      />
    </>
  )
}
