"use client"

import { useMemo, useState } from "react"
import { ActivityIcon, RotateCcwIcon } from "lucide-react"
import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  XAxis,
  YAxis,
} from "recharts"

import { DayStrip } from "@/app/demo/(ashy)/_components/report-group-screen"
import { fleetApi } from "@/app/demo/_lib/fleet-api"
import {
  FLEET_LEVEL_STATUSES,
  fleetEntities,
} from "@/app/demo/_lib/fleet-entities"
import type { ReportStream } from "@/app/demo/_lib/fleet-types"
import { BarList } from "@/components/kit/bar-list"
import { ConfirmDialog } from "@/components/kit/confirm-dialog"
import { SetCrumb } from "@/components/kit/crumbs"
import { Definition, DefinitionList } from "@/components/kit/definition"
import { Facts } from "@/components/kit/facts"
import { FilterField } from "@/components/kit/filter-bar"
import { MainAside } from "@/components/kit/layout"
import { PageHeader } from "@/components/kit/page-header"
import { SelectField } from "@/components/kit/select-field"
import { StatusBadge, statusOf } from "@/components/kit/status-badge"
import { Tag } from "@/components/kit/tag"
import { Time } from "@/components/kit/time"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import { toast } from "@/components/ui/toast"
import { compact, decimal, formatNumber } from "@/lib/format"

type MetricView = "records" | "errorRate" | "latencyMs"

const CHART_CONFIG: ChartConfig = {
  records: {
    label: "Records",
    color: "var(--chart-1)",
  },
  errorRate: {
    label: "Error rate (%)",
    color: "var(--chart-2)",
  },
  threshold: {
    label: "Critical threshold (%)",
    color: "var(--destructive)",
  },
  latencyMs: {
    label: "P95 latency (ms)",
    color: "var(--chart-3)",
  },
}

const METRIC_OPTIONS: { value: MetricView; label: string }[] = [
  { value: "records", label: "Records" },
  { value: "errorRate", label: "Error rate" },
  { value: "latencyMs", label: "Latency" },
]

const METRIC_LABELS: Record<MetricView, string> = {
  records: "Daily record volume",
  errorRate: "Error rate vs policy threshold",
  latencyMs: "P95 latency (ms)",
}

