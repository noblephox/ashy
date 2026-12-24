import { ItemFormSkeleton } from "@/app/demo/(ashy)/_components/loading-forms"
import { PageSkeleton } from "@/components/kit/states"

export default function DemoItemNewLoading() {
  return (
    <PageSkeleton variant="form" back>
      <ItemFormSkeleton />
    </PageSkeleton>
  )
}
