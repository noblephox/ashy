import { FormSkeleton } from "@/components/kit/form-layout"
import { PageSkeleton } from "@/components/kit/states"

export default function DemoEditGroupLoading() {
  return (
    <PageSkeleton variant="form" back meta>
      <FormSkeleton left={["h-116.25"]} right={["h-61.75", "h-61.75"]} />
    </PageSkeleton>
  )
}
