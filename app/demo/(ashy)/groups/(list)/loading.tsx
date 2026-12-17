import { CardGrid } from "@/components/kit/layout"
import { PageSkeleton, SkeletonCard } from "@/components/kit/states"

export default function DemoGroupsLoading() {
  return (
    <PageSkeleton actions filters>
      <CardGrid cols={3} density="entries">
        {Array.from({ length: 12 }, (_, index) => (
          <SkeletonCard
            key={index}
            className="h-31.25 sm:h-33.25"
          />
        ))}
      </CardGrid>
    </PageSkeleton>
  )
}
