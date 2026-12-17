import { skeletonRows } from "@/app/demo/(ashy)/_components/skeleton-rows"
import { EXECUTIONS_TABLE_KEY } from "@/app/demo/_lib/fleet-entities"
import { PageSkeleton } from "@/components/kit/states"
import { DEFAULT_PAGE_SIZE } from "@/lib/page-size-prefs"

export default async function DemoExecutionsLoading() {
  const rows = await skeletonRows(EXECUTIONS_TABLE_KEY, DEFAULT_PAGE_SIZE)
  return <PageSkeleton filters={1} rows={rows} phoneList={{}} />
}
