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
import { healthTone } from "@/app/demo/_lib/levels"
import { DEMO_NOW } from "@/app/demo/_lib/store"
import { BarList } from "@/components/kit/bar-list"
import { ConfirmDialog } from "@/components/kit/confirm-dialog"
import { CopyButton } from "@/components/kit/copy-button"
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
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { toast } from "@/components/ui/toast"
import {
  CHART_TONE,
  ChartCard,
  type ValueUnit,
} from "@/components/widgets/chart-card"
import { SeriesChart } from "@/components/widgets/series-chart"
import { useSearchState } from "@/hooks/use-search-state"
import { compact, day, decimal, NBSP, num, withUnit } from "@/lib/format"

type MetricView = "records" | "errorRate" | "latencyMs"

const STREAM_REPORT_DEFAULTS = { metric: "records" } as const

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

const METRIC_UNIT: Partial<Record<MetricView, ValueUnit>> = {
  errorRate: { suffix: "%" },
  latencyMs: { suffix: `${NBSP}ms` },
}

const METRIC_FORMAT: Record<MetricView, (value: number) => string> = {
  records: (value) => num(value),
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

  const [params, setParams] = useSearchState(STREAM_REPORT_DEFAULTS)
  const metric: MetricView =
    params.metric === "errorRate" || params.metric === "latencyMs"
      ? params.metric
      : "records"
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

  // What a reset starts: the next baseline version.
  const nextBaseline = `v${Number(stream.baselineVersion.replace(/\D+/g, "") || "0") + 1}`
  const groupReport = `/demo/reports/groups/${stream.groupId}`

  return (
    <div className="grid gap-6">
      {/* The breadcrumb names the group report too, like the back link. */}
      <SetCrumb
        segment={stream.id}
        label={stream.name}
        parents={[{ href: groupReport, label: stream.groupName }]}
      />

      <PageHeader
        title={stream.name}
        mono
        back={{ href: groupReport, label: stream.groupName }}
        meta={
          <>
            <StatusBadge look={statusOf(FLEET_LEVEL_STATUSES, stream.level)} />
            <Tag>{stream.kind}</Tag>
            <CopyButton
              value={stream.name}
              label="stream name"
              size="icon-xs"
            />
          </>
        }
        actions={
          // Nothing is lost (the baseline moves on): outline, not red.
          <Button
            type="button"
            variant="outline"
            onClick={() => setConfirmReset(true)}
          >
            <RotateCcwIcon data-icon="inline-start" aria-hidden />
            Reset baseline
          </Button>
        }
      />

      <CardStack>
        <Facts
          items={[
            {
              label: "Health",
              value: `${decimal(stream.healthPct, 1)}%`,
              tone: healthTone(stream.healthPct),
            },
            { label: "24h records", value: stream.records24h },
            {
              label: "24h error rate",
              value: `${decimal(stream.errorRate24h, 2)}%`,
            },
            { label: "p95 latency", value: withUnit(stream.p95Ms, "ms") },
          ]}
        />

        <MainAside
          width="sm"
          label="Stream baseline and check triggers"
          aside={
            <>
              <Card>
                <CardHeader>
                  <CardTitle as="h2">Baseline</CardTitle>
                </CardHeader>
                <CardContent>
                  <DefinitionList columns={1}>
                    <Definition label="Baseline version">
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
                    {/* Region and service are the title ("EU-WEST ·
                        ledger_core"): not repeated here. */}
                  </DefinitionList>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle as="h2" id="stream-check-triggers-heading">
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
                      value: compact(chk.count),
                    }))}
                  />
                </CardContent>
              </Card>
            </>
          }
        >
          <CardStack>
            <ChartCard
              title="14-day trend"
              action={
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
                        setParams({ metric: next })
                      }
                    }}
                    options={METRIC_OPTIONS}
                  />
                </FilterField>
              }
            >
              <SeriesChart
                // One metric's animation never morphs into another's.
                key={metric}
                height={256}
                data={trend}
                xKey="day"
                series={METRIC_SERIES[metric]}
                unit={METRIC_UNIT[metric]}
                format={METRIC_FORMAT[metric]}
                summary={`${METRIC_LABELS[metric]} for ${stream.name} over the last 14 days.`}
              />
            </ChartCard>

            <ChartCard title="30-day health calendar">
              <DayStrip
                days={stream.days}
                label={`${stream.name} 30-day health`}
              />
            </ChartCard>
          </CardStack>
        </MainAside>
      </CardStack>

      <ConfirmDialog
        open={confirmReset}
        onOpenChange={setConfirmReset}
        title={`Reset the baseline for ${stream.service}?`}
        description={`Starts baseline ${nextBaseline} from the last 14 days. Volume and error-rate drift are measured against it from now on; ${stream.baselineVersion} is no longer used.`}
        action="Reset baseline"
        destructive={false}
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
