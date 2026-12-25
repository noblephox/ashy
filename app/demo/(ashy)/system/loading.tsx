import { skeletonRows } from "@/app/demo/(ashy)/_components/skeleton-rows"
import { SYSTEM_EVENTS_TABLE_KEY } from "@/app/demo/_lib/fleet-entities"
import { LoadingFigures } from "@/app/demo/(ashy)/_components/loading-figures"
import {
  PageSkeleton,
  SkeletonTable,
  type SkeletonSentence,
} from "@/components/kit/states"
import { StatusText } from "@/components/kit/status-badge"
import { Skeleton } from "@/components/ui/skeleton"
import { DEFAULT_PAGE_SIZE } from "@/lib/page-size-prefs"

/** The events as the page first lists them. Beside them Level, Time, Target, Region, Kind, Duration. */
const SENTENCE: SkeletonSentence = {
  widths: [
    407, 356, 416, 272, 247, 329, 494, 442, 272, 247, 376, 273, 417, 238, 252,
    361, 285, 434, 350, 251,
  ],
  beside: [112, 124, 204, 104, 128, 80],
  min: 240,
}

export default async function DemoSystemLoading() {
  const rows = await skeletonRows(SYSTEM_EVENTS_TABLE_KEY, DEFAULT_PAGE_SIZE)
  return (
    <PageSkeleton>
      <LoadingFigures
        figures={[
          {
            label: "Engine status",
            value: <StatusText look={{ tone: "warn", label: "Degraded" }} />,
            note: "All regions",
          },
          { label: "Evaluated streams", value: "36", note: "This cycle" },
          { label: "Active policies", value: "9", note: "In force" },
          { label: "Audit entries", value: "60", note: "All time" },
        ]}
      />

      <div className="grid gap-2">
        <Skeleton className="h-8 w-64 rounded-lg pointer-coarse:h-10" />
        <SkeletonTable
          rows={rows}
          sentence={SENTENCE}
          phoneList={{ lines: 3 }}
        />
      </div>
    </PageSkeleton>
  )
}
