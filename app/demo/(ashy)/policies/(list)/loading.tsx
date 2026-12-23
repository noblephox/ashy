import type * as React from "react"

import { PageSkeleton } from "@/components/kit/states"
import { Skeleton } from "@/components/ui/skeleton"
import { TREE_ROW_INDENT } from "@/components/widgets/tree-indent"
import { cn } from "@/lib/utils"

/** How deep each row of the tree stands, as in the sample policies. */
const DEPTHS = [0, 1, 2, 3, 1, 2, 1, 1, 1] as const

export default function DemoPoliciesLoading() {
  return (
    <PageSkeleton filters={0}>
      <div className="@container/tree divide-y divide-(--divider) overflow-clip surface">
        {DEPTHS.map((depth, index) => (
          // Matches TreeList row padding and responsive @lg/tree indentation:
          // 75px on narrow containers, 55px beside meta, hairline included.
          <div
            key={index}
            style={{ "--depth": depth } as React.CSSProperties}
            className={cn(
              "grid min-h-18.75 grid-cols-[1.5rem_minmax(0,1fr)] items-center gap-x-1 py-2 pr-4 @lg/tree:min-h-13.75",
              TREE_ROW_INDENT
            )}
          >
            <Skeleton className="col-start-2 h-9.5 w-full max-w-80" />
          </div>
        ))}
      </div>
    </PageSkeleton>
  )
}
