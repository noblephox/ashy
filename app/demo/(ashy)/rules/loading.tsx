import { skeletonRows } from "@/app/demo/(ashy)/_components/skeleton-rows"
import { PageSkeleton } from "@/components/kit/states"
import { DEFAULT_PAGE_SIZE } from "@/lib/page-size-prefs"

export default async function RulesLoading() {
  const rows = await skeletonRows("demo-rules", DEFAULT_PAGE_SIZE, 14)
  return <PageSkeleton actions rows={rows} phoneList={{ rowHeight: "min-h-17.5" }} />
}
