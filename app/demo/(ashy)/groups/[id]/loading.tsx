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
    <PageSkeleton back meta actions={2}>
      <CardStack>
        <Facts
          items={[
            { label: "Health", value: <LoadingText>94.2%</LoadingText> },
            {
              label: "Matched streams",
              value: <LoadingText>24</LoadingText>,
            },
            { label: "Open incidents", value: <LoadingText>2</LoadingText> },
            { label: "Updated", value: <LoadingText>18m ago</LoadingText> },
          ]}
        />
        <MainAside
          width="md"
          aside={
            <SkeletonCard className="h-53.75 @min-[25.5rem]/page:h-39.5 @min-[40rem]/page:h-42.5 @min-[56rem]/page:h-56.75 @min-[79rem]/page:h-42.5" />
          }
        >
          <SkeletonCard className="h-129.5 @min-[25.5rem]/page:h-93.75 @min-[26.75rem]/page:h-88.75 @min-[31.5rem]/page:h-74.5 @min-[40rem]/page:h-77.5 @min-[47rem]/page:h-63.25 @min-[56rem]/page:h-77.5 @min-[69rem]/page:h-63.25" />
        </MainAside>
      </CardStack>
      <Section title="Matched streams" note={BLANK_LINE}>
        <SkeletonCard className="h-50" />
      </Section>
    </PageSkeleton>
  )
}
