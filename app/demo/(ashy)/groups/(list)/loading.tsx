import { TableStrip } from "@/components/kit/columns-menu"
import { CardGrid } from "@/components/kit/layout"
import {
  PageSkeleton,
  SkeletonCard,
  SkeletonFilters,
} from "@/components/kit/states"
import { Skeleton } from "@/components/ui/skeleton"

export default function DemoGroupsLoading() {
  return (
    <PageSkeleton actions>
      <div className="grid gap-2 *:min-w-0">
        <TableStrip
          viewAlways
          filters={<SkeletonFilters />}
          view={
            <Skeleton className="h-8 w-22 rounded-lg pointer-coarse:h-10" />
          }
        />
        <CardGrid cols={3} density="entries">
          {Array.from({ length: 12 }, (_, index) => (
            <SkeletonCard key={index} className="h-33.75 @min-[40rem]/page:h-34.75" />
          ))}
        </CardGrid>
        <div aria-hidden="true" className="min-h-8 pointer-coarse:min-h-10" />
      </div>
    </PageSkeleton>
  )
}
