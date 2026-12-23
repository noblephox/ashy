import { LoadingFigures } from "@/app/demo/(ashy)/_components/loading-figures"
import { CardStack } from "@/components/kit/layout"
import {
  PageSkeleton,
  SkeletonCard,
  SkeletonFilters,
} from "@/components/kit/states"
import { Skeleton } from "@/components/ui/skeleton"

/** The heatmap, the tab the page opens on. */
export default function DemoSchedulesLoading() {
  return (
    <PageSkeleton actions>
      <div className="grid gap-2 *:min-w-0">
        <Skeleton className="h-8 w-36 rounded-lg pointer-coarse:h-10" />
        <SkeletonFilters pills={3} />
        <CardStack>
          <SkeletonCard className="h-64 sm:h-67 @min-[47rem]/page:h-77.5" />
          <LoadingFigures
            figures={[
              { label: "Active schedules", value: "65", note: "7 paused" },
              { label: "Runs per week", value: "359", note: "About 51 a day" },
              {
                label: "Busiest hour (UTC)",
                value: "01:00",
                note: "21 runs a week",
              },
              { label: "Most at once", value: "3", note: "Sun 01:00 UTC" },
            ]}
          />
        </CardStack>
      </div>
    </PageSkeleton>
  )
}
