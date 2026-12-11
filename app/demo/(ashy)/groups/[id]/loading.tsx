import { LoadingText } from "@/app/demo/(ashy)/_components/loading-figures"
import { Facts } from "@/components/kit/facts"
import { CardStack, MainAside } from "@/components/kit/layout"
import { Section } from "@/components/kit/page-header"
import { PageSkeleton, SkeletonCard } from "@/components/kit/states"

export default function DemoGroupDetailLoading() {
  return (
    <PageSkeleton back actions>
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
        <MainAside width="sm" aside={<SkeletonCard className="h-52" />}>
          <SkeletonCard className="h-60" />
        </MainAside>
        <Section title="Matched streams">
          <SkeletonCard className="h-52" />
        </Section>
      </CardStack>
    </PageSkeleton>
  )
}
