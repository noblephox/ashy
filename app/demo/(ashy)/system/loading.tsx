import { CardStack } from "@/components/kit/layout"
import {
  BLANK_LINE,
  LoadingFigures,
} from "@/app/demo/(ashy)/_components/loading-figures"
import { PageSkeleton, SkeletonTable } from "@/components/kit/states"
import { StatusText } from "@/components/kit/status-badge"
import { Skeleton } from "@/components/ui/skeleton"
import { ChartCard } from "@/components/widgets/chart-card"

export default function DemoSystemLoading() {
  return (
    <PageSkeleton>
      <CardStack>
        <LoadingFigures
          figures={[
            {
              label: "Engine status",
              value: (
                <StatusText figure look={{ tone: "warn", label: "Degraded" }} />
              ),
              note: "All regions",
            },
            { label: "Evaluated streams", value: "36", note: "This cycle" },
            { label: "Active policies", value: "9", note: "In force" },
            { label: "Audit entries", value: "60", note: "All time" },
          ]}
        />
        <div className="grid gap-2 lg:grid-cols-2">
          <ChartCard title="Latest engine events" description="Newest first">
            <Skeleton className="h-80.5 sm:h-63.5" />
          </ChartCard>
          <ChartCard title="Events by level" description={BLANK_LINE}>
            <Skeleton className="h-81.5 sm:h-63.5" />
          </ChartCard>
        </div>
      </CardStack>

      <div className="grid gap-2">
        <Skeleton className="h-8 w-64 pointer-coarse:h-10" />
        <SkeletonTable rows={10} />
      </div>
    </PageSkeleton>
  )
}
