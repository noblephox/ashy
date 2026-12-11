"use client"

import { CardStack } from "@/components/kit/layout"
import { useCallback, useMemo, useRef, useState } from "react"
import { CheckCircle2Icon, PlusIcon } from "lucide-react"

import { demoApi } from "@/app/demo/_lib/api"
import { demoEntities } from "@/app/demo/_lib/entities"
import { ITEM_STATUS } from "@/app/demo/_lib/filters"
import { RUNTIME_STATUS_MAP, runtimeState } from "@/app/demo/_lib/levels"
import {
  DEMO_NOW,
  type OverviewPayload,
  type WorkspaceItem,
} from "@/app/demo/_lib/store"
import { CappedList } from "@/components/kit/capped-list"
import {
  DateRangeField,
  type DateRangeValue,
} from "@/components/kit/date-range-field"
import { FilterField } from "@/components/kit/filter-bar"
import { Freshness } from "@/components/kit/freshness"
import { LinkButton } from "@/components/kit/link-button"
import { Meter, MeterStack } from "@/components/kit/meter"
import { PageHeader, Section } from "@/components/kit/page-header"
import { EmptyState, ErrorState } from "@/components/kit/states"
import {
  StatusBadge,
  StatusText,
  statusOf,
} from "@/components/kit/status-badge"
import { Tag } from "@/components/kit/tag"
import { Time } from "@/components/kit/time"
import { TimeSeries } from "@/components/kit/time-series"
import {
  CHART_TONE,
  ChartCard,
  chartColor,
} from "@/components/widgets/chart-card"
import { DonutChart } from "@/components/widgets/donut-chart"
import { EntityRow } from "@/components/widgets/entity-row"
import { KpiCard, KpiCardGrid } from "@/components/widgets/kpi-card"
import { KpiStrip, KpiStripItem } from "@/components/widgets/kpi-strip"
import { describeError } from "@/lib/api"
import { decimal, formatNumber, plural, withUnit } from "@/lib/format"

const TELEMETRY_SERIES = [
  {
    key: "throughput" as const,
    label: "Requests / min",
    color: chartColor(0),
  },
  {
    key: "errors" as const,
    label: "Errors / min",
    color: CHART_TONE.danger,
  },
]

