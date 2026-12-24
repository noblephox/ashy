import { GroupFormSkeleton } from "@/app/demo/(ashy)/_components/loading-forms"
import { PageSkeleton } from "@/components/kit/states"

export default function DemoNewGroupLoading() {
  return (
    <PageSkeleton variant="form" back>
      <GroupFormSkeleton />
    </PageSkeleton>
  )
}
