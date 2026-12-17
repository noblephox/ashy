import {
  BLANK_LINE,
  LoadingText,
} from "@/app/demo/(ashy)/_components/loading-figures"
import { Facts } from "@/components/kit/facts"
import { Section } from "@/components/kit/page-header"
import {
  PageSkeleton,
  SkeletonCard,
  SkeletonTable,
} from "@/components/kit/states"
import { Skeleton } from "@/components/ui/skeleton"

/** As the execution's page: facts, evidence, shards, groups, raw metrics. */
export default function DemoExecutionDetailLoading() {
  return (
    <PageSkeleton back meta actions={2}>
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
      <Section title="Fired check evidence" note={BLANK_LINE}>
        <SkeletonCard className="h-92.5 sm:h-81.5" />
      </Section>
      <Section title="Shard breakdown" note={BLANK_LINE}>
        <SkeletonTable
          filters={false}
          density="compact"
          rows={3}
          pager={false}
          phoneList={{ lines: 2, sort: true }}
        />
      </Section>
      <Section title="Alert groups" note={BLANK_LINE}>
        <SkeletonCard className="h-14">
          <Skeleton className="h-6 w-36" />
        </SkeletonCard>
      </Section>
      <Section
        title="Raw execution metrics"
        note={BLANK_LINE}
        actions={<Skeleton className="h-7 w-24 rounded-md" />}
      >
        <Facts
          items={[
            { label: "Partitions", value: <LoadingText>4</LoadingText> },
            { label: "Avg CPU", value: <LoadingText>42%</LoadingText> },
            { label: "Peak memory", value: <LoadingText>512 MB</LoadingText> },
            { label: "Policy eval", value: <LoadingText>18 ms</LoadingText> },
          ]}
        />
      </Section>
    </PageSkeleton>
  )
}
