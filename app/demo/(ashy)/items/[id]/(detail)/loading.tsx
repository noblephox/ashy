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
    <PageSkeleton back titleWidth="w-48" meta={2} actions={3}>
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
              <SkeletonCard className="h-56.25 @min-[40rem]/page:h-59.25 @min-[56rem]/page:h-73.5 @min-[79rem]/page:h-59.25" />
              <SkeletonCard className="h-62.5 sm:h-63.5 sm:pointer-coarse:h-65.5" />
            </>
          }
        >
          <SkeletonCard className="h-49.5 @min-[28.5rem]/page:h-44.5 @min-[40rem]/page:h-47.5" />
          <SkeletonCard className="h-53.25 @min-[40rem]/page:h-56.25 @min-[56rem]/page:h-42" />
          <SkeletonCard className="h-58.25 sm:h-61.25 max-sm:pointer-coarse:h-60.5 sm:pointer-coarse:h-63.5" />
        </MainAside>
      </CardStack>
      <Section title="Recent activity" note={BLANK_LINE}>
        <SkeletonCard className="h-60.5 @min-[23rem]/page:h-50.5 @min-[34rem]/page:h-47.5" />
      </Section>
    </PageSkeleton>
  )
}
