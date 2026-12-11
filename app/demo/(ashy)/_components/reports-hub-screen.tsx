import { CardGrid, CardStack } from "@/components/kit/layout"
import { GROUP_STATUS_MAP } from "@/app/demo/_lib/fleet-entities"
import type { ReportGroupSummary } from "@/app/demo/_lib/fleet-types"
import { LEVELS, levelColor } from "@/app/demo/_lib/levels"
import { PageHeader, Section } from "@/components/kit/page-header"
import { StatusBadge, statusOf } from "@/components/kit/status-badge"
import { Tag } from "@/components/kit/tag"
import { ChartCard } from "@/components/widgets/chart-card"
import { DonutChart } from "@/components/widgets/donut-chart"
import { EntityRow } from "@/components/widgets/entity-row"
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
 * streams split by level, the checks that fire most, and one row per alert
 * group that opens its report.
 */
export function ReportsHubScreen({ hub }: { hub: ReportsHubPayload }) {
  const { totals } = hub
  // The second fact under a level's count: how widely it is spread.
  const inGroups = (key: "criticalStreams" | "warnStreams") => {
    const n = hub.groups.filter((group) => group[key] > 0).length
    return n ? `In ${plural(n, "alert group")}` : "None now"
  }
  const lowest = [...hub.groups].sort((a, b) => a.healthPct - b.healthPct)[0]
  const mostFired = Math.max(1, ...hub.topChecks.map((check) => check.count))
  return (
    <div className="grid gap-6">
      <PageHeader title="Reports" />

      <CardStack>
        <KpiCardGrid>
          <KpiCard
            label="Total streams"
            value={formatNumber(totals.streams)}
            caption={`${formatNumber(totals.ok)} normal`}
          />
          <KpiCard
            label="Critical"
            value={formatNumber(totals.critical)}
            caption={inGroups("criticalStreams")}
          />
          <KpiCard
            label="Warning"
            value={formatNumber(totals.warn)}
            caption={inGroups("warnStreams")}
          />
          <KpiCard
            label="Avg health"
            value={`${decimal(totals.avgHealthPct, 1)}%`}
            caption={
              lowest
                ? `Lowest ${decimal(lowest.healthPct, 1)}%, ${lowest.groupName}`
                : undefined
            }
          />
        </KpiCardGrid>

        <CardGrid cols={2}>
          <ChartCard title="Streams by level">
            <DonutChart
              totalLabel="Streams"
              summary={`${plural(totals.streams, "stream")}: ${formatNumber(totals.ok)} normal, ${formatNumber(totals.warn)} warning, ${formatNumber(totals.critical)} critical.`}
              parts={[
                {
                  key: "ok",
                  label: LEVELS.ok.label,
                  value: totals.ok,
                  color: levelColor("ok"),
                },
                {
                  key: "warn",
                  label: LEVELS.warn.label,
                  value: totals.warn,
                  color: levelColor("warn"),
                },
                {
                  key: "critical",
                  label: LEVELS.critical.label,
                  value: totals.critical,
                  color: levelColor("critical"),
                },
              ]}
            />
          </ChartCard>

          <ChartCard title="Top firing checks" description="Last 30 days">
            <RankedList
              label="Check"
              columns={["Fired"]}
              rows={hub.topChecks.map((check) => ({
                key: check.label,
                name: check.label,
                badge: <StatusBadge look={LEVELS[check.level]} />,
                share: check.count / mostFired,
                values: [formatNumber(check.count)],
              }))}
            />
          </ChartCard>
        </CardGrid>
      </CardStack>

      <Section
        title="Group health"
        note={plural(hub.groups.length, "alert group")}
      >
        <ul
          aria-label="Alert groups"
          className="min-w-0 divide-y divide-border overflow-clip surface"
        >
          {hub.groups.map((group) => (
            <li key={group.groupId}>
              <GroupRow group={group} />
            </li>
          ))}
        </ul>
      </Section>
    </div>
  )
}

/** One alert group: its worst first, then its level split and its health. */
function GroupRow({ group }: { group: ReportGroupSummary }) {
  const { criticalStreams, warnStreams, okStreams } = group
  const counts = [
    criticalStreams && `${formatNumber(criticalStreams)} critical`,
    warnStreams && `${formatNumber(warnStreams)} warning`,
    okStreams && `${formatNumber(okStreams)} normal`,
  ].filter((text) => typeof text === "string")
  return (
    <EntityRow
      href={`/demo/reports/groups/${group.groupId}`}
      name={group.groupName}
      badges={
        <>
          <StatusBadge look={statusOf(GROUP_STATUS_MAP, group.status)} />
          <span className="contents max-sm:hidden">
            <Tag mono={group.region !== "ALL"}>
              {group.region === "ALL" ? "All regions" : group.region}
            </Tag>
          </span>
        </>
      }
      facts={[
        ...counts.filter((text) => !text.endsWith("normal")),
        criticalStreams || warnStreams
          ? plural(group.streamsTotal, "stream")
          : `${plural(group.streamsTotal, "stream")}, all normal`,
        `Policy: ${group.policyName}`,
      ]}
    >
      <ShareBar
        className="w-36 max-md:hidden"
        names={false}
        summary={`Streams: ${counts.join(", ")}.`}
        parts={[
          {
            key: "ok",
            label: LEVELS.ok.label,
            share: okStreams,
            color: levelColor("ok"),
          },
          {
            key: "warn",
            label: LEVELS.warn.label,
            share: warnStreams,
            color: levelColor("warn"),
          },
          {
            key: "critical",
            label: LEVELS.critical.label,
            share: criticalStreams,
            color: levelColor("critical"),
          },
        ]}
      />
      <span
        className={cn(
          "min-w-14 text-end text-sm font-medium tabular-nums",
          group.healthPct < 85
            ? "text-danger-fg"
            : group.healthPct < 95
              ? "text-warn-fg"
              : undefined
        )}
      >
        <span className="sr-only">Health </span>
        {decimal(group.healthPct, 1)}%
      </span>
    </EntityRow>
  )
}
