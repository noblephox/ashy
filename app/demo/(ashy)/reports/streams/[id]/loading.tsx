import { LoadingText } from "@/app/demo/(ashy)/_components/loading-figures"
import { Facts } from "@/components/kit/facts"
import { CardStack, MainAside } from "@/components/kit/layout"
import { PageSkeleton, SkeletonCard } from "@/components/kit/states"

export default function DemoReportStreamLoading() {
  return (
    <PageSkeleton back meta={2} actions>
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
          <SkeletonCard className="h-72 @min-[31.5rem]/page:h-81 @min-[40rem]/page:h-82.75 pointer-coarse:@min-[40rem]/page:h-83.75" />
          <SkeletonCard className="h-73 @min-[37.5rem]/page:h-54 @min-[40rem]/page:h-51 @min-[56rem]/page:h-70 @min-[60rem]/page:h-51 @min-[84rem]/page:h-41.5" />
        </MainAside>
      </CardStack>
    </PageSkeleton>
  )
}
