import { skeletonRows } from "@/app/demo/(ashy)/_components/skeleton-rows"
import { PageSkeleton } from "@/components/kit/states"
import { DEFAULT_PAGE_SIZE } from "@/lib/page-size-prefs"

export default async function ActivityLoading() {
  const rows = await skeletonRows("demo-activity", DEFAULT_PAGE_SIZE)
  return (
    <PageSkeleton
      filters={5}
      rows={rows}
      // An event takes one line or two: together the rows are as high as the
      // real ones, two lines each in a narrow table, one in a wide one.
      rowHeight="h-10 @min-[64rem]/page:h-8 @min-[68rem]/page:h-6.5 @min-[80rem]/page:h-6"
      phoneList={{ lines: 3 }}
    />
  )
}
