import { CardGrid } from "@/components/kit/layout"
import { PageSkeleton, SkeletonCard } from "@/components/kit/states"

export default function DemoGroupsLoading() {
  return (
    <PageSkeleton actions filters>
      <div className="grid gap-2">
        <CardGrid cols={3} density="entries">
          {Array.from({ length: 12 }, (_, index) => (
            <SkeletonCard key={index} className="h-34" />
          ))}
        </CardGrid>
        <div aria-hidden="true" className="min-h-8 pointer-coarse:min-h-10" />
      </div>
    </PageSkeleton>
  )
}
