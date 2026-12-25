import { LoadingDayCard } from "@/app/demo/(ashy)/_components/day-grid"
import { LoadingText } from "@/app/demo/(ashy)/_components/loading-figures"
import { Facts } from "@/components/kit/facts"
import { CardStack, MainAside } from "@/components/kit/layout"
import { PageSkeleton, SkeletonCard } from "@/components/kit/states"
import { Skeleton } from "@/components/ui/skeleton"
import { ChartCard } from "@/components/widgets/chart-card"

export default function DemoReportStreamLoading() {
  return (
    <PageSkeleton back titleWidth="w-62" meta={2} actions>
      <CardStack>
        <Facts
          items={[
            { label: "Health", value: <LoadingText>81.3%</LoadingText> },
            { label: "24h records", value: <LoadingText>156,561</LoadingText> },
            {
              label: "24h error rate",
              value: <LoadingText>11.75%</LoadingText>,
            },
            { label: "p95 latency", value: <LoadingText>270 ms</LoadingText> },
          ]}
        />
        <MainAside
          width="md"
          aside={
            <>
              <SkeletonCard className="h-53.25 @min-[25.5rem]/page:h-39 @min-[40rem]/page:h-42 @min-[56rem]/page:h-57.5 @min-[79rem]/page:h-43.25" />
              <SkeletonCard className="h-45 @min-[31.5rem]/page:h-35.5 @min-[40rem]/page:h-38.5 @min-[56rem]/page:h-48" />
            </>
          }
        >
          {/* The unseen action keeps the room of the metric pill; the blank is
              as high as the chart (SeriesChart: 220px, from 28rem on 256). */}
          <ChartCard
            title="14-day trend"
            action={<Skeleton className="invisible" />}
          >
            <div className="@container flex flex-1">
              <Skeleton className="min-h-55 flex-1 @[28rem]:min-h-64" />
            </div>
          </ChartCard>
          <LoadingDayCard />
        </MainAside>
      </CardStack>
    </PageSkeleton>
  )
}
