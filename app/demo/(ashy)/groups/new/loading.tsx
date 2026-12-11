import { FormSkeleton } from "@/components/kit/form-layout"
import { PageSkeleton } from "@/components/kit/states"

export default function DemoNewGroupLoading() {
  return (
    <PageSkeleton variant="form" back>
      <FormSkeleton left={["h-100"]} right={["h-53", "h-59"]} />
    </PageSkeleton>
  )
}
