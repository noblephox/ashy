import { PageSkeleton } from "@/components/kit/states"

export default function DemoReportsLoading() {
  return <PageSkeleton stats filters={false} rows={8} />
}
