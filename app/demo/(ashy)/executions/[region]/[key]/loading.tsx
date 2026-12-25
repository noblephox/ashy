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

/**
 * As the page of an execution with a fired check: facts, evidence beside its
 * metrics, partitions. Most have none, and which it is is not known before the
 * data. But those with one are what an operator opens (they lead the list, the
 * Overview, the bell and the group pages point at them), and there the reader
 * waits for the evidence. A healthy one then moves up: the better side to be
 * wrong on.
 */
export default function DemoExecutionDetailLoading() {
  return (
    <PageSkeleton back titleWidth="w-50" meta={2} actions={2}>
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
            <SkeletonCard className="h-57.5 sm:h-60.5 @min-[56rem]/page:h-89" />
          }
        >
          <SkeletonCard className="h-97.75 @min-[29.5rem]/page:h-86.75 @min-[40rem]/page:h-84.75 @min-[56rem]/page:h-89" />
        </MainAside>
      </CardStack>
      <Section title="Partition breakdown" note={BLANK_LINE}>
        <SkeletonTable
          filters={false}
          density="compact"
          rows={1}
          pager={false}
          phoneList={{ sort: false }}
        />
      </Section>
    </PageSkeleton>
  )
}
