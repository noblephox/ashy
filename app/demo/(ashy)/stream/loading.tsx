import { skeletonRows } from "@/app/demo/(ashy)/_components/skeleton-rows"
import { STREAM_TABLE_KEY } from "@/app/demo/_lib/fleet-entities"
import { MainAside } from "@/components/kit/layout"
import {
  PageSkeleton,
  SkeletonCard,
  SkeletonFilters,
  SkeletonTable,
  type SkeletonSentence,
} from "@/components/kit/states"
import { Skeleton } from "@/components/ui/skeleton"
import { DEFAULT_PAGE_SIZE } from "@/lib/page-size-prefs"

/** The messages as the page first lists them. Beside them Level, Service, Latency, Code, Time. */
const SENTENCE: SkeletonSentence = {
  widths: [
    301.4, 322.3, 349.3, 281.4, 356, 322.3, 349.3, 281.4, 356, 322.3, 338.3,
    281.4, 338.3, 322.3, 338.3, 281.4, 356, 281.4, 338.3, 327.8,
  ],
  beside: [
    116,
    172,
    { width: 92, from: 620 },
    { width: 64, from: 840 },
    { width: 124, from: 840 },
  ],
  // Under its 240: Level and Service stay at every width.
  min: 230,
}

export default async function DemoLiveStreamLoading() {
  const rows = await skeletonRows(STREAM_TABLE_KEY, DEFAULT_PAGE_SIZE)
  return (
    <PageSkeleton actions>
      {/* The strip of live figures: one row, two rows, or stacked. */}
      <div className="@container/live min-w-0">
        <Skeleton className="h-72.5 rounded-xl @2xl/live:h-48.25 @4xl/live:h-24" />
      </div>
      <div className="grid gap-2 *:min-w-0">
        <SkeletonFilters />
        <MainAside
          width="md"
          sticky
          // Without room beside the table there is none, as on the page.
          className="@max-[56rem]/page:[&>aside]:hidden"
          aside={
            // Beside the table it is stretched to its foot, like the real one.
            <SkeletonCard />
          }
        >
          <SkeletonTable
            filters={false}
            rows={rows}
            sentence={SENTENCE}
            phoneList={{}}
          />
        </MainAside>
      </div>
    </PageSkeleton>
  )
}
