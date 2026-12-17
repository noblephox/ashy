import {
  BLANK_LINE,
  LoadingText,
} from "@/app/demo/(ashy)/_components/loading-figures"
import { Facts } from "@/components/kit/facts"
import { CardStack, MainAside } from "@/components/kit/layout"
import { Section } from "@/components/kit/page-header"
import { PageSkeleton, SkeletonCard } from "@/components/kit/states"

export default function DemoItemDetailLoading() {
  return (
    <PageSkeleton back meta actions={3}>
      <CardStack>
        <Facts
          items={[
            {
              label: "Throughput",
              value: <LoadingText>1,240/min</LoadingText>,
            },
            { label: "p95 latency", value: <LoadingText>148 ms</LoadingText> },
            { label: "Error rate", value: <LoadingText>0.42%</LoadingText> },
            { label: "Updated", value: <LoadingText>12m ago</LoadingText> },
          ]}
        />
        <MainAside
          width="md"
          aside={
            <>
              <SkeletonCard className="h-75.5" />
              <SkeletonCard className="h-64" />
            </>
          }
        >
          <SkeletonCard className="h-50" />
          <SkeletonCard className="h-59 @min-[58rem]/page:h-44" />
          <SkeletonCard className="h-57" />
        </MainAside>
      </CardStack>
      <Section title="Recent activity" note={BLANK_LINE}>
        <SkeletonCard className="h-53 @min-[40rem]/page:h-44" />
      </Section>
    </PageSkeleton>
  )
}
