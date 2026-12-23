import {
  BLANK_LINE,
  LoadingText,
} from "@/app/demo/(ashy)/_components/loading-figures"
import { Facts } from "@/components/kit/facts"
import { Section } from "@/components/kit/page-header"
import { PageSkeleton, SkeletonTable } from "@/components/kit/states"
import { Skeleton } from "@/components/ui/skeleton"

/**
 * As the page of an execution without a fired check: three of four are, and
 * whether one fired is not known before the data. The facts at the top stand
 * where they are in both.
 */
export default function DemoExecutionDetailLoading() {
  return (
    <PageSkeleton back meta={2} actions={2}>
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
      <Section
        title="Metrics"
        actions={<Skeleton className="h-8 w-28 rounded-lg pointer-coarse:h-10" />}
      >
        <Facts
          items={[
            { label: "Fired checks", value: <LoadingText>None</LoadingText> },
            { label: "Partitions", value: <LoadingText>4</LoadingText> },
            { label: "Avg CPU", value: <LoadingText>76%</LoadingText> },
            { label: "Peak memory", value: <LoadingText>2,133 MB</LoadingText> },
            { label: "Policy eval", value: <LoadingText>30 ms</LoadingText> },
            {
              label: "Alert groups",
              wide: true,
              value: <LoadingText>AP-SOUTH Nightly Batch</LoadingText>,
            },
          ]}
        />
      </Section>
      <Section title="Partition breakdown" note={BLANK_LINE}>
        <SkeletonTable
          filters={false}
          density="compact"
          rows={3}
          pager={false}
          phoneList={{}}
        />
      </Section>
    </PageSkeleton>
  )
}
