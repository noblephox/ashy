import { PageSkeleton } from "@/components/kit/states"

export default function DemoLoading() {
  return <PageSkeleton actions stats filters={false} rows={4} />
}
