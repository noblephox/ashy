import {
  BLANK_LINE,
  LoadingText,
} from "@/app/demo/(ashy)/_components/loading-figures"
import { Facts } from "@/components/kit/facts"
import { CardStack, MainAside } from "@/components/kit/layout"
import { Section } from "@/components/kit/page-header"
import { PageSkeleton, SkeletonCard } from "@/components/kit/states"

export default function DemoGroupDetailLoading() {
  return (
    <PageSkeleton back meta actions={4}>
      <CardStack>
        <Facts
          items={[
            { label: "Health", value: <LoadingText>94.2%</LoadingText> },
            {
              label: "Matched streams",
              value: <LoadingText>24</LoadingText>,
            },
            { label: "Incidents", value: <LoadingText>2</LoadingText> },
            { label: "Updated", value: <LoadingText>18m ago</LoadingText> },
          ]}
        />
        <MainAside
          width="md"
          aside={
            <SkeletonCard className="h-45 @min-[23.25rem]/page:h-40 @min-[40rem]/page:h-43 @min-[56rem]/page:h-56.75 @min-[78rem]/page:h-43" />
          }
        >
          <SkeletonCard className="h-132 @min-[25.5rem]/page:h-96.25 @min-[26.5rem]/page:h-91.25 @min-[31.5rem]/page:h-76.5 @min-[40rem]/page:h-79.5 @min-[47rem]/page:h-64.75 @min-[56rem]/page:h-79.5 @min-[69rem]/page:h-64.75" />
        </MainAside>
      </CardStack>
      <Section title="Matched streams" note={BLANK_LINE}>
        <SkeletonCard className="h-50" />
      </Section>
    </PageSkeleton>
  )
}
