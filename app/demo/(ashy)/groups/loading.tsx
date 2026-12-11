import { CardGrid } from "@/components/kit/layout"
import { PageSkeleton, SkeletonCard } from "@/components/kit/states"

export default function DemoGroupsLoading() {
  return (
    <PageSkeleton actions filters>
      <CardGrid cols={3}>
        {Array.from({ length: 12 }, (_, index) => (
          <SkeletonCard key={index} className="h-35.25" />
        ))}
      </CardGrid>
    </PageSkeleton>
  )
}
