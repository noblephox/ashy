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
    <PageSkeleton actions>
      {/* The strip of live figures: one row, two rows, or stacked. */}
      <div className="@container/live min-w-0">
        <Skeleton className="h-72 rounded-xl @2xl/live:h-48 @4xl/live:h-24" />
      </div>
      <div className="grid gap-2 *:min-w-0">
        <SkeletonFilters />
        <MainAside width="md" sticky aside={<SkeletonCard className="h-161.5" />}>
          <SkeletonTable filters={false} rows={20} phoneList={{ lines: 3 }} />
        </MainAside>
      </div>
    </PageSkeleton>
  )
}
