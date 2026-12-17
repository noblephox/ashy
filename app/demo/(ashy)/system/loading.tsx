import { skeletonRows } from "@/app/demo/(ashy)/_components/skeleton-rows"
import { SYSTEM_EVENTS_TABLE_KEY } from "@/app/demo/_lib/fleet-entities"
import { CardGrid, CardStack } from "@/components/kit/layout"
import {
  BLANK_LINE,
  LoadingFigures,
} from "@/app/demo/(ashy)/_components/loading-figures"
import { PageSkeleton, SkeletonTable } from "@/components/kit/states"
import { StatusText } from "@/components/kit/status-badge"
import { Skeleton } from "@/components/ui/skeleton"
import { ChartCard } from "@/components/widgets/chart-card"
import { DEFAULT_PAGE_SIZE } from "@/lib/page-size-prefs"

export default async function DemoSystemLoading() {
  const rows = await skeletonRows(SYSTEM_EVENTS_TABLE_KEY, DEFAULT_PAGE_SIZE)
  return (
    <PageSkeleton>
      <CardStack>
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
        <CardGrid cols={2}>
          <ChartCard title="Latest engine events">
            <div className="@container">
              <Skeleton className="h-83 @[26rem]:h-66" />
            </div>
          </ChartCard>
          <ChartCard title="Events by level" description={BLANK_LINE}>
            <div className="@container">
              <Skeleton className="h-81.5 @[26rem]:h-66" />
            </div>
          </ChartCard>
        </CardGrid>
      </CardStack>

      <div className="grid gap-2">
        <Skeleton className="h-8 w-64 rounded-lg pointer-coarse:h-10" />
        <SkeletonTable
          rows={rows}
          rowHeight="h-9.5 @min-[68rem]/page:h-8"
          phoneList={{ lines: 3 }}
        />
      </div>
    </PageSkeleton>
  )
}
