import {
  BLANK_LINE,
  LoadingText,
} from "@/app/demo/(ashy)/_components/loading-figures"
import { Facts } from "@/components/kit/facts"
import { Section } from "@/components/kit/page-header"
import { PageSkeleton, SkeletonTable } from "@/components/kit/states"

export default function DemoPolicyDetailLoading() {
  return (
    <PageSkeleton back actions>
      <Facts
        items={[
          {
            label: "Parent policy",
            value: <LoadingText chip>EU Core SLA</LoadingText>,
          },
          { label: "Inheritance depth", value: <LoadingText>1</LoadingText> },
          { label: "Own overrides", value: <LoadingText>3 of 12</LoadingText> },
          {
            label: "Enabled checks",
            value: <LoadingText>10 of 12</LoadingText>,
          },
          {
            label: "Attached groups",
            wide: true,
            value: <LoadingText chip>EU Tier-1 Payments</LoadingText>,
          },
        ]}
      />
      <Section title="Effective checks" note={BLANK_LINE}>
        <SkeletonTable
          filters={false}
          rows={10}
          showPageSize={false}
          phoneList={{ lines: 2, sort: true }}
        />
      </Section>
    </PageSkeleton>
  )
}
