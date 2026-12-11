import { PageSkeleton } from "@/components/kit/states"

export default function DemoItemsLoading() {
  return <PageSkeleton actions filters rows={20} />
}
