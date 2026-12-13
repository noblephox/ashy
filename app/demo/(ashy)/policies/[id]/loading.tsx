import { LoadingText } from "@/app/demo/(ashy)/_components/loading-figures"
import { Facts } from "@/components/kit/facts"
import { Section } from "@/components/kit/page-header"
import { PageSkeleton, SkeletonTable } from "@/components/kit/states"

export default function DemoPolicyDetailLoading() {
  return (
    <PageSkeleton back meta actions>
      <Facts
        items={[
          { label: "Parent", value: <LoadingText>BasePolicy</LoadingText> },
          {
            label: "Inheritance depth",
            value: <LoadingText>Depth 1</LoadingText>,
          },
          {
            label: "Own overrides",
            value: <LoadingText>3 of 12</LoadingText>,
          },
          {
            label: "Enabled checks",
            value: <LoadingText>10 of 12</LoadingText>,
          },
          {
            label: "Attached groups",
            value: <LoadingText>EU Payments</LoadingText>,
          },
        ]}
      />
      <Section title="Effective checks">
        <SkeletonTable
          filters={false}
          rows={12}
          pager={false}
          phoneList={{ lines: 2, sort: true }}
        />
      </Section>
    </PageSkeleton>
  )
}
