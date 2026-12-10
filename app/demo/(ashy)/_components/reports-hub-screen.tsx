"use client"

import { useMemo } from "react"

import { GROUP_STATUS_MAP } from "@/app/demo/_lib/fleet-entities"
import type { ReportGroupSummary } from "@/app/demo/_lib/fleet-types"
import { BarList } from "@/components/kit/bar-list"
import { DataTable, type Columns } from "@/components/kit/data-table"
import { PageHeader, Section } from "@/components/kit/page-header"
import { Stat, StatGrid } from "@/components/kit/stat"
import { StatusBadge, statusOf } from "@/components/kit/status-badge"
import { Tag } from "@/components/kit/tag"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { decimal, formatNumber } from "@/lib/format"
import { cn } from "@/lib/utils"

type ReportsHubPayload = {
  groups: ReportGroupSummary[]
  topChecks: { label: string; count: number; level: "critical" | "warn" }[]
  totals: {
    streams: number
    critical: number
    warn: number
    ok: number
    avgHealthPct: number
  }
}

const groupRowId = (row: ReportGroupSummary) => row.groupId
const groupRowHref = (row: ReportGroupSummary) =>
  `/demo/reports/groups/${row.groupId}`
const groupRowLabel = (row: ReportGroupSummary) =>
  `Open ${row.groupName} report`

export function ReportsHubScreen({ hub }: { hub: ReportsHubPayload }) {
  const columns = useMemo<Columns<ReportGroupSummary>>(
    () => [
      {
        accessorKey: "groupName",
        header: "Alert group",
        meta: {
          minWidth: 180,
          priority: 1,
          hideable: false,
          wrap: "truncate",
        },
        cell: ({ row }) => (
          <span className="font-medium">{row.original.groupName}</span>
        ),
      },
      {
        accessorKey: "status",
        header: "Status",
        meta: {
          width: "w-28",
          priority: 1,
        },
        cell: ({ row }) => (
          <StatusBadge look={statusOf(GROUP_STATUS_MAP, row.original.status)} />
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
        accessorKey: "policyName",
        header: "Policy",
        meta: {
          minWidth: 140,
          priority: 3,
          wrap: "truncate",
        },
        cell: ({ row }) => (
          <span className="text-muted-foreground">
            {row.original.policyName}
          </span>
        ),
      },
      {
        accessorKey: "streamsTotal",
        header: "Streams",
        meta: {
          width: "w-24",
          align: "end",
          priority: 2,
        },
        cell: ({ row }) => formatNumber(row.original.streamsTotal),
      },
      {
        accessorKey: "criticalStreams",
        header: "Critical",
        meta: {
          width: "w-20",
          align: "end",
          priority: 2,
        },
        cell: ({ row }) => (
          <span
            className={cn(
              row.original.criticalStreams > 0
                ? "font-medium text-danger-fg"
                : "text-muted-foreground"
            )}
          >
            {formatNumber(row.original.criticalStreams)}
          </span>
        ),
      },
      {
        accessorKey: "warnStreams",
        header: "Warning",
        meta: {
          width: "w-20",
          align: "end",
          priority: 3,
        },
        cell: ({ row }) => (
          <span
            className={cn(
              row.original.warnStreams > 0
                ? "font-medium text-warn-fg"
                : "text-muted-foreground"
            )}
          >
            {formatNumber(row.original.warnStreams)}
          </span>
        ),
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
    ],
    []
  )

  const maxCheckCount = Math.max(1, ...hub.topChecks.map((c) => c.count))

  return (
    <div className="grid gap-6">
      <PageHeader title="Reports" />

      <StatGrid>
        <Stat
          label="Total streams"
          value={formatNumber(hub.totals.streams)}
          hint={`${formatNumber(hub.totals.ok)} normal`}
        />
        <Stat
          label="Critical"
          value={formatNumber(hub.totals.critical)}
          hint="Active SLA breaches"
        />
        <Stat
          label="Warning"
          value={formatNumber(hub.totals.warn)}
          hint="Threshold drift"
        />
        <Stat
          label="Avg health"
          value={`${decimal(hub.totals.avgHealthPct, 1)}%`}
          hint="30-day rolling mean"
        />
      </StatGrid>

      <Section title="Group health">
        <DataTable<ReportGroupSummary>
          id="fleet-reports-groups-table"
          label="Alert group reports"
          columns={columns}
          data={hub.groups}
          getRowId={groupRowId}
          urlState
          rowHref={groupRowHref}
          rowLabel={groupRowLabel}
          columnsKey="demo-fleet-reports-groups"
          pageSize={20}
          empty="No report groups available."
        />
      </Section>

      <Card>
        <CardHeader>
          <CardTitle id="reports-top-checks-heading">
            Top firing checks
          </CardTitle>
        </CardHeader>
        <CardContent>
          <BarList
            labelledBy="reports-top-checks-heading"
            bars={hub.topChecks.map((chk) => ({
              key: chk.label,
              label: chk.label,
              share: chk.count / maxCheckCount,
              value: `${formatNumber(chk.count)} fires`,
            }))}
          />
        </CardContent>
      </Card>
    </div>
  )
}
