import { skeletonRows } from "@/app/demo/(ashy)/_components/skeleton-rows"
import { PageSkeleton } from "@/components/kit/states"

export default async function DemoItemsLoading() {
  const rows = await skeletonRows("demo-items", 20)
  return <PageSkeleton actions filters={6} rows={rows} phoneList={{}} />
}
