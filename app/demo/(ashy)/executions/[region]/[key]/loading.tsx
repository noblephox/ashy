import {
  BLANK_LINE,
  LoadingText,
} from "@/app/demo/(ashy)/_components/loading-figures"
import { Facts } from "@/components/kit/facts"
import { CardStack, MainAside } from "@/components/kit/layout"
import { Section } from "@/components/kit/page-header"
import {
  PageSkeleton,
  SkeletonCard,
  SkeletonTable,
} from "@/components/kit/states"

/** As the execution's page: facts, evidence beside its metrics, partitions. */
export default function DemoExecutionDetailLoading() {
  return (
    <PageSkeleton back meta actions={2}>
      <CardStack>
        <Facts
          items={[
            { label: "Region", value: <LoadingText>EU-WEST</LoadingText> },
            { label: "Kind", value: <LoadingText>worker</LoadingText> },
            { label: "Tier", value: <LoadingText>tier-1</LoadingText> },
            { label: "Source", value: <LoadingText>scheduled</LoadingText> },
            { label: "Records", value: <LoadingText>48,210</LoadingText> },
            { label: "Error rate", value: <LoadingText>0.42%</LoadingText> },
            { label: "Duration", value: <LoadingText>4m 12s</LoadingText> },
            { label: "Fired", value: <LoadingText>18 Nov 09:05</LoadingText> },
          ]}
        />
        <MainAside
          label="Execution metrics"
          aside={
            <SkeletonCard className="h-62 sm:h-60.5 @min-[56rem]/page:h-89 @min-[75rem]/page:h-60.5" />
          }
        >
          <SkeletonCard className="h-89 sm:h-85" />
        </MainAside>
      </CardStack>
      <Section title="Partition breakdown" note={BLANK_LINE}>
        <SkeletonTable
          filters={false}
          density="compact"
          rows={1}
          pager={false}
          phoneList={{ lines: 2, sort: true }}
        />
      </Section>
    </PageSkeleton>
  )
}
