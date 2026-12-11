import { CardStack } from "@/components/kit/layout"
import {
  BLANK_LINE,
  blank,
} from "@/app/demo/(ashy)/_components/loading-figures"
import { Section } from "@/components/kit/page-header"
import {
  PageSkeleton,
  SkeletonCard,
  SkeletonFigure,
} from "@/components/kit/states"
import { Skeleton } from "@/components/ui/skeleton"
import { ChartCard } from "@/components/widgets/chart-card"
import { KpiCard, KpiCardGrid } from "@/components/widgets/kpi-card"

export default function DemoReportsLoading() {
  return (
    <PageSkeleton>
      <CardStack>
        <KpiCardGrid>
          <KpiCard
            label="Total streams"
            value={<SkeletonFigure />}
            caption={BLANK_LINE}
          />
          <KpiCard
            label="Critical"
            value={<SkeletonFigure />}
            caption={BLANK_LINE}
          />
          <KpiCard
            label="Warning"
            value={<SkeletonFigure />}
            caption={BLANK_LINE}
          />
          <KpiCard
            label="Avg health"
            value={<SkeletonFigure />}
            caption={blank("Lowest 88.1%, EU Catalog & Search")}
          />
        </KpiCardGrid>
        <div className="grid gap-2 lg:grid-cols-2">
          <ChartCard title="Streams by level">
            <Skeleton className="h-74 sm:h-50" />
          </ChartCard>
          <ChartCard title="Top firing checks" description="Last 30 days">
            <Skeleton className="h-38" />
          </ChartCard>
        </div>
      </CardStack>

      <Section title="Group health" description={BLANK_LINE}>
        <SkeletonCard className="h-200.75" />
      </Section>
    </PageSkeleton>
  )
}
