import { LoadingText } from "@/app/demo/(ashy)/_components/loading-figures"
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
        <MainAside width="sm" aside={<SkeletonCard className="h-76.5" />}>
          <CardStack>
            <SkeletonCard className="h-50" />
            <SkeletonCard className="h-104 sm:h-59" />
            <SkeletonCard className="h-93.5" />
            <Section title="Recent activity">
              <SkeletonCard className="h-53 sm:h-48" />
            </Section>
          </CardStack>
        </MainAside>
      </CardStack>
    </PageSkeleton>
  )
}
