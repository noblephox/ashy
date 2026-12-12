import { skeletonRows } from "@/app/demo/(ashy)/_components/skeleton-rows"
import { EXECUTIONS_TABLE_KEY } from "@/app/demo/_lib/fleet-entities"
import { PageSkeleton } from "@/components/kit/states"

export default async function DemoExecutionsLoading() {
  const rows = await skeletonRows(EXECUTIONS_TABLE_KEY, 20)
  return <PageSkeleton filters rows={rows} phoneList={{}} />
}
