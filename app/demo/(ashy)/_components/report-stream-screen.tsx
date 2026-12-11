"use client"

import { useMemo, useState } from "react"
import { ActivityIcon, RotateCcwIcon } from "lucide-react"
import { DayStrip } from "@/app/demo/(ashy)/_components/report-group-screen"
import { fleetApi } from "@/app/demo/_lib/fleet-api"
import {
  FLEET_LEVEL_STATUSES,
  fleetEntities,
} from "@/app/demo/_lib/fleet-entities"
import type { ReportStream } from "@/app/demo/_lib/fleet-types"
import { DEMO_NOW } from "@/app/demo/_lib/store"
import { BarList } from "@/components/kit/bar-list"
import { ConfirmDialog } from "@/components/kit/confirm-dialog"
import { SetCrumb } from "@/components/kit/crumbs"
import { Definition, DefinitionList } from "@/components/kit/definition"
import { Facts } from "@/components/kit/facts"
import { FilterField } from "@/components/kit/filter-bar"
import { CardStack, MainAside } from "@/components/kit/layout"
import { PageHeader } from "@/components/kit/page-header"
import { SelectField } from "@/components/kit/select-field"
import { StatusBadge, statusOf } from "@/components/kit/status-badge"
import { Tag } from "@/components/kit/tag"
import { Time } from "@/components/kit/time"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { toast } from "@/components/ui/toast"
import { CHART_TONE } from "@/components/widgets/chart-card"
import { SeriesChart } from "@/components/widgets/series-chart"
import { day, decimal, formatNumber, withUnit } from "@/lib/format"

type MetricView = "records" | "errorRate" | "latencyMs"

// One metric shows at a time, in the one chart ink; only the threshold has a colour.
const METRIC_SERIES: Record<
  MetricView,
  React.ComponentProps<typeof SeriesChart>["series"]
> = {
  records: [{ key: "records", label: "Records", as: "bar" }],
  errorRate: [
    { key: "errorRate", label: "Error rate", as: "area" },
    {
      key: "threshold",
      label: "Critical threshold",
      as: "dashed",
      color: CHART_TONE.danger,
    },
  ],
  latencyMs: [{ key: "latencyMs", label: "p95 latency", as: "line" }],
}

const METRIC_FORMAT: Record<MetricView, (value: number) => string> = {
  records: (value) => formatNumber(value),
  errorRate: (value) => `${decimal(value, 2)}%`,
  latencyMs: (value) => withUnit(value, "ms"),
}

const METRIC_OPTIONS: { value: MetricView; label: string }[] = [
  { value: "records", label: "Records" },
  { value: "errorRate", label: "Error rate" },
  { value: "latencyMs", label: "Latency" },
]

const METRIC_LABELS: Record<MetricView, string> = {
  records: "Daily record volume",
  errorRate: "Error rate vs policy threshold",
  latencyMs: "p95 latency",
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

  const trend = useMemo(
    () =>
      stream.trend.map((point) => ({
        ...point,
        day: day(point.day, DEMO_NOW),
      })),
    [stream.trend]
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

      <CardStack>
        <Facts
          items={[
            { label: "Health", value: `${decimal(stream.healthPct, 1)}%` },
            { label: "24h records", value: formatNumber(stream.records24h) },
            {
              label: "24h error rate",
              value: `${decimal(stream.errorRate24h, 2)}%`,
            },
            { label: "p95 latency", value: `${formatNumber(stream.p95Ms)} ms` },
          ]}
        />

        <MainAside
          width="sm"
          label="Stream baseline and check triggers"
          aside={
            <CardStack>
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
                      value: formatNumber(chk.count),
                    }))}
                  />
                </CardContent>
              </Card>
            </CardStack>
          }
        >
          <CardStack>
            <Card>
              <CardHeader>
                <CardTitle className="min-w-0">14-day trend</CardTitle>
                <CardAction>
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
                </CardAction>
              </CardHeader>
              <CardContent>
                <SeriesChart
                  // One metric's animation never morphs into another's.
                  key={metric}
                  height={256}
                  data={trend}
                  xKey="day"
                  series={METRIC_SERIES[metric]}
                  unit={metric === "errorRate" ? { suffix: "%" } : undefined}
                  format={METRIC_FORMAT[metric]}
                  summary={`${METRIC_LABELS[metric]} for ${stream.name} over the last 14 days.`}
                />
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
          </CardStack>
        </MainAside>
      </CardStack>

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
