import { skeletonRows } from "@/app/demo/(ashy)/_components/skeleton-rows"
import { PageSkeleton } from "@/components/kit/states"
import { DEFAULT_PAGE_SIZE } from "@/lib/page-size-prefs"

export default async function ActivityLoading() {
  const rows = await skeletonRows("demo-activity", DEFAULT_PAGE_SIZE)
  // Phone rows: the entry, its target, and who and when; plus the phone Sort select.
  return <PageSkeleton filters={5} rows={rows} phoneList={{ lines: 3 }} />
}
