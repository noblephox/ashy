import { CardGrid } from "@/components/kit/layout"
import { PageSkeleton, SkeletonCard } from "@/components/kit/states"

export default function DemoGroupsLoading() {
  return (
    <PageSkeleton actions filters>
      <CardGrid cols={3} density="entries">
        {Array.from({ length: 12 }, (_, index) => (
          <SkeletonCard
            key={index}
            className="h-48.25 @min-[76rem]/page:h-35.25"
          />
        ))}
      </CardGrid>
    </PageSkeleton>
  )
}
