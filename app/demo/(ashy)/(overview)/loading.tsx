import { CardStack, SplitRow } from "@/components/kit/layout"
import { Section } from "@/components/kit/page-header"
import {
  BLANK_LINE,
  blank,
  LoadingFigures,
} from "@/app/demo/(ashy)/_components/loading-figures"
import {
  PageSkeleton,
  SkeletonCard,
  SkeletonFigure,
} from "@/components/kit/states"
import { StatusText } from "@/components/kit/status-badge"
import { Skeleton } from "@/components/ui/skeleton"
import { ChartCard } from "@/components/widgets/chart-card"
import { KpiCard, KpiCardGrid } from "@/components/widgets/kpi-card"

/** The overview's shape, in its own route group so it stands in for /demo only. */
export default function DemoLoading() {
  return (
    <PageSkeleton actions>
      <CardStack>
        <KpiCardGrid>
          <KpiCard
            label="Total items"
            value={<SkeletonFigure />}
            caption={BLANK_LINE}
          />
          <KpiCard
            label="Needs attention"
            value={<SkeletonFigure />}
            caption={BLANK_LINE}
          />
          <KpiCard
            label="Requests / min"
            value={<SkeletonFigure />}
            caption={blank("−23.8% from 1,830 a day ago")}
          />
          <KpiCard
            label="Errors / min"
            value={<SkeletonFigure />}
            caption={blank("+14.3% from 28 a day ago")}
          />
        </KpiCardGrid>
        <LoadingFigures
          figures={[
            {
              label: "Active rules",
              value: "10 / 14",
              note: "2 muted · 2 draft",
            },
            { label: "Unread alerts", value: "2", note: "1 critical" },
            {
              label: "Runtime",
              value: (
                <StatusText look={{ tone: "warn", label: "Degraded" }} />
              ),
              note: "4 items failed",
            },
            { label: "Avg CPU", value: "47%", note: "Highest 97%" },
            { label: "Avg memory", value: "56%", note: "Highest 96%" },
          ]}
        />
        <SplitRow ratio="2:1">
          <ChartCard
            title="Request throughput (24h)"
            action={
              <Skeleton className="h-8 w-24 rounded-lg pointer-coarse:h-10" />
            }
          >
            <Skeleton className="h-55 @min-[30rem]/page:h-81.5" />
          </ChartCard>
          <ChartCard title="Items by category">
            <Skeleton className="h-81.5" />
          </ChartCard>
        </SplitRow>
        <ChartCard title="Fleet capacity">
          <div className="@container">
            <Skeleton className="h-32 @[32rem]:h-8" />
          </div>
        </ChartCard>
      </CardStack>
      {/* Six rows of items needing attention and the "Show all" line. */}
      <Section title="Needs attention" note={BLANK_LINE}>
        <div className="grid gap-2">
          <SkeletonCard className="h-102.25" />
          <Skeleton className="h-8 w-36 rounded-lg pointer-coarse:h-10" />
        </div>
      </Section>
    </PageSkeleton>
  )
}
