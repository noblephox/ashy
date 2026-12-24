import { ItemFormSkeleton } from "@/app/demo/(ashy)/_components/loading-forms"
import { PageSkeleton } from "@/components/kit/states"

export default function DemoItemEditLoading() {
  return (
    <PageSkeleton variant="form" back meta={3}>
      <ItemFormSkeleton edit />
    </PageSkeleton>
  )
}
