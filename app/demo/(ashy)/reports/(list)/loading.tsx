import { CardGrid, CardStack } from "@/components/kit/layout"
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
        <CardGrid cols={2} min="28rem">
          <ChartCard title="Streams by level">
            <div className="@container">
              <Skeleton className="h-74 @[26rem]:h-50" />
            </div>
          </ChartCard>
          <ChartCard title="Top firing checks" description="Last 30 days">
            <Skeleton className="h-59 sm:h-58" />
          </ChartCard>
        </CardGrid>
      </CardStack>

      <Section title="Group health" note={BLANK_LINE}>
        <div className="grid gap-2">
          <SkeletonCard className="h-133.75" />
          <div
            aria-hidden="true"
            className="min-h-8 pointer-coarse:min-h-10"
          />
        </div>
      </Section>
    </PageSkeleton>
  )
}
