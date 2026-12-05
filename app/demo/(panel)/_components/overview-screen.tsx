"use client"

import { useCallback, useState } from "react"
import Link from "next/link"
import { CheckCircle2Icon, PlusIcon } from "lucide-react"

import { BarList } from "@/components/kit/bar-list"
import { CappedList } from "@/components/kit/capped-list"
import { Freshness } from "@/components/kit/freshness"
import { CardGrid } from "@/components/kit/layout"
import { LinkButton } from "@/components/kit/link-button"
import { PageHeader, Section } from "@/components/kit/page-header"
import { RowLink } from "@/components/kit/row-link"
import { Stat, StatGrid } from "@/components/kit/stat"
import { EmptyState, ErrorState } from "@/components/kit/states"
import { StatusBadge, statusOf } from "@/components/kit/status-badge"
import { Tag } from "@/components/kit/tag"
import { Time } from "@/components/kit/time"
import { TimeSeries } from "@/components/kit/time-series"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { describeError } from "@/lib/api"
import { demoApi } from "@/lib/demo-api"
import { ITEM_STATUS } from "@/lib/demo-filters"
import type { OverviewPayload, WorkspaceItem } from "@/lib/demo-store"
import { formatNumber } from "@/lib/format"

export function OverviewScreen({ initial }: { initial: OverviewPayload }) {
  const [data, setData] = useState(initial)
  const [loading, setLoading] = useState(false)
  const [updatedAt, setUpdatedAt] = useState<number>(Date.parse(initial.now))
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    setLoading(true)
    try {
      const next = await demoApi.overview()
      setData(next)
      setUpdatedAt(Date.now())
      setError(null)
    } catch (err) {
      setError(describeError(err))
    } finally {
      setLoading(false)
    }
  }, [])

  const maxCat = Math.max(1, ...data.byCategory.map((c) => c.count))

  return (
    <div className="grid gap-8">
      <PageHeader
        title="Overview"
        description="Workspace health, throughput, and items needing attention."
        meta={
          <Freshness
            updatedAt={updatedAt}
            loading={loading}
            error={error}
            onRefresh={() => void refresh()}
          />
        }
        actions={
          <LinkButton href="/demo/items/new" variant="default" size="sm">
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
          label="Paused"
          value={formatNumber(data.totals.paused)}
          hint="Manual maintenance"
          href="/demo/items?status=paused"
          hrefLabel="Open paused items"
        />
        <Stat
          label="Unread alerts"
          value={formatNumber(data.unreadNotifications)}
          hint="Check header bell"
          href="/demo/settings"
          hrefLabel="Open alert settings"
        />
      </StatGrid>

      <CardGrid cols={2}>
        <Card>
          <CardHeader>
            <CardTitle>Request throughput (24h)</CardTitle>
          </CardHeader>
          <CardContent>
            <TimeSeries
              data={data.throughputSeries}
              series={[
                {
                  key: "value",
                  label: "Requests / min",
                  color: "var(--chart-1)",
                },
              ]}
              summary="Hourly workspace request volume over the last 24 hours."
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle id="by-category-heading">Items by category</CardTitle>
          </CardHeader>
          <CardContent>
            <BarList
              labelledBy="by-category-heading"
              bars={data.byCategory.map((entry) => ({
                key: entry.category,
                label: entry.label,
                share: entry.count / maxCat,
                value: formatNumber(entry.count),
              }))}
            />
          </CardContent>
        </Card>
      </CardGrid>

      <Section
        title="Needs attention"
        description={`${formatNumber(data.attention.length)} degraded or failed items`}
        actions={
          <Button
            variant="outline"
            size="sm"
            nativeButton={false}
            render={<Link href="/demo/items?attention=1" />}
          >
            View all
          </Button>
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
            className="surface divide-y divide-border"
            renderItem={(item) => (
              <div className="row-host flex items-center justify-between gap-4 px-4 py-3">
                <RowLink
                  href={`/demo/items/${item.id}`}
                  label={`Open ${item.name}`}
                />
                <div className="min-w-0 space-y-0.5">
                  <div className="cell-line">
                    <span className="truncate font-mono text-sm font-medium">
                      {item.name}
                    </span>
                    <StatusBadge look={statusOf(ITEM_STATUS, item.status)} />
                    <Tag>{item.category}</Tag>
                  </div>
                  <p className="truncate text-xs text-muted-foreground">
                    Owned by {item.owner} · p95 {formatNumber(item.latencyMs)}{" "}
                    ms
                  </p>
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
    </div>
  )
}
