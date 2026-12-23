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
              <SkeletonCard className="h-70.5 @min-[25.5rem]/page:h-56.25 @min-[40rem]/page:h-59.25 @min-[56rem]/page:h-73.5 @min-[79rem]/page:h-59.25" />
              <SkeletonCard className="h-63.5 sm:h-64.5" />
            </>
          }
        >
          <SkeletonCard className="h-49 @min-[28.5rem]/page:h-44 @min-[40rem]/page:h-47" />
          <SkeletonCard className="h-96 @min-[25.5rem]/page:h-53.25 @min-[31.5rem]/page:h-39 @min-[40rem]/page:h-42" />
          <SkeletonCard className="h-60.5 sm:h-61.25" />
        </MainAside>
      </CardStack>
      <Section title="Recent activity" note={BLANK_LINE}>
        <SkeletonCard className="h-53 @min-[40rem]/page:h-44" />
      </Section>
    </PageSkeleton>
  )
}
