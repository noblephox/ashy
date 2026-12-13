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
          width="sm"
          aside={
            <CardStack>
              <SkeletonCard className="h-59" />
              <SkeletonCard className="h-48.5" />
            </CardStack>
          }
        >
          <CardStack>
            <SkeletonCard className="h-82" />
            <SkeletonCard className="h-32.5" />
          </CardStack>
        </MainAside>
      </CardStack>
    </PageSkeleton>
  )
}