export function OverviewScreen({ initial }: { initial: OverviewPayload }) {
  const [data, setData] = useState(initial)
  const [loading, setLoading] = useState(false)
  // Freshness counts on the real clock, from when this screen mounted with
  // its server-fetched data (the demo data's own clock, DEMO_NOW, is fixed:
  // counting from it would always read as stale).
  const [updatedAt, setUpdatedAt] = useState<number>(() => Date.now())
  const [error, setError] = useState<string | null>(null)
  const [customRange, setCustomRange] = useState<DateRangeValue>({
    from: "",
    to: "",
  })
  const abortRef = useRef<AbortController | null>(null)

  const refresh = useCallback(async () => {
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    setLoading(true)
    try {
      const next = await demoApi.overview(controller.signal)
      if (!controller.signal.aborted) {
        setData(next)
        setUpdatedAt(Date.now())
        setError(null)
      }
    } catch (err) {
      if (!controller.signal.aborted) setError(describeError(err))
    } finally {
      if (!controller.signal.aborted) setLoading(false)
    }
  }, [])

  // No range: the last 24 hours. A range picks the series by its length.
  const rangeDays = customRange.from
    ? Math.round(
        (Date.parse(customRange.to || customRange.from) -
          Date.parse(customRange.from)) /
          86_400_000
      ) + 1
    : 0
  const seriesData = useMemo(() => {
    if (rangeDays > 7) return data.throughputSeries30d
    if (rangeDays > 1) return data.throughputSeries7d
    return data.throughputSeries
  }, [data, rangeDays])

  // The last 24 hours, as the headline figures: now, against the first hour.
  const day = data.throughputSeries
  const first = day[0]
  const last = day[day.length - 1]
  const throughputTrend = useMemo(
    () => day.map((point) => point.throughput),
    [day]
  )
  const errorTrend = useMemo(() => day.map((point) => point.errors), [day])
  const change = (now: number, then: number) => {
    const pct = then ? ((now - then) / then) * 100 : 0
    return { value: pct, text: `${pct > 0 ? "+" : ""}${decimal(pct, 1)}%` }
  }

  const state = runtimeState(data.runtime)
  const runtime = {
    look: RUNTIME_STATUS_MAP[state],
    why: data.runtime.maintenanceMode
      ? "Runs are paused"
      : data.totals.failed
        ? `${plural(data.totals.failed, "item")} failed`
        : data.totals.degraded
          ? `${plural(data.totals.degraded, "item")} degraded`
          : "No failed items",
  }

  return (
    <div className="grid gap-6">
      <PageHeader
        title="Overview"
        freshness={
          <Freshness
            updatedAt={updatedAt}
            loading={loading}
            error={error}
            onRefresh={() => void refresh()}
          />
        }
        actions={
          <LinkButton href="/demo/items/new" variant="default">
            <PlusIcon aria-hidden />
            New item
          </LinkButton>
        }
      />

      {error ? (
        <ErrorState
          title="Could not refresh overview"
          message={error}
          retrying={loading}
          onRetry={() => void refresh()}
        />
      ) : null}

      <CardStack>
        <KpiCardGrid>
          <KpiCard
            label="Total items"
            value={formatNumber(data.totals.all)}
            caption={`${formatNumber(data.totals.active)} active · ${formatNumber(data.totals.paused)} paused`}
            href="/demo/items"
            hrefLabel="Open all items"
          />
          <KpiCard
            label="Needs attention"
            value={formatNumber(data.totals.attention)}
            caption={`${formatNumber(data.totals.failed)} failed · ${formatNumber(data.totals.degraded)} degraded`}
            href="/demo/items?attention=1"
            hrefLabel="Open items needing attention"
          />
          <KpiCard
            label="Requests / min"
            value={last ? formatNumber(last.throughput) : "0"}
            delta={
              first && last
                ? change(last.throughput, first.throughput)
                : undefined
            }
            caption={
              first
                ? `from ${formatNumber(first.throughput)} a day ago`
                : undefined
            }
            trend={throughputTrend}
          />
          <KpiCard
            label="Errors / min"
            value={last ? formatNumber(last.errors) : "0"}
            delta={
              first && last
                ? { ...change(last.errors, first.errors), goodWhen: "down" }
                : undefined
            }
            caption={
              first ? `from ${formatNumber(first.errors)} a day ago` : undefined
            }
            trend={errorTrend}
          />
        </KpiCardGrid>

        <KpiStrip>
          <KpiStripItem
            label="Active rules"
            value={`${formatNumber(data.totals.rulesEnabled)} / ${formatNumber(data.totals.rulesTotal)}`}
            period={`${formatNumber(data.totals.rulesMuted)} muted · ${formatNumber(data.totals.rulesDraft)} draft`}
            href="/demo/rules"
            hrefLabel="Open routing rules"
          />
          <KpiStripItem
            label="Unread alerts"
            value={formatNumber(data.unreadNotifications)}
            period={
              !data.unreadNotifications
                ? "All read"
                : data.unreadCritical
                  ? `${formatNumber(data.unreadCritical)} critical`
                  : "None critical"
            }
            href="/demo/activity"
            hrefLabel="Open activity log"
          />
          <KpiStripItem
            label="Runtime"
            value={<StatusText figure look={runtime.look} />}
            period={runtime.why}
          />
          <KpiStripItem
            label="Avg CPU"
            value={`${formatNumber(data.capacity.cpuPct)}%`}
            period={`Highest ${formatNumber(data.capacity.cpuMaxPct)}%`}
          />
          <KpiStripItem
            label="Avg memory"
            value={`${formatNumber(data.capacity.memPct)}%`}
            period={`Highest ${formatNumber(data.capacity.memMaxPct)}%`}
          />
        </KpiStrip>

        <div className="grid gap-2 @min-[56rem]/page:grid-cols-3">
          <ChartCard
            className="@min-[56rem]/page:col-span-2"
            title={`Request throughput${customRange.from ? "" : " (24h)"}`}
            action={
              <FilterField
                id="overview-range"
                label="Date"
                active={Boolean(customRange.from)}
                onClear={() => setCustomRange({ from: "", to: "" })}
              >
                <DateRangeField
                  id="overview-range"
                  labelledBy="overview-range-label"
                  direction="past"
                  today={DEMO_NOW.slice(0, 10)}
                  value={customRange}
                  onChange={setCustomRange}
                />
              </FilterField>
            }
          >
            <TimeSeries
              // As tall as the donut card beside it.
              height={336}
              data={seriesData}
              series={TELEMETRY_SERIES}
              summary={`Workspace request and error volume over ${
                customRange.from ? "the picked dates" : "the last 24 hours"
              }.`}
            />
          </ChartCard>

          <ChartCard title="Items by category">
            <DonutChart
              totalLabel="Items"
              summary={`${plural(data.totals.all, "item")} by category: ${data.byCategory
                .map((entry) => `${entry.label} ${formatNumber(entry.count)}`)
                .join(", ")}.`}
              parts={data.byCategory.map((entry) => ({
                key: entry.category,
                label: entry.label,
                value: entry.count,
              }))}
            />
          </ChartCard>
        </div>

        <ChartCard title="Fleet capacity">
          <div className="@container">
            <div className="grid gap-4 @[32rem]:grid-cols-3">
              <Meter
                label="CPU"
                value={data.capacity.cpuPct}
                max={100}
                warnAt={0.75}
              />
              <Meter
                label="Memory"
                value={data.capacity.memPct}
                max={100}
                warnAt={0.8}
              />
              <Meter
                label="Queue"
                value={data.capacity.queuePct}
                max={100}
                warnAt={0.75}
              />
            </div>
          </div>
        </ChartCard>
      </CardStack>

      <Section
        title="Needs attention"
        note={plural(data.attention.length, "degraded or failed item")}
        actions={
          <LinkButton href="/demo/items?attention=1" variant="outline">
            View all
          </LinkButton>
        }
      >
        {data.attention.length === 0 ? (
          <EmptyState
            icon={CheckCircle2Icon}
            title="All clear"
            description="Every workspace item is currently healthy."
          />
        ) : (
          <CappedList<WorkspaceItem>
            items={data.attention}
            cap={6}
            noun="items"
            getKey={(item) => item.id}
            aria-label="Items needing attention"
            renderItem={(item) => (
              <EntityRow
                href={`/demo/items/${item.id}`}
                name={item.name}
                mono
                badges={
                  <>
                    <StatusBadge look={statusOf(ITEM_STATUS, item.status)} />
                    <Tag>{item.category}</Tag>
                  </>
                }
                // Why it is here first: a narrow line is cut at its end.
                facts={[
                  `${decimal(item.errorRate, 2)}% errors`,
                  `p95 ${withUnit(item.latencyMs, "ms")}`,
                  `Owned by ${item.owner}`,
                ]}
              >
                <MeterStack className="w-40 max-md:hidden">
                  <Meter
                    variant="inline"
                    label="CPU"
                    value={item.cpuPct}
                    max={100}
                    warnAt={0.75}
                  />
                  <Meter
                    variant="inline"
                    label="Memory"
                    value={item.memPct}
                    max={100}
                    warnAt={0.8}
                  />
                </MeterStack>
                <Time
                  iso={item.updatedAt}
                  mode="ago"
                  className="min-w-16 text-end text-xs text-muted-foreground"
                />
              </EntityRow>
            )}
          />
        )}
      </Section>

      <Section title="Shortcuts">
        <div className="flex flex-wrap items-center gap-2">
          {data.attention.slice(0, 3).map((item) => (
            <demoEntities.Chip key={item.id} to={{ kind: "item", id: item.id }}>
              {item.name}
            </demoEntities.Chip>
          ))}
          <demoEntities.Chip to={{ kind: "activity" }}>
            Audit log
          </demoEntities.Chip>
          <demoEntities.Chip to={{ kind: "settings" }}>
            Workspace settings
          </demoEntities.Chip>
        </div>
      </Section>
    </div>
  )
}
