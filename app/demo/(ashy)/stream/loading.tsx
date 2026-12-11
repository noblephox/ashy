import { MainAside } from "@/components/kit/layout"
import {
  PageSkeleton,
  SkeletonCard,
  SkeletonFilters,
  SkeletonTable,
} from "@/components/kit/states"
import { Skeleton } from "@/components/ui/skeleton"

export default function DemoLiveStreamLoading() {
  return (
    <PageSkeleton>
      {/* The strip of live figures: one row, or stacked. */}
      <Skeleton className="h-84.5 rounded-xl sm:h-28" />
      <div className="grid gap-2 *:min-w-0">
        <SkeletonFilters />
        <MainAside width="md" aside={<SkeletonCard className="h-161.5" />}>
          <SkeletonTable filters={false} rows={20} />
        </MainAside>
      </div>
    </PageSkeleton>
  )
}
