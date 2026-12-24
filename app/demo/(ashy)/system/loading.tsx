import { skeletonRows } from "@/app/demo/(ashy)/_components/skeleton-rows"
import { SYSTEM_EVENTS_TABLE_KEY } from "@/app/demo/_lib/fleet-entities"
import { LoadingFigures } from "@/app/demo/(ashy)/_components/loading-figures"
import { PageSkeleton, SkeletonTable } from "@/components/kit/states"
import { StatusText } from "@/components/kit/status-badge"
import { Skeleton } from "@/components/ui/skeleton"
import { DEFAULT_PAGE_SIZE } from "@/lib/page-size-prefs"

export default async function DemoSystemLoading() {
  const rows = await skeletonRows(SYSTEM_EVENTS_TABLE_KEY, DEFAULT_PAGE_SIZE)
  return (
    <PageSkeleton>
      <LoadingFigures
        figures={[
          {
            label: "Engine status",
            value: (
              <StatusText look={{ tone: "warn", label: "Degraded" }} />
            ),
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
          // One line or two, as in activity/loading.tsx.
          rowHeight="h-10 @min-[64rem]/page:h-8.5 @min-[72rem]/page:h-7.5 @min-[80rem]/page:h-6"
          phoneList={{ lines: 3 }}
        />
      </div>
    </PageSkeleton>
  )
}
