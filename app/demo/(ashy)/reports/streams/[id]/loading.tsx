import { LoadingText } from "@/app/demo/(ashy)/_components/loading-figures"
import { Facts } from "@/components/kit/facts"
import { CardStack, MainAside } from "@/components/kit/layout"
import { PageSkeleton, SkeletonCard } from "@/components/kit/states"

export default function DemoReportStreamLoading() {
  return (
    <PageSkeleton back meta actions>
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
              <SkeletonCard className="h-56.25" />
              <SkeletonCard className="h-48.5" />
            </>
          }
        >
          <SkeletonCard className="h-73 @min-[32rem]/page:h-82" />
          <SkeletonCard className="h-70.5 max-sm:h-80.5 @min-[36rem]/page:h-51.5 @min-[78rem]/page:h-42" />
        </MainAside>
      </CardStack>
    </PageSkeleton>
  )
}
