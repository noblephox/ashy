import { GroupFormSkeleton } from "@/app/demo/(ashy)/_components/loading-forms"
import { PageSkeleton } from "@/components/kit/states"

export default function DemoEditGroupLoading() {
  return (
    <PageSkeleton variant="form" back meta={3}>
      <GroupFormSkeleton />
    </PageSkeleton>
  )
}
