import { LoadingFigures } from "@/app/demo/(ashy)/_components/loading-figures"
import {
  PageSkeleton,
  SkeletonCard,
  SkeletonFilters,
} from "@/components/kit/states"

/** The heatmap, the tab the page opens on. */
export default function DemoSchedulesLoading() {
  return (
    <PageSkeleton actions views>
      <div className="grid gap-2 *:min-w-0">
        <SkeletonFilters />
        <div className="grid gap-2">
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
          <SkeletonCard className="h-69.5 sm:h-80" />
        </div>
      </div>
    </PageSkeleton>
  )
}
