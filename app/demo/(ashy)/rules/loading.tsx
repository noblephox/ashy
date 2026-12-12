import { skeletonRows } from "@/app/demo/(ashy)/_components/skeleton-rows"
import { PageSkeleton } from "@/components/kit/states"

export default async function RulesLoading() {
  const rows = await skeletonRows("demo-rules", 10)
  return <PageSkeleton actions rows={rows} phoneList={{}} />
}
