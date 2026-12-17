import { LoadingFigures } from "@/app/demo/(ashy)/_components/loading-figures"
import { CardStack } from "@/components/kit/layout"
import { Section } from "@/components/kit/page-header"
import {
  PageSkeleton,
  SkeletonCard,
  SkeletonTable,
} from "@/components/kit/states"

export default function DemoReportGroupLoading() {
  return (
    <PageSkeleton back meta>
      <CardStack>
        <LoadingFigures
          stats
          figures={[
            { label: "Member streams", value: "3", note: "None normal" },
            { label: "Critical", value: "1", note: "Up to 11.75% errors" },
            { label: "Warning", value: "2", note: "Up to 3.56% errors" },
            { label: "Group health", value: "89.1%", note: "30-day average" },
          ]}
        />
        <SkeletonCard className="h-70.5 max-sm:h-80.5 @min-[36rem]/page:h-51.5 @min-[54rem]/page:h-42 @min-[70rem]/page:h-32.5" />
      </CardStack>
      <Section title="Member streams">
        <SkeletonTable filters={false} rows={3} pager={false} phoneSort />
      </Section>
    </PageSkeleton>
  )
}
