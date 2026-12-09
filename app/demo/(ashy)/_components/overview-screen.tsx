"use client"

import { useCallback, useMemo, useRef, useState } from "react"
import { CheckCircle2Icon, PlusIcon } from "lucide-react"

import { demoApi } from "@/app/demo/_lib/api"
import { demoEntities } from "@/app/demo/_lib/entities"
import { ITEM_STATUS } from "@/app/demo/_lib/filters"
import {
  DEMO_NOW,
  type OverviewPayload,
  type WorkspaceItem,
} from "@/app/demo/_lib/store"
import { BarList } from "@/components/kit/bar-list"
import { CappedList } from "@/components/kit/capped-list"
import {
  DateRangeField,
  type DateRangeValue,
} from "@/components/kit/date-range-field"
import { Facts } from "@/components/kit/facts"
import { Freshness } from "@/components/kit/freshness"
import { CardGrid } from "@/components/kit/layout"
import { LinkButton } from "@/components/kit/link-button"
import { Meter, MeterStack } from "@/components/kit/meter"
import { NameLine } from "@/components/kit/name-line"
import { PageHeader, Section } from "@/components/kit/page-header"
import { RowLink } from "@/components/kit/row-link"
import { Segmented } from "@/components/kit/segmented"
import { Stat, StatGrid } from "@/components/kit/stat"
import { EmptyState, ErrorState } from "@/components/kit/states"
import { StatusBadge, statusOf } from "@/components/kit/status-badge"
import { Tag } from "@/components/kit/tag"
import { Time } from "@/components/kit/time"
import { TimeSeries } from "@/components/kit/time-series"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { describeError } from "@/lib/api"
import { formatNumber } from "@/lib/format"

const TELEMETRY_SERIES = [
  {
    key: "throughput" as const,
    label: "Requests / min",
    color: "var(--chart-1)",
  },
  {
    key: "errors" as const,
    label: "Errors / min",
    color: "var(--chart-2)",
  },
]

type WindowPreset = "24h" | "7d" | "30d"

const WINDOW_OPTIONS: { value: WindowPreset; label: string }[] = [
  { value: "24h", label: "24h" },
  { value: "7d", label: "7d" },
  { value: "30d", label: "30d" },
]

