import {
  ActivityIcon,
  HeartPulseIcon,
  ShieldAlertIcon,
  TriangleAlertIcon,
} from "lucide-react"

import { GROUP_STATUS_MAP } from "@/app/demo/_lib/fleet-entities"
import type { ReportGroupSummary } from "@/app/demo/_lib/fleet-types"
import { CardGrid } from "@/components/kit/layout"
import { PageHeader, Section } from "@/components/kit/page-header"
import { RowLink } from "@/components/kit/row-link"
import { StatusBadge, statusOf } from "@/components/kit/status-badge"
import { Tag } from "@/components/kit/tag"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { CHART_TONE, ChartCard } from "@/components/widgets/chart-card"
import { DonutChart } from "@/components/widgets/donut-chart"
import { KpiCard, KpiCardGrid } from "@/components/widgets/kpi-card"
import { RankedList } from "@/components/widgets/ranked-list"
import { ShareBar } from "@/components/widgets/share-bar"
import { decimal, formatNumber, plural } from "@/lib/format"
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

/**
 * The reports hub as a dashboard, with no table: headline figures, how the
 * streams split by level, the checks that fire most, and one card per alert
 * group that opens its report.
 */
export function ReportsHubScreen({ hub }: { hub: ReportsHubPayload }) {
  const { totals } = hub
  return (
    <div className="grid gap-6">
      <PageHeader title="Reports" />

      <KpiCardGrid>
        <KpiCard
          icon={ActivityIcon}
          label="Total streams"
          value={formatNumber(totals.streams)}
          caption={`${formatNumber(totals.ok)} normal`}
        />
        <KpiCard
          icon={ShieldAlertIcon}
          label="Critical"
          value={formatNumber(totals.critical)}
          caption="Active SLA breaches"
        />
        <KpiCard
          icon={TriangleAlertIcon}
          label="Warning"
          value={formatNumber(totals.warn)}
          caption="Threshold drift"
        />
        <KpiCard
          icon={HeartPulseIcon}
          label="Avg health"
          value={`${decimal(totals.avgHealthPct, 1)}%`}
          caption="30-day rolling mean"
        />
      </KpiCardGrid>

      <div className="grid gap-6 lg:grid-cols-2">
        <ChartCard title="Streams by level" description="Right now">
          <DonutChart
            totalLabel="Streams"
            summary={`${plural(totals.streams, "stream")}: ${formatNumber(totals.ok)} normal, ${formatNumber(totals.warn)} warning, ${formatNumber(totals.critical)} critical.`}
            parts={[
              { key: "ok", label: "Normal", value: totals.ok },
              {
                key: "warn",
                label: "Warning",
                value: totals.warn,
                color: CHART_TONE.warn,
              },
              {
                key: "critical",
                label: "Critical",
                value: totals.critical,
                color: CHART_TONE.danger,
              },
            ]}
          />
        </ChartCard>

        <ChartCard title="Top firing checks" description="Last 30 days">
          <RankedList
            label="Checks"
            columns={["Fires"]}
            rows={hub.topChecks.map((check) => ({
              key: check.label,
              name: check.label,
              detail: check.level === "critical" ? "Critical" : "Warning",
              values: [formatNumber(check.count)],
            }))}
          />
        </ChartCard>
      </div>

      <Section
        title="Group health"
        description={`${plural(hub.groups.length, "alert group")}, each opening its report`}
      >
        <CardGrid cols={3}>
          {hub.groups.map((group) => (
            <Card
              key={group.groupId}
              className="relative cursor-pointer transition-shadow hover:ring-foreground/25 has-[[data-row-link]:focus-visible]:ring-2 has-[[data-row-link]:focus-visible]:ring-ring"
            >
              <RowLink
                href={`/demo/reports/groups/${group.groupId}`}
                label={`Open ${group.groupName} report`}
              />
              <CardHeader className="gap-2">
                <div className="flex min-w-0 items-center justify-between gap-2">
                  <div className="truncate font-medium">{group.groupName}</div>
                  <StatusBadge
                    look={statusOf(GROUP_STATUS_MAP, group.status)}
                  />
                </div>
                <div className="flex min-w-0 items-center gap-2 text-sm text-muted-foreground">
                  <Tag>{group.region}</Tag>
                  <span className="truncate">{group.policyName}</span>
                </div>
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                <div className="flex items-baseline gap-2">
                  <span
                    className={cn(
                      "text-3xl leading-none font-medium tracking-tight tabular-nums",
                      group.healthPct < 85
                        ? "text-danger-fg"
                        : group.healthPct < 95
                          ? "text-warn-fg"
                          : undefined
                    )}
                  >
                    {decimal(group.healthPct, 1)}%
                  </span>
                  <span className="text-sm text-muted-foreground">
                    health · {plural(group.streamsTotal, "stream")}
                  </span>
                </div>
                <ShareBar
                  summary={`${group.okStreams} normal, ${group.warnStreams} warning, ${group.criticalStreams} critical.`}
                  parts={[
                    {
                      key: "ok",
                      label: `${group.okStreams} normal`,
                      share: group.okStreams,
                    },
                    {
                      key: "warn",
                      label: `${group.warnStreams} warning`,
                      share: group.warnStreams,
                      color: CHART_TONE.warn,
                    },
                    {
                      key: "critical",
                      label: `${group.criticalStreams} critical`,
                      share: group.criticalStreams,
                      color: CHART_TONE.danger,
                    },
                  ]}
                />
              </CardContent>
            </Card>
          ))}
        </CardGrid>
      </Section>
    </div>
  )
}