export function ReportStreamScreen({ initial }: { initial: ReportStream }) {
  const [stream, setStream] = useState<ReportStream>(initial)
  const [prevInitial, setPrevInitial] = useState(initial)
  if (initial !== prevInitial) {
    setPrevInitial(initial)
    setStream(initial)
  }

  const [metric, setMetric] = useState<MetricView>("records")
  const [confirmReset, setConfirmReset] = useState(false)

  const maxCheckCount = useMemo(
    () => Math.max(1, ...stream.topChecks.map((c) => c.count)),
    [stream.topChecks]
  )

  return (
    <div className="grid gap-6">
      <SetCrumb segment={stream.id} label={stream.name} />

      <PageHeader
        title={stream.name}
        mono
        back={{
          href: `/demo/reports/groups/${stream.groupId}`,
          label: stream.groupName,
        }}
        meta={
          <>
            <StatusBadge look={statusOf(FLEET_LEVEL_STATUSES, stream.level)} />
            <Tag>{stream.kind}</Tag>
          </>
        }
        actions={
          <Button
            type="button"
            variant="outline"
            onClick={() => setConfirmReset(true)}
          >
            <RotateCcwIcon aria-hidden />
            Reset baseline
          </Button>
        }
      />

      <Facts
        items={[
          { label: "Health", value: `${decimal(stream.healthPct, 1)}%` },
          { label: "24h records", value: formatNumber(stream.records24h) },
          {
            label: "24h error rate",
            value: `${decimal(stream.errorRate24h, 2)}%`,
          },
          { label: "P95 latency", value: `${formatNumber(stream.p95Ms)} ms` },
        ]}
      />

      <MainAside
        width="sm"
        label="Stream baseline and check triggers"
        aside={
          <div className="grid min-w-0 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Baseline &amp; metadata</CardTitle>
              </CardHeader>
              <CardContent>
                <DefinitionList columns={1}>
                  <Definition
                    label="Baseline version"
                    valueClassName="font-mono font-medium"
                  >
                    {stream.baselineVersion}
                  </Definition>
                  <Definition label="Last reset">
                    <Time iso={stream.baselineResetAt} mode="slot" />
                  </Definition>
                  <Definition label="Alert group">
                    <fleetEntities.Chip
                      to={{ kind: "group", id: stream.groupId }}
                    >
                      {stream.groupName}
                    </fleetEntities.Chip>
                  </Definition>
                  <Definition label="Region">
                    <Tag>{stream.region}</Tag>
                  </Definition>
                  <Definition label="Service" valueClassName="font-mono">
                    {stream.service}
                  </Definition>
                </DefinitionList>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle id="stream-check-triggers-heading">
                  Check triggers
                </CardTitle>
              </CardHeader>
              <CardContent>
                <BarList
                  labelledBy="stream-check-triggers-heading"
                  bars={stream.topChecks.map((chk) => ({
                    key: chk.label,
                    label: chk.label,
                    share: chk.count / maxCheckCount,
                    value: `${formatNumber(chk.count)} fires`,
                  }))}
                />
              </CardContent>
            </Card>
          </div>
        }
      >
        <div className="grid min-w-0 gap-6 [&>*]:min-w-0">
          <Card>
            <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <CardTitle>14-day trend</CardTitle>
              <FilterField id="stream-trend-metric" label="Metric" active>
                <SelectField
                  id="stream-trend-metric"
                  labelledBy="stream-trend-metric-label"
                  icon={<ActivityIcon aria-hidden />}
                  value={metric}
                  onValueChange={(next) => {
                    if (
                      next === "records" ||
                      next === "errorRate" ||
                      next === "latencyMs"
                    ) {
                      setMetric(next)
                    }
                  }}
                  options={METRIC_OPTIONS}
                />
              </FilterField>
            </CardHeader>
            <CardContent>
              <figure className="min-w-0 overflow-hidden">
                <figcaption className="sr-only">
                  {METRIC_LABELS[metric]} for {stream.name} over the last 14
                  days.
                </figcaption>
                <ChartContainer
                  aria-hidden
                  config={CHART_CONFIG}
                  className="aspect-auto h-64 w-full"
                >
                  <ComposedChart
                    data={stream.trend}
                    margin={{ left: 4, right: 8, top: 8 }}
                    accessibilityLayer={false}
                  >
                    <CartesianGrid vertical={false} />
                    <XAxis
                      dataKey="day"
                      tickLine={false}
                      axisLine={false}
                      tickMargin={8}
                    />
                    <YAxis
                      tickLine={false}
                      axisLine={false}
                      width={44}
                      tickFormatter={(v: number) =>
                        metric === "errorRate"
                          ? `${decimal(v, 1)}%`
                          : compact(v)
                      }
                    />
                    <ChartTooltip
                      cursor
                      content={<ChartTooltipContent indicator="line" />}
                    />
                    {metric === "records" ? (
                      <Bar
                        dataKey="records"
                        fill="var(--color-records)"
                        radius={[4, 4, 0, 0]}
                        isAnimationActive={false}
                      />
                    ) : null}
                    {metric === "errorRate" ? (
                      <>
                        <Area
                          dataKey="errorRate"
                          type="monotone"
                          stroke="var(--color-errorRate)"
                          fill="var(--color-errorRate)"
                          fillOpacity={0.14}
                          strokeWidth={1.5}
                          isAnimationActive={false}
                        />
                        <Line
                          dataKey="threshold"
                          type="monotone"
                          stroke="var(--color-threshold)"
                          strokeDasharray="4 4"
                          strokeWidth={1.5}
                          dot={false}
                          isAnimationActive={false}
                        />
                      </>
                    ) : null}
                    {metric === "latencyMs" ? (
                      <Line
                        dataKey="latencyMs"
                        type="monotone"
                        stroke="var(--color-latencyMs)"
                        strokeWidth={2}
                        dot={{ r: 2.5 }}
                        isAnimationActive={false}
                      />
                    ) : null}
                    <ChartLegend content={<ChartLegendContent />} />
                  </ComposedChart>
                </ChartContainer>
              </figure>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>30-day health calendar</CardTitle>
            </CardHeader>
            <CardContent>
              <DayStrip
                days={stream.days}
                label={`${stream.name} 30-day health`}
              />
            </CardContent>
          </Card>
        </div>
      </MainAside>

      <ConfirmDialog
        open={confirmReset}
        onOpenChange={setConfirmReset}
        title={`Reset baseline for ${stream.service}?`}
        description={`This advances the rolling 14-day baseline past ${stream.baselineVersion} and re-anchors volume and error-rate drift calculations from the latest window.`}
        action="Reset baseline"
        destructive
        onConfirm={async () => {
          const updated = await fleetApi.resetStreamBaseline(stream.id)
          setStream(updated)
          toast.add({
            title: `Baseline reset to ${updated.baselineVersion}`,
            type: "success",
          })
        }}
      />
    </div>
  )
}