export function OverviewScreen({ initial }: { initial: OverviewPayload }) {
  const [data, setData] = useState(initial)
  const [loading, setLoading] = useState(false)
  // Freshness counts on the real clock, from when this screen mounted with
  // its server-fetched data (the demo data's own clock, DEMO_NOW, is fixed:
  // counting from it would always read as stale).
  const [updatedAt, setUpdatedAt] = useState<number>(() => Date.now())
  const [error, setError] = useState<string | null>(null)
  const [windowPreset, setWindowPreset] = useState<WindowPreset>("24h")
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

  const seriesData = useMemo(() => {
    if (windowPreset === "7d") return data.throughputSeries7d
    if (windowPreset === "30d") return data.throughputSeries30d
    return data.throughputSeries
  }, [data, windowPreset])

  const maxCat = Math.max(1, ...data.byCategory.map((c) => c.count))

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

      <StatGrid>
        <Stat
          label="Total items"
          value={formatNumber(data.totals.all)}
          hint={`${formatNumber(data.totals.active)} active`}
          href="/demo/items"
          hrefLabel="Open all items"
        />
        <Stat
          label="Needs attention"
          value={formatNumber(data.totals.attention)}
          hint={`${formatNumber(data.totals.failed)} failed · ${formatNumber(data.totals.degraded)} degraded`}
          href="/demo/items?attention=1"
          hrefLabel="Open items needing attention"
        />
        <Stat
          label="Active rules"
          value={`${formatNumber(data.totals.rulesEnabled)} / ${formatNumber(data.totals.rulesTotal)}`}
          hint="Routing & alerts"
          href="/demo/rules"
          hrefLabel="Open routing rules"
        />
        <Stat
          label="Unread alerts"
          value={formatNumber(data.unreadNotifications)}
          hint="Audit & notifications"
          href="/demo/activity"
          hrefLabel="Open activity log"
        />
      </StatGrid>

      <Facts
        items={[
          {
            label: "Runtime",
            value: data.runtime.maintenanceMode ? "Maintenance" : "Nominal",
          },
          {
            label: "Avg CPU",
            value: `${data.capacity.cpuPct}%`,
          },
          {
            label: "Avg memory",
            value: `${data.capacity.memPct}%`,
          },
          {
            label: "Paused items",
            value: formatNumber(data.totals.paused),
          },
        ]}
      />

      <CardGrid cols={2}>
        <Card>
          <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle>
              Request throughput ({customRange.from ? "custom" : windowPreset})
            </CardTitle>
            <div className="flex flex-wrap items-center justify-end gap-2">
              <Segmented
                label="Telemetry window"
                value={windowPreset}
                onChange={(next) => {
                  setWindowPreset(next)
                  setCustomRange({ from: "", to: "" })
                }}
                options={WINDOW_OPTIONS}
              />
              <DateRangeField
                aria-label="Custom window"
                placeholder="Range"
                direction="past"
                today={DEMO_NOW.slice(0, 10)}
                clearable
                value={customRange}
                onChange={setCustomRange}
              />
            </div>
          </CardHeader>
          <CardContent>
            <TimeSeries
              data={seriesData}
              series={TELEMETRY_SERIES}
              summary={`Workspace request and error volume over ${windowPreset}.`}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle id="by-category-heading">
              Distribution &amp; fleet capacity
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4">
            <BarList
              labelledBy="by-category-heading"
              bars={data.byCategory.map((entry) => ({
                key: entry.category,
                label: entry.label,
                share: entry.count / maxCat,
                value: formatNumber(entry.count),
              }))}
            />
            <Separator />
            <MeterStack>
              <Meter
                variant="inline"
                label="CPU"
                value={data.capacity.cpuPct}
                max={100}
                warnAt={0.75}
              />
              <Meter
                variant="inline"
                label="Mem"
                value={data.capacity.memPct}
                max={100}
                warnAt={0.8}
              />
              <Meter
                variant="inline"
                label="Queue"
                value={data.capacity.queuePct}
                max={100}
                warnAt={0.75}
              />
            </MeterStack>
          </CardContent>
        </Card>
      </CardGrid>

      <Section
        title="Needs attention"
        description={`${formatNumber(data.attention.length)} degraded or failed items`}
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
            className="divide-y divide-border surface"
            renderItem={(item) => (
              <div className="row-host flex items-center justify-between gap-4 px-4 py-3">
                <RowLink
                  href={`/demo/items/${item.id}`}
                  label={`Open ${item.name}`}
                />
                <div className="min-w-0 flex-1 space-y-0.5">
                  <NameLine
                    mono
                    className="text-sm"
                    trailing={
                      <>
                        <StatusBadge
                          look={statusOf(ITEM_STATUS, item.status)}
                        />
                        <Tag>{item.category}</Tag>
                      </>
                    }
                  >
                    {item.name}
                  </NameLine>
                  <p className="truncate text-xs text-muted-foreground">
                    Owned by {item.owner} · p95 {formatNumber(item.latencyMs)}{" "}
                    ms · {item.errorRate}% errors
                  </p>
                </div>
                <div className="hidden w-36 shrink-0 md:block">
                  <MeterStack>
                    <Meter
                      variant="inline"
                      label="CPU"
                      value={item.cpuPct}
                      max={100}
                      warnAt={0.75}
                    />
                    <Meter
                      variant="inline"
                      label="Mem"
                      value={item.memPct}
                      max={100}
                      warnAt={0.8}
                    />
                  </MeterStack>
                </div>
                <Time
                  iso={item.updatedAt}
                  mode="ago"
                  className="shrink-0 text-xs text-muted-foreground"
                />
              </div>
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
