import { skeletonRows } from "@/app/demo/(ashy)/_components/skeleton-rows"
import { PageSkeleton } from "@/components/kit/states"
import { DEFAULT_PAGE_SIZE } from "@/lib/page-size-prefs"

export default async function DemoItemsLoading() {
  const rows = await skeletonRows("demo-items", DEFAULT_PAGE_SIZE)
  return <PageSkeleton actions filters={6} rows={rows} phoneList={{}} />
}
