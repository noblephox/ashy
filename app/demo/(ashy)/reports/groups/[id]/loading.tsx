import { LoadingDayCard } from "@/app/demo/(ashy)/_components/day-grid"
import {
  BLANK_LINE,
  blank,
  LoadingText,
} from "@/app/demo/(ashy)/_components/loading-figures"
import { Facts } from "@/components/kit/facts"
import { CardStack } from "@/components/kit/layout"
import { Section } from "@/components/kit/page-header"
import { PageSkeleton, SkeletonTable } from "@/components/kit/states"

export default function DemoReportGroupLoading() {
  return (
    <PageSkeleton back meta={3}>
      <CardStack>
        <Facts
          items={[
            {
              label: "Matched streams",
              value: <LoadingText>3</LoadingText>,
              hint: blank("None normal"),
            },
            {
              label: "Critical",
              value: <LoadingText>1</LoadingText>,
              hint: blank("Up to 11.75% errors"),
            },
            {
              label: "Warning",
              value: <LoadingText>2</LoadingText>,
              hint: blank("Up to 3.56% errors"),
            },
            {
              label: "Group health",
              value: <LoadingText>89.1%</LoadingText>,
              hint: blank("Average of its streams"),
            },
          ]}
        />
        <LoadingDayCard />
      </CardStack>
      <Section title="Matched streams" note={BLANK_LINE}>
        <SkeletonTable
          filters={false}
          rows={3}
          pager={false}
          phoneSort
        />
      </Section>
    </PageSkeleton>
  )
}
