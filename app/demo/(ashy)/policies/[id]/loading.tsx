import {
  BLANK_LINE,
  LoadingText,
} from "@/app/demo/(ashy)/_components/loading-figures"
import { Facts } from "@/components/kit/facts"
import { CardStack } from "@/components/kit/layout"
import { Section } from "@/components/kit/page-header"
import {
  PageSkeleton,
  SkeletonCard,
  SkeletonTable,
} from "@/components/kit/states"

export default function DemoPolicyDetailLoading() {
  return (
    <PageSkeleton back meta actions>
      <CardStack>
        <Facts
          items={[
            {
              label: "Inheritance depth",
              value: <LoadingText>1</LoadingText>,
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
              value: <LoadingText>2</LoadingText>,
            },
          ]}
        />
        <SkeletonCard className="h-49 @min-[25.5rem]/page:h-34.75 @min-[50rem]/page:h-27.75" />
      </CardStack>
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
