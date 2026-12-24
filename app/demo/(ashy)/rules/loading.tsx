import { skeletonRows } from "@/app/demo/(ashy)/_components/skeleton-rows"
import { PageSkeleton } from "@/components/kit/states"
import { DEFAULT_PAGE_SIZE } from "@/lib/page-size-prefs"

/** The chip among a row's facts is 24px high, a text 16px. */
const PHONE_LIST = { rowHeight: "min-h-17.5 last:min-h-17.25" }

export default async function RulesLoading() {
  const rows = await skeletonRows("demo-rules", DEFAULT_PAGE_SIZE, 14)
  return <PageSkeleton actions rows={rows} phoneList={PHONE_LIST} />
}
